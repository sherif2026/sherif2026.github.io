/* سيليا جيمز — وحدة الصوت المشتركة
   أصوات مُولّدة داخل الصفحة بالكامل (Web Audio API).
   لا ملفات صوت، لا طلبات خارجية، تعمل بدون إنترنت. */
(function () {
  'use strict';
  var KEY = 'celia-sound';
  var ctx = null, master = null, muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) { muted = false; }

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = 0.16;           // مستوى منخفض وهادئ
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  function tone(freq, dur, type, vol, delay, glideTo) {
    if (muted) return;
    var c = ensure(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    var v = (vol == null ? 1 : vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  function noise(dur, vol, delay, filterHz) {
    if (muted) return;
    var c = ensure(); if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterHz || 1400;
    var g = c.createGain(); g.gain.value = (vol == null ? 0.5 : vol);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  var FX = {
    tap:      function(){ tone(620, 0.07, 'triangle', 0.5); },
    flip:     function(){ tone(520, 0.08, 'sine', 0.55, 0, 700); },
    match:    function(){ tone(660, 0.10, 'sine', 0.6); tone(880, 0.14, 'sine', 0.5, 0.09); },
    mismatch: function(){ tone(300, 0.10, 'triangle', 0.45, 0, 200); },
    pop:      function(){ tone(430, 0.06, 'sine', 0.35, 0, 620); },
    hit:      function(){ tone(240, 0.07, 'square', 0.35); noise(0.07, 0.35, 0, 900); },
    miss:     function(){ tone(160, 0.10, 'sine', 0.30); },
    eat:      function(){ tone(520, 0.06, 'square', 0.30); tone(760, 0.06, 'square', 0.25, 0.05); },
    move:     function(){ tone(330, 0.06, 'triangle', 0.40); },
    drop:     function(){ tone(420, 0.09, 'sine', 0.45, 0, 300); },
    puck:     function(){ noise(0.05, 0.30, 0, 2200); tone(520, 0.04, 'triangle', 0.25); },
    goal:     function(){ tone(392, 0.12, 'sine', 0.5); tone(523, 0.16, 'sine', 0.45, 0.10); },
    tick:     function(){ tone(1250, 0.025, 'square', 0.18); },
    levelup:  function(){ tone(523, 0.10, 'sine', 0.45); tone(659, 0.12, 'sine', 0.42, 0.09); },
    win:      function(){ [523,659,784,1047].forEach(function(f,i){ tone(f, 0.16, 'sine', 0.5, i*0.10); }); },
    lose:     function(){ [440,349,262].forEach(function(f,i){ tone(f, 0.18, 'sine', 0.42, i*0.11); }); },
    tone1:    function(){ tone(261.63, 0.20, 'sine', 0.55); },
    tone2:    function(){ tone(329.63, 0.20, 'sine', 0.55); },
    tone3:    function(){ tone(392.00, 0.20, 'sine', 0.55); },
    tone4:    function(){ tone(493.88, 0.20, 'sine', 0.55); }
  };

  function play(name) { var f = FX[name]; if (f) { try { f(); } catch (e) {} } }

  // عجلة الحظ: نقرات متباعدة تتباطأ ثم نغمة الفوز
  function spin(ms) {
    if (muted) return;
    var t = 0, step = 45, total = ms || 2200;
    (function ticker() {
      if (t > total) { play('win'); return; }
      play('tick');
      t += step; step *= 1.12;
      setTimeout(ticker, Math.min(step, 400));
    })();
  }

  function setMuted(v) {
    muted = !!v;
    try { localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) {}
    var b = document.getElementById('celia-mute');
    if (b) { b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-label', muted ? 'تشغيل الصوت' : 'كتم الصوت'); b.setAttribute('aria-pressed', muted ? 'true' : 'false'); }
    if (muted && master) { try { master.gain.value = 0; } catch (e) {} }
    else if (master) { try { master.gain.value = 0.16; } catch (e) {} }
  }

  // إظهار زر الكتم على كل صفحة لعبة
  function mountToggle() {
    if (document.getElementById('celia-mute')) return;
    var b = document.createElement('button');
    b.id = 'celia-mute';
    b.type = 'button';
    b.textContent = muted ? '🔇' : '🔊';
    b.setAttribute('aria-label', muted ? 'تشغيل الصوت' : 'كتم الصوت');
    b.setAttribute('aria-pressed', muted ? 'true' : 'false');
    /* the toggle lives inside the game header when there is one, so it never
       floats over the win screen or any other overlay */
    var header = document.getElementById('game-title');
    if (header) { header.style.position = 'relative'; }
    b.style.cssText = (header
        ? 'position:absolute;top:50%;left:10px;transform:translateY(-50%);z-index:2;'
        : 'position:fixed;top:10px;left:10px;z-index:50;') +
      'width:42px;height:42px;border-radius:50%;' +
      'border:1px solid rgba(199,210,254,.35);background:rgba(17,24,39,.72);color:#eef2ff;font-size:18px;' +
      'line-height:1;display:grid;place-items:center;cursor:pointer;padding:0;backdrop-filter:blur(6px);' +
      '-webkit-tap-highlight-color:transparent';
    b.addEventListener('click', function (e) { e.stopPropagation(); setMuted(!muted); if (!muted) play('tap'); });
    (document.getElementById('game-title') || document.body).appendChild(b);
  }

  // فتح الصوت عند أول لمسة أو ضغطة مفتاح — لا تشغيل تلقائي
  function unlock() { ensure(); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { once: true, passive: true });
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountToggle);
  else mountToggle();


  var lastTap = 0;
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (!t.closest('button, a, .card, .hole, .p')) return;
    if (t.closest('#celia-mute')) return;
    var now = Date.now();
    if (now - lastTap < 90) return;
    lastTap = now;
    play('tap');
  }, true);

  window.CeliaSound = {
    play: play, spin: spin, setMuted: setMuted,
    isMuted: function () { return muted; },
    state: function () { return ctx ? ctx.state : 'none'; },
    _ctx: function () { return ctx; },
    unlock: unlock
  };
})();
