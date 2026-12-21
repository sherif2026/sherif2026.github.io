/* English layer for 8-Ball. Arabic stays exactly as written in index.html; on a
   non-Arabic device the same nodes are swapped from this table. Nothing here
   changes game logic, physics or layout. */
(function () {
  var EN = {
    "أنت": "You",
    "الكمبيوتر": "Computer",
    "لاعب ١": "Player 1",
    "لاعب ٢": "Player 2",
    "أنت ضد الكمبيوتر. أنت تبدأ الضربة الأولى. الطاولة مفتوحة: أول كرة تدخل تحدد مجموعتك — صلب أو مخطط. أنهِ مجموعتك أولاً، ثم الثمانية.":
      "You against the computer, and you break. The table is open: the first ball you pot decides your group — solids or stripes. Clear your group first, then the eight.",
    "ابدأ اللعب": "Start playing",
    "إعادة اللعب": "Play again",
    "رجوع للألعاب": "Back to games",
    "مستوى الخصم": "Opponent level",
    "سهل": "Easy",
    "متوسط": "Medium",
    "صعب": "Hard",
    "اضرب": "Shoot",
    "القوة": "Power",
    "مفتوح": "Open",
    "الهدف: الثمانية": "Target: the eight",
    "الكرات الصلبة ١-٧": "Solids 1-7",
    "الكرات المخططة ٩-١٥": "Stripes 9-15",
    "صلب ١-٧": "Solids 1-7",
    "مخطط ٩-١٥": "Stripes 9-15",
    "دورك": "Your turn",
    "دور الكمبيوتر": "Computer's turn",
    "الكمبيوتر بيفكر…": "The computer is thinking…",
    "دور لاعب ١ — الطاولة مفتوحة": "Player 1 — table open",
    "جارٍ تجهيز الطاولة…": "Setting the table…",
    "اسحب على الطاولة للتصويب · اسحب شريط القوة ثم أفلت": "Drag on the table to aim · drag the power bar and let go",
    "اسحب على الطاولة للتصويب · اسحب شريط القوة وأفلت للضرب": "Drag on the table to aim · drag the power bar and release to shoot",
    "اسحب للتصويب · اسحب شريط القوة وأفلت": "Drag to aim · drag the power bar and release",
    "الكرة في اليد — صوّب واضرب": "Ball in hand — aim and shoot",
    "ضع الكرة البيضاء في مكان مناسب ثم صوّب": "Place the cue ball somewhere useful, then aim",
    "كرة جيدة — تابع": "Good shot — keep going",
    "كرة جيدة للكمبيوتر": "Good shot for the computer",
    "لك": "for you",
    "للكمبيوتر": "for the computer",
    "خطأ —": "Foul —",
    "لم تلمس أي كرة": "you didn't touch a ball",
    "لم تلمس كرتك أولاً": "you didn't hit your own ball first",
    "لمست الثمانية أولاً والطاولة مفتوحة": "you hit the eight first with the table open",
    "الكرة البيضاء في الجيب": "cue ball in the pocket",
    "كرة الخصم دخلت —": "opponent's ball went in —",
    "الثمانية دخلت قبل وقتها": "the eight went in too early",
    "الثمانية دخلت مع خطأ": "the eight went in on a foul",
    "· الكرة في اليد": "· ball in hand",
    "أدخل الثمانية نظيفة": "Pot the eight clean",
    "أدخل الثمانية في دورها": "Pot the eight at the right time",
    "انتهت الجولة": "Frame over",
    "كسبت!": "You win!",
    "خسرت": "You lose",
    "فوز اللاعب ١": "Player 1 wins",
    "بول": "Pool",
    "٨ Pool": "8-Ball",
    "٨ بول — سيليا جيمز": "8-Ball — Celia Games",
    "٨ بول: بلياردو عربي مجاني على المتصفح بجرافيك 3D. لاعبين على نفس الجهاز، فيزياء حقيقية، وأدوات تصويب دقيقة.":
      "8-Ball: free pool with 3D graphics. Two players on the same device, real physics and precise aiming."
  };
  if (((navigator.language || 'ar') + '').toLowerCase().indexOf('ar') === 0) return; // Arabic device: touch nothing

  function swapText(node) {
    var raw = node.nodeValue;
    if (!raw) return;
    var key = raw.trim();
    if (!key) return;
    var hit = EN[key];
    if (!hit) return;
    node.nodeValue = raw.replace(key, hit);
  }
  function walk(root) {
    if (root.nodeType === 3) { swapText(root); return; }
    if (root.nodeType !== 1) return;
    if (/^(SCRIPT|STYLE)$/.test(root.tagName)) return;
    var attrs = ['placeholder', 'title', 'aria-label', 'alt'];
    for (var i = 0; i < attrs.length; i++) {
      var v = root.getAttribute && root.getAttribute(attrs[i]);
      if (v && EN[v.trim()]) root.setAttribute(attrs[i], EN[v.trim()]);
    }
    for (var c = root.firstChild; c; c = c.nextSibling) walk(c);
  }
  function run() {
    walk(document.body);
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  // the HUD rewrites itself every shot, so watch for new text
  var pending = null;
  new MutationObserver(function () {
    if (pending) return;
    pending = setTimeout(function () { pending = null; walk(document.body); }, 60);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
