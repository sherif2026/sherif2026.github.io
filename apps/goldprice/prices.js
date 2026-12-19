/*
 * Price normalisation. No DOM, no network: everything here is a pure function of the JSON that
 * Daleelak publishes, so it can be unit-tested outside the app (see tools/prices.test.js).
 *
 * The one rule that matters, because the source labels its two sides inconsistently:
 *
 *   Every asset carries a per-seller table. For every asset, in that table:
 *     seller.buy  = what the seller pays you when you sell to them  -> "you sell" at this
 *     seller.sell = what you pay the seller when you buy from them  -> "you buy"  at this
 *
 *   Daleelak's own aggregated `directions` block is NOT used. On its gold rows `directions.buy`
 *   is the price you pay to buy, while on its currency rows `directions.buy` is the price at
 *   which the bank buys from you. Two opposite meanings under one name. Deriving both sides from
 *   the per-seller table gives one meaning for the whole app: youBuy is always what you pay,
 *   youSell is always what you receive.
 *
 * The official central-bank rate (the USD `benchmark` object) follows the same mapping: the
 * central bank's "buy" side is the rate you get when you sell dollars.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.Prices = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MARKET_OPEN_MAX_AGE_MIN = 90;
  var STALE_AGE_MIN = 360;
  var BIG_MOVE_PCT = 2;

  function num(v) {
    return (typeof v === 'number' && isFinite(v)) ? v : null;
  }

  function parse(text) {
    if (typeof text !== 'string' || text.length < 2) return null;
    try {
      var o = JSON.parse(text);
      return (o && Array.isArray(o.assets)) ? o : null;
    } catch (e) {
      return null;
    }
  }

  function sellerName(s) {
    return (s && (s.sellerAr || s.seller)) || '';
  }

  /**
   * Best price for the person using the app: buy at the lowest ask, sell at the highest bid.
   * Returns {youBuy: {value, seller}|null, youSell: {value, seller}|null}.
   */
  function bestPrices(asset) {
    var out = { youBuy: null, youSell: null };
    if (!asset || !Array.isArray(asset.sellers)) return out;
    for (var i = 0; i < asset.sellers.length; i++) {
      var s = asset.sellers[i] || {};
      var ask = num(s.sell);
      var bid = num(s.buy);
      if (ask !== null && (out.youBuy === null || ask < out.youBuy.value)) {
        out.youBuy = { value: ask, seller: sellerName(s) };
      }
      if (bid !== null && (out.youSell === null || bid > out.youSell.value)) {
        out.youSell = { value: bid, seller: sellerName(s) };
      }
    }
    return out;
  }

  function median(values) {
    if (!values.length) return null;
    var s = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  /**
   * The middle quote across sellers, on both sides. Used where a single outlier would otherwise
   * be shown as if it were the market: one bank quoting an old rate must not read as "you can
   * buy dollars below what you sell them for". Needs at least three sellers to mean anything.
   */
  function medianPrices(asset) {
    if (!asset || !Array.isArray(asset.sellers)) return null;
    var asks = [];
    var bids = [];
    for (var i = 0; i < asset.sellers.length; i++) {
      var s = asset.sellers[i] || {};
      var ask = num(s.sell);
      var bid = num(s.buy);
      if (ask !== null) asks.push(ask);
      if (bid !== null) bids.push(bid);
    }
    if (asks.length < 3 || bids.length < 3) return null;
    return {
      youBuy: { value: median(asks), seller: '' },
      youSell: { value: median(bids), seller: '' },
      count: Math.min(asks.length, bids.length)
    };
  }

  /** The official central-bank rate, two-sided, when the asset has one. Metals do not. */
  function officialRate(asset) {
    if (!asset || !asset.benchmark) return null;
    var buy = num(asset.benchmark.buy);
    var sell = num(asset.benchmark.sell);
    if (buy === null || sell === null) return null;
    return {
      youBuy: { value: sell, seller: 'البنك المركزي المصري' },
      youSell: { value: buy, seller: 'البنك المركزي المصري' }
    };
  }

  /** One number for a day: the official mid when the day has an official rate, else the middle
   *  of the four quoted bounds. Used only for today's change, never as a price. */
  function seriesMid(row) {
    if (!row) return null;
    var ob = num(row.benchBuy);
    var os = num(row.benchSell);
    if (ob !== null && os !== null) return (ob + os) / 2;
    var parts = [num(row.buyLo), num(row.buyHi), num(row.sellLo), num(row.sellHi)]
      .filter(function (v) { return v !== null; });
    if (!parts.length) return null;
    var sum = 0;
    for (var i = 0; i < parts.length; i++) sum += parts[i];
    return sum / parts.length;
  }

  /**
   * Today's change against the previous day in the source's own daily history.
   * null when there is no previous day, or when the last row is not today: a change measured
   * against an older day would be a different number wearing today's label.
   */
  function dailyChange(asset) {
    if (!asset || !Array.isArray(asset.series) || asset.series.length < 2) return null;
    var rows = asset.series.slice().sort(function (a, b) {
      return String(a.date) < String(b.date) ? -1 : (String(a.date) > String(b.date) ? 1 : 0);
    });
    var last = rows[rows.length - 1];
    var prev = rows[rows.length - 2];
    if (!last || !prev || String(last.date) !== String(asset.asOf)) return null;
    var to = seriesMid(last);
    var from = seriesMid(prev);
    if (to === null || from === null || from === 0) return null;
    return {
      abs: to - from,
      pct: ((to - from) / from) * 100,
      fromDate: String(prev.date),
      toDate: String(last.date)
    };
  }

  function ageMinutes(iso, nowMs) {
    if (!iso) return null;
    var t = Date.parse(iso);
    if (isNaN(t)) return null;
    var now = (typeof nowMs === 'number') ? nowMs : Date.now();
    var mins = (now - t) / 60000;
    return mins < 0 ? 0 : mins;
  }

  /**
   * "Market open" is decided by the data, not by a clock we would have to invent: the source
   * stamps every observation, so the market counts as open while that stamp is recent. Overnight
   * and at weekends the last stamp ages past the window and the badge closes by itself.
   */
  function marketState(asset, nowMs) {
    if (!asset) return 'unknown';
    if (asset.freshness && asset.freshness.stale) return 'closed';
    var age = ageMinutes(asset.observedAt, nowMs);
    if (age === null) return 'unknown';
    return age <= MARKET_OPEN_MAX_AGE_MIN ? 'open' : 'closed';
  }

  /** The percentage by which a freshly read price disagrees with the one already on screen. */
  function bigMove(previous, next) {
    if (typeof previous !== 'number' || typeof next !== 'number') return null;
    if (!isFinite(previous) || !isFinite(next) || previous === 0) return null;
    var pct = ((next - previous) / previous) * 100;
    return Math.abs(pct) >= BIG_MOVE_PCT ? pct : null;
  }

  function fmtNumber(v, decimals) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    var d = (typeof decimals === 'number') ? decimals : (Math.round(v) === v ? 0 : 2);
    var parts = Math.abs(v).toFixed(d).split('.');
    var whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var out = parts.length > 1 ? whole + '.' + parts[1] : whole;
    return (v < 0 ? '-' : '') + out;
  }

  function fmtPct(pct) {
    if (typeof pct !== 'number' || !isFinite(pct)) return '';
    var s = Math.abs(pct).toFixed(2);
    return (pct > 0 ? '+' : (pct < 0 ? '-' : '')) + s + '%';
  }

  function readAsset(asset) {
    if (!asset) return null;
    var best = bestPrices(asset);
    return {
      id: asset.id,
      unit: asset.unit,
      asOf: asset.asOf,
      observedAt: asset.observedAt,
      staleFlag: !!(asset.freshness && asset.freshness.stale),
      market: marketState(asset),
      youBuy: best.youBuy,
      youSell: best.youSell,
      median: medianPrices(asset),
      official: officialRate(asset),
      change: dailyChange(asset),
      sellers: Array.isArray(asset.sellers) ? asset.sellers.length : 0
    };
  }

  /**
   * Turns the two cached documents into what the page draws.
   * Each half is independent: a failed dollar document leaves the gold half usable.
   */
  function build(metalsText, usdText, nowMs) {
    var out = { metals: null, usd: null, generatedAt: null, metalsGeneratedAt: null, usdGeneratedAt: null };
    var metals = parse(metalsText);
    if (metals) {
      out.metalsGeneratedAt = metals.generatedAt || null;
      out.metals = {};
      for (var i = 0; i < metals.assets.length; i++) {
        var a = metals.assets[i];
        if (!a || !a.id) continue;
        out.metals[a.id] = readAsset(a);
      }
    }
    var usd = parse(usdText);
    if (usd && usd.assets.length) {
      out.usdGeneratedAt = usd.generatedAt || null;
      var u = null;
      for (var j = 0; j < usd.assets.length; j++) {
        if (usd.assets[j] && usd.assets[j].id === 'USD-EGP') { u = usd.assets[j]; break; }
      }
      if (!u) u = usd.assets[0];
      out.usd = readAsset(u);
    }
    out.generatedAt = out.metalsGeneratedAt || out.usdGeneratedAt;
    out.now = (typeof nowMs === 'number') ? nowMs : Date.now();
    return out;
  }

  return {
    MARKET_OPEN_MAX_AGE_MIN: MARKET_OPEN_MAX_AGE_MIN,
    STALE_AGE_MIN: STALE_AGE_MIN,
    BIG_MOVE_PCT: BIG_MOVE_PCT,
    parse: parse,
    bestPrices: bestPrices,
    medianPrices: medianPrices,
    officialRate: officialRate,
    seriesMid: seriesMid,
    dailyChange: dailyChange,
    ageMinutes: ageMinutes,
    marketState: marketState,
    bigMove: bigMove,
    fmtNumber: fmtNumber,
    fmtPct: fmtPct,
    build: build
  };
});
