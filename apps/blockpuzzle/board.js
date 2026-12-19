/* ============================================================
   Celia Games - Block Puzzle: the rules, with no DOM in them.
   Everything the game decides (does the piece fit, what clears,
   what it scores, what comes next in the tray) lives here, so
   node can test the rules instead of a person eyeballing them.
   ES5 only: this file also runs in the app's WebView.
   ============================================================ */
(function (root) {
  'use strict';

  var N = 8;                 /* board is 8x8 */
  var EMPTY = 0;

  /* ---------- shapes ----------
     cells are [row, col] offsets from the piece's top-left.
     wt is how often the shape shows up in a roll. */
  var SHAPES = [
    { k: '1x1', w: 1, h: 1, cells: [[0, 0]], wt: 2 },
    { k: '1x2', w: 2, h: 1, cells: [[0, 0], [0, 1]], wt: 6 },
    { k: '2x1', w: 1, h: 2, cells: [[0, 0], [1, 0]], wt: 6 },
    { k: '1x3', w: 3, h: 1, cells: [[0, 0], [0, 1], [0, 2]], wt: 7 },
    { k: '3x1', w: 1, h: 3, cells: [[0, 0], [1, 0], [2, 0]], wt: 7 },
    { k: '1x4', w: 4, h: 1, cells: [[0, 0], [0, 1], [0, 2], [0, 3]], wt: 5 },
    { k: '4x1', w: 1, h: 4, cells: [[0, 0], [1, 0], [2, 0], [3, 0]], wt: 5 },
    { k: '1x5', w: 5, h: 1, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], wt: 2 },
    { k: '5x1', w: 1, h: 5, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], wt: 2 },
    { k: '2x2', w: 2, h: 2, cells: [[0, 0], [0, 1], [1, 0], [1, 1]], wt: 6 },
    { k: '3x3', w: 3, h: 3, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], wt: 1 },
    { k: '2x3', w: 3, h: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], wt: 1 },
    { k: '3x2', w: 2, h: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], wt: 1 },

    /* three-cell corners */
    { k: 'corner-ne', w: 2, h: 2, cells: [[0, 0], [0, 1], [1, 1]], wt: 5 },
    { k: 'corner-nw', w: 2, h: 2, cells: [[0, 0], [0, 1], [1, 0]], wt: 5 },
    { k: 'corner-se', w: 2, h: 2, cells: [[0, 0], [1, 0], [1, 1]], wt: 5 },
    { k: 'corner-sw', w: 2, h: 2, cells: [[0, 1], [1, 0], [1, 1]], wt: 5 },

    /* L tetrominoes, four rotations each */
    { k: 'L-1', w: 2, h: 3, cells: [[0, 0], [1, 0], [2, 0], [2, 1]], wt: 4 },
    { k: 'L-2', w: 3, h: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 0]], wt: 4 },
    { k: 'L-3', w: 2, h: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], wt: 4 },
    { k: 'L-4', w: 3, h: 2, cells: [[0, 2], [1, 0], [1, 1], [1, 2]], wt: 4 },
    { k: 'J-1', w: 2, h: 3, cells: [[0, 1], [1, 1], [2, 0], [2, 1]], wt: 4 },
    { k: 'J-2', w: 3, h: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 2]], wt: 4 },
    { k: 'J-3', w: 2, h: 3, cells: [[0, 0], [1, 0], [2, 0], [0, 1]], wt: 4 },
    { k: 'J-4', w: 3, h: 2, cells: [[0, 0], [1, 0], [1, 1], [1, 2]], wt: 4 },

    /* S and Z */
    { k: 'S-1', w: 3, h: 2, cells: [[0, 1], [0, 2], [1, 0], [1, 1]], wt: 3 },
    { k: 'S-2', w: 2, h: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], wt: 3 },
    { k: 'Z-1', w: 3, h: 2, cells: [[0, 0], [0, 1], [1, 1], [1, 2]], wt: 3 },
    { k: 'Z-2', w: 2, h: 3, cells: [[0, 1], [1, 0], [1, 1], [2, 0]], wt: 3 },

    /* T tetrominoes */
    { k: 'T-1', w: 3, h: 2, cells: [[0, 0], [0, 1], [0, 2], [1, 1]], wt: 4 },
    { k: 'T-2', w: 2, h: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 0]], wt: 4 },
    { k: 'T-3', w: 3, h: 2, cells: [[0, 1], [1, 0], [1, 1], [1, 2]], wt: 4 },
    { k: 'T-4', w: 2, h: 3, cells: [[0, 1], [1, 0], [1, 1], [2, 1]], wt: 4 }
  ];

  var BY_KEY = {};
  for (var si = 0; si < SHAPES.length; si++) BY_KEY[SHAPES[si].k] = SHAPES[si];

  /* ---------- seeded randomness ----------
     Same seed, same roll, on every device. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedFromString(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* ---------- the grid ---------- */
  function newGrid() {
    var g = new Array(N * N);
    for (var i = 0; i < g.length; i++) g[i] = EMPTY;
    return g;
  }

  function idx(r, c) { return r * N + c; }

  function at(grid, r, c) {
    if (r < 0 || c < 0 || r >= N || c >= N) return -1;
    return grid[idx(r, c)];
  }

  function canPlace(grid, shape, r0, c0) {
    var cells = shape.cells;
    for (var i = 0; i < cells.length; i++) {
      var r = r0 + cells[i][0], c = c0 + cells[i][1];
      if (r < 0 || c < 0 || r >= N || c >= N) return false;
      if (grid[idx(r, c)] !== EMPTY) return false;
    }
    return true;
  }

  /* returns a new grid; colour is any non-zero id */
  function place(grid, shape, r0, c0, colour) {
    var g = grid.slice();
    var cells = shape.cells;
    for (var i = 0; i < cells.length; i++) {
      g[idx(r0 + cells[i][0], c0 + cells[i][1])] = colour;
    }
    return g;
  }

  function fullLines(grid) {
    var rows = [], cols = [], r, c, full;
    for (r = 0; r < N; r++) {
      full = true;
      for (c = 0; c < N; c++) { if (grid[idx(r, c)] === EMPTY) { full = false; break; } }
      if (full) rows.push(r);
    }
    for (c = 0; c < N; c++) {
      full = true;
      for (r = 0; r < N; r++) { if (grid[idx(r, c)] === EMPTY) { full = false; break; } }
      if (full) cols.push(c);
    }
    return { rows: rows, cols: cols };
  }

  /* the cells a clear actually removes: a crossing cell counts once */
  function clearedCells(lines) {
    var seen = {}, out = [];
    var i, j;
    for (i = 0; i < lines.rows.length; i++) {
      for (j = 0; j < N; j++) {
        var a = idx(lines.rows[i], j);
        if (!seen[a]) { seen[a] = 1; out.push([lines.rows[i], j]); }
      }
    }
    for (i = 0; i < lines.cols.length; i++) {
      for (j = 0; j < N; j++) {
        var b = idx(j, lines.cols[i]);
        if (!seen[b]) { seen[b] = 1; out.push([j, lines.cols[i]]); }
      }
    }
    return out;
  }

  function clearLines(grid, lines) {
    var g = grid.slice();
    var cells = clearedCells(lines);
    for (var i = 0; i < cells.length; i++) g[idx(cells[i][0], cells[i][1])] = EMPTY;
    return { grid: g, cells: cells };
  }

  /* ---------- scoring ----------
     1 point per cell placed. A clear is 10 per cell removed, plus 50
     for each extra line in the same clear, all of it times the combo:
     +50% per consecutive placement that clears, capped at x3. */
  function comboMultiplier(streak) {
    if (streak < 1) return 1;
    var m = 1 + 0.5 * (streak - 1);
    return m > 3 ? 3 : m;
  }

  function scoreFor(cellsPlaced, lineCount, removedCells, streak) {
    var base = cellsPlaced;
    if (lineCount > 0) {
      var multi = (lineCount - 1) * 50;
      base += Math.round((removedCells * 10 + multi) * comboMultiplier(streak));
    }
    return base;
  }

  /* ---------- the tray ---------- */
  function totalWeight() {
    var t = 0;
    for (var i = 0; i < SHAPES.length; i++) t += SHAPES[i].wt;
    return t;
  }

  function pickShape(rng) {
    var t = totalWeight(), x = rng() * t, acc = 0;
    for (var i = 0; i < SHAPES.length; i++) {
      acc += SHAPES[i].wt;
      if (x < acc) return SHAPES[i];
    }
    return SHAPES[SHAPES.length - 1];
  }

  function fitsAnywhere(grid, shape) {
    for (var r = 0; r <= N - shape.h; r++) {
      for (var c = 0; c <= N - shape.w; c++) {
        if (canPlace(grid, shape, r, c)) return { r: r, c: c };
      }
    }
    return null;
  }

  /* A fresh tray always holds at least one piece that fits the board it
     was rolled for. A roll that strands the player with three pieces that
     cannot be played would end the run for no reason the player caused. */
  function rollTray(rng, grid) {
    for (var attempt = 0; attempt < 24; attempt++) {
      var tray = [pickShape(rng), pickShape(rng), pickShape(rng)];
      for (var i = 0; i < tray.length; i++) {
        if (fitsAnywhere(grid, tray[i])) return tray;
      }
    }
    /* the board is so full that three rolls in a row found nothing:
       hand back the smallest piece there is, which always fits */
    return [BY_KEY['1x1'], pickShape(rng), pickShape(rng)];
  }

  /* the rescue piece: the biggest shape that still fits, so the extra
     piece is worth watching an ad for without making the run trivial */
  var RESCUE_ORDER = ['3x3', '2x3', '3x2', '2x2', '1x4', '4x1', 'L-1', 'L-2', 'L-3', 'L-4',
    'J-1', 'J-2', 'J-3', 'J-4', 'T-1', 'T-2', 'T-3', 'T-4', 'S-1', 'S-2', 'Z-1', 'Z-2',
    '1x3', '3x1', 'corner-ne', 'corner-nw', 'corner-se', 'corner-sw', '1x2', '2x1', '1x1'];

  function rescueShape(grid) {
    for (var i = 0; i < RESCUE_ORDER.length; i++) {
      var s = BY_KEY[RESCUE_ORDER[i]];
      if (s && fitsAnywhere(grid, s)) return s;
    }
    return null;
  }

  function anyFits(grid, tray) {
    for (var i = 0; i < tray.length; i++) {
      if (tray[i] && fitsAnywhere(grid, tray[i])) return true;
    }
    return false;
  }

  /* ---------- marked cells (stage boards) ----------
     A stage can start with cells already on the board. Marked cells are
     drawn differently and the stage is won when every one of them is gone. */
  function gridFromSpec(spec) {
    var g = newGrid();
    if (!spec) return g;
    for (var i = 0; i < spec.length; i++) {
      g[idx(spec[i][0], spec[i][1])] = spec[i][2] || 1;
    }
    return g;
  }

  function countMarked(grid, mark) {
    var n = 0;
    for (var i = 0; i < grid.length; i++) if (grid[i] === mark) n++;
    return n;
  }

  /* ---------- stages ----------
     Pieces are a budget, so every stage has a defined end. Seeded by id,
     so the same stage is the same puzzle on every device and every try.
     obj: score | lines | marked | markedScore */
  var LEVELS = [
    { id: 1, pieces: 12, obj: { type: 'score', target: 120 }, board: null,
      ar: 'اجمع ١٢٠ نقطة', en: 'Score 120' },
    { id: 2, pieces: 14, obj: { type: 'lines', target: 3 }, board: null,
      ar: 'امسح ٣ صفوف', en: 'Clear 3 lines' },
    { id: 3, pieces: 12, obj: { type: 'score', target: 220 }, board: null,
      ar: 'اجمع ٢٤٠ نقطة', en: 'Score 240' },
    { id: 4, pieces: 20, obj: { type: 'marked', target: 0 }, board: 'scatter',
      ar: 'امسح كل المربعات المعلّمة', en: 'Clear every marked tile' },
    { id: 5, pieces: 14, obj: { type: 'lines', target: 5 }, board: null,
      ar: 'امسح ٥ صفوف', en: 'Clear 5 lines' },
    { id: 6, pieces: 14, obj: { type: 'score', target: 540 }, board: null,
      ar: 'اجمع ٥٦٠ نقطة', en: 'Score 560' },
    { id: 7, pieces: 20, obj: { type: 'marked', target: 0 }, board: 'wall',
      ar: 'امسح كل المربعات المعلّمة', en: 'Clear every marked tile' },
    { id: 8, pieces: 20, obj: { type: 'lines', target: 6 }, board: null,
      ar: 'امسح ٨ صفوف', en: 'Clear 8 lines' },
    { id: 9, pieces: 16, obj: { type: 'score', target: 540 }, board: 'edge',
      ar: 'اجمع ٦٢٠ نقطة', en: 'Score 620' },
    { id: 10, pieces: 20, obj: { type: 'markedScore', target: 850 }, board: 'mixed',
      ar: 'امسح كل المعلّم واجمع ٩٠٠', en: 'Clear every marked tile and score 900' }
  ];

  /* stage boards: [row, col, colour]; colour 2 means "marked" */
  var BOARDS = {
    /* 4: twelve marked tiles scattered so they cannot fall in one sweep */
    scatter: [[1, 1, 2], [1, 6, 2], [3, 0, 2], [3, 7, 2],
      [4, 0, 2], [4, 7, 2]],
    /* 7: a marked wall down the middle with two gaps: rows must be built through it */
    wall: [[2, 3, 2], [2, 4, 2], [3, 2, 2], [3, 5, 2],
      [4, 2, 2], [4, 5, 2], [5, 3, 2], [5, 4, 2]],
    /* 9: a filled edge, so the easy lines are gone before you start */
    edge: [[7, 0, 1], [7, 1, 1], [7, 2, 1], [7, 3, 1],
      [0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 1]],
    /* 10: marked tiles plus a pre-filled corner */
    mixed: [[0, 0, 1], [0, 1, 1], [1, 0, 1],
      [2, 2, 2], [2, 5, 2], [3, 3, 2], [3, 4, 2], [4, 3, 2], [4, 4, 2]]
  };

  function levelById(id) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
    return null;
  }

  function levelBoard(level) {
    return level.board ? gridFromSpec(BOARDS[level.board]) : newGrid();
  }

  function levelRng(level) {
    return mulberry32(seedFromString('celia-block-stage-' + level.id));
  }

  /* ---------- the day's board ---------- */
  function dailyKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function dailyRng(key) {
    return mulberry32(seedFromString('celia-block-daily-' + key));
  }

  var api = {
    N: N, EMPTY: EMPTY, SHAPES: SHAPES, BY_KEY: BY_KEY, LEVELS: LEVELS, BOARDS: BOARDS,
    mulberry32: mulberry32, seedFromString: seedFromString,
    newGrid: newGrid, idx: idx, at: at, canPlace: canPlace, place: place,
    fullLines: fullLines, clearedCells: clearedCells, clearLines: clearLines,
    comboMultiplier: comboMultiplier, scoreFor: scoreFor,
    pickShape: pickShape, fitsAnywhere: fitsAnywhere, rollTray: rollTray,
    rescueShape: rescueShape, anyFits: anyFits,
    gridFromSpec: gridFromSpec, countMarked: countMarked,
    levelById: levelById, levelBoard: levelBoard, levelRng: levelRng,
    dailyKey: dailyKey, dailyRng: dailyRng
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Board = api;
})(typeof window !== 'undefined' ? window : this);
