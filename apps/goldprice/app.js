/*
 * The page. It draws whatever the shell has cached and asks the shell for a refresh; it never
 * talks to the network itself (the WebView blocks network loads, and the CSP has no connect-src).
 *
 * Rule the whole page obeys: a price is never shown without its time. When the numbers are not
 * live they are greyed, and the banner says how old they are.
 */
(function () {
  'use strict';

  var P = window.Prices;

  var GOLD_ROWS = [
    { id: 'GOLD24K-EGP', label: 'عيار 24' },
    { id: 'GOLD18K-EGP', label: 'عيار 18' },
    { id: 'GOLDPOUND-EGP', label: 'الجنيه الذهب' }
  ];
  var KARATS = [
    { id: 'GOLD24K-EGP', label: 'عيار 24' },
    { id: 'GOLD21K-EGP', label: 'عيار 21' },
    { id: 'GOLD18K-EGP', label: 'عيار 18' }
  ];
  var REFRESH_MS = 300000;

  /**
   * The share card is built and kept, but switched off in this release: the first public build
   * ships without a share button rather than with one that can fail. Turning it back on is this
   * flag plus the button element in the 21-karat header.
   */
  var SHARE_CARD_ENABLED = false;
  /* المشاركة النصية: لا صور ولا WebView، نص من نفس الأرقام المعروضة */
  var SHARE_TEXT_ENABLED = true;

  var state = {
    view: 'gold',
    feed: null,
    meta: {},
    shown21: null,
    calcKarat: 'GOLD21K-EGP',
    calcPriceTouched: false,
    busy: false
  };

  function $(id) { return document.getElementById(id); }

  // The page is also published on the web, where there is no shell to fetch for it. Keep the last
  // good feed in localStorage so a cold open always has numbers, and fetch the two public JSON
  // documents directly when no bridge is present. The feed sends access-control-allow-origin: *.
  var CACHE_KEY = 'goldprice.feed.v2';
  var WEB_FEEDS = {
    metals: 'https://getdaleelak.com/api/v1/feed.json?category=metals',
    usd: 'https://getdaleelak.com/api/v1/feed.json?asset=us-dollar'
  };

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') || {}; } catch (e) { return {}; }
  }

  function writeCache(which, text) {
    if (!text) return;
    var c = readCache();
    c[which] = { text: text, at: Date.now() };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {}
  }

  function cachedText(which) {
    var c = readCache();
    return (c[which] && c[which].text) || '';
  }

  function hasShell() {
    return !!(window.Android && typeof window.Android.feed === 'function');
  }

  var webBusy = false;
  function webFetch() {
    if (webBusy || !window.fetch) return;
    webBusy = true;
    var pending = [];
    Object.keys(WEB_FEEDS).forEach(function (which) {
      pending.push(fetch(WEB_FEEDS[which], { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) { if (t) writeCache(which, t); })
        .catch(function () {}));
    });
    Promise.all(pending).then(function () {
      webBusy = false;
      if (typeof window.onFeedRefreshed === 'function') window.onFeedRefreshed();
    });
  }

  function call(name, arg) {
    try {
      if (window.Android && typeof window.Android[name] === 'function') {
        return window.Android[name](arg);
      }
    } catch (e) { /* the shell is gone: fall through to the stub, if any */ }
    if (typeof window.StubBridge === 'function') {
      return window.StubBridge(name, arg);
    }
    if (name === 'feed') return cachedText(arg);
    if (name === 'meta') {
      var c = readCache();
      return JSON.stringify({
        metalsAt: (c.metals && c.metals.at) || 0,
        usdAt: (c.usd && c.usd.at) || 0,
        busy: webBusy
      });
    }
    if (name === 'refresh') { webFetch(); return ''; }
    return '';
  }

  function readMeta() {
    var raw = call('meta');
    if (!raw) return {};
    try { return JSON.parse(raw) || {}; } catch (e) { return {}; }
  }

  // ---------------------------------------------------------------- formatting

  function fmtTime(d) {
    var h = d.getHours();
    var m = d.getMinutes();
    var suffix = h < 12 ? 'ص' : 'م';
    var hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ':' + (m < 10 ? '0' : '') + m + ' ' + suffix;
  }

  function fmtWhen(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return fmtTime(d);
    var y = new Date(now.getTime() - 86400000);
    if (d.getFullYear() === y.getFullYear() && d.getMonth() === y.getMonth() && d.getDate() === y.getDate()) {
      return celiaT('أمس ') + fmtTime(d);
    }
    return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + fmtTime(d);
  }

  function fmtAge(min) {
    if (min === null || typeof min !== 'number') return 'وقت غير معروف';
    if (min < 1) return 'الآن';
    if (min < 60) return celiaT('من ') + Math.round(min) + celiaT(' دقيقة');
    var h = Math.round(min / 60);
    if (h < 24) return celiaT('من ') + h + celiaT(' ساعة');
    return celiaT('من ') + Math.round(min / 1440) + celiaT(' يوم');
  }

  function money(v, decimals) {
    return P.fmtNumber(v, decimals);
  }

  function setChange(el, change) {
    if (!el) return;
    if (!change) {
      el.className = 'chg flat';
      el.textContent = celiaT('تغيّر اليوم: —', 'Change today: —');
      return;
    }
    if (Math.abs(change.abs) < 0.005) {
      el.className = 'chg flat';
      el.textContent = celiaT('بدون تغيير عن أمس', 'No change from yesterday');
      return;
    }
    var up = change.abs > 0;
    el.className = 'chg ' + (up ? 'up' : 'down');
    el.innerHTML = celiaT('اليوم ', 'Today ') + (up ? '▲' : '▼') + ' <span dir="ltr">' +
      money(Math.abs(change.abs), 2) + '</span> ج.م <span dir="ltr">(' + P.fmtPct(change.pct) + ')</span>';
  }

  function setMarket(badge, label, asset) {
    if (!badge || !label) return;
    var st = asset ? asset.market : 'unknown';
    badge.className = 'badge ' + (st === 'open' ? 'open' : 'closed');
    label.textContent = st === 'open' ? celiaT('السوق مفتوح', 'Market open') : (st === 'closed' ? celiaT('السوق مغلق', 'Market closed') : '—');
  }

  // ------------------------------------------------------------------- banners

  function setBanners(items) {
    var box = $('banners');
    box.innerHTML = '';
    document.body.classList.toggle('has-banner', items.length > 0);
    for (var i = 0; i < items.length && i < 2; i++) {
      var it = items[i];
      var d = document.createElement('div');
      d.className = 'banner' + (it.bad ? ' bad' : '');
      var t = document.createElement('span');
      t.className = 'bt';
      t.textContent = it.text;
      d.appendChild(t);
      if (it.retry) {
        var b = document.createElement('button');
        b.className = 'retry';
        b.textContent = celiaT('حدّث', 'Refresh');
        b.addEventListener('click', function () { requestRefresh(); });
        d.appendChild(b);
      }
      box.appendChild(d);
    }
  }

  function halfProblems(asset, failed, label) {
    var out = [];
    if (!asset) {
      out.push({ text: label + ': مفيش أسعار محفوظة لحد دلوقتي.', retry: true });
      return out;
    }
    var age = P.ageMinutes(asset.observedAt, Date.now());
    if (failed) {
      out.push({ text: label + ': مش قادر أوصل للمصدر. اللي معروض محفوظ ' + fmtAge(age) + '.', retry: true });
    } else if (asset.staleFlag) {
      out.push({ text: label + ': المصدر نفسه بيقول إن السعر مش محدّث ' + fmtAge(age) + '.' });
    } else if (age !== null && age > P.STALE_AGE_MIN) {
      out.push({ text: label + ': الأسعار ' + fmtAge(age) + '، مش لحظية.', retry: true });
    }
    return out;
  }

  // ---------------------------------------------------------------------- gold

  function renderGold(f, meta) {
    var asset = f.metals && f.metals['GOLD21K-EGP'];
    var hero = $('hero');
    var failed = meta.metalsFailed === true;
    var stale = !asset || asset.staleFlag || failed ||
      (P.ageMinutes(asset.observedAt, Date.now()) || 0) > P.STALE_AGE_MIN;

    hero.className = 'card hero' + (stale ? ' stale' : '');

    if (!asset) {
      hero.classList.add('hidden');
      $('goldEmpty').classList.remove('hidden');
      $('g21buy').textContent = '—';
      $('g21sell').textContent = '—';
      $('g21buySrc').textContent = '';
      $('g21sellSrc').textContent = '';
      $('g21upd').textContent = '—';
      setChange($('g21chg'), null);
      setMarket($('mkt'), $('mktTxt'), null);
      $('goldRows').innerHTML = '';
      return;
    }
    hero.classList.remove('hidden');
    $('goldEmpty').classList.add('hidden');

    $('g21buy').textContent = asset.youBuy ? money(asset.youBuy.value) : '—';
    $('g21sell').textContent = asset.youSell ? money(asset.youSell.value) : '—';
    $('g21buySrc').textContent = asset.youBuy ? celiaT('من ', 'from ') + asset.youBuy.seller : '';
    $('g21sellSrc').textContent = asset.youSell ? celiaT('من ', 'from ') + asset.youSell.seller : '';
    $('g21upd').textContent = celiaT('آخر تحديث ', 'Last updated ') + fmtWhen(asset.observedAt);
    setChange($('g21chg'), asset.change);
    setMarket($('mkt'), $('mktTxt'), asset);

    var box = $('goldRows');
    box.innerHTML = '';
    for (var i = 0; i < GOLD_ROWS.length; i++) {
      var row = GOLD_ROWS[i];
      var a = f.metals[row.id];
      var el = document.createElement('div');
      el.className = 'row card' + ((!a || a.staleFlag) ? ' stale' : '');
      var chgClass = 'flat';
      var chgText = '—';
      if (a && a.change) {
        chgClass = a.change.abs > 0 ? 'up' : (a.change.abs < 0 ? 'down' : 'flat');
        chgText = '<span dir="ltr">' + (a.change.abs > 0 ? '▲ ' : (a.change.abs < 0 ? '▼ ' : '')) + P.fmtPct(a.change.pct) + '</span>';
      }
      el.innerHTML =
        '<div class="row-k">' + row.label + '</div>' +
        '<div class="row-p"><span class="pk">بتشتري</span><span class="pv num">' + (a && a.youBuy ? money(a.youBuy.value) + '<small class="cur">ج.م</small>' : '—') + '</span></div>' +
        '<div class="row-p"><span class="pk">بتبيع</span><span class="pv num">' + (a && a.youSell ? money(a.youSell.value) + '<small class="cur">ج.م</small>' : '—') + '</span></div>' +
        '<div class="row-c chg ' + chgClass + '">' + chgText + '</div>';
      box.appendChild(el);
    }
  }

  /**
   * One place assembles the notices, so the two halves cannot overwrite each other's banner and a
   * fresh read that disagrees with what is on screen always wins the top slot.
   */
  function updateBanners(f, meta) {
    var g = f.metals && f.metals['GOLD21K-EGP'];
    var items;
    if (!g && !f.usd) {
      // Cold start with nothing cached: one notice, not two saying the same thing.
      items = [{ text: 'مفيش أسعار محفوظة، ومش قادر أوصل للمصدر.', retry: true }];
    } else {
      items = halfProblems(g, meta.metalsFailed === true, 'الذهب');
      if (f.usd || meta.usdFailed === true) {
        items = items.concat(halfProblems(f.usd, meta.usdFailed === true, 'الدولار'));
      }
    }
    if (g && g.youBuy) {
      var move = P.bigMove(state.shown21, g.youBuy.value);
      state.shown21 = g.youBuy.value;
      if (move !== null) {
        items.unshift({
          bad: true,
          text: 'السعر اتغير ' + P.fmtPct(move) + ' عن آخر قراءة كانت معروضة. راجع السعر قبل أي تعامل.'
        });
      }
    }
    setBanners(items);
  }

  // -------------------------------------------------------------------- dollar

  function renderUsd(f, meta) {
    var a = f.usd;
    var failed = meta.usdFailed === true;
    var cards = document.querySelectorAll('.usd-card');
    var stale = !a || a.staleFlag || failed ||
      (P.ageMinutes(a.observedAt, Date.now()) || 0) > P.STALE_AGE_MIN;
    for (var i = 0; i < cards.length; i++) {
      cards[i].className = cards[i].className.replace(/\s*stale/g, '') + (stale ? ' stale' : '');
    }
    if (!a) {
      $('usdOffBuy').textContent = '—';
      $('usdOffSell').textContent = '—';
      $('usdBestBuy').textContent = '—';
      $('usdBestSell').textContent = '—';
      $('usdMedCount').textContent = '';
      $('usdOffUpd').textContent = '—';
      setChange($('usdOffChg'), null);
      return;
    }
    if (a.official) {
      $('usdOffBuy').textContent = money(a.official.youBuy.value, 2);
      $('usdOffSell').textContent = money(a.official.youSell.value, 2);
    } else {
      $('usdOffBuy').textContent = '—';
      $('usdOffSell').textContent = '—';
    }
    var bank = a.median || a;
    $('usdBestBuy').textContent = bank.youBuy ? money(bank.youBuy.value, 2) : '—';
    $('usdBestSell').textContent = bank.youSell ? money(bank.youSell.value, 2) : '—';
    $('usdMedCount').textContent = a.median ? (celiaT('من ') + a.median.count + celiaT(' بنك')) : '';
    $('usdOffUpd').textContent = celiaT('آخر تحديث ', 'Last updated ') + fmtWhen(a.observedAt);
    setChange($('usdOffChg'), a.change);
  }

  // ---------------------------------------------------------------- calculator

  function buildChips() {
    var box = $('ck');
    box.innerHTML = '';
    for (var i = 0; i < KARATS.length; i++) {
      (function (k) {
        var b = document.createElement('button');
        b.className = 'chip' + (k.id === state.calcKarat ? ' on' : '');
        b.textContent = k.label;
        b.addEventListener('click', function () {
          state.calcKarat = k.id;
          state.calcPriceTouched = false;
          buildChips();
          fillCalcPrice();
          computeCalc();
        });
        box.appendChild(b);
      })(KARATS[i]);
    }
  }

  function calcAsset() {
    return state.feed && state.feed.metals ? state.feed.metals[state.calcKarat] : null;
  }

  function fillCalcPrice() {
    if (state.calcPriceTouched) return;
    var a = calcAsset();
    var input = $('cp');
    if (a && a.youBuy) {
      input.value = String(a.youBuy.value);
      $('cph').textContent = celiaT('سعر السوق لـ', 'Market price for ') + karatLabel(state.calcKarat) + celiaT(' (بتشتري) آخر تحديث ', ' (you buy) last updated ') +
        fmtWhen(a.observedAt) + '، وتقدر تعدله.';
    } else {
      input.value = '';
      $('cph').textContent = celiaT('اكتب السعر بنفسك، مفيش سعر محفوظ للعيار ده.', 'Enter the price yourself, no saved price for this karat.');
    }
  }

  function karatLabel(id) {
    for (var i = 0; i < KARATS.length; i++) {
      if (KARATS[i].id === id) return KARATS[i].label;
    }
    return '';
  }

  function readNum(el) {
    var v = parseFloat(el.value);
    return isFinite(v) && v >= 0 ? v : 0;
  }

  function computeCalc() {
    var w = readNum($('cw'));
    var price = readNum($('cp'));
    var make = readNum($('cm'));
    var gold = w * price;
    var making = w * make;
    var total = gold + making;
    $('coGold').textContent = w > 0 ? money(gold, 2) + celiaT(' ج.م', ' EGP') : '—';
    $('coMake').textContent = w > 0 ? money(making, 2) + celiaT(' ج.م', ' EGP') : '—';
    $('coTotal').textContent = w > 0 ? money(total, 2) + celiaT(' ج.م', ' EGP') : '—';
  }

  // --------------------------------------------------------------------- about

  function renderAbout(f) {
    var parts = [];
    if (f.metalsGeneratedAt) parts.push('الذهب: ' + fmtWhen(f.metalsGeneratedAt));
    if (f.usdGeneratedAt) parts.push('الدولار: ' + fmtWhen(f.usdGeneratedAt));
    $('aboutGen').textContent = parts.length ? (celiaT('آخر تحديث من المصدر، ', 'Last updated from source, ') + parts.join(' · ')) : celiaT('لسه مفيش تحديث من المصدر.', 'No update from the source yet.');
  }

  // --------------------------------------------------------------------- share

  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس',
    'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function arabicDate(d) {
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  /**
   * Everything the card shows comes from what is already on screen, so it works with no
   * connection and can never disagree with the prices behind it.
   */
  function sharePayload() {
    var f = state.feed;
    if (!f || !f.metals) return null;
    var g = f.metals['GOLD21K-EGP'];
    if (!g || !g.youBuy) return null;
    function buy(id) {
      var a = f.metals[id];
      return (a && a.youBuy) ? money(a.youBuy.value) : '—';
    }
    var usd = f.usd;
    var usdText = '—';
    if (usd && usd.official) {
      usdText = 'بتشتري ' + money(usd.official.youBuy.value, 2) +
        ' · بتبيع ' + money(usd.official.youSell.value, 2);
    }
    var dir = 'flat';
    if (g.change && g.change.abs > 0) dir = 'up';
    else if (g.change && g.change.abs < 0) dir = 'down';
    return {
      date: arabicDate(new Date()),
      updated: fmtWhen(g.observedAt),
      k21buy: money(g.youBuy.value),
      k21sell: g.youSell ? money(g.youSell.value) : '—',
      k21buySeller: g.youBuy.seller || '',
      k21sellSeller: g.youSell ? (g.youSell.seller || '') : '',
      change: g.change ? (g.change.abs > 0 ? '+' : '-') + money(Math.abs(g.change.abs), 2) : '',
      changePct: g.change ? P.fmtPct(g.change.pct) : '',
      changeDir: dir,
      k24: buy('GOLD24K-EGP'),
      k18: buy('GOLD18K-EGP'),
      pound: buy('GOLDPOUND-EGP'),
      usd: usdText
    };
  }

  function feedIsStale() {
    try {
      var asset = state.feed && state.feed.metals && state.feed.metals['GOLD21K-EGP'];
      if (!asset) return true;
      if (asset.staleFlag) return true;
      if (state.meta && state.meta.metalsFailed === true) return true;
      return (P.ageMinutes(asset.observedAt, Date.now()) || 0) > P.STALE_AGE_MIN;
    } catch (e) { return true; }
  }

  /* سطر واحد يصلح للصق في واتساب، مبني من نفس الأرقام التي على الشاشة */
  function shareTextLine() {
    var p = sharePayload();
    if (!p) { call('toast', 'لسه مفيش أسعار تتنشر'); return; }
    var stale = feedIsStale();
    var line = stale
      ? ('أسعار الذهب — آخر تحديث ' + (p.updated || 'غير معروف') + ' (قد تكون غير محدّثة)')
      : 'الذهب اليوم في مصر';
    line += ' · عيار ٢١: شراء ' + p.k21buy + ' / بيع ' + p.k21sell + ' ج.م';
    if (p.k24 && p.k24 !== '—') line += ' · عيار ٢٤: ' + p.k24;
    if (p.k18 && p.k18 !== '—') line += ' · عيار ١٨: ' + p.k18;
    if (p.pound && p.pound !== '—') line += ' · الجنيه الذهب: ' + p.pound;
    if (p.usd) line += ' · الدولار: ' + p.usd;
    line += ' — تطبيق الذهب والدولار';
    call('shareText', line);
  }

  function shareCard() {
    var payload = sharePayload();
    if (!payload) {
      call('toast', 'لسه مفيش أسعار تتنشر');
      return;
    }
    call('shareCard', JSON.stringify(payload));
  }

  // --------------------------------------------------------------------- shell

  function render() {
    var metalsRaw = call('feed', 'metals');
    var usdRaw = call('feed', 'usd');
    if (hasShell()) { writeCache('metals', metalsRaw); writeCache('usd', usdRaw); }
    var f = P.build(metalsRaw, usdRaw, Date.now());
    state.feed = f;
    state.meta = readMeta();
    renderGold(f, state.meta);
    renderUsd(f, state.meta);
    fillCalcPrice();
    computeCalc();
    renderAbout(f);
    updateBanners(f, state.meta);
  }

  function requestRefresh() {
    if (state.busy) return;
    /* the web page has no shell to answer, so a busy spinner there would just sit
       and turn: fetch straight from the browser and never enter the busy state */
    if (!hasShell()) { webFetch(); return; }
    state.busy = true;
    $('btnRefresh').classList.add('busy');
    call('refresh');
    // The shell calls back through window.onFeedRefreshed; this is only a safety net for a
    // shell that never answers.
    setTimeout(function () {
      if (state.busy) {
        state.busy = false;
        $('btnRefresh').classList.remove('busy');
        render();
      }
    }, 20000);
  }

  window.onFeedRefreshed = function () {
    state.busy = false;
    $('btnRefresh').classList.remove('busy');
    render();
  };

  window.onAppResume = function () {
    render();
    call('refresh');
  };

  window.celiaBack = function () {
    if (state.view !== 'gold') {
      switchView('gold');
      return 'closed';
    }
    return 'none';
  };

  function switchView(name) {
    state.view = name;
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) {
      views[i].classList.toggle('active', views[i].id === 'view-' + name);
    }
    var tabs = document.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      tabs[j].classList.toggle('active', tabs[j].getAttribute('data-view') === name);
    }
    window.scrollTo(0, 0);
  }

  function init() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      (function (tab) {
        tab.addEventListener('click', function () {
          var name = tab.getAttribute('data-view');
          if (name === state.view) return;
          switchView(name);
          call('showAd', 'INTERSTITIAL');
        });
      })(tabs[i]);
    }

    $('btnRefresh').addEventListener('click', requestRefresh);
    if (SHARE_TEXT_ENABLED) {
      var shareTextBtn = $('btnShare');
      if (shareTextBtn) shareTextBtn.addEventListener('click', shareTextLine);
    }
    if (SHARE_CARD_ENABLED) {
      var shareBtn = $('btnShareCard');
      if (shareBtn) shareBtn.addEventListener('click', shareCard);
    }
    $('goldRetry').addEventListener('click', requestRefresh);

    $('cw').addEventListener('input', computeCalc);
    $('cm').addEventListener('input', computeCalc);
    $('cp').addEventListener('input', function () {
      state.calcPriceTouched = true;
      computeCalc();
    });

    buildChips();
    render();
    requestRefresh();

    setInterval(function () {
      if (!document.hidden) call('refresh');
    }, REFRESH_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
