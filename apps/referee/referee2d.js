/* ============================================================
   Referee Call — 2D mode
   Runs only when the 3D renderer could not start (no WebGL).
   Same incidents, same wheel, same calls, same scoring, same
   result screen. Drawn top-down on a plain 2D canvas.
   ES5 only: this page also runs in Chromium 52 WebViews.
   ============================================================ */
(function () {
  'use strict';

  /* Nothing to do when the 3D path is alive. */
  if (!window.__failed) return;

  var T = window.celiaT || function (s) { return s; };
  var INC = window.RF_INCIDENTS || [];
  var EXTRA = window.RF_EXTRA || [];
  var CALLS = window.RF_CALLS || {};
  if (!INC.length) return;

  var cvs = document.getElementById('c');
  if (!cvs) return;
  var ctx = null;
  try { ctx = cvs.getContext('2d'); } catch (e) { ctx = null; }
  if (!ctx) return; /* no 2D either: leave the honest message alone */

  /* ---------- teams ---------- */
  var COLORS = [0x2f6fe0, 0xd93a34, 0xe8eef5, 0x22a06b, 0xf5c518, 0x1b1f28, 0x7c3aed, 0xe8721e];
  var team = { A: { name: T('الأول'), color: 0x2f6fe0 }, B: { name: T('الثاني'), color: 0xd93a34 } };
  var packOpen = false;

  function hex(c) { return '#' + ('000000' + c.toString(16)).slice(-6); }
  function ease(t) { return t * t * (3 - 2 * t); }
  function L(a, b, t) { return a + (b - a) * t; }
  function clamp01(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }

  /* ---------- state ---------- */
  var G = {
    mode: 'ready', step: 0, total: 4, score: 0, streak: 0, correct: 0,
    inc: null, t: 0, banner: '', bannerT: 0, flash: 0, flashCol: '#fff',
    list: [], card: null, cardT: 0
  };

  /* ---------- put the start screen back ---------- */
  var elStart = document.getElementById('s-start');
  var elOver = document.getElementById('s-result');
  var elBtn = document.getElementById('btn-start');
  var elScore = document.getElementById('score');
  var elStep = document.getElementById('step');
  var elCallwrap = document.getElementById('callwrap');
  var elCall = document.getElementById('call');
  var elWheel = document.getElementById('wheel');
  var elRing = document.getElementById('ring');
  var elHub = document.getElementById('hub');

  if (elStart) {
    var h = elStart.querySelector('h1');
    if (h) h.textContent = T('الحكم');
    var p = elStart.querySelector('.sub');
    if (p) p.innerHTML = T('اختر الفريقين، ثم أربع حالات') + '<br>' + T('أنت الحكم: عجلة القرار والبطاقة بيدك');
  }
  if (elBtn) { elBtn.style.display = ''; elBtn.textContent = T('ابدأ المباراة'); }
  window.__failed = false;
  window.__booted = true; /* keep the global error hook from wiping the screen */

  var elBanner = document.createElement('div');
  elBanner.style.cssText = 'position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:8;pointer-events:none;' +
    'background:rgba(4,20,13,.72);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:8px 18px;' +
    'color:#fde68a;font-weight:900;font-size:16px;opacity:0;transition:opacity .18s;white-space:nowrap';
  document.body.appendChild(elBanner);

  var elFlash = document.createElement('div');
  elFlash.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9;pointer-events:none;opacity:0';
  document.body.appendChild(elFlash);

  /* ---------- sound ---------- */
  var AC = null;
  function audio() {
    if (AC) return AC;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; }
    return AC;
  }
  function tone(freq, dur, type, vol, delay) {
    var a = audio(); if (!a) return;
    try {
      if (a.state === 'suspended') a.resume();
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      o.connect(g); g.connect(a.destination);
      var t0 = a.currentTime + (delay || 0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol || 0.12, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.18));
      o.start(t0); o.stop(t0 + (dur || 0.18) + 0.03);
    } catch (e) { }
  }
  function sWhistle() { tone(1750, 0.16, 'square', 0.07); tone(2100, 0.16, 'square', 0.05, 0.03); }
  function sGood() { tone(523, 0.13, 'triangle', 0.12); tone(784, 0.16, 'triangle', 0.11, 0.12); }
  function sBad() { tone(190, 0.28, 'sawtooth', 0.12); tone(140, 0.3, 'sawtooth', 0.1, 0.12); }
  function sCard() { tone(400, 0.1, 'square', 0.08); }
  function sTick() { tone(900, 0.04, 'square', 0.03); }

  /* ---------- canvas sizing ---------- */
  var W = 0, H = 0, SC = 16, CX = 0, CY = 0, DPR = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
    try { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); } catch (e) { }
    /* the action window: 26 world units across, 22 down */
    SC = Math.min(W / 26, H / 22);
    CX = W / 2;
    CY = H * 0.5 - SC * 1.2;
    buildWheel();
  }
  function sx(x) { return CX + x * SC; }
  function sy(z) { return CY + z * SC; }

  /* ---------- pitch ---------- */
  function pitch() {
    ctx.fillStyle = '#0a2418';
    ctx.fillRect(0, 0, W, H);
    /* grass stripes */
    var i;
    for (i = -12; i < 12; i++) {
      if (i % 2) continue;
      ctx.fillStyle = 'rgba(28,122,74,.55)';
      ctx.fillRect(0, sy(i), W, SC);
    }
    ctx.strokeStyle = 'rgba(240,255,250,.55)';
    ctx.lineWidth = Math.max(1.5, SC * 0.09);
    /* goal line */
    ctx.beginPath(); ctx.moveTo(sx(-13), sy(-10)); ctx.lineTo(sx(13), sy(-10)); ctx.stroke();
    /* touchlines */
    ctx.beginPath(); ctx.moveTo(sx(-13), sy(-10)); ctx.lineTo(sx(-13), sy(11)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx(13), sy(-10)); ctx.lineTo(sx(13), sy(11)); ctx.stroke();
    /* penalty box */
    ctx.strokeRect(sx(-9), sy(-10), 18 * SC, 5.6 * SC);
    /* six-yard box */
    ctx.strokeRect(sx(-4.6), sy(-10), 9.2 * SC, 2.2 * SC);
    /* penalty spot */
    ctx.beginPath(); ctx.arc(sx(0), sy(-6.6), Math.max(1.5, SC * 0.1), 0, Math.PI * 2); ctx.fillStyle = 'rgba(240,255,250,.8)'; ctx.fill();
    /* goal */
    ctx.strokeStyle = 'rgba(240,255,250,.9)';
    ctx.strokeRect(sx(-3.66), sy(-11.1), 7.32 * SC, 1.1 * SC);
  }

  /* ---------- actors ---------- */
  function dot(x, z, color, num, r) {
    var px = sx(x), py = sy(z), rad = (r || 0.62) * SC;
    ctx.beginPath(); ctx.arc(px, py + rad * 0.28, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = Math.max(1, SC * 0.06); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
    if (num) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + Math.max(8, Math.round(rad * 0.95)) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(num), px, py + 0.5);
    }
  }
  function ball(x, z) {
    var px = sx(x), py = sy(z), rad = Math.max(3.2, SC * 0.24);
    ctx.beginPath(); ctx.arc(px, py + rad * 0.35, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill();
    ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fillStyle = '#f7fbff'; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(6,19,13,.5)'; ctx.stroke();
  }
  function ring(x, z, col) {
    var px = sx(x), py = sy(z), rad = SC * 0.95;
    ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, SC * 0.12); ctx.stroke();
  }
  function limb(x1, z1, x2, z2, col, w) {
    ctx.beginPath(); ctx.moveTo(sx(x1), sy(z1)); ctx.lineTo(sx(x2), sy(z2));
    ctx.strokeStyle = col; ctx.lineWidth = w || Math.max(2, SC * 0.13); ctx.lineCap = 'round'; ctx.stroke();
  }
  function offsideLine(z) {
    ctx.save();
    ctx.setLineDash([Math.max(4, SC * 0.35), Math.max(3, SC * 0.25)]);
    ctx.strokeStyle = 'rgba(250,204,21,.85)';
    ctx.lineWidth = Math.max(2, SC * 0.1);
    ctx.beginPath(); ctx.moveTo(sx(-13), sy(z)); ctx.lineTo(sx(13), sy(z)); ctx.stroke();
    ctx.restore();
  }

  /* ---------- the eleven incidents, drawn from above ----------
     Each returns the cast for time t in 0..1. */
  var A0 = [-2.4, -3.6], B0 = [0.9, -4.6], R0 = [3.4, 1.2], K0 = [0, -9.2];
  var CA = '#2f6fe0', CB = '#d93a34', CR = '#f5c518';

  function cast(inc, t) {
    var anim = inc && inc.anim ? inc.anim : 'fair';
    /* every incident carries its own zone in incidents.js: the call has to match the picture */
    var zone = (inc && inc.zone) ? inc.zone : 'open';
    var e = ease(clamp01(t));
    var out = { actors: [], ball: [0, 0], marks: [] };
    var a = CA, b = CB;
    if (team.A.color) a = hex(team.A.color);
    if (team.B.color) b = hex(team.B.color);
    var ref = [R0[0], R0[1]];

    function act(list) { out.actors = list; }

    if (anim === 'fair') {
      var ax = L(A0[0], -1.4, e), az = L(A0[1], -5.2, e);
      var bx = L(B0[0], -0.2, e), bz = L(B0[1], -5.2, e);
      act([[ax, az, a, 9], [bx, bz, b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [L(ax, 0.6, e), L(az, -6.8, e)];
      if (e > 0.45) out.marks.push(['ring', (ax + bx) / 2, az, 'rgba(255,255,255,.65)']);
    } else if (anim === 'tackle') {
      var k = Math.pow(clamp01(t), 0.55);
      var bx2 = L(B0[0], -1.9, k), bz2 = L(B0[1], -4.6, k);
      act([[L(A0[0], -3.1, e), L(A0[1], -5.5, e), a, 9], [bx2, bz2, b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [L(-2.0, 3.6, e), L(-4.4, -5.0, e)];
      if (e > 0.4) out.marks.push(['ring', bx2, bz2, 'rgba(255,210,120,.8)']);
    } else if (anim === 'hand') {
      var hx = L(A0[0], -2.2, e), hz = L(A0[1], -5.6, e);
      act([[hx, hz, a, 9], [L(B0[0], 0.2, e), L(B0[1], -5.0, e), b, 4], [ref[0], ref[1], CR, '']]);
      var bx3 = L(hx, hx - 0.1, e), bz3 = L(-3.0, -6.4, e);
      out.ball = [bx3, bz3];
      if (e > 0.35) {
        out.marks.push(['limb', hx, hz, hx - 0.15, hz - 0.85, a]);
        out.marks.push(['ring', hx - 0.15, hz - 0.85, 'rgba(255,255,255,.75)']);
      }
    } else if (anim === 'dive') {
      var dx = L(A0[0], -1.6, e), dz = L(A0[1], -6.2, e);
      var fell = e > 0.6;
      act([[dx, dz, a, 9], [1.2, -5.4, b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [dx + 1.1, dz + 0.4];
      if (fell) {
        ctx.save();
        out.marks.push(['fall', dx, dz, a]);
        ctx.restore();
      }
    } else if (anim === 'push') {
      var px1 = L(A0[0], -2.9, e), pz1 = L(A0[1], -5.6, e);
      var px2 = L(B0[0], -2.0, e), pz2 = L(B0[1], -5.0, e);
      act([[px1, pz1, a, 9], [px2, pz2, b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [-3.6, -4.6];
      if (e > 0.35) out.marks.push(['limb', px1, pz1, px2, pz2, 'rgba(255,255,255,.6)']);
    } else if (anim === 'offside') {
      act([[-0.6, -7.0, a, 9], [1.2, -5.6, b, 4], [-2.6, -5.6, b, 3], [ref[0], ref[1], CR, '']]);
      out.ball = [L(2.2, 0.4, e), L(-2.6, -6.4, e)];
      out.marks.push(['offside', -5.6]);
    } else if (anim === 'dissent') {
      var wx = L(A0[0], 2.4, e), wz = L(A0[1], 0.4, e);
      act([[wx, wz, a, 9], [3.0, 1.0, CR, ''], [0.9, -4.6, b, 4]]);
      out.ball = [-3.4, -4.0];
      if (e > 0.5) {
        var w = Math.sin(G.t * 12) * 0.5;
        out.marks.push(['limb', wx, wz, wx + 0.55, wz - 0.35 + w, a]);
        out.marks.push(['limb', wx, wz, wx - 0.55, wz - 0.35 - w, a]);
      }
    } else if (anim === 'keeper') {
      var kx = L(K0[0], -1.7, e), kz = L(K0[1], -9.0, e);
      act([[1.6, -4.4, a, 9], [kx, kz, b, 1], [ref[0], ref[1], CR, '']]);
      out.ball = [L(1.8, -1.5, e), L(-4.0, -8.9, e)];
      if (e > 0.7) out.marks.push(['ring', -1.5, -8.9, 'rgba(255,255,255,.7)']);
    } else if (anim === 'wall') {
      var jump = Math.sin(Math.PI * clamp01(t)) * 0.28;
      act([[1.9, -1.9, a, 9], [-1.6, -5.2 - jump, b, 4], [0, -5.2 - jump, b, 5], [1.6, -5.2 - jump, b, 6], [ref[0], ref[1], CR, '']]);
      out.ball = [L(1.8, 0.1, e), L(-2.1, -4.9, e)];
    } else if (anim === 'scramble') {
      var bx4 = 1.2 * Math.sin(G.t * 3), bz4 = -6.4 + 1.0 * Math.cos(G.t * 4);
      act([[-0.6, -6.2, a, 9], [0.7, -6.9, b, 4], [0, -9.0, b, 1], [ref[0], ref[1], CR, '']]);
      out.ball = [bx4, bz4];
    } else if (anim === 'behind') {
      var ax5 = L(A0[0], -2.2, e), az5 = L(A0[1], -5.6, e);
      act([[ax5, az5, a, 9], [L(-2.3, -2.1, e), L(-2.9, -4.5, e), b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [L(-2.2, -3.4, e), L(-4.4, -5.1, e)];
      if (e > 0.55) out.marks.push(['ring', -2.2, -4.6, 'rgba(255,210,120,.8)']);
    } else {
      /* fair contact as the safe default */
      act([[A0[0], A0[1], a, 9], [B0[0], B0[1], b, 4], [ref[0], ref[1], CR, '']]);
      out.ball = [A0[0] + 0.6, A0[1] - 0.6];
    }

    /* the offside picture draws its own line and the wall stands where a wall stands,
       so those two keep their own geometry; everything else moves to its zone */
    if (anim !== 'offside' && anim !== 'wall') {
      var dz = zone === 'box' ? -2.8 : (zone === 'open' ? 3.6 : 0);
      if (dz) {
        var i2;
        for (i2 = 0; i2 < out.actors.length; i2++) out.actors[i2][1] += dz;
        out.ball = [out.ball[0], out.ball[1] + dz];
        for (i2 = 0; i2 < out.marks.length; i2++) {
          if (out.marks[i2][0] === 'ring') out.marks[i2][2] += dz;
          else if (out.marks[i2][0] === 'limb') { out.marks[i2][2] += dz; out.marks[i2][4] += dz; }
        }
      }
    }
    /* the keeper stands on the line the call depends on: deep for a foul inside the box,
       off his line for a push before the ball */
    if (anim === 'keeper') {
      var kz = (zone === 'edge') ? -5.0 : -7.6;
      var i3;
      for (i3 = 0; i3 < out.actors.length; i3++) {
        if (out.actors[i3][3] === 1) out.actors[i3][1] = kz;
      }
    }
    return out;
  }

  function draw() {
    pitch();
    /* the start and result screens sit over a calm pitch, never over the action */
    if (G.mode === 'ready' || G.mode === 'result') {
      ctx.fillStyle = 'rgba(3,16,10,.62)';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    var f;
    if (G.inc) f = cast(G.inc, G.mode === 'build' ? G.t : 1);
    else f = cast(null, 0);

    var i;
    for (i = 0; i < f.marks.length; i++) {
      var m = f.marks[i];
      if (m[0] === 'ring') ring(m[1], m[2], m[3]);
      else if (m[0] === 'limb') limb(m[1], m[2], m[3], m[4], m[5], Math.max(2, SC * 0.1));
      else if (m[0] === 'offside') offsideLine(m[1]);
      else if (m[0] === 'fall') {
        ctx.beginPath();
        ctx.ellipse ? ctx.ellipse(sx(m[1]), sy(m[2]), SC * 0.95, SC * 0.5, 0, 0, Math.PI * 2)
          : ctx.arc(sx(m[1]), sy(m[2]), SC * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = m[3]; ctx.fill();
      }
    }
    for (i = 0; i < f.actors.length; i++) {
      var a = f.actors[i];
      dot(a[0], a[1], a[2], a[3]);
    }
    ball(f.ball[0], f.ball[1]);
  }

  /* ---------- wheel ---------- */
  var OPTS = [
    { k: 'on', t: T('استمرار'), c: '#3ddc97' },
    { k: 'fk', t: T('خطأ'), c: '#5aa9f7' },
    { k: 'pen', t: T('بينالتي'), c: '#25d0e8' },
    { k: 'yellow', t: T('أصفر'), c: '#f5c518' },
    { k: 'red', t: T('أحمر'), c: '#ee4b45' }
  ];
  var WHEEL = { open: false, rot: 0, drag: false, last: 0, moved: 0, R: 0 };

  function buildWheel() {
    if (!elWheel) return;
    var R = Math.min(W * 0.30, H * 0.128);
    WHEEL.R = R;
    elWheel.style.width = (R * 2) + 'px';
    elWheel.style.height = (R * 2) + 'px';
    var hub = R * 0.50;
    if (elHub) {
      elHub.style.width = hub + 'px'; elHub.style.height = hub + 'px';
      elHub.style.margin = (-hub / 2) + 'px 0 0 ' + (-hub / 2) + 'px';
      elHub.style.fontSize = Math.max(10, R * 0.155) + 'px';
    }
    var size = Math.max(36, R * 0.56);
    elRing.innerHTML = '';
    var i;
    for (i = 0; i < 5; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'seg'; b.textContent = OPTS[i].t;
      b.style.width = size + 'px'; b.style.height = size + 'px';
      b.style.margin = (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px';
      b.style.background = OPTS[i].c;
      b.style.borderRadius = '50%';
      b.style.fontSize = Math.max(10, R * 0.125) + 'px';
      b.setAttribute('data-k', OPTS[i].k);
      var ang = -90 + i * 72;
      b.style.transform = 'rotate(' + ang + 'deg) translateY(-' + (R * 0.70) + 'px) rotate(' + (-ang) + 'deg)';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (G.mode === 'decide') makeCall(this.getAttribute('data-k'));
      });
      elRing.appendChild(b);
    }
    elRing.style.transition = 'none';
    elRing.style.transform = 'rotate(' + WHEEL.rot + 'deg)';
  }
  function setRingRot(r, smooth) {
    WHEEL.rot = r;
    elRing.style.transition = smooth ? 'transform .22s cubic-bezier(.2,.9,.3,1)' : 'none';
    elRing.style.transform = 'rotate(' + r + 'deg)';
  }
  function hotIndex() {
    var i = Math.round(-WHEEL.rot / 72);
    i = ((i % 5) + 5) % 5;
    return i;
  }
  function markHot(i) {
    var kids = elRing.children;
    for (var j = 0; j < kids.length; j++) kids[j].className = 'seg' + (j === i ? ' hot' : '');
  }

  /* Chromium 52 has no PointerEvent: fall back to mouse and touch so the wheel still turns */
  var HAS_POINTER = !!window.PointerEvent;
  function wheelDown(clientX, clientY) {
    if (G.mode !== 'decide' || !elWheel) return;
    WHEEL.drag = true; WHEEL.moved = 0;
    var r = elWheel.getBoundingClientRect();
    WHEEL.last = Math.atan2(clientY - (r.top + WHEEL.R), clientX - (r.left + WHEEL.R));
  }
  function wheelMove(clientX, clientY) {
    if (!WHEEL.drag || !elWheel) return;
    var r = elWheel.getBoundingClientRect();
    var a = Math.atan2(clientY - (r.top + WHEEL.R), clientX - (r.left + WHEEL.R));
    var d = a - WHEEL.last;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    WHEEL.last = a; WHEEL.moved += Math.abs(d);
    if (WHEEL.moved > 0.10) {
      var before = hotIndex();
      setRingRot(WHEEL.rot + d * 180 / Math.PI, false);
      var now = hotIndex();
      if (now !== before) { markHot(now); sTick(); }
    }
  }
  function wheelUp() {
    if (!WHEEL.drag) return;
    WHEEL.drag = false;
    if (WHEEL.moved > 0.16) {
      var i = hotIndex();
      setRingRot(-i * 72, true); markHot(i);
      setTimeout(function () { if (G.mode === 'decide') makeCall(OPTS[i].k); }, 110);
    }
  }

  if (!HAS_POINTER) {
    if (elWheel) elWheel.addEventListener('mousedown', function (e) { wheelDown(e.clientX, e.clientY); });
    window.addEventListener('mousemove', function (e) { wheelMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', wheelUp);
    if (elWheel) elWheel.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length) wheelDown(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length) wheelMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    window.addEventListener('touchend', wheelUp, { passive: true });
  }

  if (HAS_POINTER && elWheel) {
    elWheel.addEventListener('pointerdown', function (e) {
      if (G.mode !== 'decide') return;
      WHEEL.drag = true; WHEEL.moved = 0;
      var r = elWheel.getBoundingClientRect();
      WHEEL.last = Math.atan2(e.clientY - (r.top + WHEEL.R), e.clientX - (r.left + WHEEL.R));
    }, { passive: true });
  }
  if (HAS_POINTER) window.addEventListener('pointermove', function (e) {
    if (!WHEEL.drag || !elWheel) return;
    var r = elWheel.getBoundingClientRect();
    var a = Math.atan2(e.clientY - (r.top + WHEEL.R), e.clientX - (r.left + WHEEL.R));
    var d = a - WHEEL.last;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    WHEEL.last = a; WHEEL.moved += Math.abs(d);
    if (WHEEL.moved > 0.10) {
      var before = hotIndex();
      setRingRot(WHEEL.rot + d * 180 / Math.PI, false);
      var now = hotIndex();
      if (now !== before) { markHot(now); sTick(); }
    }
  }, { passive: true });
  if (HAS_POINTER) window.addEventListener('pointerup', function () {
    if (!WHEEL.drag) return;
    WHEEL.drag = false;
    if (WHEEL.moved > 0.16) {
      var i = hotIndex();
      setRingRot(-i * 72, true); markHot(i);
      setTimeout(function () { if (G.mode === 'decide') makeCall(OPTS[i].k); }, 110);
    }
  }, { passive: true });

  /* ---------- teams ---------- */
  function buildSwatches(el, key) {
    if (!el) return;
    el.innerHTML = '';
    var i;
    for (i = 0; i < COLORS.length; i++) {
      (function (c) {
        var s = document.createElement('i');
        s.style.background = hex(c);
        if (team[key].color === c) s.className = 'on';
        s.addEventListener('click', function (e) {
          e.stopPropagation();
          team[key].color = c;
          buildSwatches(el, key);
          applyTeamUI();
        });
        el.appendChild(s);
      })(COLORS[i]);
    }
  }
  function applyTeamUI() {
    var a = document.getElementById('dotA'), b = document.getElementById('dotB');
    if (a) a.style.background = hex(team.A.color);
    if (b) b.style.background = hex(team.B.color);
    var na = document.getElementById('teamA'), nb = document.getElementById('teamB');
    if (na) na.textContent = team.A.name;
    if (nb) nb.textContent = team.B.name;
  }
  function readTeamInputs() {
    var a = document.getElementById('nameA'), b = document.getElementById('nameB');
    if (a && a.value.trim()) team.A.name = a.value.trim().slice(0, 10);
    if (b && b.value.trim()) team.B.name = b.value.trim().slice(0, 10);
    applyTeamUI();
  }

  /* ---------- match ---------- */
  function pickIncidents() {
    var pool = INC.slice();
    if (packOpen) pool = pool.concat(EXTRA);
    var out = [];
    for (var i = 0; i < G.total; i++) out.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
    return out;
  }

  function startMatch() {
    try { if (window.Android && typeof Android.hidePromo === 'function') Android.hidePromo(); } catch (e) { }
    try { if (window.Android && typeof Android.onGameOpen === 'function') Android.onGameOpen(); } catch (e) { }
    audio();
    readTeamInputs();
    G.list = pickIncidents();
    G.step = 0; G.score = 0; G.streak = 0; G.correct = 0;
    G.banner = ''; G.bannerT = 0; G.card = null; G.cardT = 0;
    if (elStart) elStart.classList.add('hide');
    if (elOver) elOver.classList.add('hide');
    if (elScore) elScore.textContent = '0';
    elBanner.style.opacity = '0';
    nextIncident();
  }

  function nextIncident() {
    if (G.step >= G.total) { endMatch(); return; }
    G.inc = G.list[G.step];
    G.mode = 'build'; G.t = 0;
    WHEEL.open = false;
    if (elWheel) elWheel.classList.remove('on');
    if (elCallwrap) elCallwrap.classList.remove('show');
    if (elStep) elStep.textContent = (G.step + 1) + '/' + G.total;
  }

  function askDecision() {
    G.mode = 'decide';
    if (elCall) elCall.textContent = G.inc.txt;
    if (elCallwrap) elCallwrap.classList.add('show');
    WHEEL.open = true;
    setRingRot(0, false); markHot(0);
    if (elWheel) elWheel.classList.add('on');
    sWhistle();
  }

  function makeCall(key) {
    if (G.mode !== 'decide') return;
    var inc = G.inc;
    var ok = (key === inc.ok) || (inc.ok2 && key === inc.ok2);
    WHEEL.open = false;
    if (elWheel) elWheel.classList.remove('on');
    if (elCallwrap) elCallwrap.classList.remove('show');
    if (ok) {
      G.score += 100 + G.streak * 50; G.streak++; G.correct++;
      G.banner = (key === inc.ok) ? T('قرار صح') : T('مقبول');
      elFlash.style.background = 'rgba(134,239,172,.30)';
      sGood();
      if (key === 'yellow' || key === 'red') showCard(key);
    } else {
      G.score = Math.max(0, G.score - 50); G.streak = 0;
      G.banner = T('قرار خطأ: ') + CALLS[inc.ok];
      elFlash.style.background = 'rgba(252,165,165,.30)';
      sBad();
      if (inc.ok === 'yellow' || inc.ok === 'red') showCard(inc.ok);
    }
    G.bannerT = 1.9; G.flash = 0.45;
    elBanner.textContent = G.banner; elBanner.style.opacity = '1';
    if (elCallwrap) elCallwrap.classList.remove('show');
    if (elScore) elScore.textContent = String(G.score);
    G.mode = 'react'; G.t = 0;
  }

  function showCard(k) {
    G.card = k; G.cardT = 0;
    sCard();
    var col = (k === 'yellow') ? '#f5c518' : '#d21f1a';
    var c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:50%;top:38%;width:34px;height:48px;margin:-24px 0 0 -17px;border-radius:4px;z-index:7;pointer-events:none;' +
      'background:' + col + ';box-shadow:0 6px 18px rgba(0,0,0,.5);transition:opacity .3s';
    document.body.appendChild(c);
    setTimeout(function () { c.style.opacity = '0'; }, 1100);
    setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 1500);
  }

  function endMatch() {
    G.mode = 'result';
    var rs = document.getElementById('rScore');
    if (rs) rs.textContent = String(G.score);
    var v = '', ic = '';
    if (G.correct === 4) {
      v = T('حكم ممتاز');
      ic = '<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="26" fill="#facc15"/><path d="M32 14l5.6 11.4 12.4 1.8-9 8.8 2.1 12.4L32 42.6l-11.1 5.8 2.1-12.4-9-8.8 12.4-1.8z" fill="#7c4a03"/></svg>';
    } else if (G.correct === 3) {
      v = T('قرارات جيدة');
      ic = '<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="26" fill="#34d399"/><path d="M20 33l8 8 16-17" stroke="#06281d" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    } else if (G.correct === 2) {
      v = T('تحتاج تركيز');
      ic = '<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="26" fill="#fbbf24"/><circle cx="24" cy="27" r="3.4" fill="#3b2205"/><circle cx="40" cy="27" r="3.4" fill="#3b2205"/><path d="M22 43c6-5 14-5 20 0" stroke="#3b2205" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
    } else {
      v = T('المباراة صعبة');
      ic = '<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="26" fill="#f87171"/><circle cx="24" cy="26" r="3.4" fill="#3b0a0a"/><circle cx="40" cy="26" r="3.4" fill="#3b0a0a"/><path d="M22 44c6 5 14 5 20 0" stroke="#3b0a0a" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
    }
    var ri = document.getElementById('rIcon'); if (ri) ri.innerHTML = ic;
    var rv = document.getElementById('rVerdict'); if (rv) rv.textContent = v + ' · ' + G.correct + '/4';
    if (elOver) elOver.classList.remove('hide');
    try { if (window.Android && typeof Android.onGameClose === 'function') Android.onGameClose(); } catch (e) { }
  }

  /* ---------- loop ---------- */
  var last = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    var now = ts || 0;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;

    if (G.mode === 'build') {
      G.t += dt / 2.6;
      if (G.t >= 1) { G.t = 1; askDecision(); }
    } else if (G.mode === 'react') {
      G.t += dt;
      if (G.bannerT > 0) {
        G.bannerT -= dt;
        if (G.bannerT <= 0) elBanner.style.opacity = '0';
      }
      if (G.flash > 0) G.flash = Math.max(0, G.flash - dt);
      if (G.t > 1.6) { if (elBanner) elBanner.style.opacity = '0'; G.step++; nextIncident(); }
    }
    if (G.flash > 0) elFlash.style.opacity = String(G.flash * 0.55);
    else elFlash.style.opacity = '0';

    draw();
  }

  /* ---------- wiring ---------- */
  var btnStart = document.getElementById('btn-start');
  if (btnStart) btnStart.addEventListener('click', function (e) { e.stopPropagation(); startMatch(); });
  var btnAgain = document.getElementById('btn-again');
  if (btnAgain) btnAgain.addEventListener('click', function (e) { e.stopPropagation(); startMatch(); });
  var btnPack = document.getElementById('btn-pack');
  if (btnPack) btnPack.addEventListener('click', function () {
    if (packOpen) return;
    try {
      if (window.Android && typeof window.Android.showRewardedAd === 'function') {
        window.Android.showRewardedAd();
        return;
      }
    } catch (e) { }
  });
  window.onRewardedAdCompleted = function () {
    packOpen = true;
    if (btnPack) { btnPack.textContent = T('الحزمة الإضافية مفتوحة ✓'); btnPack.disabled = true; btnPack.className = 'start ghost unlocked'; }
  };

  window.addEventListener('keydown', function (e) {
    if (G.mode === 'decide') {
      var map = { '1': 'on', '2': 'fk', '3': 'pen', '4': 'yellow', '5': 'red' };
      if (map[e.key]) { makeCall(map[e.key]); e.preventDefault(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { var i = hotIndex(); setRingRot(-((i + 4) % 5) * 72, true); markHot((i + 4) % 5); sTick(); e.preventDefault(); return; }
      if (e.key === 'ArrowRight' || e.key === 'd') { var i2 = hotIndex(); setRingRot(-((i2 + 1) % 5) * 72, true); markHot((i2 + 1) % 5); sTick(); e.preventDefault(); return; }
      if (e.key === 'Enter' || e.key === ' ') { makeCall(OPTS[hotIndex()].k); e.preventDefault(); return; }
    }
    if ((e.key === ' ' || e.key === 'Enter') && (G.mode === 'ready' || G.mode === 'result')) { startMatch(); e.preventDefault(); }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 140); });

  buildSwatches(document.getElementById('swA'), 'A');
  buildSwatches(document.getElementById('swB'), 'B');
  applyTeamUI();
  resize();
  G.inc = INC[0];
  requestAnimationFrame(loop);
})();
