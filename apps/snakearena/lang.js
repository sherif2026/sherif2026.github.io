/* ============================================================
   Celia Games - language layer for تحدي الثعبان / Snake Arena
   Arabic is the source of truth: every key below is written in
   Arabic first and translated after. Arabic devices start in
   Arabic; every other device starts in English. The in-app
   toggle overrides the device for both directions and persists.
   ES5 only: these pages run in Chromium 52 WebViews.
   ============================================================ */

window.CELIA_STRINGS = {
  "app.title":        ["تحدي الثعبان", "Snake Arena"],
  "app.tagline":      ["كل الأكل، اكبر، واقطع طريق اللي قدامك", "Eat, grow, and cut off anyone in your way"],

  "menu.play":        ["العب", "Play"],
  "menu.best":        ["أفضل نتيجة", "Best"],
  "menu.coins":       ["عملاتك", "Coins"],
  "menu.howto":       ["اسحب إصبعك في أي مكان والثعبان يلف ناحيته. الأكل يطوّلك، وطولك سلاح: أي رأس يلمس جسمك يموت.", "Drag your finger anywhere and the snake turns that way. Food makes you longer, and length is a weapon: any head that touches your body dies."],
  "menu.privacy":     ["سياسة الخصوصية", "Privacy policy"],
  "menu.sound":       ["الصوت", "Sound"],
  "menu.lang":        ["English", "العربية"],
  "menu.magnet":      ["المغناطيس", "Magnet"],
  "menu.magnetHint":  ["يجذب الأكل القريب منك", "Pulls nearby food toward you"],
  "menu.buy":         ["ترقية", "Upgrade"],
  "menu.maxed":       ["أقصى مستوى", "Maxed"],
  "menu.notEnough":   ["مش كفاية", "Not enough"],

  "hud.score":        ["النقاط", "Score"],
  "hud.kills":        ["قتلات", "Kills"],
  "hud.rank":         ["الترتيب", "Rank"],
  "hud.of":           ["من", "of"],

  "over.title":       ["انتهت الجولة", "Run over"],
  "over.score":       ["النقاط", "Score"],
  "over.kills":       ["قتلات", "Kills"],
  "over.rank":        ["الترتيب", "Rank"],
  "over.coins":       ["عملات الجولة", "Coins this run"],
  "over.revive":      ["شاهد إعلان وارجع من مكانك", "Watch an ad and carry on"],
  "over.x4":          ["شاهد إعلان واضرب العملات ×4", "Watch an ad and multiply coins ×4"],
  "over.x4done":      ["العملات ×4", "Coins ×4"],
  "over.share":       ["شارك نتيجتك", "Share your score"],
  "over.again":       ["من جديد", "Play again"],
  "over.home":        ["الرئيسية", "Home"],
  "over.newBest":     ["أفضل نتيجة جديدة!", "New best!"],

  "ad.loading":       ["جاري تحميل الإعلان…", "Loading ad…"],
  "ad.none":          ["مفيش إعلان دلوقتي", "No ad right now"],

  "menu.stages":      ["المراحل", "Stages"],
  "stages.title":     ["المراحل", "Stages"],
  "stages.locked":    ["مقفولة", "Locked"],
  "stages.back":      ["رجوع", "Back"],
  "stages.hint":      ["كل مرحلة ليها هدف واحد. خلّصه تفتح اللي بعده، والنجوم على قد ما خلصته نضيف.", "Each stage has one objective. Clear it to unlock the next, and the stars show how cleanly you did it."],
  "obj.length":       ["اوصل طولك لـ {n}", "Reach length {n}"],
  "obj.kills":        ["اعمل {n} قتلات", "Land {n} kills"],
  "obj.kills1":       ["اعمل قتلة واحدة", "Land 1 kill"],
  "obj.time":         ["اعش {n} ثانية", "Survive {n} seconds"],
  "obj.top3":         ["خلّص في أول 3", "Finish in the top 3"],
  "over.win":         ["تم!", "Stage clear"],
  "over.lose":        ["ما وصلتش", "Not yet"],
  "over.next":        ["المرحلة الجاية", "Next stage"],
  "over.retry":       ["حاول تاني", "Try again"],
  "kill.pop":         ["قطعتها!", "Cut!"],
  "kill.self":        ["خبطت في نفسك", "You hit a body"],
  "share.text":       ["تحدي الثعبان: {score} نقطة و{rank} في الترتيب. تقدر تكسرها؟", "Snake Arena: {score} points and rank {rank}. Can you beat that?"],
  "share.suffix":     [" — سيليا جيمز", " — Celia Games"]
};

(function () {
  var LANG_KEY = 'celiaSnake.lang';
  var deviceAr = /^ar/i.test(navigator.language || navigator.userLanguage || '');
  var stored = null;
  try { stored = window.localStorage.getItem(LANG_KEY); } catch (e) {}
  var lang = (stored === 'ar' || stored === 'en') ? stored : (deviceAr ? 'ar' : 'en');

  window.celiaLang = function () { return lang; };

  window.celiaT = function (key) {
    var row = window.CELIA_STRINGS[key];
    if (!row) return key;
    return lang === 'ar' ? row[0] : row[1];
  };

  /* {token} replacement without touching the rest of the string */
  window.celiaF = function (key, vars) {
    var s = window.celiaT(key);
    if (!vars) return s;
    for (var k in vars) {
      if (vars.hasOwnProperty(k)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
    }
    return s;
  };

  window.celiaSetLang = function (next) {
    lang = next === 'ar' ? 'ar' : 'en';
    try { window.localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    window.celiaApplyLang();
  };

  /* Elements carry data-i18n="key" and get the string for the current
     language. data-i18n-title sets the title attribute instead. */
  window.celiaApplyLang = function () {
    var root = document.documentElement;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].textContent = window.celiaT(nodes[i].getAttribute('data-i18n'));
    }
    var titled = document.querySelectorAll('[data-i18n-title]');
    for (var j = 0; j < titled.length; j++) {
      titled[j].setAttribute('title', window.celiaT(titled[j].getAttribute('data-i18n-title')));
    }
    var ph = document.querySelectorAll('[data-i18n-ph]');
    for (var k = 0; k < ph.length; k++) {
      ph[k].setAttribute('placeholder', window.celiaT(ph[k].getAttribute('data-i18n-ph')));
    }
    document.title = window.celiaT('app.title');
    if (window.celiaOnLangChange) { try { window.celiaOnLangChange(); } catch (e) {} }
  };

  /* the page's own script runs after this file and calls applyLang itself */
})();
