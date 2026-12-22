/* Pearl Bay - game core: state, economy, mechanics, input, loop. */
(function () {
  'use strict';

  var W = 720, H = 1280;
  var WATER_Y = 470;

  var LOC = [
    { key: 'shore', nameAr: 'الشاطئ الضحل', nameEn: 'Shallow Shore', top: '#37c2df', deep: '#0b5f7d', sand: '#f0d7a1', weed: '#3fb27a', prop: 'sand' },
    { key: 'reef', nameAr: 'الشعاب المرجانية', nameEn: 'Coral Reef', top: '#2fb8d4', deep: '#0a4f74', sand: '#e9cfa2', weed: '#e2725b', prop: 'coral' },
    { key: 'harbor', nameAr: 'المرسى القديم', nameEn: 'Old Harbor', top: '#2f9fc0', deep: '#093f5e', sand: '#cdb489', weed: '#4a8f63', prop: 'wreck' },
    { key: 'trench', nameAr: 'الخندق الغامق', nameEn: 'Deep Trench', top: '#1f7f9e', deep: '#04283c', sand: '#8f8f86', weed: '#2f6f6a', prop: 'trench' },
    { key: 'night', nameAr: 'البحر ليلاً', nameEn: 'Night Sea', top: '#1d5f86', deep: '#031826', sand: '#6f7f88', weed: '#276a51', prop: 'glow' }
  ];

  var ITEMS = [
    { k: 'can', w: 16, v: 2, s: 46 },
    { k: 'bottle', w: 15, v: 2, s: 48 },
    { k: 'bag', w: 18, v: 1, s: 48 },
    { k: 'paper', w: 12, v: 1, s: 44 },
    { k: 'bucket', w: 10, v: 3, s: 50 },
    { k: 'net', w: 8, v: 2, s: 52 },
    { k: 'crate', w: 7, v: 5, s: 54 },
    { k: 'tire', w: 7, v: 4, s: 56 }
  ];

  var GOALS = [30, 40, 50, 100, 150];
  var LEVEL_BONUS = 50;   // paid every time the trash goal opens a new area

  var G = {
    W: W, H: H, WATER_Y: WATER_Y, LOC: LOC, ITEMS: ITEMS,
    scene: 'title',
    t: 0,
    lang: detectLang(),
    // progression
    money: 0,
    best: 0,
    totalItems: 0,
    pearls: 0,
    cardsSeen: [],
    locIndex: 0,
    levelIndex: 0,
    levelProgress: 0,
    depthLvl: 1,
    holdLvl: 1,
    winchLvl: 1,
    rounds: 0,
    sound: true,
    introSeen: false,
    // round state
    round: 'idle',           // idle | cast | pull | done
    // round pacing: a round is a fixed number of throws, each throw a dive with a
    // line timer. Depth costs time, depth pays more.
    throwsLeft: 6,
    roundClock: 0,
    throwClock: 0,
    throwLimit: 12,
    streak: 0,
    bestStreak: 0,
    mult: 1,
    roundEarned: 0,
    roundCount: 0,
    roundItems: [],
    depthMax: 0,
    dirty: false,
    snapped: false,
    hook: { x: W / 2, y: WATER_Y, vy: 0, stun: 0, angle: 0 },
    caught: [],
    stunFlash: 0,
    shake: 0,
    fx: [],
    floats: [],
    scorePanel: null,
    banner: null,
    toast: null,
    pointer: { x: W / 2, y: 0, down: false, diving: false, type: '' },
    buttons: [],
    modal: null,
    // tuned numbers
    METER_PX: 26,
    maxMeters: function () { return 8 + 2 * (this.depthLvl - 1); },
    capacity: function () { return 4 + (this.holdLvl - 1); },
    winchSpeed: function () { return 168 * (1 + 0.18 * (this.winchLvl - 1)); },
    goal: function () { return GOALS[Math.min(this.levelIndex, GOALS.length - 1)] + (this.levelIndex >= GOALS.length ? 50 * (this.levelIndex - GOALS.length) : 0); },
    loc: function () { return LOC[this.locIndex % LOC.length]; },
    cost: function (lvl, base) { return Math.round((base || 50) * Math.pow(1.55, lvl - 1) / 5) * 5; },
    depthCost: function () { return this.cost(this.depthLvl, 50); },
    holdCost: function () { return this.cost(this.holdLvl, 50); },
    winchCost: function () { return this.cost(this.winchLvl, 90); },
    maxDepthLvl: 6, maxHoldLvl: 8, maxWinchLvl: 5,
    // ---- control and risk tuning ----
    ROUND_THROWS: 6,
    diveSpeed: function () { return 135; },     // finger held: commit, and risk the big fish
    creepSpeed: function () { return 26; },     // finger lifted: brake, and sneak past them
    steerMax: function () { return 330; },      // px/s cap, so a fast drag steers instead of jumping
    safeSpeed: function () { return 80; },      // contact above this speed cuts the line
    diff: function () { return clamp(G.roundClock / 60, 0, 1); },
    throwLimitNow: function () { return 12 - 2 * G.diff(); }
  };

  /* ---------------- persistence ---------------- */
  // The first run follows the phone: an Arabic phone gets Arabic, everything else
  // gets English. A saved game keeps whatever language the player picked, because
  // G.load() overwrites this before the first screen is drawn.
  function detectLang() {
    try {
      var n = ((navigator.language || navigator.userLanguage || 'ar') + '').toLowerCase();
      return n.indexOf('ar') === 0 ? 'ar' : 'en';
    } catch (e) { return 'ar'; }
  }

  var KEY = 'pearlbay_save_v1';
  G.save = function () {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        money: G.money, best: G.best, totalItems: G.totalItems, pearls: G.pearls,
        cardsSeen: G.cardsSeen, locIndex: G.locIndex, levelProgress: G.levelProgress, levelIndex: G.levelIndex,
        depthLvl: G.depthLvl, holdLvl: G.holdLvl, winchLvl: G.winchLvl,
        rounds: G.rounds, sound: G.sound, introSeen: G.introSeen, lang: G.lang
      }));
    } catch (e) { }
  };
  G.load = function () {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      for (var k in d) if (d[k] !== undefined && k in G) G[k] = d[k];
    } catch (e) { }
  };

  /* ---------------- audio (synthesised, no assets) ---------------- */
  var AC = null;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
    return AC;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!G.sound) return;
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, a.currentTime + dur);
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, a.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + dur + 0.02);
  }
  function noise(dur, vol, filterHz) {
    if (!G.sound) return;
    var a = ac(); if (!a) return;
    var n = Math.floor(a.sampleRate * dur);
    var buf = a.createBuffer(1, n, a.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterHz || 900; f.Q.value = 0.8;
    var g = a.createGain(); g.gain.value = vol || 0.1;
    src.connect(f); f.connect(g); g.connect(a.destination);
    src.start();
  }
  G.sfx = {
    // water: a soft, filtered noise burst that falls away
    splash: function () { noise(0.42, 0.11, 620); setTimeout(function () { noise(0.22, 0.05, 1400); }, 90); },
    // a small metal clink per item, pitch drifting so repeats do not sound mechanical
    catch: function () { var f = 760 + Math.random() * 260; tone(f, 0.07, 'triangle', 0.075, f * 1.5); },
    // the drum: low and heavy
    thud: function () { tone(96, 0.34, 'sine', 0.16, 54); noise(0.18, 0.07, 220); },
    coin: function () { tone(920, 0.06, 'square', 0.055); setTimeout(function () { tone(1380, 0.1, 'square', 0.045); }, 55); },
    pearl: function () { tone(1046, 0.1, 'sine', 0.09); setTimeout(function () { tone(1568, 0.16, 'sine', 0.08); }, 85); },
    fail: function () { tone(180, 0.3, 'sawtooth', 0.07, 90); },
    up: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.14, 'triangle', 0.09); }, i * 90); }); },
    // score card: a short two-note settle
    card: function () { tone(392, 0.16, 'sine', 0.07); setTimeout(function () { tone(587, 0.22, 'sine', 0.06); }, 120); },
    winch: function () { tone(300, 0.1, 'sawtooth', 0.03, 520); },
    tap: function () { tone(420, 0.05, 'sine', 0.05); }
  };

  /* ---------------- helpers ---------------- */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  G.rnd = rnd; G.pick = pick; G.clamp = clamp;

  G.toast = function (ar, en, ms) {
    // ms is in seconds at the call sites (2.4, 2.0, ...): dividing by 1000 here
    // made every message last two milliseconds, so none of them ever showed
    G._toast = { ar: ar, en: en, until: G.t + (ms || 2.2) };
  };
  G.toastText = function () { return G._toast && G._toast.until > G.t ? (G.lang === 'ar' ? G._toast.ar : G._toast.en) : null; };

  /* ---------------- round mechanics ---------------- */
  G.maxHookY = function () { return Math.min(944, WATER_Y + G.maxMeters() * G.METER_PX); };

  G.spawnItems = function () {
    var out = [];
    var maxY = G.maxHookY() - 30;
    var minY = WATER_Y + 60;
    // junk drifts in patches, not in an even scatter: a few slick centres, then jitter
    var count = 8 + Math.round(G.maxMeters() * 1.6);
    var clusters = [];
    var nc = 3 + Math.round(G.maxMeters() / 6);
    // clusters sit below the first couple of metres: the player needs water to
    // steer in before the litter starts
    var cTop = Math.min(maxY - 40, WATER_Y + 2.2 * G.METER_PX);
    for (var c = 0; c < nc; c++) clusters.push({ x: rnd(90, W - 90), y: rnd(cTop, maxY) });
    for (var i = 0; i < count; i++) {
      var roll = Math.random() * 100, def = null;
      for (var j = 0; j < ITEMS.length; j++) { roll -= ITEMS[j].w; if (roll <= 0) { def = ITEMS[j]; break; } }
      if (!def) def = ITEMS[0];
      // cluster: pick one of the groups, then stay close to it, so junk gathers
      // in patches instead of spreading out evenly
      var cl = clusters[Math.floor(Math.random() * clusters.length)];
      var rest = Math.random() < 0.22 ? rnd(-1.30, 1.30) : rnd(-0.44, 0.44);
      out.push({
        type: 'debris', k: def.k, v: def.v, size: def.s,
        x: clamp(cl.x + rnd(-78, 78), 60, W - 60), y: clamp(cl.y + rnd(-64, 64), minY, maxY),
        phase: rnd(0, 6.28), drift: rnd(6, 16) * (Math.random() < 0.5 ? -1 : 1),
        rot: rest, rest: rest, rotv: rnd(-0.10, 0.10), scale: 1, caught: false
      });
    }
    // a few pieces sitting below the reach of the line: they show the player what
    // the next depth upgrade buys, and they are visibly out of range
    var reach = G.maxHookY();
    for (var u = 0; u < 4; u++) {
      var du = pick(ITEMS);
      out.push({
        type: 'debris', k: du.k, v: du.v, size: du.s,
        x: rnd(80, W - 80), y: rnd(reach + 30, 930),
        phase: rnd(0, 6.28), drift: rnd(6, 14) * (Math.random() < 0.5 ? -1 : 1),
        rot: rnd(-0.42, 0.42), rest: null, rotv: rnd(-0.09, 0.09), caught: false, deep: true
      });
    }
    // hazards
    var pTop = Math.min(maxY - 30, WATER_Y + 3 * G.METER_PX);
    for (var h = 0; h < 3; h++) {
      var hz = rnd(-0.30, 0.30);
      out.push({ type: 'puffer', v: 0, size: 50, x: rnd(80, W - 80), y: rnd(pTop, maxY), phase: rnd(0, 6.28), drift: rnd(10, 20), rot: hz, rest: hz, rotv: 0, caught: false });
    }
    // big fish: they cross the bay at depth, and a fast hook cuts the line on them.
    // One at the start, three once the round has run a minute.
    var nBig = 1 + Math.round(G.diff() * 2);
    for (var bf = 0; bf < nBig; bf++) {
      out.push({
        type: 'bigfish', v: 26, size: 112,
        x: rnd(120, W - 120), y: clamp(rnd(WATER_Y + 4 * G.METER_PX, maxY - 10), WATER_Y + 4 * G.METER_PX, maxY - 10),
        phase: rnd(0, 6.28), drift: (58 + 92 * G.diff()) * (Math.random() < 0.5 ? -1 : 1),
        rot: 0, rest: 0, rotv: 0, caught: false
      });
    }
    var dz = rnd(-0.24, 0.24);
    // the drum ends the cast, so it waits at depth instead of guarding the surface
    var dTop = Math.min(maxY - 10, WATER_Y + 5 * G.METER_PX);
    out.push({ type: 'drum', v: 0, size: 50, x: rnd(90, W - 90), y: rnd(dTop, maxY), phase: rnd(0, 6.28), drift: 0, rot: dz, rest: dz, rotv: 0, caught: false });
    // pearls: only deeper than 8 m
    var pearlMin = WATER_Y + 8 * G.METER_PX;
    if (maxY > pearlMin + 20) {
      var n = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (var p = 0; p < n; p++) {
        out.push({ type: 'pearl', v: 30, size: 44, x: rnd(80, W - 80), y: rnd(pearlMin, maxY), phase: rnd(0, 6.28), drift: rnd(4, 10), rot: 0, rotv: 0, caught: false });
      }
    }
    G.items = out;
  };

  G.startRound = function () {
    G.round = 'idle';
    G.items = null;
    G.caught = [];
    G.scorePanel = null;
    G.throwsLeft = G.ROUND_THROWS;
    G.roundClock = 0;
    G.streak = 0;
    G.bestStreak = 0;
    G.mult = 1;
    G.roundEarned = 0;
    G.roundCount = 0;
    G.roundItems = [];
    G.depthMax = 0;
  };

  G.startCast = function () {
    if (G.round !== 'idle') return;
    if (G.throwsLeft <= 0) return;
    G.throwsLeft--;
    G.round = 'cast';
    G.throwClock = 0;
    G.throwLimit = G.throwLimitNow();
    G.dirty = false;
    G.snapped = false;
    G.hook.x = W / 2; G.hook.y = WATER_Y; G.hook.vy = 0; G.hook.vx = 0; G.hook.stun = 0;
    G.pointer.diving = false;
    G.caught = [];
    G.castEarned = 0;
    G.castItems = 0;
    G.spawnItems();
    G.sfx.cast();
    G.sfx.splash();
    G.fx.push({ t: 0, dur: 0.5, kind: 'splash', x: W / 2, y: WATER_Y });
  };

  G.pullUp = function () {
    if (G.round !== 'cast') return;
    G.round = 'pull';
    G.pointer.diving = false;
    G.hook.vx = 0;
  };

  /* One throw ends at the surface. Coins are paid here, not at the end of the
     round, so every dive gives an answer. A clean throw builds the streak; three
     clean throws in a row pay double. */
  function endThrow() {
    var earned = 0, count = 0;
    for (var i = 0; i < G.caught.length; i++) { earned += G.caught[i].v || 0; if (G.caught[i].type === 'debris') count++; }
    var clean = !G.dirty && !G.snapped;
    if (!clean) { G.streak = 0; }
    else if (count > 0 || earned > 0) { G.streak++; }
    if (G.streak > G.bestStreak) G.bestStreak = G.streak;
    G.mult = G.streak >= 3 ? 2 : 1;
    earned *= G.mult;
    G.money += earned;
    G.totalItems += count;
    G.rounds++;
    G.roundEarned += earned;
    G.roundCount += count;
    for (var q = 0; q < G.caught.length; q++) G.roundItems.push(G.caught[q].type === 'debris' ? G.caught[q].k : G.caught[q].type);
    G.caught = [];
    G.round = 'idle';
    if (count > 0 || earned > 0) G.sfx.land(); else G.sfx.miss();
    if (G.mult === 2) G.toast('×2! ثلاث لمّات نضيفة', 'x2! three clean pulls', 2.0);
    if (G.throwsLeft <= 0) endRound('out'); else G.save();
  }
  G.endThrow = endThrow;

  function endRound(reason) {
    G.round = 'done';
    var earned = G.roundEarned, count = G.roundCount;
    if (earned > G.best) G.best = earned;
    var leveled = false, bonus = 0;
    G.levelProgress += count;
    // keep progress relative to the goal of the location we are on.
    // Reaching it opens the next area, unlocks cards AND pays a bonus, so the
    // bar in the HUD leads somewhere.
    var g = G.goal();
    while (G.levelProgress >= g) {
      G.levelProgress -= g;
      G.levelIndex++;
      G.locIndex++;
      leveled = true;
      bonus += LEVEL_BONUS;
      G.unlockCards();
      G.sfx.up();
      g = G.goal();
    }
    if (bonus) { G.money += bonus; G.sfx.coin(); }
    if (G.totalItems >= 10 && G.cardsSeen.indexOf(0) < 0) G.cardsSeen.push(0);
    G.scorePanel = { earned: earned, count: count, items: G.roundItems.slice(0, 10), reason: reason || 'out',
      leveled: leveled, bonus: bonus, t: 0, rewarded: false, mult: G.mult, streak: G.bestStreak, depth: Math.round(G.depthMax) };
    G.sfx.card();
    G.save();
    if (window.ADS) window.ADS.onRoundEnded(leveled);
  }
  G.endRound = endRound;

  G.doubleReward = function () {
    var sp = G.scorePanel;
    if (!sp || sp.rewarded) return;
    sp.rewarded = true;
    G.money += sp.earned;
    sp.earned *= 2;
    G.sfx.coin();
    G.save();
  };

  G.unlockCards = function () {
    var thresholds = [0, 10, 30, 60, 100, 160, 240, 340, 460, 600, 760, 950];
    for (var i = 0; i < thresholds.length; i++) {
      if (G.totalItems >= thresholds[i] && G.cardsSeen.indexOf(i) < 0) {
        G.cardsSeen.push(i);
        G.toast('بطاقة جديدة!', 'New card!', 2.4);
      }
    }
  };

  G.buy = function (what) {
    var cost = what === 'depth' ? G.depthCost() : what === 'hold' ? G.holdCost() : G.winchCost();
    var maxed = what === 'depth' ? G.depthLvl >= G.maxDepthLvl : what === 'hold' ? G.holdLvl >= G.maxHoldLvl : G.winchLvl >= G.maxWinchLvl;
    if (maxed) { G.toast('أقصى ترقية', 'Fully upgraded', 1.6); G.sfx.fail(); return false; }
    if (G.money < cost) { G.toast('محتاج عملات أكتر', 'Need more coins', 1.6); G.sfx.fail(); return false; }
    G.money -= cost;
    if (what === 'depth') G.depthLvl++;
    else if (what === 'hold') G.holdLvl++;
    else G.winchLvl++;
    G.sfx.coin();
    G.fx.push({ t: 0, dur: 0.6, kind: 'sparkle', x: what === 'depth' ? 190 : what === 'hold' ? 530 : 360, y: 1190 });
    G.save();
    return true;
  };

  /* ---------------- update ---------------- */
  G.update = function (dt) {
    G.t += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 3);
    if (G.stunFlash > 0) G.stunFlash = Math.max(0, G.stunFlash - dt * 2);

    // fx
    for (var i = G.fx.length - 1; i >= 0; i--) {
      var f = G.fx[i]; f.t += dt;
      if (f.kind === 'splash') {
        f.parts = f.parts || (function () {
          var a = [];
          for (var k = 0; k < 14; k++) a.push({ vx: rnd(-180, 180), vy: rnd(-320, -120), r: rnd(2, 5) });
          return a;
        })();
      }
      if (f.t > f.dur) G.fx.splice(i, 1);
    }
    for (var j = G.floats.length - 1; j >= 0; j--) {
      var fl = G.floats[j]; fl.t += dt; fl.y -= dt * 46;
      if (fl.t > 1.2) G.floats.splice(j, 1);
    }

    if (G.round === 'cast' || G.round === 'pull') {
      var hook = G.hook;
      // horizontal: the hook chases the finger, but never faster than steerMax,
      // and the velocity eases in, so a hard swipe steers instead of teleporting
      var targetX = clamp(G.pointer.x, 56, W - 56);
      if (hook.stun > 0) {
        hook.stun -= dt;
        hook.vx = 0;
      } else {
        var dx = targetX - hook.x;
        var want = clamp(dx * 7, -G.steerMax(), G.steerMax());
        hook.vx += (want - hook.vx) * Math.min(1, dt * 12);
        hook.x = clamp(hook.x + hook.vx * dt, 56, W - 56);
      }
      if (G.round === 'cast') {
        G.throwClock += dt;
        G.roundClock += dt;
        if (hook.stun <= 0) {
          // held finger dives, lifted finger creeps: braking is the skill the big
          // fish are built around
          var wantVy = G.pointer.diving ? G.diveSpeed() : G.creepSpeed();
          hook.vy += (wantVy - hook.vy) * Math.min(1, dt * 9);
          hook.y += hook.vy * dt;
        } else { hook.vy = 0; }
        var dm = (hook.y - WATER_Y) / G.METER_PX;
        if (dm > G.depthMax) G.depthMax = dm;
        if (hook.y >= G.maxHookY()) { hook.y = G.maxHookY(); G.pullUp(); }
        else if (G.throwClock >= G.throwLimit) { G.toast('الخيط خلص!', 'Out of line!', 2.0); G.pullUp(); }
      } else {
        hook.vy = -G.winchSpeed();
        hook.y -= G.winchSpeed() * dt;
        if (hook.y <= WATER_Y) { hook.y = WATER_Y; endThrow(); }
      }
      // caught items follow the hook
      for (var c = 0; c < G.caught.length; c++) {
        var it = G.caught[c];
        var tx = hook.x + (c - (G.caught.length - 1) / 2) * 34;
        var ty = hook.y + 26 + (c % 2) * 26;
        it.x += (tx - it.x) * Math.min(1, dt * 9);
        it.y += (ty - it.y) * Math.min(1, dt * 9);
        var rt = it.rest == null ? 0 : it.rest;
        it.rot += (rt - it.rot) * Math.min(1, dt * 6);
      }
      // collisions while descending
      if (G.round === 'cast' && hook.stun <= 0 && G.items) {
        for (var n = 0; n < G.items.length; n++) {
          var o = G.items[n];
          if (o.caught || o.taken) continue;
          var d = Math.hypot(o.x - hook.x, o.y - hook.y);
          if (d > 34 + o.size * 0.22) continue;
          if (o.type === 'puffer') {
            hook.stun = 1.15;
            G.stunFlash = 1;
            G.shake = 1;
            G.dirty = true;
            o.taken = true;
            G.sfx.fail();
            G.floats.push({ x: o.x, y: o.y - 20, t: 0, text: (G.lang === 'ar' ? 'أواه!' : 'Ouch!'), color: '#ff6b5a' });
            G.fx.push({ t: 0, dur: 0.6, kind: 'ring', x: o.x, y: o.y });
          } else if (o.type === 'bigfish') {
            // the risk: a fast hook cuts the line and the throw is lost
            if (Math.abs(hook.vy) > G.safeSpeed()) {
              G.snapped = true;
              G.dirty = true;
              G.streak = 0;
              G.mult = 1;
              G.shake = 1.7;
              G.stunFlash = 1;
              G.sfx.fail();
              G.fx.push({ t: 0, dur: 0.9, kind: 'snap', x: hook.x, y: hook.y });
              G.floats.push({ x: hook.x, y: hook.y - 26, t: 0, text: G.lang === 'ar' ? 'الخيط اتقطع!' : 'Line cut!', color: '#ff6b5a' });
              G.caught = [];
              G.pullUp();
              break;
            }
            if (G.caught.length >= G.capacity()) {
              G.floats.push({ x: hook.x, y: hook.y - 30, t: 0, text: G.lang === 'ar' ? 'مليان!' : 'Full!', color: '#ffe680' });
              G.pullUp();
              break;
            }
            o.caught = true; o.taken = true;
            o.v = Math.round(o.v * (1 + 0.08 * Math.max(0, (o.y - WATER_Y) / G.METER_PX)));
            G.caught.push(o);
            G.sfx.catch();
            G.floats.push({ x: o.x, y: o.y - 26, t: 0, text: '+' + o.v, color: '#ffe680' });
            if (G.caught.length >= G.capacity()) G.pullUp();
          } else if (o.type === 'drum') {
            o.taken = true;
            G.dirty = true;
            G.shake = 1.4;
            G.sfx.thud();
            G.fx.push({ t: 0, dur: 0.8, kind: 'toxic', x: o.x, y: o.y });
            G.toast('برميل كيماويات! رجعت بسرعة', 'Chemical drum! Cast cut short', 2.4);
            G.pullUp();
          } else {
            if (G.caught.length >= G.capacity()) {
              G.floats.push({ x: hook.x, y: hook.y - 30, t: 0, text: G.lang === 'ar' ? 'مليان!' : 'Full!', color: '#ffe680' });
              G.pullUp();
              break;
            }
            o.caught = true;
            o.taken = true;
            // depth pays: the same junk is worth more the deeper it was caught
            o.v = Math.round((o.v || 0) * (1 + 0.08 * Math.max(0, (o.y - WATER_Y) / G.METER_PX)));
            G.caught.push(o);
            if (o.type === 'pearl') { G.pearls++; G.sfx.pearl(); G.floats.push({ x: o.x, y: o.y - 24, t: 0, text: '+' + o.v, color: '#8fe3ff' }); }
            else { G.sfx.catch(); }
            if (G.caught.length >= G.capacity()) G.pullUp();
          }
        }
      }
    }
    // items drift
    if (G.items) {
      for (var m = 0; m < G.items.length; m++) {
        var q = G.items[m];
        if (q.caught || q.taken) continue;
        q.x += Math.sin(G.t * 0.8 + q.phase) * q.drift * dt;
        q.y += Math.cos(G.t * 0.6 + q.phase * 1.3) * 8 * dt;
        q.rot += q.rotv * dt;
        if (q.x < 60) { q.x = 60; q.drift = Math.abs(q.drift); }
        if (q.x > W - 60) { q.x = W - 60; q.drift = -Math.abs(q.drift); }
        var top = WATER_Y + 40, bot = G.maxHookY() - 20;
        if (q.y < top) q.y = top;
        if (q.y > bot) q.y = bot;
      }
    }
    // coin pops on the surface
    if (G.round === 'done' && G.scorePanel) {
      G.scorePanel.t += dt;
    }
  };

  G.layout = function () {
    // buttons rebuilt every frame by ui.js; this holds the fixed control rects
    G.ctrl = {
      throwBtn: { x: W / 2 - 150, y: 1028, w: 300, h: 96 },
      depthCard: { x: 34, y: 1152, w: 314, h: 108 },
      holdCard: { x: 372, y: 1152, w: 314, h: 108 }
    };
  };

  window.G = G;
})();
