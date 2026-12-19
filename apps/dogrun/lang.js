/* ============================================================
   Celia Games - language layer
   Arabic devices get the app exactly as it is today.
   Every other device gets the table below, keyed by the Arabic
   string that is already in the markup. A missing key falls back
   to the Arabic, so nothing can ever come out blank.
   ES5 only: these pages run in Chromium 52 WebViews.
   ============================================================ */

/* ---- English table, keyed by the Arabic source string ---- */
/* BEGIN TABLE */
window.CELIA_EN = {
  "شارك نتيجتك": "Share your score",
  "سياسة الخصوصية": "Privacy policy",
  "جري الكلب — سيليا جيمز": "Dog Run — Celia Games",
  "جري الكلب: لعبة عربية مجانية على المتصفح. ثلاثة مسارات، اقفز فوق الحواجز، انزل تحت العوائق، واجمع العظام.": "Dog Run: a free game in your browser. Three lanes, jump the barriers, slide under the obstacles, and collect the bones.",
  "النقاط": "Score",
  "الصوت": "Sound",
  "جري الكلب": "Dog Run",
  "ثلاثة مسارات لا تنتهي": "Three endless lanes",
  "اقفز الحواجز، انزلق تحت العوائق، والتقط العظام": "Jump the barriers, slide under the obstacles, pick up the bones.",
  "العب": "Play",
  "حواجز: اقفز": "Barriers: jump",
  "عوائق: انزل": "Obstacles: slide",
  "صناديق: تفادَ": "Crates: dodge",
  "عظام: اجمع": "Bones: collect",
  "الجوال: اسحب": "Phone: swipe",
  "الكمبيوتر": "Desktop",
  "انتهت الجولة": "Run ended",
  "شاهد إعلانًا واحصل على محاولة أخيرة": "Watch an ad for one last try",
  "من جديد": "Again",
  "الصوت مكتوم": "Sound off",
  "الصوت يعمل": "Sound on",
  "ليل المدينة": "City night",
  "طريق الصحراء": "Desert road",
  "ممر الغابة": "Forest path",
  "الطريق السريع": "Highway",
  "أفضل نتيجة: ": "Best score: ",
  "جاري تحميل الإعلان…": "Loading ad…"
};
/* END TABLE */

(function () {
  var table = window.CELIA_EN || {};
  var isAr = /^ar/i.test(navigator.language || navigator.userLanguage || '');
  window.CELIA_AR = isAr;

  /* raw keys carry the spaces the concatenation code needs; the DOM
     needs the trimmed form, so build a normalised map as well */
  var norm = {};
  for (var nk in table) {
    if (table.hasOwnProperty(nk)) {
      var tk = nk.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
      if (!norm.hasOwnProperty(tk)) norm[tk] = String(table[nk]).replace(/^\s+|\s+$/g, '');
    }
  }

  function look(s) {
    if (!s) return null;
    if (table.hasOwnProperty(s)) return table[s];
    var k = s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return norm.hasOwnProperty(k) ? norm[k] : null;
  }

  /* for strings that never touch the DOM: canvas text, alerts, titles */
  window.celiaT = function (s, fallback) {
    if (isAr || !s) return s;
    var h = look(s);
    if (h !== null) return h;
    return fallback === undefined ? s : fallback;
  };

  /* An empty table leaves the app exactly as it is. */
  var empty = true;
  for (var ek in table) { if (table.hasOwnProperty(ek)) { empty = false; break; } }
  if (empty) return;
  if (isAr) return;

  var root = document.documentElement;
  root.setAttribute('lang', 'en');
  root.setAttribute('dir', 'ltr');

  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'value'];
  var AR = /[\u0600-\u06FF]/;

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var v = node.nodeValue;
      if (v && AR.test(v)) {
        var hit = look(v);
        if (hit !== null) {
          var lead = /^\s*/.exec(v)[0];
          var trail = /\s*$/.exec(v)[0];
          node.nodeValue = lead + hit + trail;
        }
      }
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = node.getAttribute(ATTRS[i]);
      if (a && AR.test(a)) {
        var h = look(a);
        if (h !== null) node.setAttribute(ATTRS[i], h);
      }
    }
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }

  function run() {
    walk(document.body);
    var t = look(document.title || '');
    if (t !== null) document.title = t;
    var md = document.querySelector('meta[name="description"]');
    if (md) {
      var mc = md.getAttribute('content') || '';
      var mh = look(mc);
      if (mh !== null) md.setAttribute('content', mh);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  /* <title> is not a body text node, so it needs its own pass, and the app
     script can set it after us: apply again on load and once more shortly after */
  function titlePass() {
    var t = look(document.title || '');
    if (t !== null) document.title = t;
  }
  window.addEventListener('load', titlePass);
  setTimeout(titlePass, 600);

  if (window.MutationObserver) {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        } else if (m.type === 'characterData') {
          walk(m.target);
        }
      }
    });
    var start = function () {
      mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})();
