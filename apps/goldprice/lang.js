/* ============================================================
   Celia Games - language layer (gold price app)
   Arabic devices get the app exactly as it is today.
   Every other device gets the table below, keyed by the Arabic
   string that is already in the markup. A missing key falls back
   to the Arabic, so nothing can ever come out blank.
   ES5 only: these pages run in Chromium 52 WebViews.
   ============================================================ */

/* ---- English table, keyed by the Arabic source string ---- */
/* BEGIN TABLE */
window.CELIA_EN = {
  "الذهب والدولار": "Gold & Dollar",
  "أسعار مصر اليوم": "Egypt prices today",
  "عيار 21": "21K",
  "عيار 24": "24K",
  "عيار 18": "18K",
  "الجنيه الذهب": "Gold pound",
  "بتشتري الجرام بـ": "Buy gram at",
  "بتبيع الجرام بـ": "Sell gram at",
  "ج.م": "EGP",
  "مفيش أسعار محفوظة لحد دلوقتي.": "No saved prices yet.",
  "اتأكد من الاتصال بالنت واضغط تحديث.": "Check your connection and tap Refresh.",
  "حدّث": "Refresh",
  "تحديث": "Refresh",
  "مشاركة": "Share",
  "المصدر:": "Source:",
  "دليلَك · getdaleelak.com": "Daleelak · getdaleelak.com",
  "البنك المركزي المصري": "Central Bank of Egypt",
  "بي تي سي": "BTC",
  "بي تي سي BTC": "BTC",
  "بي تي سي إيجيبت": "BTC Egypt",
  "لو بتشتري دولار": "If you are buying dollars",
  "لو بتبيع دولار": "If you are selling dollars",
  "متوسط أسعار البنوك": "Average bank rates",
  "المتوسط محسوب من أسعار البنوك المرخّصة، والسعر الفعلي بيختلف من بنك لبنك. البنك المركزي هو المرجع.": "The average is calculated from licensed banks; the actual rate differs from bank to bank. The Central Bank is the reference.",
  "الوزن بالجرام": "Weight in grams",
  "العيار": "Karat",
  "سعر الجرام": "Gram price",
  "المصنعية للجرام": "Making charge per gram",
  "بيتحدد من سعر السوق، وتقدر تعدله.": "Set from the market price, and you can change it.",
  "قيمة الذهب": "Gold value",
  "المصنعية": "Making charge",
  "الإجمالي التقديري": "Estimated total",
  "حساب تقديري فقط، والسعر النهائي عند البائع.": "Estimate only. The final price is set by the seller.",
  "عن التطبيق": "About",
  "التطبيق بيعرض سعر جرام الذهب في مصر بعيارات 21 و24 و18 والجنيه الذهب، وسعر الدولار مقابل الجنيه من البنك المركزي وأفضل سعر في البنوك.": "The app shows the price of a gram of gold in Egypt for 21, 24 and 18 karat and the gold pound, plus the dollar against the Egyptian pound from the Central Bank and the best bank rate.",
  "مصدر الأسعار": "Price source",
  "الأسعار من": "Prices from",
  "دليلَك (getdaleelak.com)": "Daleelak (getdaleelak.com)",
  "، وهو بيجمع أسعار التجار والبنوك المرخّصة في مصر. البيانات بتتحدّث عند المصدر كل ساعة تقريبًا، والتطبيق بيقرأها كل ما تفتحه وكل 5 دقايق وهو شغال.": ", which collects prices from licensed dealers and banks in Egypt. The source updates about every hour, and the app reads it when you open it and every 5 minutes while it is running.",
  "إزاي بنقرأ السعرين": "How to read the two rates",
  "بتشتري:": "Buy:",
  "السعر اللي بتدفعه انت لما تشتري الجرام.": "The price you pay when you buy a gram.",
  "بتبيع:": "Sell:",
  "السعر اللي بتقبضه انت لما تبيع الجرام.": "The price you receive when you sell a gram.",
  "الأرقام من جدول البائعين نفسه، ومفيش أي حساب من السعر العالمي، لأن سوق الذهب في مصر ليه فرق سعري خاص بيه.": "The figures come from the sellers' own table. Nothing is worked out from the world price, because the Egyptian gold market has a spread of its own.",
  "التغيّر اليومي": "Daily change",
  "التغيّر محسوب من منتصف نطاق أسعار اليوم عند المصدر مقابل اليوم اللي قبله، وبيظهر جنب كل عيار.": "The change is worked out from the midpoint of today's price range at the source against the day before, and appears next to each karat.",
  "شارة السوق": "Market badge",
  "السوق بيتحسب «مفتوح» لما آخر تحديث من المصدر يكون خلال 90 دقيقة. برة المدة دي بيتحسب «مغلق»، والتطبيق بيعرض وقت آخر تحديث مع كل سعر.": "The market counts as open when the last update from the source was within 90 minutes. Outside that it counts as closed, and the app shows the last update time with each price.",
  "تنبيه": "Notice",
  "الأسعار استرشادية للاستعلام فقط، وليست نصيحة مالية أو استثمارية. أكد السعر مع البائع قبل أي تعامل.": "Prices are indicative only and are not financial or investment advice. Confirm the price with the seller before any transaction.",
  "الإعلانات": "Ads",
  "التطبيق مجاني ومدعوم بإعلانات من Unity Ads و Petal Ads.": "The app is free and supported by ads from Unity Ads and Petal Ads.",
  "الإصدار 1.0.0": "Version 1.0.0",
  "الذهب": "Gold",
  "الدولار": "Dollar",
  "٪": "%",
  "الحاسبة": "Calculator",
  "؟": "?",
  "ص": "AM",
  "م": "PM",
  "أمس ": "Yesterday ",
  "وقت غير معروف": "Unknown time",
  "الآن": "Just now",
  "من ": "",
  " دقيقة": " min ago",
  " ساعة": " hr ago",
  " يوم": " days ago",
  "تغيّر اليوم: —": "Change today: —",
  "بدون تغيير عن أمس": "Unchanged from yesterday ",
  "اليوم ": "Today ",
  "السوق مفتوح": "Market open",
  "السوق مغلق": "Market closed",
  ": مفيش أسعار محفوظة لحد دلوقتي.": ": no saved prices yet.",
  ": مش قادر أوصل للمصدر. اللي معروض محفوظ ": ": can't reach the source. What is shown is saved ",
  ": المصدر نفسه بيقول إن السعر مش محدّث ": ": the source itself says the price is not current ",
  ": الأسعار ": ": prices ",
  "، مش لحظية.": ", not live.",
  "آخر تحديث ": " Last update ",
  "بتشتري": "Buy",
  "بتبيع": "Sell",
  "مفيش أسعار محفوظة، ومش قادر أوصل للمصدر.": "No saved prices, and the source can't be reached.",
  "السعر اتغير ": "The price changed ",
  " عن آخر قراءة كانت معروضة. راجع السعر قبل أي تعامل.": " from the last reading shown. Check the price before any transaction.",
  " بنك": " banks",
  "سعر السوق لـ": "Market price for ",
  " (بتشتري) آخر تحديث ": " (buy) last updated ",
  "، وتقدر تعدله.": ", and you can change it.",
  "اكتب السعر بنفسك، مفيش سعر محفوظ للعيار ده.": "Enter the price yourself; there is no saved price for this karat.",
  " ج.م": " EGP",
  "الذهب: ": "Gold: ",
  "الدولار: ": "Dollar: ",
  "آخر تحديث من المصدر، ": "Last update from the source, ",
  "لسه مفيش تحديث من المصدر.": "No update from the source yet.",
  "الأحد": "Sunday",
  "الاثنين": "Monday",
  "الثلاثاء": "Tuesday",
  "الأربعاء": "Wednesday",
  "الخميس": "Thursday",
  "الجمعة": "Friday",
  "السبت": "Saturday",
  "يناير": "January",
  "فبراير": "February",
  "مارس": "March",
  "أبريل": "April",
  "مايو": "May",
  "يونيو": "June",
  "يوليو": "July",
  "أغسطس": "August",
  "سبتمبر": "September",
  "أكتوبر": "October",
  "نوفمبر": "November",
  "ديسمبر": "December",
  "بتشتري ": "Buy ",
  " · بتبيع ": " · Sell ",
  "لسه مفيش أسعار تتنشر": "No prices published yet",
  "أسعار الذهب — آخر تحديث ": "Gold prices — last update ",
  "غير معروف": "Unknown",
  " (قد تكون غير محدّثة)": " (may be out of date)",
  "الذهب اليوم في مصر": "Gold today in Egypt",
  " · عيار ٢١: شراء ": " · 21K: buy ",
  " / بيع ": " / sell ",
  " · عيار ٢٤: ": " · 24K: ",
  " · عيار ١٨: ": " · 18K: ",
  " · الجنيه الذهب: ": " · Gold pound: ",
  " · الدولار: ": " · Dollar: ",
  " — تطبيق الذهب والدولار": " — the Gold & Dollar app"
};
/* END TABLE */

(function () {
  var table = window.CELIA_EN || {};
  /* Arabic is the default on every device in every locale. A stored choice is
     the only override, and the switch is the only thing that stores one. */
  var stored = null;
  try { stored = localStorage.getItem('celia-lang'); } catch (e) { stored = null; }
  var isAr = (stored === 'en') ? false : true;
  window.CELIA_AR = isAr;

  /* visible switch: store the choice and reload. The English pass rewrites the
     Arabic markup in place, so switching back needs a fresh copy of the page. */
  window.celiaSetLang = function (lang) {
    try { localStorage.setItem('celia-lang', lang); } catch (e) {}
    location.reload();
  };
  (function () {
    function wire() {
      var b = document.getElementById('btnLang');
      if (!b) return;
      b.textContent = isAr ? 'EN' : 'عربي';
      b.setAttribute('aria-label', isAr ? 'English' : 'العربية');
      b.onclick = function () { window.celiaSetLang(isAr ? 'en' : 'ar'); };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
  })();

  var norm = {};
  var rawv = {};
  for (var nk in table) {
    if (table.hasOwnProperty(nk)) {
      var tk = nk.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
      if (!norm.hasOwnProperty(tk)) norm[tk] = String(table[nk]).replace(/^\s+|\s+$/g, '');
      if (!rawv.hasOwnProperty(tk)) rawv[tk] = String(table[nk]);
    }
  }

  function look(s) {
    if (!s) return null;
    if (table.hasOwnProperty(s)) return table[s];
    var k = s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return norm.hasOwnProperty(k) ? norm[k] : null;
  }

  window.celiaT = function (s, fallback) {
    if (isAr || !s) return s;
    var h = look(s);
    if (h !== null) return h;
    return fallback === undefined ? s : fallback;
  };

  var empty = true;
  for (var ek in table) { if (table.hasOwnProperty(ek)) { empty = false; break; } }
  if (empty) return;
  if (isAr) return;

  var root = document.documentElement;
  root.setAttribute('lang', 'en');
  root.setAttribute('dir', 'ltr');

  /* two gaps in the page are written for RTL only; in LTR they close up */
  var fix = document.createElement('style');
  fix.textContent = '.upd{margin-left:6px}.badge > * + *{margin-right:0;margin-left:5px}';
  (document.head || root).appendChild(fix);

  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'value'];
  var AR = /[\u0600-\u06FF]/;
  var DIG = /[\u0660-\u0669]/g;
  function latin(v) {
    return v.replace(DIG, function (d) { return String(d.charCodeAt(0) - 0x0660); });
  }

  /* keys longest-first, so a longer phrase wins over a word inside it */
  var keys = [];
  for (var kk in norm) { if (norm.hasOwnProperty(kk)) keys.push(kk); }
  keys.sort(function (a, b) { return b.length - a.length; });

  /* one text node can hold a phrase glued to a number ("last update 2:57 PM"),
     so exact lookup is tried first and then each known fragment inside it */
  function segment(v) {
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (v.indexOf(k) !== -1) {
        while (v.indexOf(k) !== -1) v = v.split(k).join(rawv[k]);
      }
    }
    return v;
  }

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
        } else {
          var seg = segment(v);
          if (DIG.test(seg)) seg = latin(seg);
          if (seg !== v) node.nodeValue = seg;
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  window.addEventListener('load', run);
  setTimeout(run, 600);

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
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
  }
})();
