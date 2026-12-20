/* Pearl Bay audio: everything synthesised with WebAudio, no sample files.
   - the context is created only on the first user gesture, and resumed if suspended
   - one master chain with a compressor so nothing clips on a phone speaker
   - sfx sit clearly above a quiet ambient bed and a calm music loop
   - the existing sound button mutes the whole thing, from the first sound */
(function () {
  'use strict';
  var G = window.G;
  if (!G) return;

  var AC = null, comp = null, master = null;
  var sfxBus = null, musicBus = null, ambBus = null, duck = null;
  var noiseBuf = null, lapSrc = null, lapGain = null, lapFilter = null;
  var unlocked = false, muted = false;
  var wasFlapping = false;

  var sched = { musicNext: 0, musStep: 0, reelNext: 0, gullNext: 0, creakNext: 0, lapNext: 0 };

  function t0() { return AC ? AC.currentTime : 0; }
  function on() { return AC && unlocked && !muted && G.sound !== false; }

  /* ---------- graph ---------- */
  function build() {
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try { AC = new Ctor(); } catch (e) { return null; }
    comp = AC.createDynamicsCompressor();
    comp.threshold.value = -8; comp.knee.value = 8; comp.ratio.value = 3;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    master = AC.createGain(); master.gain.value = 1.25;
    var hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 65;
    var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 13000;
    master.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(AC.destination);

    sfxBus = AC.createGain(); sfxBus.gain.value = 3.0;
    musicBus = AC.createGain(); musicBus.gain.value = 0.0;
    ambBus = AC.createGain(); ambBus.gain.value = 0.0;
    duck = AC.createGain(); duck.gain.value = 1;
    musicBus.connect(duck); duck.connect(master);
    sfxBus.connect(master);
    ambBus.connect(master);

    var n = Math.floor(AC.sampleRate * 2);
    noiseBuf = AC.createBuffer(1, n, AC.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

    // water lapping: one looping noise band, gently swelling
    lapSrc = AC.createBufferSource(); lapSrc.buffer = noiseBuf; lapSrc.loop = true;
    lapFilter = AC.createBiquadFilter(); lapFilter.type = 'lowpass'; lapFilter.frequency.value = 520; lapFilter.Q.value = 0.6;
    lapGain = AC.createGain(); lapGain.gain.value = 0.0;
    lapSrc.connect(lapFilter); lapFilter.connect(lapGain); lapGain.connect(ambBus);
    lapSrc.start();
    return AC;
  }

  function unlock() {
    if (!unlocked) {
      if (!AC) build();
      unlocked = true;
      if (AC) { sched.musicNext = 0; sched.gullNext = AC.currentTime + 4; sched.creakNext = AC.currentTime + 9; }
    }
    if (AC && AC.state === 'suspended') AC.resume();
    apply();
  }

  function apply() {
    if (!AC) return;
    var live = G.sound !== false && !muted;
    var t = t0();
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(live ? 1.25 : 0.0, t, 0.03);
    if (!live) {
      musicBus.gain.setTargetAtTime(0, t, 0.05);
      ambBus.gain.setTargetAtTime(0, t, 0.05);
      if (lapGain) lapGain.gain.setTargetAtTime(0, t, 0.1);
    }
  }

  /* ---------- primitives ---------- */
  function env(g, at, a, d, peak) {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0004, peak), at + a);
    g.gain.exponentialRampToValueAtTime(0.0001, at + a + d);
  }
  function tone(freq, dur, type, vol, slideTo, at, bus) {
    if (!on()) return;
    var t = at == null ? t0() : at;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    env(g, t, 0.008, dur, vol || 0.1);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.06);
  }
  function hiss(dur, vol, hz, q, at, bus, slideTo) {
    if (!on()) return;
    var t = at == null ? t0() : at;
    var s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = 1;
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(hz || 900, t); f.Q.value = q || 1;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var g = AC.createGain();
    env(g, t, 0.006, dur, vol || 0.08);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t); s.stop(t + dur + 0.08);
  }
  function bell(at, base, vol, dur) {
    if (!on()) return;
    var ratios = [1, 2.0, 2.76, 5.4], vols = [1, 0.4, 0.24, 0.1];
    for (var i = 0; i < ratios.length; i++) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * ratios[i], at);
      var p = vol * vols[i];
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, p), at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur * (1 - i * 0.11));
      o.connect(g); g.connect(sfxBus);
      o.start(at); o.stop(at + dur + 0.05);
    }
  }
  function duckMusic(amount, hold) {
    if (!on() || !duck) return;
    var t = t0();
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(amount, t, 0.06);
    duck.gain.setTargetAtTime(1, t + (hold || 0.4), 0.28);
  }

  /* ---------- sfx ---------- */
  var sfx = {
    // the rod whips and the line pays out
    cast: function () {
      if (!on()) return;
      hiss(0.30, 0.19, 520, 1.4, null, null, 2900);
      tone(620, 0.22, 'sine', 0.075, 1500);
    },
    // the hook breaks the surface
    splash: function () {
      if (!on()) return;
      var t = t0();
      tone(190, 0.13, 'sine', 0.15, 68, t);
      hiss(0.36, 0.15, 900, 0.7, t + 0.005);
      hiss(0.14, 0.05, 2100, 1.2, t + 0.10);
      hiss(0.11, 0.035, 2800, 1.6, t + 0.19);
    },
    // one item ticked into the bucket
    catch: function () {
      if (!on()) return;
      var f = 2300 + Math.random() * 700;
      hiss(0.035, 0.10, f, 7);
      tone(560 + Math.random() * 90, 0.05, 'triangle', 0.070, 700);
    },
    // the haul lands in the boat
    land: function () {
      if (!on()) return;
      var t = t0();
      tone(132, 0.16, 'sine', 0.16, 78, t);
      hiss(0.16, 0.09, 620, 1.1, t);
      hiss(0.07, 0.05, 2400, 2, t + 0.03);
      hiss(0.06, 0.04, 1800, 2, t + 0.09);
      duckMusic(0.45, 0.35);
    },
    // nothing on the hook
    miss: function () {
      if (!on()) return;
      var t = t0();
      tone(392, 0.14, 'sine', 0.06, 370, t);
      tone(330, 0.20, 'sine', 0.055, 294, t + 0.13);
    },
    // the pelican's wings
    flap: function () {
      if (!on()) return;
      var t = t0();
      for (var i = 0; i < 3; i++) hiss(0.06, 0.120 - i * 0.015, 700 + i * 180, 1.5, t + i * 0.085);
    },
    // and the noise it makes about it
    pelican: function () {
      if (!on()) return;
      var t = t0();
      var o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(540, t);
      o.frequency.exponentialRampToValueAtTime(330, t + 0.13);
      f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 3.4;
      env(g, t, 0.01, 0.15, 0.100);
      o.connect(f); f.connect(g); g.connect(sfxBus);
      o.start(t); o.stop(t + 0.2);
      tone(190, 0.12, 'sine', 0.085, 120, t + 0.12);
    },
    // the reward moment: a bright bell, then a fifth above it
    pearl: function () {
      if (!on()) return;
      var t = t0();
      bell(t, 1046.5, 0.13, 1.0);
      bell(t + 0.13, 1568.0, 0.075, 0.9);
      hiss(0.5, 0.028, 7200, 0.9, t + 0.02);
      duckMusic(0.32, 0.6);
    },
    thud: function () {
      if (!on()) return;
      tone(96, 0.34, 'sine', 0.16, 52);
      hiss(0.2, 0.07, 240, 1);
    },
    coin: function () {
      if (!on()) return;
      var t = t0();
      tone(988, 0.07, 'triangle', 0.05, 988, t);
      tone(1319, 0.13, 'triangle', 0.04, 1319, t + 0.055);
    },
    up: function () {
      if (!on()) return;
      var t = t0();
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.075, null, t + i * 0.085); });
    },
    card: function () {
      if (!on()) return;
      var t = t0();
      tone(392, 0.18, 'sine', 0.06, null, t);
      tone(587.33, 0.24, 'sine', 0.05, null, t + 0.11);
    },
    fail: function () {
      if (!on()) return;
      tone(196, 0.3, 'triangle', 0.07, 98);
    },
    winch: function () {
      if (!on()) return;
      hiss(0.06, 0.03, 1800, 6);
    },
    tap: function () {
      if (!on()) return;
      tone(520, 0.045, 'sine', 0.045, 620);
    },
    // one ratchet click, driven from tick()
    reel: function (at) {
      if (!on()) return;
      hiss(0.022, 0.050, 1750 + Math.random() * 250, 6, at);
      tone(250 + Math.random() * 30, 0.03, 'square', 0.020, null, at);
    }
  };

  /* ---------- ambient ---------- */
  function gull(at) {
    if (!on()) return;
    var n = 2 + Math.floor(Math.random() * 2);
    for (var i = 0; i < n; i++) {
      var t = at + i * 0.19;
      var o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
      o.type = 'triangle';
      var base = 880 + Math.random() * 160;
      o.frequency.setValueAtTime(base * 0.82, t);
      o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.07);
      o.frequency.exponentialRampToValueAtTime(base * 0.78, t + 0.17);
      f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 2.2;
      env(g, t, 0.015, 0.18, 0.012);
      o.connect(f); f.connect(g); g.connect(ambBus);
      o.start(t); o.stop(t + 0.24);
    }
  }
  function creak(at) {
    if (!on()) return;
    var s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = AC.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(210, at); f.Q.value = 13;
    f.frequency.linearRampToValueAtTime(300, at + 0.35);
    f.frequency.linearRampToValueAtTime(180, at + 0.7);
    var g = AC.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.017, at + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.75);
    s.connect(f); f.connect(g); g.connect(ambBus);
    s.start(at); s.stop(at + 0.85);
  }

  /* ---------- music ---------- */
  var CHORDS = [
    [174.61, 220.00, 261.63, 329.63],
    [130.81, 164.81, 196.00, 246.94],
    [146.83, 174.61, 220.00, 261.63],
    [116.54, 146.83, 174.61, 220.00]
  ];
  var MEL = [
    [523.25, 587.33, 659.25, 783.99],
    [392.00, 493.88, 523.25, 659.25],
    [440.00, 523.25, 587.33, 698.46],
    [349.23, 440.00, 523.25, 587.33]
  ];
  var PAT = [1, 0, 2, 0, 3, 0, 2, 1, 0, 2, 0, 3, 0, 1, 2, 0];
  var STEP = 0.46;

  function pad(at, chord, dur) {
    for (var i = 0; i < chord.length; i++) {
      for (var d = 0; d < 2; d++) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'triangle';
        o.frequency.value = chord[i] * (d ? 1.0035 : 0.9965);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.014, at + 1.1);
        g.gain.setValueAtTime(0.014, at + dur * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.6);
        o.connect(g); g.connect(musicBus);
        o.start(at); o.stop(at + dur + 0.7);
      }
    }
  }
  function pluck(at, f) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.026, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
    o.connect(g); g.connect(musicBus);
    o.start(at); o.stop(at + 0.6);
  }
  function musicStep(at) {
    var s = sched.musStep;
    var ci = Math.floor(s / 16) % CHORDS.length;
    var si = s % 16;
    if (si === 0) pad(at, CHORDS[ci], STEP * 16);
    var m = PAT[si];
    if (m > 0) pluck(at, MEL[ci][m - 1]);
    sched.musStep = s + 1;
  }

  /* ---------- tick, called every frame ---------- */
  var AUD = {
    setMuted: function (m) { muted = !!m; apply(); if (!muted) unlock(); },
    unlock: unlock,
    isMuted: function () { return muted; },
    nodes: function () { return { master: master, comp: comp, sfx: sfxBus, music: musicBus, amb: ambBus, ctx: AC }; },
    state: function () { return { unlocked: unlocked, muted: muted, ctx: AC ? AC.state : null, sound: G.sound, music: musicBus ? musicBus.gain.value : null, amb: ambBus ? ambBus.gain.value : null }; },
    tick: function () {
      if (!AC || !unlocked) return;
      if (AC.state === 'suspended') AC.resume();
      var t = AC.currentTime;
      var live = G.sound !== false && !muted;
      var playing = G.scene === 'play' || G.scene === 'title' || G.scene === 'cards' || G.scene === 'pearls' || G.scene === 'story';

      // music
      if (live && playing) {
        musicBus.gain.setTargetAtTime(0.85, t, 0.6);
        if (sched.musicNext < t) sched.musicNext = t + 0.08;
        while (sched.musicNext < t + 0.4) {
          musicStep(sched.musicNext);
          sched.musicNext += STEP;
        }
      } else {
        musicBus.gain.setTargetAtTime(0, t, 0.25);
      }

      // ambience
      if (live && playing) {
        ambBus.gain.setTargetAtTime(1, t, 0.8);
        lapGain.gain.setTargetAtTime(G.scene === 'play' ? 0.020 : 0.014, t, 1.2);
        if (sched.gullNext < t) { gull(t + 0.02); sched.gullNext = t + 9 + Math.random() * 13; }
        if (sched.creakNext < t) { creak(t + 0.02); sched.creakNext = t + 13 + Math.random() * 17; }
      } else {
        ambBus.gain.setTargetAtTime(0, t, 0.4);
        lapGain.gain.setTargetAtTime(0, t, 0.4);
      }

      // the reel, while the line is coming up
      var reeling = live && G.round === 'pull' && G.scene === 'play';
      if (reeling) {
        if (sched.reelNext < t) sched.reelNext = t;
        var rate = 0.055;
        while (sched.reelNext < t + 0.2) {
          sfx.reel(sched.reelNext);
          sched.reelNext += rate;
        }
      } else {
        sched.reelNext = 0;
      }

      // the pelican flaps when the hook comes up full, then tells us about it
      var flapping = (G.round === 'pull' && G.caught && G.caught.length >= G.capacity());
      if (flapping && !wasFlapping && live) {
        sfx.flap();
        var at = t + 0.24;
        setTimeout(function () { sfx.pelican(); }, 240);
      }
      wasFlapping = flapping;
    },
    // first gesture: create or resume, and take the saved mute into account
    boot: function () {
      window.addEventListener('pointerdown', function () { unlock(); }, true);
      window.addEventListener('touchstart', function () { unlock(); }, true);
      window.addEventListener('keydown', function () { unlock(); }, true);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && AC && AC.state === 'suspended') AC.resume();
      });
      muted = false;
      if (G.sound === false) muted = true;
    }
  };

  window.AUD = AUD;
  G.sfx = sfx;
  AUD.boot();
})();
