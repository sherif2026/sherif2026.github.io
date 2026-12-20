/* Pearl Bay - HUD, panels, input and the main loop. */
(function () {
  'use strict';
  var G = window.G, ART = window.ART, SC = window.SCENE;
  var W = G.W, H = G.H;
  // NSAr is the bundled Noto Sans Arabic: the device fonts render the hamza as a
  // detached mark, and the app's own name cannot depend on which font a phone has
  var FONT = '"NSAr","Noto Sans Arabic","Noto Kufi Arabic",system-ui,"Segoe UI",sans-serif';

  var TXT = {
    ar: {
      play: 'ارمي الصنارة', pull: 'اسحب', depth: 'العمق', hold: 'السعة', winch: 'السرعة',
      cards: 'البطاقات', pearls: 'اللآلئ', goal: 'النفايات', score: 'النتيجة', cont: 'متابعة',
      best: 'أفضل رمية', earned: 'كسبت', items: 'قطعة', newLevel: 'منطقة جديدة!', full: 'مليان',
      title: 'خليج اللؤلؤ', sub: 'نظّف البحر... علبة علبة', start: 'ابدأ', resume: 'كمّل',
      skip: 'تخطي', next: 'التالي', needCoins: 'محتاج عملات', maxed: 'أقصى ترقية',
      hint: 'اضغط عشان تنزل، سيب عشان تبطّأ', locked: 'مقفولة', unlocked: 'بطاقة جديدة', sound: 'الصوت',
      restart: 'من الأول', close: 'إغلاق', total: 'المجموع', level: 'المستوى', shop: 'ترقيات'
    },
    en: {
      play: 'THROW', pull: 'PULL', depth: 'DEPTH', hold: 'HOLD', winch: 'SPEED',
      cards: 'CARDS', pearls: 'PEARLS', goal: 'TRASH', score: 'SCORE', cont: 'CONTINUE',
      best: 'BEST THROW', earned: 'EARNED', items: 'items', newLevel: 'NEW AREA!', full: 'FULL',
      title: 'PEARL BAY', sub: 'Clean the sea, one can at a time', start: 'START', resume: 'CONTINUE',
      skip: 'SKIP', next: 'NEXT', needCoins: 'Need coins', maxed: 'Maxed',
      hint: 'hold to dive, release to slow', locked: 'LOCKED', unlocked: 'NEW CARD', sound: 'SOUND',
      restart: 'Reset', close: 'CLOSE', total: 'TOTAL', level: 'LEVEL', shop: 'UPGRADES'
    }
  };
  function T(k) { return (TXT[G.lang] && TXT[G.lang][k]) || TXT.en[k] || k; }
  // Arabic counts: 3 to 10 take the plural, everything else the singular
  function itemWord(n) {
    if (G.lang === 'ar') return (n >= 3 && n <= 10) ? 'قطع' : 'قطعة';
    return n === 1 ? 'item' : 'items';
  }

  var CARDS = [
    { ar: 'البجع فلفل', en: 'Felefl the Pelican', kind: 'pelican' },
    { ar: 'سمكة الببغاء', en: 'Parrot Fish', kind: 'fish', c1: '#3fc7a8', c2: '#ffe28a' },
    { ar: 'السلحفاة أم رقبة', en: 'Green Turtle', kind: 'turtle' },
    { ar: 'الأخطبوط شكشوك', en: 'Shakshouk the Octopus', kind: 'octopus' },
    { ar: 'حصان البحر', en: 'Seahorse', kind: 'seahorse' },
    { ar: 'نجمة البحر', en: 'Starfish', kind: 'star' },
    { ar: 'قنديل النور', en: 'Glow Jelly', kind: 'jelly' },
    { ar: 'السلطعون عصام', en: 'Essam the Crab', kind: 'crab' },
    { ar: 'دولفين الخليج', en: 'Bay Dolphin', kind: 'dolphin' },
    { ar: 'الشعبة المرجانية', en: 'Coral Branch', kind: 'coral' },
    { ar: 'سمكة المهرج', en: 'Clown Fish', kind: 'fish', c1: '#f2733f', c2: '#fff3e0' },
    { ar: 'الحوت الأزرق', en: 'Blue Whale', kind: 'whale' }
  ];
  var CARD_THRESHOLDS = [0, 10, 30, 60, 100, 160, 240, 340, 460, 600, 760, 950];

  var UI = {
    buttons: [], hit: [], toastY: 0, storyPanel: 0, cardsScroll: 0
  };
  UI.FONT = FONT;
  window.UI = UI;

  /* ---------------- primitives ---------------- */
  // Arabic joins are thin: a thick strokeText eats the connectors and the word
  // collapses into a blob. So contrast comes from a hard drop shadow, which
  // leaves the shaping untouched.
  function txt(ctx, s, x, y, size, color, align, weight, noShadow) {
    ctx.save();
    ctx.font = (weight || 'bold') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    if (!noShadow) {
      ctx.fillStyle = 'rgba(10,24,38,0.55)';
      ctx.fillText(s, x, y + Math.max(2, size * 0.075));
    }
    ctx.fillStyle = color || '#fff';
    ctx.fillText(s, x, y);
    ctx.restore();
  }
  function mixc(a, b, t) {
    function px(h, i) { return parseInt(h.substr(i, 2), 16); }
    var r = Math.round(px(a, 1) + (px(b, 1) - px(a, 1)) * t);
    var g = Math.round(px(a, 3) + (px(b, 3) - px(a, 3)) * t);
    var bl = Math.round(px(a, 5) + (px(b, 5) - px(a, 5)) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function rrect(ctx, x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  // HUD chrome in the same language as the art: three tones, a lit top edge,
  // a dark inner base, one outline weight, and a contact shadow where it sits.
  function panel(ctx, x, y, w, h, r, fill, border) {
    var rad = r == null ? 26 : r;
    ctx.save();
    if (border !== false) {
      for (var sh = 3; sh >= 1; sh--) {
        ctx.globalAlpha = 0.07 + sh * 0.028;
        rrect(ctx, x - sh * 0.5, y + sh * 2.4, w + sh, h + sh * 1.4, rad + sh * 0.5);
        ctx.fillStyle = '#03101a';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    rrect(ctx, x, y, w, h, rad);
    ctx.fillStyle = fill || 'rgba(9,32,48,0.86)';
    ctx.fill();
    if (border !== false) {
      ctx.save();
      rrect(ctx, x, y, w, h, rad);
      ctx.clip();
      var tg = ctx.createLinearGradient(0, y, 0, y + h);
      tg.addColorStop(0, 'rgba(255,255,255,0.22)');
      tg.addColorStop(0.18, 'rgba(255,255,255,0.08)');
      tg.addColorStop(0.52, 'rgba(255,255,255,0)');
      tg.addColorStop(1, 'rgba(2,10,18,0.34)');
      ctx.fillStyle = tg;
      ctx.fillRect(x, y, w, h);
      // lit top edge
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + rad * 0.9, y + 1.8);
      ctx.lineTo(x + w - rad * 0.9, y + 1.8);
      ctx.stroke();
      // dark inner base
      ctx.strokeStyle = 'rgba(2,10,18,0.30)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + rad * 0.9, y + h - 2);
      ctx.lineTo(x + w - rad * 0.9, y + h - 2);
      ctx.stroke();
      ctx.restore();
      rrect(ctx, x, y, w, h, rad);
      ctx.lineWidth = 3.2; ctx.strokeStyle = '#0b2130'; ctx.stroke();
    }
    ctx.restore();
  }
  function button(ctx, id, x, y, w, h, label, opts) {
    opts = opts || {};
    var pressed = opts.pressed;
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    var top = opts.color || '#57c84a';
    var bot = opts.color2 || '#2f9a34';
    g.addColorStop(0, top); g.addColorStop(1, bot);
    panel(ctx, x, y, w, h, h / 2, g);
    // gloss: a soft sheen clipped to the pill, so it can never leave the button edge
    ctx.save();
    ctx.beginPath();
    var pr = h / 2;
    ctx.moveTo(x + pr, y);
    ctx.arcTo(x + w, y, x + w, y + h, pr);
    ctx.arcTo(x + w, y + h, x, y + h, pr);
    ctx.arcTo(x, y + h, x, y, pr);
    ctx.arcTo(x, y, x + w, y, pr);
    ctx.closePath();
    ctx.clip();
    var gl = ctx.createLinearGradient(0, y + 2, 0, y + h * 0.66);
    gl.addColorStop(0, 'rgba(255,255,255,0.30)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(x, y, w, h * 0.66);
    ctx.restore();
    // lit top edge, same as the panels
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + pr, y);
    ctx.arcTo(x + w, y, x + w, y + h, pr);
    ctx.arcTo(x + w, y + h, x, y + h, pr);
    ctx.arcTo(x, y + h, x, y, pr);
    ctx.arcTo(x, y, x + w, y, pr);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.40)';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + pr * 0.8, y + 1.8); ctx.lineTo(x + w - pr * 0.8, y + 1.8); ctx.stroke();
    ctx.strokeStyle = 'rgba(2,10,18,0.28)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(x + pr * 0.8, y + h - 2.2); ctx.lineTo(x + w - pr * 0.8, y + h - 2.2); ctx.stroke();
    ctx.restore();
    txt(ctx, label, x + w / 2, y + h / 2 + 2, opts.size || Math.round(h * 0.4), '#ffffff');
    UI.buttons.push({ id: id, x: x, y: y, w: w, h: h, data: opts.data });
  }
  // shrink the label only as far as that one name needs
  function fitSize(ctx, text, maxW, size) {
    var s = size;
    ctx.save();
    ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    while (s > 12) {
      ctx.font = 'bold ' + s + 'px ' + FONT;
      if (ctx.measureText(text).width <= maxW) break;
      s -= 1;
    }
    ctx.restore();
    return s;
  }
  function coin(ctx, x, y, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28);
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffe9a3'); g.addColorStop(0.6, '#f7c53c'); g.addColorStop(1, '#d99a1c');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#8a5f10'; ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r - 1.6, 0, 6.28); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y + 1.4, r - 2.4, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,74,8,0.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 1.4, r - 2.4, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#b8820f';
    ctx.font = 'bold ' + Math.round(r * 1.1) + 'px ' + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', x, y + 1);
    ctx.restore();
  }
  function binIcon(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    var bg2 = ctx.createLinearGradient(-14, 0, 14, 0);
    bg2.addColorStop(0, '#8ce8a6'); bg2.addColorStop(0.42, '#45c874'); bg2.addColorStop(1, '#237a41');
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, -14); ctx.lineTo(11, 16); ctx.lineTo(-11, 16); ctx.closePath();
    ctx.fillStyle = bg2; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(-10, -14, 4, 30);
    ctx.fillStyle = 'rgba(2,10,18,0.22)';
    ctx.fillRect(7, -14, 8, 30);
    ctx.restore();
    ctx.strokeStyle = '#0d2233'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    var lg = ctx.createLinearGradient(0, -19, 0, -13);
    lg.addColorStop(0, '#a8f0bd'); lg.addColorStop(1, '#37a862');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.rect(-16, -19, 32, 6); ctx.fill();
    ctx.strokeStyle = '#0d2233'; ctx.lineWidth = 2.4; ctx.strokeRect(-16, -19, 32, 6);
    ctx.strokeStyle = 'rgba(2,10,18,0.55)'; ctx.lineWidth = 2;
    for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 7, -8); ctx.lineTo(i * 7, 10); ctx.stroke(); }
    ctx.restore();
  }
  function cardIcon(ctx, x, y, s, locked) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.12);
    panel(ctx, -22, -28, 44, 56, 8, locked ? '#5b6b78' : '#f6efe0');
    ctx.strokeStyle = locked ? '#33424d' : '#c9a24a';
    ctx.lineWidth = 3; ctx.strokeRect(-15, -19, 30, 30);
    if (locked) {
      ctx.fillStyle = '#33424d';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.28); ctx.fill();
      ctx.fillRect(-2, 0, 4, 12);
    } else {
      ctx.fillStyle = '#3fb6b0';
      ctx.beginPath(); ctx.arc(0, -2, 8, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }
  function pearlIcon(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ART.drawAt(ctx, ART.spr.pearl, 0, 0, 56, 56);
    ctx.restore();
  }

  /* ---------------- HUD ---------------- */
  function hud(ctx) {
    // bottom control bar so the playfield ends cleanly
    var bg = ctx.createLinearGradient(0, 980, 0, 1100);
    bg.addColorStop(0, 'rgba(4,18,28,0)');
    bg.addColorStop(0.35, 'rgba(4,18,28,0.72)');
    bg.addColorStop(1, 'rgba(3,14,22,0.94)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 980, W, H - 980);


    // goal badge
    var goal = G.goal(), prog = Math.min(G.levelProgress, goal);
    panel(ctx, 100, 20, 330, 88, 22, 'rgba(9,32,48,0.85)');
    binIcon(ctx, 136, 52, 0.92);
    txt(ctx, prog + '/' + goal, 300, 48, 28, '#ffffff');
    txt(ctx, G.lang === 'ar' ? 'للمنطقة الجديدة +50' : 'to next area +50', 300, 74, 15, '#9fc0d2');
    var bw = 296, bx = 118, by = 88;
    panel(ctx, bx, by, bw, 12, 6, 'rgba(255,255,255,0.16)', false);
    var pfw = Math.max(8, bw * (prog / goal));
    var pfg = ctx.createLinearGradient(0, by, 0, by + 10);
    pfg.addColorStop(0, '#8ee87a'); pfg.addColorStop(0.5, '#57c84a'); pfg.addColorStop(1, '#2f9a34');
    panel(ctx, bx, by, pfw, 10, 5, pfg, false);
    ctx.save(); rrect(ctx, bx, by, pfw, 10, 5); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx + 4, by + 2); ctx.lineTo(bx + pfw - 4, by + 2); ctx.stroke();
    ctx.restore();

    // coins
    panel(ctx, 520, 24, 176, 76, 38, 'rgba(9,32,48,0.85)');
    coin(ctx, 666, 62, 24);
    txt(ctx, String(G.money), 594, 64, 32, '#ffe9a3');

    // settings
    button(ctx, 'settings', 18, 22, 70, 70, '⚙', { color: '#3f7fa8', color2: '#2a5b7d', size: 34 });

    // throws left in this round
    panel(ctx, 20, 196, 176, 66, 18, 'rgba(9,32,48,0.85)');
    txt(ctx, (G.lang === 'ar' ? 'رميات ' : 'THROWS ') + Math.max(0, G.throwsLeft), 108, 229, 26, '#ffffff');

    // streak: three clean pulls in a row pay double
    panel(ctx, 208, 196, 204, 66, 18, G.mult === 2 ? 'rgba(64,44,10,0.9)' : 'rgba(9,32,48,0.85)');
    for (var sd = 0; sd < 3; sd++) {
      var on = G.streak > sd;
      ctx.beginPath();
      ctx.arc(238 + sd * 30, 218, 10, 0, 6.28);
      ctx.fillStyle = on ? '#ffd24a' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(9,32,48,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    }
    txt(ctx, G.mult === 2 ? (G.lang === 'ar' ? 'نضيف ×2' : 'CLEAN x2') : (G.lang === 'ar' ? 'سلسلة نضيفة' : 'clean streak'), 310, 246, 18, G.mult === 2 ? '#ffd24a' : '#9fc0d2');

    // dive timer: the line pays out while the hook is under, and running out ends the throw
    if (G.round === 'cast' || G.round === 'pull') {
      var left = Math.max(0, 1 - G.throwClock / Math.max(0.1, G.throwLimit));
      panel(ctx, 20, 270, 392, 14, 7, 'rgba(9,32,48,0.8)', false);
      var fw = Math.max(6, 392 * left);
      var fg = ctx.createLinearGradient(20, 0, 412, 0);
      if (left > 0.34) { fg.addColorStop(0, '#8ee87a'); fg.addColorStop(1, '#57c84a'); }
      else { fg.addColorStop(0, '#ff9d6b'); fg.addColorStop(1, '#e0523c'); }
      panel(ctx, 20, 270, fw, 14, 7, fg, false);
      var dmm = Math.max(0, Math.round((G.hook.y - G.WATER_Y) / G.METER_PX));
      txt(ctx, dmm + (G.lang === 'ar' ? ' م' : ' m'), 500, 277, 22, '#cfe8f4');
    }

    // collection buttons and the location chip belong to play, not to a dialog:
    // behind an open panel they used to peek out from under its edge
    var modalOpen = !!G.scorePanel || G.scene === 'cards' || G.scene === 'pearls' || G.scene === 'settings';
    if (!modalOpen) {
      button(ctx, 'cards', 616, 176, 88, 88, '', { color: '#f0a63c', color2: '#c97c1f' });
      cardIcon(ctx, 660, 220, 0.82, false);
      txt(ctx, T('cards'), 660, 282, 20, '#ffffff');
      button(ctx, 'pearls', 616, 314, 88, 88, '', { color: '#5aa9d6', color2: '#3b7fa8' });
      pearlIcon(ctx, 660, 358, 0.8);
      txt(ctx, T('pearls'), 660, 420, 20, '#ffffff');

      var loc = G.loc();
      panel(ctx, 20, 124, 250, 58, 12, 'rgba(255,248,224,0.95)');
      txt(ctx, G.lang === 'ar' ? loc.nameAr : loc.nameEn, 145, 153, 23, '#1b2a41');
    }

    // throw / pull button
    var c = G.ctrl.throwBtn;
    var label = (G.round === 'cast' || G.round === 'pull') ? T('pull') : T('play');
    var col = (G.round === 'cast' || G.round === 'pull') ? { color: '#f2a03c', color2: '#c9741f' } : { color: '#57c84a', color2: '#2f9a34' };
    button(ctx, 'throw', c.x, c.y, c.w, c.h, label, { color: col.color, color2: col.color2, size: 40 });
    if (G.round === 'cast' || G.round === 'pull') {
      var htxt = T('hint');
      ctx.save();
      ctx.font = 'bold 22px ' + FONT;
      ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
      var hw = Math.min(W - 40, ctx.measureText(htxt).width + 44);
      ctx.restore();
      panel(ctx, W / 2 - hw / 2, c.y - 48, hw, 38, 19, 'rgba(6,26,38,0.80)');
      txt(ctx, htxt, W / 2, c.y - 29, 22, '#ffffff');
    }

    // upgrade cards
    upgradeCard(ctx, 'depth', G.ctrl.depthCard, T('depth'), String(G.maxMeters()), G.depthCost(), G.depthLvl >= G.maxDepthLvl, 'depth');
    upgradeCard(ctx, 'hold', G.ctrl.holdCard, T('hold'), String(G.capacity()), G.holdCost(), G.holdLvl >= G.maxHoldLvl, 'hold');
  }

  function upgradeCard(ctx, id, r, label, value, cost, maxed, kind) {
    panel(ctx, r.x, r.y, r.w, r.h, 22, 'rgba(9,32,48,0.86)');
    // icon
    ctx.save();
    ctx.translate(r.x + 52, r.y + r.h / 2);
    if (kind === 'depth') {
      ctx.strokeStyle = '#5ad1f0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 22); ctx.stroke();
      ctx.fillStyle = '#5ad1f0';
      ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(12, 10); ctx.lineTo(0, 28); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,209,240,0.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-18, -14); ctx.lineTo(18, -14); ctx.stroke();
    } else {
      ctx.fillStyle = '#f2a03c';
      ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.lineTo(14, 22); ctx.lineTo(-14, 22); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0d2233'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#0d2233'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(16, -6); ctx.stroke();
    }
    ctx.restore();
    // label on the left of the row, figure and its unit together on the right:
    // stacked, the last letter of the label sat directly above the unit and read
    // as if the unit had wrapped onto its own line
    txt(ctx, label, r.x + 96, r.y + 34, 22, '#cfe8f4', 'left');
    var unit = kind === 'depth' ? (G.lang === 'ar' ? 'م' : 'm') : '';
    var vx = r.x + r.w - 30;
    if (unit) {
      ctx.save();
      ctx.font = 'bold 30px ' + FONT;
      ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
      var uw = ctx.measureText(unit).width;
      ctx.restore();
      txt(ctx, unit, vx, r.y + 36, 21, '#cfe8f4', 'right');
      txt(ctx, value, vx - uw - 8, r.y + 34, 30, '#ffffff', 'right');
    } else {
      txt(ctx, value, vx, r.y + 34, 30, '#ffffff', 'right');
    }
    if (maxed) {
      txt(ctx, T('maxed'), r.x + r.w - 30, r.y + 78, 20, '#8fe3a0', 'right');
    } else {
      coin(ctx, r.x + 74, r.y + 78, 15);
      txt(ctx, String(cost), r.x + 122, r.y + 78, 24, G.money >= cost ? '#ffe9a3' : '#ff9f8f');
    }
    UI.buttons.push({ id: 'buy-' + id, x: r.x, y: r.y, w: r.w, h: r.h });
  }

  /* ---------------- panels / screens ---------------- */
  function scorePanel(ctx) {
    var s = G.scorePanel;
    ctx.fillStyle = 'rgba(4,18,28,0.62)';
    ctx.fillRect(0, 0, W, H);
    var hasRw = !!(window.ADS && window.ADS.hasRewarded && window.ADS.hasRewarded());
    var px = 64, py = 290, pw = 592, ph = hasRw ? 700 : 616;
    panel(ctx, px, py, pw, ph, 34, 'rgba(255,250,236,0.98)');
    panel(ctx, px + 14, py + 14, pw - 28, ph - 28, 26, '#ffffff', false);
    txt(ctx, T('score'), W / 2, py + 76, 44, '#1b2a41');
    if (s.leveled) {
      txt(ctx, T('newLevel') + (s.bonus ? '  +' + s.bonus : ''), W / 2, py + 136, 32, '#e2725b');
      txt(ctx, G.lang === 'ar' ? G.loc().nameAr : G.loc().nameEn, W / 2, py + 178, 28, '#2f7d5e');
    }
    // coin row: icon first, number after, no plus sign (a leading "+" reads as a stray mark in Arabic)
    coin(ctx, W / 2 - 104, py + 228, 32);
    txt(ctx, String(s.earned), W / 2 + 26, py + 228, 54, '#c98a10');
    var extra = [];
    if (s.depth) extra.push((G.lang === 'ar' ? 'أعمق ' : 'deep ') + s.depth + (G.lang === 'ar' ? ' م' : ' m'));
    if (s.mult === 2) extra.push('×2');
    txt(ctx, s.count + ' ' + itemWord(s.count) + (extra.length ? '  ·  ' + extra.join('  ·  ') : ''), W / 2, py + 284, 24, '#4a6478');

    // what came up on the hook, so the throw is legible at a glance
    var its = s.items || [];
    if (its.length) {
      var pearls = its.filter(function (k) { return k === 'pearl'; }).length;
      var shown = its.slice(0, 8);
      var iw = 52, total = shown.length * iw;
      var ix = W / 2 - total / 2 + iw / 2;
      for (var ii = 0; ii < shown.length; ii++) {
        var k = shown[ii];
        var spr = k === 'pearl' ? ART.spr.pearl : k === 'drum' ? ART.spr.drum : k === 'puffer' ? ART.spr.puffer : k === 'bigfish' ? ART.spr.fish[2] : ART.spr.items[k];
        var cx = ix + ii * iw, cy = py + 342;
        if (k === 'pearl') {
          var gg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
          gg.addColorStop(0, 'rgba(140,225,255,0.55)');
          gg.addColorStop(1, 'rgba(140,225,255,0)');
          ctx.fillStyle = gg;
          ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 6.28); ctx.fill();
        }
        ctx.fillStyle = 'rgba(20,40,60,0.06)';
        ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 6.28); ctx.fill();
        if (spr) ART.drawAt(ctx, spr, cx, cy, 44, 44);
      }
      if (pearls) {
        txt(ctx, (G.lang === 'ar' ? 'لؤلؤة × ' : (pearls === 1 ? 'pearl x ' : 'pearls x ')) + pearls, W / 2, py + 386, 22, '#2f7d5e');
      }
    }

    txt(ctx, T('best') + ': ' + G.best, W / 2, py + 420, 22, '#6b8394');
    // goal progress
    var goal = G.goal(), prog = Math.min(G.levelProgress, goal);
    panel(ctx, px + 66, py + 452, pw - 132, 22, 11, '#dfe7ec', false);
    panel(ctx, px + 66, py + 452, Math.max(18, (pw - 132) * (prog / goal)), 22, 11, '#57c84a', false);
    txt(ctx, prog + '/' + goal, W / 2, py + 494, 22, '#4a6478');
    // rewarded slot: only rendered when a real unit id is configured
    if (hasRw) {
      if (s.rewarded) {
        txt(ctx, G.lang === 'ar' ? 'تمت المضاعفة' : 'DOUBLED', W / 2, py + 556, 24, '#2f7d5e');
      } else {
        button(ctx, 'reward', W / 2 - 210, py + 524, 420, 72,
          G.lang === 'ar' ? 'ضاعف المكاسب' : 'DOUBLE COINS',
          { color: '#f2a03c', color2: '#c9741f', size: 28 });
      }
    }
    button(ctx, 'continue', W / 2 - 150, py + (hasRw ? 596 : 512), 300, 92, T('cont'), { size: 36 });
  }

  function settingsPanel(ctx) {
    ctx.fillStyle = 'rgba(4,18,28,0.62)';
    ctx.fillRect(0, 0, W, H);
    var px = 90, py = 360, pw = W - 180, ph = 520;
    panel(ctx, px, py, pw, ph, 30, 'rgba(255,250,236,0.98)');
    txt(ctx, G.lang === 'ar' ? 'الإعدادات' : 'SETTINGS', W / 2, py + 70, 38, '#1b2a41');
    button(ctx, 'sound2', W / 2 - 200, py + 140, 400, 84,
      (G.lang === 'ar' ? 'الصوت: ' : 'Sound: ') + (G.sound ? (G.lang === 'ar' ? 'شغال' : 'on') : (G.lang === 'ar' ? 'مقفول' : 'off')),
      { color: G.sound ? '#57c84a' : '#6b8394', color2: G.sound ? '#2f9a34' : '#4a6478', size: 28 });
    button(ctx, 'lang2', W / 2 - 200, py + 240, 400, 84,
      (G.lang === 'ar' ? 'اللغة: عربي' : 'Language: English'),
      { color: '#3f7fa8', color2: '#2a5b7d', size: 28 });
    button(ctx, 'closeSettings', W / 2 - 150, py + ph - 130, 300, 92, T('close'), { size: 32 });
    txt(ctx, (G.lang === 'ar' ? 'أفضل رمية: ' : 'Best throw: ') + G.best, W / 2, py + 350, 24, '#6b8394');
  }

  function storyScreen(ctx) {
    ctx.fillStyle = '#0d2b45';
    ctx.fillRect(0, 0, W, H);
    var idx = UI.storyPanel;
    var px = 46, py = 190, pw = W - 92, ph = 700;
    panel(ctx, px, py, pw, ph, 20, '#f7f2e4');
    // art area
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 16);
    ctx.arcTo(px + pw - 16, py + 16, px + pw - 16, py + ph - 16, 14);
    ctx.arcTo(px + pw - 16, py + ph - 16, px + 16, py + ph - 16, 14);
    ctx.arcTo(px + 16, py + ph - 16, px + 16, py + 16, 14);
    ctx.arcTo(px + 16, py + 16, px + pw - 16, py + 16, 14);
    ctx.closePath();
    ctx.clip();
    // sky
    var g = ctx.createLinearGradient(0, py, 0, py + ph * 0.7);
    g.addColorStop(0, '#7fd0ee'); g.addColorStop(1, '#e8f7fb');
    ctx.fillStyle = g; ctx.fillRect(px, py, pw, ph);
    var isl = ART.islands.shore;
    ART.drawAt(ctx, isl, W / 2, py + 300, 640, 640 * (300 / 760));
    ctx.fillStyle = '#2f9fc0';
    ctx.fillRect(px, py + 330, pw, ph - 330);
    for (var wv = 0; wv < 4; wv++) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (var x = px; x < px + pw; x += 8) {
        var y = py + 350 + wv * 70 + Math.sin(x / 40 + wv) * 6;
        if (x === px) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (idx === 0) {
      ART.drawAt(ctx, ART.spr.boat, W / 2, py + 300, 380, 250);
    } else if (idx === 1) {
      // factory with a pipe pouring into the water
      ctx.save();
      ctx.translate(W / 2 + 40, py + 250);
      ctx.fillStyle = '#4a5560';
      ctx.fillRect(-180, -40, 300, 110);
      ctx.fillStyle = '#39434c';
      ctx.fillRect(-120, -140, 54, 100);
      ctx.fillRect(-20, -170, 46, 130);
      ctx.strokeStyle = '#2b333a'; ctx.lineWidth = 4;
      ctx.strokeRect(-180, -40, 300, 110);
      ctx.fillStyle = '#5d6b76';
      for (var wd = 0; wd < 4; wd++) { ctx.fillRect(-160 + wd * 70, -20, 40, 30); }
      ctx.strokeStyle = '#6d7a84'; ctx.lineWidth = 18;
      ctx.beginPath(); ctx.moveTo(120, 30); ctx.quadraticCurveTo(190, 60, 200, 130); ctx.stroke();
      ctx.fillStyle = '#9ad14a';
      ctx.beginPath(); ctx.ellipse(200, 132, 26, 10, 0, 0, 6.28); ctx.fill();
      // smoke
      ctx.fillStyle = 'rgba(120,130,140,0.5)';
      for (var sm = 0; sm < 4; sm++) { ctx.beginPath(); ctx.arc(-100 + sm * 8, -170 - sm * 30, 20 + sm * 6, 0, 6.28); ctx.fill(); }
      ctx.restore();
    } else {
      // hook + heart, hero determined
      ART.drawAt(ctx, ART.spr.hook, W / 2, py + 200, 90, 105);
      ART.drawAt(ctx, ART.spr.pearl, W / 2 - 120, py + 380, 84, 84);
      ART.drawAt(ctx, ART.spr.items.can, W / 2 + 110, py + 380, 76, 76);
      ART.drawAt(ctx, ART.spr.boat, W / 2, py + 300, 340, 224);
    }
    ctx.restore();
    // caption
    var cap = [
      { ar: 'في بلدة صغيرة على البحر، تعيش نور مع بجعها فلفل، وبيتهم على وش الدنيا.', en: 'In a small town by the sea lives Nour, with her pelican Felefl, in a house right on the water.' },
      { ar: 'لكن كل ليلة، مصنع العم رجب يرمي نفاياته في الخليج، والسمك بيهرب.', en: 'But every night, Uncle Ragab\'s factory dumps its waste into the bay, and the fish swim away.' },
      { ar: 'نور قررت تنظّف الخليج بنفسها: علبة علبة، وشبكة شبكة.', en: 'So Nour decided to clean the bay herself. One can at a time.' }
    ][idx];
    panel(ctx, px + 24, py + ph - 190, pw - 48, 150, 16, 'rgba(255,255,255,0.96)');
    ctx.save();
    ctx.fillStyle = '#1b2a41';
    ctx.font = 'bold 27px ' + FONT;
    ctx.textAlign = G.lang === 'ar' ? 'right' : 'left';
    ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    wrapText(ctx, G.lang === 'ar' ? cap.ar : cap.en, G.lang === 'ar' ? px + pw - 48 : px + 48, py + ph - 158, pw - 96, 36);
    ctx.restore();
    // dots
    for (var d = 0; d < 3; d++) {
      ctx.fillStyle = d === idx ? '#1b2a41' : 'rgba(27,42,65,0.3)';
      ctx.beginPath(); ctx.arc(W / 2 - 30 + d * 30, py + ph + 34, 8, 0, 6.28); ctx.fill();
    }
    button(ctx, 'storyNext', W / 2 - 130, py + ph + 70, 260, 88, idx < 2 ? T('next') : T('start'), { size: 34 });
    button(ctx, 'storySkip', W / 2 - 80, py + ph + 176, 160, 60, T('skip'), { color: '#4a6478', color2: '#33495a', size: 26 });
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    var words = text.split(' ');
    var line = '', yy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, yy);
        line = words[i]; yy += lh;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function titleScreen(ctx) {
    SC.drawSky(ctx);
    SC.drawSea(ctx);
    SC.drawBoat(ctx);
    ctx.fillStyle = 'rgba(6,24,36,0.28)';
    ctx.fillRect(0, 0, W, H);
    // logo: one lockup on a single line, sitting on its own dark plate so the thin
    // marks at the top of the letters have something to read against
    var word = G.lang === 'ar' ? 'خليج اللؤلؤ' : 'PEARL BAY';
    var lsz = fitSize(ctx, word, W - 66, 116);
    ctx.save();
    ctx.font = 'bold ' + lsz + 'px ' + FONT;
    ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    var tw = Math.min(W - 34, ctx.measureText(word).width + 56);
    ctx.restore();
    var glow = ctx.createRadialGradient(W / 2, 168, 20, W / 2, 168, tw * 0.62);
    glow.addColorStop(0, 'rgba(6,22,36,0.52)');
    glow.addColorStop(0.62, 'rgba(6,22,36,0.34)');
    glow.addColorStop(1, 'rgba(6,22,36,0)');
    ctx.fillStyle = glow;
    ctx.save();
    ctx.translate(W / 2, 168); ctx.scale(1, 0.42);
    ctx.beginPath(); ctx.arc(0, 0, tw * 0.62, 0, 6.2832); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(W / 2, 172);
    ctx.rotate(-0.012);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    ctx.font = 'bold ' + lsz + 'px ' + FONT;
    ctx.shadowColor = 'rgba(2,10,18,0.65)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    ctx.fillStyle = 'rgba(2,10,18,0.65)';
    ctx.fillText(word, 0, 0);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    var lg = ctx.createLinearGradient(0, -lsz * 0.56, 0, lsz * 0.5);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.34, '#ffe89a'); lg.addColorStop(1, '#eda81f');
    ctx.fillStyle = lg;
    ctx.fillText(word, 0, 0);
    ctx.restore();
    // ribbon subtitle
    panel(ctx, W / 2 - 220, 258, 440, 56, 14, 'rgba(255,248,224,0.95)');
    txt(ctx, T('sub'), W / 2, 286, 24, '#1b2a41');
    button(ctx, 'start', W / 2 - 170, 1000, 340, 110, G.introSeen ? T('resume') : T('start'), { size: 44 });
    txt(ctx, T('best') + ': ' + G.best, W / 2, 1170, 24, 'rgba(255,255,255,0.75)');
    if (G.introSeen) button(ctx, 'replayStory', W / 2 - 110, 900, 220, 64, G.lang === 'ar' ? 'الحكاية' : 'STORY', { color: '#4a6478', color2: '#33495a', size: 24 });
    button(ctx, 'lang', W - 118, 60, 88, 60, G.lang === 'ar' ? 'EN' : 'ع', { color: '#3f7fa8', color2: '#2a5b7d', size: 26 });
    button(ctx, 'sound', 30, 60, 88, 60, G.sound ? '🔊' : '🔇', { color: '#3f7fa8', color2: '#2a5b7d', size: 26 });
  }

  function cardsScreen(ctx) {
    ctx.fillStyle = '#0d2b45'; ctx.fillRect(0, 0, W, H);
    txt(ctx, T('cards'), W / 2, 90, 48, '#ffe9a3');
    txt(ctx, G.cardsSeen.length + '/' + CARDS.length, W / 2, 148, 28, '#9fc4d4');
    var cols = 3, cw = 200, gx = (W - cols * cw) / (cols + 1);
    // keep the last row clear of the CLOSE button whatever H is
    var rows = Math.ceil(CARDS.length / cols), gridTop = 200, gap = 22;
    var ch = Math.min(210, Math.floor((H - 130 - 28 - gridTop - (rows - 1) * gap) / rows));
    for (var i = 0; i < CARDS.length; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      var x = gx + col * (cw + gx), y = gridTop + row * (ch + gap);
      var unlocked = G.cardsSeen.indexOf(i) >= 0;
      panel(ctx, x, y, cw, ch, 16, unlocked ? '#f7f2e4' : '#2b3f4f');
      if (unlocked) {
        ctx.save();
        ctx.beginPath(); ctx.rect(x + 8, y + 8, cw - 16, ch - 70); ctx.clip();
        var bg = ctx.createLinearGradient(0, y + 8, 0, y + ch - 62);
        bg.addColorStop(0, '#e6f6fa'); bg.addColorStop(1, '#b9e0ea');
        ctx.fillStyle = bg; ctx.fillRect(x + 8, y + 8, cw - 16, ch - 70);
        drawCreature(ctx, CARDS[i], x + cw / 2, y + (ch - 62) / 2 + 6, 1.0);
        ctx.restore();
        txt(ctx, G.lang === 'ar' ? CARDS[i].ar : CARDS[i].en, x + cw / 2, y + ch - 34,
          fitSize(ctx, G.lang === 'ar' ? CARDS[i].ar : CARDS[i].en, cw - 26, 21), '#1b2a41');
      } else {
        txt(ctx, '?', x + cw / 2, y + ch / 2, 60, 'rgba(255,255,255,0.25)');
        txt(ctx, T('locked') + ' ' + CARD_THRESHOLDS[i], x + cw / 2, y + ch - 34, 19, 'rgba(255,255,255,0.5)');
      }
    }
    button(ctx, 'closeCards', W / 2 - 130, H - 130, 260, 88, T('close'), { size: 32 });
  }

  function drawCreature(ctx, c, x, y, s) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    var OUT = '#12243a';
    // soft shadow so the sprite sits on the card instead of floating in it
    ctx.save();
    var sh = ctx.createRadialGradient(0, 44, 4, 0, 44, 52);
    sh.addColorStop(0, 'rgba(16,44,66,0.30)'); sh.addColorStop(1, 'rgba(16,44,66,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(0, 44, 52, 15, 0, 0, 6.28); ctx.fill();
    ctx.restore();
    // body paint: lit top, true colour in the middle, dark base, then a rim light
    // inside the top-left edge and one outline weight everywhere
    function fill(col, lw) {
      var g = ctx.createLinearGradient(0, -52, 0, 52);
      g.addColorStop(0, mixc(col, '#ffffff', 0.30));
      g.addColorStop(0.52, col);
      g.addColorStop(1, mixc(col, '#0b1622', 0.34));
      ctx.fillStyle = g; ctx.fill();
      if (lw !== 0) {
        ctx.save(); ctx.clip();
        ctx.translate(-1.8, -2.4);
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.stroke();
        ctx.restore();
        ctx.lineWidth = lw || 3.4; ctx.strokeStyle = OUT; ctx.stroke();
      }
    }
    function cir(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); }
    function dot(x, y, r, col) { ctx.fillStyle = col; cir(x, y, r); ctx.fill(); }
    if (c.kind === 'fish') {
      ctx.beginPath(); ctx.moveTo(-38, 0);
      ctx.quadraticCurveTo(-56, -20, -68, -28); ctx.quadraticCurveTo(-58, 0, -68, 28);
      ctx.quadraticCurveTo(-56, 20, -38, 0); ctx.closePath(); fill(c.c1, 3);
      ctx.beginPath(); ctx.moveTo(46, 0);
      ctx.quadraticCurveTo(26, -27, -6, -25); ctx.quadraticCurveTo(-40, -21, -42, 0);
      ctx.quadraticCurveTo(-40, 21, -6, 25); ctx.quadraticCurveTo(26, 27, 46, 0);
      ctx.closePath(); fill(c.c1, 3.4);
      ctx.beginPath(); ctx.moveTo(-4, -23); ctx.quadraticCurveTo(4, -44, 24, -27); ctx.closePath(); fill(c.c1, 2.6);
      ctx.beginPath(); ctx.moveTo(4, 6); ctx.quadraticCurveTo(-4, 22, 16, 20); ctx.quadraticCurveTo(14, 9, 4, 6);
      ctx.closePath(); fill(c.c2, 2.2);
      ctx.strokeStyle = 'rgba(10,26,38,0.40)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, -16); ctx.quadraticCurveTo(17, 0, 24, 16); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(-14, -18); ctx.quadraticCurveTo(4, -22, 14, -14);
      ctx.quadraticCurveTo(2, -10, -14, -12); ctx.closePath(); ctx.fill();
      dot(31, -7, 6.5, '#ffffff'); dot(32, -7, 3.2, '#0d1b26');
    } else if (c.kind === 'pelican') {
      var PK = 1.05;
      ART.drawAt(ctx, ART.spr.pelBody, 0, 18, 110 * PK, 90 * PK);
      ART.drawAt(ctx, ART.spr.pelHead, -4 * PK, 18 - 27 * PK, 100 * PK, 100 * PK);
    } else if (c.kind === 'turtle') {
      ctx.beginPath(); ctx.ellipse(-26, 26, 15, 8, 0.55, 0, 6.2832); fill('#5aa96b', 2.6);
      ctx.beginPath(); ctx.ellipse(-26, -26, 14, 7, -0.55, 0, 6.2832); fill('#5aa96b', 2.6);
      ctx.beginPath(); ctx.ellipse(16, 28, 13, 7, 0.8, 0, 6.2832); fill('#5aa96b', 2.6);
      ctx.beginPath(); ctx.ellipse(16, -28, 12, 6, -0.8, 0, 6.2832); fill('#5aa96b', 2.6);
      ctx.beginPath(); ctx.ellipse(-6, 0, 44, 31, 0, 0, 6.2832); fill('#4a9a5c', 3.4);
      ctx.save(); ctx.beginPath(); ctx.ellipse(-6, 0, 44, 31, 0, 0, 6.2832); ctx.clip();
      ctx.strokeStyle = 'rgba(18,56,30,0.45)'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      for (var tc = -1; tc <= 1; tc++) {
        ctx.beginPath(); ctx.moveTo(-6 + tc * 22, -30); ctx.lineTo(-6 + tc * 22, 30); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-50, -2); ctx.lineTo(38, -2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-46, 15); ctx.quadraticCurveTo(-6, 26, 34, 15); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.ellipse(-14, -16, 26, 11, -0.2, 0, 6.2832); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.ellipse(46, -7, 18, 14, 0.14, 0, 6.2832); fill('#8fc98a', 3);
      ctx.beginPath(); ctx.moveTo(60, -10); ctx.lineTo(70, -5); ctx.lineTo(60, 0); ctx.closePath(); fill('#e8c07a', 2);
      dot(52, -12, 4.4, '#ffffff'); dot(53, -12, 2.2, '#0d1b26');
    } else if (c.kind === 'octopus') {
      var tent = [[-28, 4, -40, 34, -22, 52], [-14, 6, -22, 44, -6, 58],
        [0, 6, 2, 40, 12, 56], [14, 6, 24, 38, 38, 48], [28, 2, 36, 26, 48, 34]];
      for (var t = 0; t < tent.length; t++) {
        var q = tent[t];
        ctx.beginPath(); ctx.moveTo(q[0], q[1]);
        ctx.quadraticCurveTo(q[2], q[3], q[4], q[5]);
        ctx.lineCap = 'round'; ctx.lineWidth = 11; ctx.strokeStyle = '#c85a45'; ctx.stroke();
        ctx.lineWidth = 8; ctx.strokeStyle = '#e2725b'; ctx.stroke();
        ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(18,36,58,0.55)'; ctx.stroke();
        dot(q[4], q[5], 4, '#f2a08c');
        dot(q[2] * 0.75 + q[0] * 0.25, q[3] * 0.75 + q[1] * 0.25, 2.4, 'rgba(255,220,210,0.75)');
      }
      ctx.beginPath(); ctx.moveTo(-31, 8);
      ctx.bezierCurveTo(-36, -44, 36, -44, 31, 8); ctx.closePath(); fill('#e2725b', 3.4);
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.beginPath(); ctx.ellipse(-10, -22, 14, 8, -0.4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(-13, -6, 10, 11, 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, -6, 10, 11, 0, 0, 6.2832); ctx.fill();
      dot(-11, -5, 4.6, '#12243a'); dot(15, -5, 4.6, '#12243a');
      ctx.strokeStyle = '#a8422f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-23, -19); ctx.quadraticCurveTo(-13, -24, -5, -19); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5, -19); ctx.quadraticCurveTo(13, -24, 23, -19); ctx.stroke();
    } else if (c.kind === 'seahorse') {
      ctx.beginPath();
      ctx.moveTo(34, -30);
      ctx.quadraticCurveTo(22, -34, 20, -40);
      ctx.quadraticCurveTo(14, -52, 2, -46);
      ctx.quadraticCurveTo(-16, -40, -13, -20);
      ctx.quadraticCurveTo(-10, -4, -2, 8);
      ctx.quadraticCurveTo(10, 24, -4, 32);
      ctx.quadraticCurveTo(-22, 40, -16, 54);
      ctx.quadraticCurveTo(2, 62, 8, 46);
      ctx.quadraticCurveTo(6, 34, 14, 22);
      ctx.quadraticCurveTo(26, 4, 20, -14);
      ctx.quadraticCurveTo(24, -24, 34, -30);
      ctx.closePath(); fill('#f2a03c', 3.2);
      ctx.beginPath(); ctx.moveTo(30, -34); ctx.lineTo(46, -30); ctx.lineTo(30, -24); ctx.closePath(); fill('#f2a03c', 2);
      ctx.beginPath(); ctx.moveTo(-11, -20); ctx.quadraticCurveTo(-32, -8, -12, 4); ctx.closePath(); fill('#ffd08a', 2);
      ctx.strokeStyle = 'rgba(150,70,10,0.30)'; ctx.lineWidth = 2;
      for (var sb = 0; sb < 4; sb++) {
        ctx.beginPath(); ctx.moveTo(-6 + sb * 1.5, -6 + sb * 8);
        ctx.quadraticCurveTo(2, -2 + sb * 8, 8 + sb, -6 + sb * 8); ctx.stroke();
      }
      dot(20, -32, 4.2, '#ffffff'); dot(21, -32, 2.2, '#12243a');
    } else if (c.kind === 'star') {
      var sp = [];
      for (var p2 = 0; p2 < 5; p2++) {
        var an = -Math.PI / 2 + p2 * 2 * Math.PI / 5;
        sp.push([Math.cos(an) * 47, Math.sin(an) * 47]);
      }
      ctx.beginPath();
      for (var p3 = 0; p3 < 10; p3++) {
        var i2 = Math.floor(p3 / 2), ax, ay;
        if (p3 % 2 === 0) { ax = sp[i2][0]; ay = sp[i2][1]; }
        else {
          var n1 = sp[i2], n2 = sp[(i2 + 1) % 5];
          ax = (n1[0] + n2[0]) / 2 * 0.44; ay = (n1[1] + n2[1]) / 2 * 0.44;
        }
        ctx[p3 ? 'lineTo' : 'moveTo'](ax, ay);
      }
      ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      fill('#f2a03c', 4);
      ctx.save(); ctx.beginPath();
      for (var p4 = 0; p4 < 5; p4++) {
        var a4 = -Math.PI / 2 + p4 * 2 * Math.PI / 5;
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a4 - 0.4) * 22, Math.sin(a4 - 0.4) * 22, Math.cos(a4) * 40, Math.sin(a4) * 40);
      }
      ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,208,140,0.75)'; ctx.stroke();
      ctx.restore();
      for (var bb = 0; bb < 5; bb++) {
        var ab = -Math.PI / 2 + bb * 2 * Math.PI / 5;
        for (var rr = 1; rr <= 2; rr++) {
          dot(Math.cos(ab) * (18 + rr * 9), Math.sin(ab) * (18 + rr * 9), 2.4, 'rgba(190,96,20,0.55)');
        }
      }
      dot(0, 0, 7, 'rgba(255,220,160,0.9)');
    } else if (c.kind === 'jelly') {
      for (var jt = 0; jt < 6; jt++) {
        var jx = -26 + jt * 10.5;
        ctx.beginPath(); ctx.moveTo(jx, 6);
        ctx.bezierCurveTo(jx - 8, 22, jx + 10, 34, jx - 2, 50);
        ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(180,138,224,0.85)'; ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(230,210,255,0.7)'; ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(-34, 8);
      ctx.bezierCurveTo(-36, -40, 36, -40, 34, 8);
      ctx.quadraticCurveTo(20, 16, 10, 8);
      ctx.quadraticCurveTo(0, 18, -10, 8);
      ctx.quadraticCurveTo(-22, 16, -34, 8);
      ctx.closePath(); fill('#b48ae0', 3.2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(-11, -16, 12, 7, -0.4, 0, 6.2832); ctx.fill();
      dot(-11, -6, 3.4, '#3a2a58'); dot(11, -6, 3.4, '#3a2a58');
      ctx.strokeStyle = 'rgba(58,42,88,0.6)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, 2); ctx.quadraticCurveTo(0, 6, 6, 2); ctx.stroke();
    } else if (c.kind === 'crab') {
      ctx.strokeStyle = '#c94f47'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (var cl2 = 0; cl2 < 3; cl2++) {
        ctx.beginPath(); ctx.moveTo(-24 + cl2 * 22, 18);
        ctx.quadraticCurveTo(-34 + cl2 * 26, 34, -40 + cl2 * 28, 44); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, 2, 41, 27, 0, 0, 6.2832); fill('#e0645c', 3.4);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.ellipse(-10, -8, 18, 8, -0.2, 0, 6.2832); ctx.fill();
      function claw(cx2, dir) {
        ctx.beginPath();
        ctx.moveTo(cx2, -4);
        ctx.quadraticCurveTo(cx2 + dir * 26, -14, cx2 + dir * 30, -30);
        ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.strokeStyle = '#e0645c'; ctx.stroke();
        ctx.lineWidth = 1.8; ctx.strokeStyle = '#12243a'; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx2 + dir * 20, -26);
        ctx.quadraticCurveTo(cx2 + dir * 30, -46, cx2 + dir * 44, -40);
        ctx.quadraticCurveTo(cx2 + dir * 46, -32, cx2 + dir * 40, -26);
        ctx.lineTo(cx2 + dir * 34, -30);
        ctx.lineTo(cx2 + dir * 38, -22);
        ctx.quadraticCurveTo(cx2 + dir * 28, -20, cx2 + dir * 20, -26);
        ctx.closePath(); fill('#e0645c', 3);
      }
      claw(-34, -1); claw(34, 1);
      ctx.strokeStyle = '#c94f47'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-12, -26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(12, -26); ctx.stroke();
      dot(-12, -28, 5.5, '#ffffff'); dot(12, -28, 5.5, '#ffffff');
      dot(-12, -28, 2.6, '#12243a'); dot(12, -28, 2.6, '#12243a');
      ctx.strokeStyle = '#a8423a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.quadraticCurveTo(0, 12, 8, 6); ctx.stroke();
    } else if (c.kind === 'dolphin') {
      ctx.beginPath();
      ctx.moveTo(48, -2);
      ctx.quadraticCurveTo(34, -22, 8, -24);
      ctx.quadraticCurveTo(-18, -26, -40, -6);
      ctx.quadraticCurveTo(-50, 2, -56, 14);
      ctx.quadraticCurveTo(-42, 10, -34, 4);
      ctx.quadraticCurveTo(-8, 22, 20, 12);
      ctx.quadraticCurveTo(40, 6, 48, -2);
      ctx.closePath(); fill('#6fa8d6', 3.4);
      ctx.beginPath(); ctx.moveTo(46, -4); ctx.quadraticCurveTo(58, -2, 62, 2);
      ctx.quadraticCurveTo(54, 4, 46, 4); ctx.closePath(); fill('#5b93c2', 2.2);
      ctx.beginPath(); ctx.moveTo(-2, -22); ctx.quadraticCurveTo(6, -44, 20, -24); ctx.closePath(); fill('#5b93c2', 2.4);
      ctx.beginPath(); ctx.moveTo(6, 12); ctx.quadraticCurveTo(0, 26, 16, 22); ctx.closePath(); fill('#5b93c2', 2.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-30, 8); ctx.quadraticCurveTo(0, 18, 34, 6); ctx.stroke();
      dot(34, -8, 3.6, '#12243a');
    } else if (c.kind === 'coral') {
      function br(x0, y0, x1, y1, w0, w1, c0, c1) {
        var dx = x1 - x0, dy = y1 - y0, ln = Math.sqrt(dx * dx + dy * dy) || 1;
        var nx = -dy / ln, ny = dx / ln, mw = (w0 + w1) / 2;
        ctx.beginPath();
        ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
        ctx.quadraticCurveTo((x0 + x1) / 2 + nx * mw, (y0 + y1) / 2 + ny * mw, x1 + nx * w1, y1 + ny * w1);
        ctx.quadraticCurveTo(x1 + nx * w1 * 1.6, y1 + ny * w1 * 1.6, x1 - nx * w1, y1 - ny * w1);
        ctx.quadraticCurveTo((x0 + x1) / 2 - nx * mw, (y0 + y1) / 2 - ny * mw, x0 - nx * w0, y0 - ny * w0);
        ctx.closePath();
        var g2 = ctx.createLinearGradient(x0, y0, x1, y1);
        g2.addColorStop(0, c0); g2.addColorStop(1, c1);
        ctx.fillStyle = g2; ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(58,16,10,0.45)'; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(60,30,30,0.35)';
      ctx.beginPath(); ctx.ellipse(2, 52, 34, 9, 0, 0, 6.2832); ctx.fill();
      br(0, 52, -2, 4, 12, 7, '#7e2b1c', '#e07a56');
      br(-2, 14, -34, -22, 8, 4.5, '#7e2b1c', '#ffc0a0');
      br(-2, 8, 30, -30, 7.5, 4, '#8a3418', '#ffd0b0');
      br(-2, 2, 4, -44, 7, 3.6, '#7e2b1c', '#ffc0a0');
      br(-34, -22, -44, -40, 4.5, 2.6, '#e07a56', '#ffd0b0');
      br(-34, -22, -20, -44, 4, 2.4, '#e07a56', '#ffd0b0');
      br(30, -30, 44, -44, 4, 2.4, '#e08a5c', '#ffd0b0');
      br(30, -30, 18, -50, 3.8, 2.2, '#e08a5c', '#ffd0b0');
      dot(4, -46, 3.4, '#ffe0c0'); dot(-44, -42, 2.8, '#ffe0c0');
      dot(-20, -46, 2.6, '#ffe0c0'); dot(44, -46, 2.6, '#ffe0c0'); dot(18, -52, 2.4, '#ffe0c0');
    } else if (c.kind === 'whale') {
      ctx.beginPath();
      ctx.moveTo(52, 2);
      ctx.quadraticCurveTo(30, -28, -10, -26);
      ctx.quadraticCurveTo(-44, -22, -54, 2);
      ctx.quadraticCurveTo(-30, 26, 10, 22);
      ctx.quadraticCurveTo(40, 18, 52, 2);
      ctx.closePath(); fill('#4a7fb5', 3.4);
      ctx.beginPath(); ctx.moveTo(-50, 2);
      ctx.lineTo(-72, -22); ctx.quadraticCurveTo(-62, 2, -74, 24); ctx.closePath(); fill('#3f6f9f', 2.6);
      ctx.beginPath(); ctx.moveTo(4, 12); ctx.quadraticCurveTo(-6, 34, 16, 26); ctx.closePath(); fill('#3f6f9f', 2.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 2.6;
      for (var wg2 = 0; wg2 < 3; wg2++) {
        ctx.beginPath(); ctx.moveTo(46 - wg2 * 4, 8 + wg2 * 5);
        ctx.quadraticCurveTo(20, 16 + wg2 * 5, -6, 12 + wg2 * 4); ctx.stroke();
      }
      dot(30, -8, 5, '#ffffff'); dot(31, -8, 2.6, '#12243a');
      ctx.fillStyle = '#12243a';
      ctx.beginPath(); ctx.ellipse(14, -20, 3, 2, -0.3, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  function pearlsScreen(ctx) {
    ctx.fillStyle = '#0d2b45'; ctx.fillRect(0, 0, W, H);
    txt(ctx, T('pearls'), W / 2, 100, 46, '#8fe3ff');
    // the pearl itself is the hero here, so draw it as a lit sphere in front of the shell
    ART.drawAt(ctx, ART.spr.pearl, W / 2, 250, 190, 190);
    var pgl = ctx.createRadialGradient(W / 2, 250, 6, W / 2, 250, 120);
    pgl.addColorStop(0, 'rgba(190,246,255,0.42)');
    pgl.addColorStop(1, 'rgba(190,246,255,0)');
    ctx.fillStyle = pgl;
    ctx.beginPath(); ctx.arc(W / 2, 250, 120, 0, 6.28); ctx.fill();
    (function (cx, cy, pr) {
      var g = ctx.createRadialGradient(cx - pr * 0.34, cy - pr * 0.4, pr * 0.08, cx, cy, pr);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#f2f9ff');
      g.addColorStop(0.72, '#d3e4f4'); g.addColorStop(1, '#a8c4de');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.28); ctx.fill();
      ctx.strokeStyle = '#5f7f9c'; ctx.lineWidth = 4; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.28); ctx.clip();
      ctx.fillStyle = 'rgba(246,196,208,0.45)';
      ctx.beginPath(); ctx.ellipse(cx + pr * 0.3, cy + pr * 0.42, pr * 0.6, pr * 0.34, 0.5, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(176,214,246,0.5)';
      ctx.beginPath(); ctx.ellipse(cx - pr * 0.38, cy - pr * 0.42, pr * 0.42, pr * 0.28, -0.6, 0, 6.28); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(cx - pr * 0.34, cy - pr * 0.42, pr * 0.26, pr * 0.17, -0.5, 0, 6.28); ctx.fill();
    })(W / 2, 246, 44);
    txt(ctx, String(G.pearls), W / 2, 420, 72, '#ffffff');
    ctx.save();
    ctx.fillStyle = '#cfe8f4';
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'center'; ctx.direction = G.lang === 'ar' ? 'rtl' : 'ltr';
    wrapText(ctx, G.lang === 'ar'
      ? 'اللآلئ بتظهر في العمق تحت ٨ متر. كل لؤلؤة من ٣٠ عملة، وأكتر كل ما تنزل أعمق.'
      : 'Below 8 m. Each pearl pays from 30 coins, more the deeper you find it.', W / 2, 500, W - 160, 38);
    ctx.restore();
    // totals
    panel(ctx, 90, 588, W - 180, 200, 20, 'rgba(255,255,255,0.08)');
    txt(ctx, T('total') + ': ' + G.totalItems + ' ' + itemWord(G.totalItems), W / 2, 648, 28, '#cfe8f4');
    txt(ctx, T('best') + ': ' + G.best, W / 2, 704, 28, '#cfe8f4');
    txt(ctx, T('level') + ': ' + (G.locIndex + 1), W / 2, 760, 28, '#cfe8f4');
    // restart is the action here, close is the way out: one accent, one neutral
    button(ctx, 'reset', W / 2 - 130, 828, 260, 80, T('restart'), { color: '#f2a03c', color2: '#c9741f', size: 26 });
    button(ctx, 'closePearls', W / 2 - 130, 928, 260, 80, T('close'), { color: '#4a6478', color2: '#33495a', size: 30 });
  }

  /* ---------------- input ---------------- */
  function hitTest(x, y) {
    for (var i = UI.hit.length - 1; i >= 0; i--) {
      var b = UI.hit[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }
  function onDown(x, y) {
    G.pointer.down = true; G.pointer.x = x; G.pointer.y = y;
    var b = hitTest(x, y);
    if (b) { press(b); return; }
    // finger down on the water: dive. lift it: brake. This is the whole control.
    if (G.round === 'cast') { G.pointer.diving = true; G.pointer.steer = true; }
  }
  function onMove(x, y) {
    G.pointer.x = x; G.pointer.y = y;
  }
  function onUp() { G.pointer.down = false; G.pointer.steer = false; G.pointer.diving = false; }

  function press(b) {
    G.sfx.tap();
    switch (b.id) {
      case 'start':
        if (!G.introSeen) { G.scene = 'story'; UI.storyPanel = 0; }
        else { G.scene = 'play'; }
        break;
      case 'replayStory': G.scene = 'story'; UI.storyPanel = 0; break;
      case 'storyNext':
        if (UI.storyPanel < 2) UI.storyPanel++;
        else { G.introSeen = true; G.save(); G.scene = 'play'; }
        break;
      case 'storySkip': G.introSeen = true; G.save(); G.scene = 'play'; break;
      case 'lang': G.lang = G.lang === 'ar' ? 'en' : 'ar'; G.save();
        /* the page itself has to follow the game language: screen readers and
           the browser's own direction handling read <html>, not the canvas */
        document.documentElement.lang = G.lang;
        document.documentElement.dir = (G.lang === 'ar') ? 'rtl' : 'ltr';
        break;
      case 'sound': G.sound = !G.sound; G.save(); if (window.AUD) window.AUD.setMuted(!G.sound); break;
      case 'throw':
        if (G.round === 'idle') G.startCast();
        else if (G.round === 'cast') G.pullUp();
        break;
      case 'buy-depth': G.buy('depth'); break;
      case 'buy-hold': G.buy('hold'); break;
      case 'reward':
        if (window.ADS && window.ADS.show) {
          window.ADS.show('rewarded', function (ok) { if (ok) G.doubleReward(); });
        }
        break;
      case 'continue':
        G.startRound();
        break;
      case 'cards': G.scene = 'cards'; break;
      case 'pearls': G.scene = 'pearls'; break;
      case 'closeCards': G.scene = 'play'; break;
      case 'closePearls': G.scene = 'play'; break;
      case 'settings': G.scene = 'settings'; break;
      case 'sound2': G.sound = !G.sound; G.save(); if (window.AUD) window.AUD.setMuted(!G.sound); break;
      case 'lang2': G.lang = G.lang === 'ar' ? 'en' : 'ar'; G.save();
        document.documentElement.lang = G.lang;
        document.documentElement.dir = (G.lang === 'ar') ? 'rtl' : 'ltr';
        break;
      case 'closeSettings': G.scene = 'play'; break;
      case 'reset':
        G.money = 0; G.best = 0; G.totalItems = 0; G.pearls = 0; G.cardsSeen = [];
        G.locIndex = 0; G.levelProgress = 0; G.depthLvl = 1; G.holdLvl = 1; G.winchLvl = 1; G.rounds = 0;
        G.save(); G.toast('اتصفّرت', 'Reset', 1.8); G.scene = 'play';
        break;
    }
  }

  /* ---------------- main loop ---------------- */
  var cv = document.getElementById('game');
  var ctx = cv.getContext('2d', { alpha: false });
  var scale = 1, ox = 0, oy = 0, dpr = 1;

  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var s = Math.min(vw / W, vh / H);
    scale = s;
    cv.width = Math.round(W * s * dpr);
    cv.height = Math.round(H * s * dpr);
    cv.style.width = Math.round(W * s) + 'px';
    cv.style.height = Math.round(H * s) + 'px';
    ox = (vw - W * s) / 2; oy = (vh - H * s) / 2;
  }
  window.addEventListener('resize', resize);

  function toDesign(clientX, clientY) {
    var r = cv.getBoundingClientRect();
    return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale };
  }

  function touchToDesign(t) { return toDesign(t.clientX, t.clientY); }
  if (!window.PointerEvent) {
    cv.addEventListener('touchstart', function (e) {
      e.preventDefault(); var p = touchToDesign(e.touches[0]); onDown(p.x, p.y);
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      var p = touchToDesign(e.touches[0]); onMove(p.x, p.y);
    }, { passive: true });
    cv.addEventListener('touchend', function () { onUp(); });
  }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    G.pointer.type = e.pointerType || 'mouse';   // touch on a phone, mouse only on a desktop
    var p = toDesign(e.clientX, e.clientY); onDown(p.x, p.y);
  }, { passive: false });
  cv.addEventListener('pointermove', function (e) {
    var p = toDesign(e.clientX, e.clientY); onMove(p.x, p.y);
  }, { passive: true });
  cv.addEventListener('pointerup', function () { onUp(); });
  cv.addEventListener('pointercancel', function () { onUp(); });
  cv.addEventListener('pointerleave', function () { onUp(); });
  var AC_ = null;

  var last = 0;
  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    G.update(dt);
    if (window.AUD) window.AUD.tick();
    UI.hit = UI.buttons;
    UI.buttons = [];
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.save();
    if (G.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * G.shake, (Math.random() - 0.5) * 10 * G.shake);
    ctx.clearRect(-20, -20, W + 40, H + 40);
    if (G.scene === 'title') titleScreen(ctx);
    else if (G.scene === 'story') storyScreen(ctx);
    else if (G.scene === 'cards') cardsScreen(ctx);
    else if (G.scene === 'pearls') pearlsScreen(ctx);
    else {
      SC.drawWorld(ctx);
      hud(ctx);
      if (G.scorePanel) scorePanel(ctx);
      if (G.scene === 'settings') settingsPanel(ctx);
      var t = G.scorePanel ? null : G.toastText();   // a toast must never cover the result panel
      if (t) {
        panel(ctx, 110, 600, 500, 84, 22, 'rgba(9,32,48,0.9)');
        txt(ctx, t, W / 2, 644, 28, '#ffe9a3');
      }
      if (G.stunFlash > 0) {
        ctx.fillStyle = 'rgba(255,90,60,' + (0.35 * G.stunFlash) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();
    requestAnimationFrame(frame);
  }

  G.load();
  if (!G.ctrl) G.layout();
  ART.build();
  SC.init();
  resize();
  requestAnimationFrame(frame);
})();
