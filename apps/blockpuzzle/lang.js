/* ============================================================
   Celia Games - Block Puzzle: the language layer.
   Arabic is the app. English is a switch, remembered between runs.
   Every Arabic string on the page is translated by looking it up in
   the table below; a string with no entry stays Arabic, so nothing
   can ever come out blank.
   ============================================================ */
(function () {
  'use strict';

  var EN = {
    'سياسة الخصوصية': 'Privacy policy',
    'بلوك بازل — سيليا جيمز': 'Block Puzzle — Celia Games',
    'بلوك بازل: لعبة ألغاز عربية مجانية. ثمانية في ثمانية، ثلاث قطع، املأ صفًا أو عمودًا فتمسحه، وتحدَّ نفسك كل يوم.':
      'Block Puzzle: a free Arabic puzzle game. Eight by eight, three pieces, fill the rows to clear them, and beat your own score every day.',
    'بلوك ': 'Block ',
    'بلوك': 'Block',
    'بازل': 'Puzzle',
    'سيليا جيمز': 'Celia Games',
    'ثمانية في ثمانية. ثلاث قطع. املأ صفًا أو عمودًا فيُمسح.': 'Eight by eight. Three pieces. Fill a row or a column and it clears.',
    'ثمانية في ثمانية. ثلاث قطع. املأ الصفوف فتُمسح.': 'Eight by eight. Three pieces. Fill a row or a column and it clears.',
    'اللعبة تنتهي حين لا تتسع قطعة واحدة.': 'The run ends when no piece fits.',
    'المراحل': 'Stages',
    'عشر مراحل، نجوم على كل واحدة': 'Ten stages, stars on each one',
    'تحدي اليوم': "Today's challenge",
    'نفس اللوحة للجميع، كل يوم': 'The same board for everyone, every day',
    'بلا نهاية': 'Endless',
    'العب حتى تضيق اللوحة': 'Play until the board fills',
    'الصوت': 'Sound',
    'الاهتزاز': 'Haptics',
    'الألوان': 'Colours',
    'النقاط': 'Score',
    'إيقاف': 'Paused',
    'رجوع': 'Back',
    'متابعة': 'Resume',
    'من جديد': 'Again',
    'شارك النتيجة': 'Share score',
    'القائمة': 'Menu',
    'المرحلة مكتملة': 'Stage complete',
    'المرحلة التالية': 'Next stage',
    'أعدها': 'Replay',
    'أعد المرحلة': 'Retry stage',
    'كل المراحل تمت': 'All stages done',
    'انتهت الجولة': 'Run over',
    'انتهت المحاولة': 'Attempt over',
    'انتهى تحدي اليوم': "Today's challenge is over",
    'نقاط اليوم': "Today's score",
    'أفضل نتيجة': 'Best',
    'أفضل نتيجة يومية': 'Best daily score',
    'النجوم': 'Stars',
    'مفتوحة': 'Unlocked',
    'النجوم': 'Stars',
    'لا نتيجة بعد. اللوحة تنتظر.': 'No score yet. The board is waiting.',
    'نتيجتك اليوم': "Today's score",
    'الهدف': 'Target',
    'الصفوف': 'Lines',
    'المعلّم': 'Marked tiles',
    'باقي': 'left',
    'القطع': 'Pieces',
    'أفضل': 'Best',
    'اجمع': 'Score',
    'امسح': 'Clear',
    'صفوف': 'lines',
    'امسح كل المعلّم': 'Clear every marked tile',
    'لم تتسع قطعة. أعد المحاولة.': 'No piece fits. Try again.',
    'نفدت القطع قبل الهدف.': 'The pieces ran out before the target.',
    'تعود اللوحة غدًا، نفسها للجميع.': 'The board returns tomorrow, the same for everyone.',
    'لا قطعة تتسع. جولة جديدة؟': 'Nothing fits. New run?',
    'شاهد إعلان وخذ قطعة إضافية': 'Watch an ad for one more piece',
    'جاري تحميل الإعلان…': 'Loading the ad…',
    'فتحت ألوان': 'Colours unlocked',
    'نقطة': 'points',
    'المرحلة': 'Stage',
    'حمّل بلوك بازل والعب': 'Get Block Puzzle and play',
    'لعبت بلوك بازل وسجلت': 'I played Block Puzzle and scored',
    'جرّبها أنت أيضًا.': 'Try it yourself.',
    'بطاقة النتيجة جاهزة. شاركها على واتساب من الزر أدناه.': 'Your score card is ready. Send it on WhatsApp with the button below.',
    'إرسال': 'Send',
    'إغلاق': 'Close',
    'أكمل مرحلة لتفتح التالية. النجوم على القطع المتبقية.': 'Finish a stage to unlock the next. Stars come from the pieces you have left.',
    'بنفسجي': 'Violet',
    'ليل': 'Night',
    'رملي': 'Sand',
    'زمردي': 'Jade',
    'ثنائي': 'Double',
    'ثلاثي': 'Triple',
    'رباعي': 'Quad'
  };

  var KEY = 'celia_block_lang';
  var lang = 'ar';
  try { var _s = localStorage.getItem(KEY); lang = _s === 'en' ? 'en' : (_s === 'ar' ? 'ar' : (/^en/i.test((navigator && (navigator.language || navigator.userLanguage)) || 'ar') ? 'en' : 'ar')); } catch (e) { lang = /^en/i.test((navigator && (navigator.language || '')) || 'ar') ? 'en' : 'ar'; }

  function look(s) {
    if (!s) return null;
    if (EN.hasOwnProperty(s)) return EN[s];
    var k = s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return EN.hasOwnProperty(k) ? EN[k] : null;
  }

  window.getLang = function () { return lang; };
  window.L = function (ar) {
    if (lang !== 'en') return ar;
    var hit = look(ar);
    return hit === null ? ar : hit;
  };

  var AR = /[\u0600-\u06FF]/;
  var ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];

  function walkText(node) {
    var v = node.nodeValue;
    if (!v) return;
    if (lang === 'en') {
      if (!AR.test(v)) return;
      node.__ar = v;
      var hit = look(v.replace(/^\s+|\s+$/g, ''));
      if (hit === null) return;
      var lead = /^\s*/.exec(v)[0], trail = /\s*$/.exec(v)[0];
      node.nodeValue = lead + hit + trail;
    } else if (node.__ar) {
      node.nodeValue = node.__ar;
    }
  }

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) { walkText(node); return; }
    if (node.nodeType !== 1) return;
    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = node.getAttribute(ATTRS[i]);
      if (!a) continue;
      if (lang === 'en') {
        if (!AR.test(a)) continue;
        if (!node['__ar_' + ATTRS[i]]) node['__ar_' + ATTRS[i]] = a;
        var hit = look(a);
        if (hit !== null) node.setAttribute(ATTRS[i], hit);
      } else if (node['__ar_' + ATTRS[i]]) {
        node.setAttribute(ATTRS[i], node['__ar_' + ATTRS[i]]);
      }
    }
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }

  function applyRoot() {
    var root = document.documentElement;
    root.setAttribute('lang', lang === 'en' ? 'en' : 'ar');
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    var t = look(document.title || '');
    if (lang === 'en' && t !== null) document.title = t;
    var md = document.querySelector('meta[name="description"]');
    if (md) {
      var mc = md.getAttribute('content') || '';
      if (lang === 'en') {
        if (!md.__ar) md.__ar = mc;
        var mh = look(mc);
        if (mh !== null) md.setAttribute('content', mh);
      } else if (md.__ar) {
        md.setAttribute('content', md.__ar);
      }
    }
  }

  function run() {
    applyRoot();
    walk(document.body);
  }

  window.setLang = function (to) {
    lang = to === 'en' ? 'en' : 'ar';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    run();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  if (window.MutationObserver) {
    var mo = new MutationObserver(function (muts) {
      if (lang !== 'en') return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        }
      }
    });
    var start = function () {
      mo.observe(document.body, { childList: true, subtree: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})();
