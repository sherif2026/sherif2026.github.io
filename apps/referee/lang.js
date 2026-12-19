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
  "سياسة الخصوصية": "Privacy policy",
  "الحكم — سيليا جيمز": "Referee Call — Celia Games",
  "الحكم: لعبة عربية مجانية على المتصفح. أنت الحكم داخل الملعب. عجلة قرار، أربع حالات، واكسب الجمهور.": "Referee Call: a free game in your browser. You are the referee on the pitch. A decision wheel, four incidents, and win the crowd over.",
  "الأول": "First",
  "الثاني": "Second",
  "النقاط": "Score",
  "قرارك": "Your call",
  "الحكم": "Referee Call",
  "اختر الفريقين، ثم أربع حالات": "Pick the two teams, then four incidents",
  "أنت الحكم: عجلة القرار والبطاقة بيدك": "You are the referee: the decision wheel and the cards are in your hands",
  "اسم الفريق الأول": "First team name",
  "اسم الفريق الثاني": "Second team name",
  "ابدأ المباراة": "Start match",
  "حزمة سيناريوهات إضافية (اختياري)": "Extra scenarios pack (optional)",
  "الحزمة الإضافية تُفتح بمشاهدة إعلان، باختيارك. اللعبة تعمل بدون إنترنت، والإعلانات وحدها تحتاج اتصالاً.": "The extra pack unlocks by watching an ad, at your choice. The game works offline; only the ads need a connection.",
  "استمرار": "Play on",
  "خطأ": "Foul",
  "بينالتي": "Penalty",
  "أصفر": "Yellow",
  "أحمر": "Red",
  "انتهت المباراة": "Match over",
  "من جديد": "Again",
  "جاري التحميل...": "Loading...",
  "تعذر التشغيل": "Couldn't start",
  "تعذر تحميل اللعبة على هذا المتصفح": "Couldn't load the game in this browser",
  "هذا المتصفح لا يشغّل WebGL. جرّب متصفحًا آخر.": "This browser can't run WebGL. Try another browser.",
  "التحام عادي على الكرة": "Fair challenge on the ball",
  "تدخل قوي بقدم مرفوعة": "Strong tackle with a raised foot",
  "لمسة يد داخل المنطقة": "Handball inside the box",
  "لمسة يد خارج المنطقة": "Handball outside the box",
  "سقوط بلا لمس": "Dive with no contact",
  "تدخل عنيف من الخلف": "Violent tackle from behind",
  "شد القميص داخل المنطقة": "Shirt pull inside the box",
  "عرقلة على حافة المنطقة": "Trip on the edge of the box",
  "دفع بيد مرفوعة": "Push with a raised hand",
  "التحام كتف بكتف": "Shoulder-to-shoulder challenge",
  "تسلل واضح": "Clear offside",
  "اعتراض على القرار": "Dissent at the decision",
  "خطأ من الحارس داخل المنطقة": "Foul by the keeper inside the box",
  "دفع في الحائط": "Push in the wall",
  "فوضى داخل المنطقة": "Scramble inside the box",
  "تدخل من الخلف على الكاحل": "Tackle from behind on the ankle",
  "تدخل بمرفق في وجه المنافس": "Elbow in the opponent's face",
  "إمساك الخصم من قميصه خارج المنطقة": "Holding the opponent's shirt outside the box",
  "دفع الحارس للمهاجم قبل الكرة": "Keeper pushes the striker before the ball",
  "احتجاج عنيف على قرار الحكم": "Violent protest at the referee's decision",
  "تسلل بعد ارتداد الكرة من العارضة": "Offside after the ball rebounds off the bar",
  "عرقلة آخر مدافع أمام المرمى": "Last defender fouled in front of goal",
  "الحزمة الإضافية مفتوحة ✓": "Extra pack unlocked ✓",
  "قرار صح": "Good call",
  "مقبول": "Accepted",
  "قرار خطأ: ": "Wrong call: ",
  "حكم ممتاز": "Top referee",
  "قرارات جيدة": "Good calls",
  "تحتاج تركيز": "Needs focus",
  "المباراة صعبة": "Tough match",
  "تعذر تشغيل الرسوميات على هذا الجهاز": "Couldn't start graphics on this device"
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
  window.celiaT = function (s) {
    if (isAr || !s) return s;
    var h = look(s);
    return h === null ? s : h;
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
      mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})();
