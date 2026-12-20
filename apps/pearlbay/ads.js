/* Ad bridge for Pearl Bay.
   ONE config object, top of this file. Real unit ids go in here and nowhere else.

   The game calls window.ADS.show('interstitial') and window.ADS.show('rewarded', cb).
   The native shell exposes its JavascriptInterfaces under several names (see bridge()).
   If none exists (plain browser, or a shell with no SDK wired), every call
   fails soft: the game continues, no exception, no dead end for the player. */
window.ADS = (function () {

  var CONFIG = {
    // ---- placeholders: replace with the ids the build agent creates for THIS app ----
    admob: {
      appId: 'ca-app-pub-0000000000000000~0000000000',
      banner: 'ca-app-pub-0000000000000000/0000000001',       // 1 banner slot, bottom
      interstitial: 'ca-app-pub-0000000000000000/0000000002', // 1 interstitial slot
      rewarded: 'ca-app-pub-0000000000000000/0000000003'      // 1 rewarded slot
    },
    unity: {
      gameId: '6251458',   // Unity Ads Android game id for Pearl Bay (UNITS.md, authoritative)
      interstitial: 'Interstitial_Android',
      rewarded: 'Rewarded_Android',
      banner: 'Banner_Android'
    },
    // ---- pacing ----
    interstitialEveryRounds: 3,   // show an interstitial after every N finished throws
    interstitialOnLevelUp: true,  // and once on level complete
    minSecondsBetweenInterstitials: 90
  };

  var PLACEHOLDER = '0000000000000000';
  var roundsSinceAd = 0;
  var lastAdAt = 0;

  /* The shell registers its interface under NativeAds, Android, AndroidInterface,
     CeliaShell and AdsBridge. Take whichever one is actually there. */
  function bridge() {
    if (typeof window.NativeAds !== 'undefined' && window.NativeAds) return window.NativeAds;
    var names = ['AndroidInterface', 'Android', 'CeliaShell', 'AdsBridge'];
    for (var i = 0; i < names.length; i++) {
      if (typeof window[names[i]] !== 'undefined' && window[names[i]]) return window[names[i]];
    }
    return null;
  }

  function fn(b, name) { return !!(b && typeof b[name] === 'function'); }

  function show(kind, cb) {
    var b = bridge();
    if (kind === 'rewarded') {
      if (!b) { if (cb) cb(false); return false; }
      // the callback is stored BEFORE the call: a shell may answer synchronously
      window.__adsRewardCb = cb || null;
      try {
        // our shell: showRewardedAd() with no argument, answers on
        // window.onRewardedAdCompleted / onRewardedAdFailed
        if (fn(b, 'showRewardedAd')) { b.showRewardedAd(); return true; }
        // other shells in the portfolio: showRewarded(placement)
        if (fn(b, 'showRewarded')) { b.showRewarded(CONFIG.unity.rewarded); return true; }
      } catch (e) { window.__adsRewardCb = null; if (cb) cb(false); return false; }
      window.__adsRewardCb = null;
      if (cb) cb(false);
      return false;
    }
    if (kind === 'interstitial') {
      if (!b) return false;
      lastAdAt = Date.now();
      try {
        if (fn(b, 'showInterstitial')) { b.showInterstitial(CONFIG.admob.interstitial); return true; }
        // our shell: showAd('INTERSTITIAL') -> onGameClosed() -> banner back + one
        // interstitial, paced by the native gap
        if (fn(b, 'showAd')) { b.showAd('INTERSTITIAL'); return true; }
        if (fn(b, 'onGameClose')) { b.onGameClose(); return true; }
      } catch (e) { return false; }
    }
    return false;
  }

  function onRoundEnded(leveledUp) {
    roundsSinceAd++;
    var now = Date.now();
    var due = (CONFIG.interstitialOnLevelUp && leveledUp) ||
      (roundsSinceAd >= CONFIG.interstitialEveryRounds &&
        (now - lastAdAt) / 1000 >= CONFIG.minSecondsBetweenInterstitials);
    if (due) { roundsSinceAd = 0; show('interstitial'); }
  }

  /* True only when a rewarded ad can actually pay out, so the button is never
     drawn over a slot that cannot fill.

     The shell we ship on is Unity + Petal; AdMob is not wired into it at all, so a
     placeholder AdMob id must not veto a working Unity placement. Each network is
     judged on its own, and the shell's own answer wins when it offers one. */
  function hasRewarded() {
    var b = bridge();
    var admobReal = (CONFIG.admob.rewarded || '').indexOf(PLACEHOLDER) === -1;
    var unityReal = !!CONFIG.unity.rewarded && CONFIG.unity.rewarded.toLowerCase().indexOf('test') === -1;
    // the shell knows whether a network is really compiled in; trust it over the
    // config strings, so we never draw a button that cannot pay out
    if (fn(b, 'hasRewardedAd')) {
      try { if (!b.hasRewardedAd()) return false; } catch (e) { return false; }
    }
    var shellCanShow = fn(b, 'showRewardedAd') || fn(b, 'showRewarded');
    if (shellCanShow) return admobReal || unityReal;
    // no native bridge at all: only a real in-page AdMob unit could pay here
    return admobReal;
  }

  // The shell may answer on the standard callback names instead of calling
  // ADS.reward directly. Both land in the same place.
  window.onRewardedAdCompleted = function () { window.ADS.reward(true); };
  window.onRewardedAdFailed = function () { window.ADS.reward(false); };
  // and it may look for the bridge under any of these names, the way the other
  // WebView pages in this portfolio do
  window.celiaBridge = function () {
    return bridge();
  };

  return { CONFIG: CONFIG, show: show, onRoundEnded: onRoundEnded, hasRewarded: hasRewarded,
    bridge: bridge,
    reward: function (ok) { var f = window.__adsRewardCb; window.__adsRewardCb = null; if (f) f(!!ok); } };
})();
