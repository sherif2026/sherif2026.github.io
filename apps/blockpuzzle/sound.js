/* ============================================================
   Celia Games - Block Puzzle: sound.
   Synthesised, no audio files, so the APK carries nothing extra.
   Muted is muted: the switch is stored and applied on start.
   ============================================================ */
(function () {
  'use strict';

  var AC = null, master = null, muted = false;

  function ac() {
    if (AC) return AC;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      AC = new C();
      master = AC.createGain();
      master.gain.value = 0.5;
      master.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }

  function resume() {
    try { if (AC && AC.state === 'suspended') AC.resume(); } catch (e) {}
  }

  function tone(freq, dur, type, vol, when, glideTo) {
    var a = ac();
    if (!a || muted) return;
    var t0 = a.currentTime + (when || 0);
    var o = a.createOscillator();
    var g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, glideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol === undefined ? 0.20 : vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, when) {
    var a = ac();
    if (!a || muted) return;
    var n = Math.floor(a.sampleRate * dur);
    var buf = a.createBuffer(1, n, a.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = a.createBufferSource();
    src.buffer = buf;
    var g = a.createGain();
    g.gain.value = vol === undefined ? 0.10 : vol;
    var f = a.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1600;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(a.currentTime + (when || 0));
  }

  var SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  var SFX = {
    setMuted: function (m) { muted = !!m; if (!muted) resume(); },
    isMuted: function () { return muted; },
    resume: resume,
    play: function (name, arg) {
      if (muted) return;
      resume();
      switch (name) {
        case 'tick':
          tone(880, 0.05, 'sine', 0.09);
          break;
        case 'place':
          tone(320, 0.10, 'triangle', 0.16, 0, 220);
          noise(0.05, 0.05);
          break;
        case 'clear':
          tone(SCALE[2], 0.16, 'sine', 0.16);
          tone(SCALE[4], 0.22, 'sine', 0.13, 0.03);
          noise(0.10, 0.07);
          break;
        case 'combo':
          var n = Math.max(2, Math.min(4, arg || 2));
          for (var i = 0; i < n + 1; i++) {
            tone(SCALE[Math.min(SCALE.length - 1, i + 1)], 0.20, 'sine', 0.15, i * 0.055);
          }
          noise(0.16, 0.08);
          break;
        case 'win':
          for (var j = 0; j < SCALE.length; j++) {
            tone(SCALE[j], 0.28, 'sine', 0.14, j * 0.085);
          }
          tone(SCALE[0] * 2, 0.5, 'sine', 0.10, 0.5);
          break;
        case 'lose':
          tone(300, 0.22, 'sine', 0.14, 0, 200);
          tone(200, 0.34, 'sine', 0.12, 0.14, 120);
          break;
        case 'bad':
          tone(150, 0.10, 'square', 0.06, 0, 110);
          break;
      }
    }
  };

  window.SFX = SFX;

  /* WebViews can hold the audio context until a real gesture */
  window.addEventListener('pointerdown', function once() {
    resume();
    window.removeEventListener('pointerdown', once);
  }, { passive: true });
})();
