/* Pearl Bay - original art, drawn entirely in code.
   Every sprite is pre-rendered once into an offscreen canvas at 2x and drawn
   scaled, so a cheap phone does not pay for hundreds of path ops per frame. */
(function () {
  'use strict';

  var OUT = '#12243a';
  var S = 2; // supersample factor for pre-rendered sprites

  function C(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(w * S);
    c.height = Math.ceil(h * S);
    var x = c.getContext('2d');
    x.scale(S, S);
    x.lineJoin = 'round';
    x.lineCap = 'round';
    return { c: c, x: x, w: w, h: h };
  }

  function rr(x, px, py, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }

  function ell(x, cx, cy, rx, ry, rot) {
    x.beginPath();
    x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  }

  function ink(x, fill, lw, stroke) {
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (lw !== 0) { x.lineWidth = lw || 4; x.strokeStyle = stroke || OUT; x.stroke(); }
  }

  function dots(x, x0, y0, w, h, color, step, rad, alpha) {
    x.save();
    x.globalAlpha = alpha == null ? 0.5 : alpha;
    x.fillStyle = color;
    for (var yy = y0; yy < y0 + h; yy += step) {
      for (var xx = x0 + ((yy / step) % 2 ? step / 2 : 0); xx < x0 + w; xx += step) {
        x.beginPath();
        x.arc(xx, yy, rad, 0, 6.2832);
        x.fill();
      }
    }
    x.restore();
  }

  /* ---- light + material helpers. One light direction for the whole game:
     upper-left, so shadows fall to the lower-right. ---- */
  var LT = { x: -0.72, y: -0.69 };          // unit vector pointing at the light

  function grad(x, x0, y0, x1, y1, stops) {
    var g = x.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function rgrad(x, cx, cy, r0, r1, stops) {
    var g = x.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  // clip to the half plane through (cx,cy) whose normal is (nx,ny)
  function halfClip(x, cx, cy, nx, ny) {
    var d = 3000, px = -ny, py = nx;
    x.beginPath();
    x.moveTo(cx + px * d, cy + py * d);
    x.lineTo(cx + px * d + nx * d, cy + py * d + ny * d);
    x.lineTo(cx - px * d + nx * d, cy - py * d + ny * d);
    x.lineTo(cx - px * d, cy - py * d);
    x.closePath();
    x.clip();
  }
  // heavier line on the shadow side, painted inside the shape
  function edge(x, build, lw, color, cx, cy, nx, ny) {
    x.save(); build(x); x.clip();
    halfClip(x, cx, cy, nx == null ? 0.72 : nx, ny == null ? 0.69 : ny);
    x.lineWidth = lw * 0.62; x.strokeStyle = color; x.lineJoin = 'round'; build(x); x.stroke();
    x.restore();
  }
  // rim light on the lit side, painted inside the shape
  function rim(x, build, lw, color, cx, cy) {
    x.save(); build(x); x.clip();
    halfClip(x, cx, cy, LT.x, LT.y);
    x.lineWidth = lw * 0.8; x.strokeStyle = color; build(x); x.stroke();
    x.restore();
  }
  // soft contact shadow: an ellipse that fades out, for objects resting on something
  function contact(x, cx, cy, rx, ry, a) {
    a = a == null ? 0.34 : a;
    x.save();
    x.translate(cx, cy); x.scale(1, ry / rx);
    var g = x.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
    g.addColorStop(0, 'rgba(7,18,28,' + a + ')');
    g.addColorStop(0.55, 'rgba(7,18,28,' + (a * 0.42).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(7,18,28,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, rx, 0, 6.2832); x.fill();
    x.restore();
  }
  // a tapered limb along a quadratic spine: [x0,y0, cx,cy, x1,y1]
  function limb(x, sp, w0, w1) {
    var steps = 16, L = [], R = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, mt = 1 - t;
      var px = mt * mt * sp[0] + 2 * mt * t * sp[2] + t * t * sp[4];
      var py = mt * mt * sp[1] + 2 * mt * t * sp[3] + t * t * sp[5];
      var dx = 2 * mt * (sp[2] - sp[0]) + 2 * t * (sp[4] - sp[2]);
      var dy = 2 * mt * (sp[3] - sp[1]) + 2 * t * (sp[5] - sp[3]);
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var w = (w0 + (w1 - w0) * t) / 2;
      L.push([px + nx * w, py + ny * w]);
      R.push([px - nx * w, py - ny * w]);
    }
    x.beginPath();
    x.moveTo(L[0][0], L[0][1]);
    for (var a = 1; a < L.length; a++) x.lineTo(L[a][0], L[a][1]);
    for (var b = R.length - 1; b >= 0; b--) x.lineTo(R[b][0], R[b][1]);
    x.closePath();
  }
  // a hand: palm, fingers curled, thumb. (cx,cy) is the wrist end.
  function hand(x, cx, cy, s, flip) {
    x.save(); x.translate(cx, cy); x.scale(flip ? -s : s, s);
    x.beginPath();
    x.moveTo(-6, -5);
    x.quadraticCurveTo(-2, -8, 3, -6);
    x.quadraticCurveTo(8, -4, 9, 1);
    x.quadraticCurveTo(10, 6, 6, 8);
    x.quadraticCurveTo(0, 10, -5, 7);
    x.quadraticCurveTo(-8, 4, -6, -5);
    x.closePath();
    x.fillStyle = grad(x, -6, -6, 9, 8, [[0, '#e2ab7d'], [0.55, '#cf9163'], [1, '#a86a41']]);
    x.fill();
    x.lineWidth = 1.9; x.strokeStyle = '#123049'; x.stroke();
    // fingers
    x.strokeStyle = 'rgba(120,66,34,0.75)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(1, -6); x.quadraticCurveTo(3, -1, 2, 5); x.stroke();
    x.beginPath(); x.moveTo(5, -5); x.quadraticCurveTo(7, 0, 6, 5); x.stroke();
    // thumb
    x.beginPath();
    x.moveTo(-5, -3); x.quadraticCurveTo(-10, -2, -10, 3); x.quadraticCurveTo(-8, 6, -4, 5);
    x.closePath();
    x.fillStyle = '#d79a6b'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#123049'; x.stroke();
    x.restore();
  }

  /* ---------------- debris ---------------- */

  function canSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 34); x.rotate(-0.18);
    function body(x2) { rr(x2, -15, -22, 30, 44, 7); }
    x.save(); body(x);
    x.fillStyle = grad(x, -15, 0, 15, 0, [[0, '#ff9280'], [0.28, '#f2604c'], [0.62, '#cf4436'], [1, '#8b2822']]);
    x.fill(); x.clip();
    x.fillStyle = '#f7f3e8'; x.fillRect(-15, -7, 30, 14);
    x.fillStyle = '#2f7ec4'; x.fillRect(-15, -1, 30, 6);
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.fillRect(-15, -6.2, 30, 1.6);
    x.fillStyle = 'rgba(90,20,14,0.3)';
    x.beginPath(); x.moveTo(-15, 11); x.quadraticCurveTo(-2, 19, 12, 13); x.lineTo(15, 22); x.lineTo(-15, 22); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.beginPath(); x.moveTo(-11, -20); x.quadraticCurveTo(-14, 0, -11, 20); x.lineTo(-7.5, 20);
    x.quadraticCurveTo(-10, 0, -7.5, -20); x.closePath(); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.6, '#0a1a29', 0, 2);
    rim(x, body, 1.8, 'rgba(255,226,206,0.75)', 0, 2);
    x.beginPath(); x.ellipse(0, -22, 15, 5.5, 0, 0, 6.2832);
    x.fillStyle = grad(x, -15, -27, 15, -17, [[0, '#f4f8fb'], [0.5, '#c3ccd6'], [1, '#8b97a4']]);
    x.fill(); x.lineWidth = 2.2; x.strokeStyle = OUT; x.stroke();
    x.beginPath(); x.ellipse(0, -22, 8, 2.6, 0, 0, 6.2832);
    x.fillStyle = '#93a0ac'; x.fill();
    x.beginPath(); x.ellipse(-0.5, -23.4, 4.6, 1.5, -0.2, 0, 6.2832);
    x.fillStyle = '#e4ebf1'; x.fill();
    x.restore();
    return s;
  }
  function bottleSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33); x.rotate(0.35);
    function body(x2) {
      x2.beginPath();
      x2.moveTo(-13, -8);
      x2.quadraticCurveTo(-14, 14, -10, 22);
      x2.quadraticCurveTo(0, 27, 10, 22);
      x2.quadraticCurveTo(14, 14, 13, -8);
      x2.quadraticCurveTo(12, -16, 6, -18);
      x2.lineTo(6, -25); x2.lineTo(-6, -25); x2.lineTo(-6, -18);
      x2.quadraticCurveTo(-12, -16, -13, -8);
      x2.closePath();
    }
    x.save(); body(x);
    x.fillStyle = grad(x, -13, 0, 13, 0, [[0, '#8fe0ad'], [0.3, '#4faa72'], [0.68, '#2c7a4d'], [1, '#17492e']]);
    x.fill(); x.clip();
    // liquid line and label
    x.fillStyle = 'rgba(24,72,46,0.45)'; x.fillRect(-14, 6, 28, 22);
    x.fillStyle = '#f7f0d8'; x.fillRect(-13, -3, 26, 13);
    x.fillStyle = '#d1503f'; x.fillRect(-13, 2, 26, 3.2);
    x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(-13, -2.4, 26, 1.4);
    // specular down the glass
    x.fillStyle = 'rgba(255,255,255,0.6)';
    x.beginPath(); x.moveTo(-8.5, -14); x.quadraticCurveTo(-11, 4, -8, 20); x.lineTo(-5, 20);
    x.quadraticCurveTo(-8, 4, -5.5, -14); x.closePath(); x.fill();
    x.fillStyle = 'rgba(6,32,20,0.35)';
    x.beginPath(); x.moveTo(9, -12); x.quadraticCurveTo(12, 4, 9, 20); x.lineTo(13, 16);
    x.quadraticCurveTo(14, 0, 11, -14); x.closePath(); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.6, '#0a1a29', 0, 2);
    rim(x, body, 1.8, 'rgba(214,255,232,0.7)', 0, 2);
    // cap
    function cap(x2) { rr(x2, -7, -31, 14, 7, 2); }
    x.save(); cap(x);
    x.fillStyle = grad(x, -7, -31, 7, -24, [[0, '#ffe38a'], [0.5, '#e9c04a'], [1, '#b58e22']]);
    x.fill(); x.restore();
    cap(x); x.lineWidth = 2; x.strokeStyle = OUT; x.stroke();
    x.restore();
    return s;
  }
  function bagSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33);
    function body(x2) {
      x2.beginPath();
      x2.moveTo(-17, -8);
      x2.quadraticCurveTo(-24, 4, -14, 13);
      x2.quadraticCurveTo(-6, 22, 6, 18);
      x2.quadraticCurveTo(20, 16, 20, 2);
      x2.quadraticCurveTo(22, -11, 9, -14);
      x2.quadraticCurveTo(-2, -17, -17, -8);
      x2.closePath();
    }
    x.save(); body(x);
    x.fillStyle = grad(x, -18, -16, 18, 18, [[0, '#ffffff'], [0.45, '#e8f5fa'], [1, '#b6d3e0']]);
    x.fill(); x.clip();
    // creases
    x.strokeStyle = 'rgba(150,190,210,0.65)'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(-12, -6); x.quadraticCurveTo(-4, 4, -8, 14); x.stroke();
    x.beginPath(); x.moveTo(4, -10); x.quadraticCurveTo(10, 2, 6, 14); x.stroke();
    x.beginPath(); x.moveTo(-16, 2); x.quadraticCurveTo(0, -2, 17, -4); x.stroke();
    x.fillStyle = 'rgba(150,190,210,0.35)';
    x.beginPath(); x.moveTo(6, -14); x.quadraticCurveTo(16, 0, 14, 16); x.lineTo(20, 8); x.quadraticCurveTo(20, -6, 10, -14); x.closePath(); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.4, '#0a1a29', 0, 4);
    rim(x, body, 1.8, 'rgba(255,255,255,0.95)', 0, 4);
    // knotted neck and two ears: this is what makes it a bag and not a sheet
    x.beginPath();
    x.moveTo(-9, -10); x.quadraticCurveTo(-11, -20, -4, -22);
    x.quadraticCurveTo(2, -24, 5, -18);
    x.quadraticCurveTo(7, -12, 4, -10); x.closePath();
    x.fillStyle = grad(x, -10, -22, 6, -10, [[0, '#ffffff'], [1, '#cfe4ee']]);
    x.fill(); x.lineWidth = 2.2; x.strokeStyle = OUT; x.stroke();
    // two handles, unequal and drooping, so they never read as a bow
    x.beginPath();
    x.moveTo(-4, -21); x.quadraticCurveTo(-11, -28, -15, -23); x.quadraticCurveTo(-13, -18, -5, -19); x.closePath();
    x.fillStyle = '#f2fbfe'; x.fill(); x.lineWidth = 1.7; x.strokeStyle = OUT; x.stroke();
    x.beginPath();
    x.moveTo(4, -20); x.quadraticCurveTo(13, -22, 16, -13); x.quadraticCurveTo(11, -12, 5, -17); x.closePath();
    x.fillStyle = '#eaf6fb'; x.fill(); x.lineWidth = 1.7; x.strokeStyle = OUT; x.stroke();
    // tie band at the neck
    x.beginPath(); x.ellipse(0, -11, 6.4, 2.6, -0.12, 0, 6.2832);
    x.fillStyle = 'rgba(126,168,190,0.75)'; x.fill();
    x.lineWidth = 1.4; x.strokeStyle = OUT; x.stroke();
    x.restore();
    return s;
  }
  function tireSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33); x.rotate(0.2);
    function ring(x2) { x2.beginPath(); x2.arc(0, 0, 25, 0, 6.2832); }
    x.save(); ring(x);
    x.fillStyle = rgrad(x, -8, -9, 4, 26, [[0, '#5b6672'], [0.5, '#333a42'], [1, '#171c22']]);
    x.fill(); x.clip();
    // tread blocks
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * 6.2832;
      x.save(); x.rotate(a);
      x.fillStyle = 'rgba(120,132,145,0.5)';
      x.fillRect(-4, -25, 8, 6);
      x.fillStyle = 'rgba(8,10,14,0.55)';
      x.fillRect(-4, -19.4, 8, 2.4);
      x.restore();
    }
    // sidewall light
    x.strokeStyle = 'rgba(150,164,178,0.55)'; x.lineWidth = 3;
    x.beginPath(); x.arc(0, 0, 19, -2.7, -1.2); x.stroke();
    x.restore();
    ring(x); x.lineWidth = 2.6; x.strokeStyle = OUT; x.stroke();
    // the hole
    x.beginPath(); x.arc(0, 0, 12, 0, 6.2832);
    x.fillStyle = rgrad(x, -3, -4, 2, 13, [[0, '#0e1318'], [1, '#2a323a']]);
    x.fill(); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    x.strokeStyle = 'rgba(140,154,168,0.4)'; x.lineWidth = 2;
    x.beginPath(); x.arc(0, 0, 12.6, -2.6, -1.1); x.stroke();
    x.restore();
    return s;
  }
  function paperSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33); x.rotate(-0.25);
    function sheet(x2) {
      x2.beginPath();
      x2.moveTo(-16, -20); x2.lineTo(12, -22); x2.lineTo(18, 6);
      x2.quadraticCurveTo(10, 20, -4, 21); x2.lineTo(-18, 14); x2.closePath();
    }
    x.save(); sheet(x);
    x.fillStyle = grad(x, -16, -22, 16, 20, [[0, '#fffdf4'], [0.6, '#f4efdd'], [1, '#d8d2bc']]);
    x.fill(); x.clip();
    x.strokeStyle = 'rgba(150,146,124,0.55)'; x.lineWidth = 1.6;
    for (var i = 0; i < 4; i++) {
      x.beginPath(); x.moveTo(-11, -12 + i * 8); x.lineTo(9 - i * 3, -13 + i * 8); x.stroke();
    }
    // fold shadow down the right
    x.fillStyle = 'rgba(140,134,110,0.3)';
    x.beginPath(); x.moveTo(12, -22); x.lineTo(18, 6); x.lineTo(11, 6); x.lineTo(7, -22); x.closePath(); x.fill();
    x.restore();
    sheet(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, sheet, 3.2, '#0a1a29', 0, 0);
    rim(x, sheet, 1.8, 'rgba(255,255,255,0.9)', 0, 0);
    x.restore();
    return s;
  }
  function bucketSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 34);
    function body(x2) {
      x2.beginPath();
      x2.moveTo(-17, -14); x2.lineTo(17, -14); x2.lineTo(12, 20);
      x2.quadraticCurveTo(0, 24, -12, 20); x2.closePath();
    }
    x.save(); body(x);
    x.fillStyle = grad(x, -17, 0, 17, 0, [[0, '#7fd2f2'], [0.35, '#4aa8d4'], [0.75, '#2f7ba4'], [1, '#1c5273']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.45)';
    x.beginPath(); x.moveTo(-11, -13); x.lineTo(-6, -13); x.lineTo(-4, 20); x.lineTo(-9, 20); x.closePath(); x.fill();
    x.fillStyle = 'rgba(8,40,60,0.35)';
    x.beginPath(); x.moveTo(9, -13); x.lineTo(15, -13); x.lineTo(11, 21); x.lineTo(6, 21); x.closePath(); x.fill();
    // pressed rib
    x.strokeStyle = 'rgba(18,60,85,0.55)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(-14, 0); x.quadraticCurveTo(0, 3, 14, 0); x.stroke();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.4, '#0a1a29', 0, 2);
    // rim
    x.beginPath(); x.ellipse(0, -14, 17, 5.5, 0, 0, 6.2832);
    x.fillStyle = grad(x, -17, -20, 17, -8, [[0, '#bfe9fb'], [0.5, '#59a8cd'], [1, '#27607f']]);
    x.fill(); x.lineWidth = 2.2; x.strokeStyle = OUT; x.stroke();
    x.beginPath(); x.ellipse(0, -14, 12, 3.4, 0, 0, 6.2832);
    x.fillStyle = '#0f3548'; x.fill();
    // handle: a full half circle so both ends land on the rim, with pivots
    x.lineCap = 'round';
    x.strokeStyle = OUT; x.lineWidth = 4.4;
    x.beginPath(); x.arc(0, -14, 19, Math.PI, Math.PI * 2); x.stroke();
    x.strokeStyle = '#d6dee4'; x.lineWidth = 2.6;
    x.beginPath(); x.arc(0, -14, 19, Math.PI, Math.PI * 2); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.1;
    x.beginPath(); x.arc(0, -14, 20.1, Math.PI * 1.08, Math.PI * 1.62); x.stroke();
    x.strokeStyle = 'rgba(90,110,125,0.55)'; x.lineWidth = 1.1;
    x.beginPath(); x.arc(0, -14, 17.9, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    x.fillStyle = '#5c6b76';
    x.beginPath(); x.arc(-18.6, -14, 1.9, 0, 6.2832); x.fill();
    x.beginPath(); x.arc(18.6, -14, 1.9, 0, 6.2832); x.fill();
    x.lineCap = 'butt';
    x.restore();
    return s;
  }
  function netSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33);
    // the net bag
    function bag(x2) { x2.beginPath(); x2.arc(0, 0, 21, 0, 6.2832); }
    x.save(); bag(x);
    x.fillStyle = 'rgba(46,120,92,0.35)'; x.fill(); x.clip();
    x.strokeStyle = '#4fa87f'; x.lineWidth = 1.8;
    for (var i = 0; i < 7; i++) {
      x.beginPath(); x.moveTo(-22 + i * 7, -22); x.quadraticCurveTo(-16 + i * 7, 0, -20 + i * 7, 22); x.stroke();
    }
    for (var j = 0; j < 7; j++) {
      x.beginPath(); x.moveTo(-22, -18 + j * 7); x.quadraticCurveTo(0, -12 + j * 7, 22, -18 + j * 7); x.stroke();
    }
    // knots at the crossings
    x.fillStyle = 'rgba(150,232,196,0.6)';
    for (var a = 0; a < 6; a++) {
      for (var b = 0; b < 6; b++) {
        x.beginPath(); x.arc(-18 + a * 7.2, -16 + b * 7, 1.1, 0, 6.2832); x.fill();
      }
    }
    x.restore();
    // rope ring
    x.beginPath(); x.arc(0, 0, 21, 0, 6.2832);
    x.lineWidth = 3.4; x.strokeStyle = '#2b6b52'; x.stroke();
    x.lineWidth = 1.8; x.strokeStyle = '#79c8a4'; x.stroke();
    // the tie
    x.beginPath(); x.moveTo(14, -16); x.quadraticCurveTo(24, -25, 27, -14);
    x.lineWidth = 2.6; x.strokeStyle = '#2b6b52'; x.stroke();
    x.lineWidth = 1.4; x.strokeStyle = '#8fd8b6'; x.stroke();
    // float
    x.beginPath(); x.ellipse(22, 10, 5, 3.4, -0.4, 0, 6.2832);
    x.fillStyle = grad(x, 17, 7, 27, 13, [[0, '#ffd28a'], [1, '#e08b2b']]);
    x.fill(); x.lineWidth = 1.8; x.strokeStyle = OUT; x.stroke();
    x.restore();
    return s;
  }
  function crateSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33); x.rotate(0.14);
    function box(x2) { rr(x2, -20, -18, 40, 38, 4); }
    x.save(); box(x);
    x.fillStyle = grad(x, -20, -18, 20, 20, [[0, '#e0a869'], [0.4, '#c68a4c'], [0.8, '#a06a35'], [1, '#7a4c22']]);
    x.fill(); x.clip();
    // planks
    x.fillStyle = 'rgba(255,222,178,0.22)'; x.fillRect(-20, -18, 40, 5);
    x.strokeStyle = 'rgba(90,56,24,0.55)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(-20, -6); x.lineTo(20, -6); x.stroke();
    x.beginPath(); x.moveTo(-20, 7); x.lineTo(20, 7); x.stroke();
    // diagonal brace
    x.strokeStyle = '#8a5a28'; x.lineWidth = 5;
    x.beginPath(); x.moveTo(-17, -16); x.lineTo(17, 18); x.stroke();
    x.strokeStyle = 'rgba(255,222,178,0.35)'; x.lineWidth = 1.8;
    x.beginPath(); x.moveTo(-18, -17); x.lineTo(16, 17); x.stroke();
    // nails
    x.fillStyle = 'rgba(60,36,14,0.75)';
    for (var n = 0; n < 4; n++) {
      x.beginPath(); x.arc(-15 + n * 10, -16.5, 1.3, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(-15 + n * 10, 18.5, 1.3, 0, 6.2832); x.fill();
    }
    x.restore();
    box(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, box, 3.6, '#0a1a29', 0, 2);
    rim(x, box, 1.8, 'rgba(255,232,196,0.75)', 0, 2);
    x.restore();
    return s;
  }
  function pufferSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33);
    // spikes: only along the back and sides, uneven lengths, so it does not read
    // as a ring of rays around a face
    var spk = [-3.05, -2.62, -2.18, -1.72, -1.25, -0.72, -0.24, 0.30, 0.92, 2.55];
    for (var i = 0; i < spk.length; i++) {
      var a = spk[i];
      var r0 = 18.5, r1 = 25 + Math.abs(Math.sin(i * 2.1)) * 4.5;
      x.beginPath();
      x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.88);
      x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.88);
      x.lineWidth = 3.2; x.strokeStyle = '#6d5a24'; x.stroke();
      x.lineWidth = 1.5; x.strokeStyle = '#c4a964'; x.stroke();
    }
    // tail fin behind the body
    x.beginPath(); x.moveTo(-16, -2); x.quadraticCurveTo(-27, -12, -29, 1);
    x.quadraticCurveTo(-25, 10, -15, 7); x.closePath();
    x.fillStyle = '#b39a4e'; x.fill(); x.lineWidth = 1.6; x.strokeStyle = OUT; x.stroke();
    // body: an oval on a slight tilt, not a perfect circle
    function body(x2) { x2.beginPath(); x2.ellipse(0, 0, 20, 17, -0.16, 0, 6.2832); }
    x.save(); body(x);
    x.fillStyle = rgrad(x, -7, -9, 3, 24, [[0, '#f7ecc0'], [0.45, '#d9c07a'], [0.8, '#b39a4e'], [1, '#7d6a2c']]);
    x.fill(); x.clip();
    // belly
    x.fillStyle = 'rgba(255,250,228,0.80)';
    x.beginPath(); x.ellipse(0, 8, 15, 11, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(110,94,36,0.28)';
    x.beginPath(); x.ellipse(8, -2, 12, 16, 0, 0, 6.2832); x.fill();
    // spots
    x.fillStyle = 'rgba(96,80,28,0.38)';
    x.beginPath(); x.arc(-11, -4, 2.4, 0, 6.2832); x.fill();
    x.beginPath(); x.arc(-6, -11, 2, 0, 6.2832); x.fill();
    x.beginPath(); x.arc(4, -12, 1.8, 0, 6.2832); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.4, '#0a1a29', 0, 2);
    rim(x, body, 1.8, 'rgba(255,250,220,0.85)', 0, 2);
    // eyes
    function eye(cx) {
      x.beginPath(); x.arc(cx, -6, 4.2, 0, 6.2832);
      x.fillStyle = '#fdfaf2'; x.fill();
      x.lineWidth = 1.8; x.strokeStyle = OUT; x.stroke();
      x.beginPath(); x.arc(cx + 0.5, -5.7, 2.1, 0, 6.2832);
      x.fillStyle = '#1a1a1a'; x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(cx - 0.4, -5.8, 1.1, 0, 6.2832); x.fill();
    }
    eye(-6.5); eye(6.5);
    // a small round mouth, not a frowning arc
    x.beginPath(); x.ellipse(0, 8, 3.2, 2.6, 0, 0, 6.2832);
    x.fillStyle = '#4a3a16'; x.fill();
    x.lineWidth = 1.4; x.strokeStyle = OUT; x.stroke();
    // fins
    x.beginPath(); x.moveTo(-19, 2); x.quadraticCurveTo(-27, -2, -26, 7); x.quadraticCurveTo(-22, 8, -19, 7); x.closePath();
    x.fillStyle = '#c9ae62'; x.fill(); x.lineWidth = 1.6; x.strokeStyle = OUT; x.stroke();
    x.restore();
    return s;
  }
  function drumSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 33);
    function body(x2) { rr(x2, -17, -22, 34, 44, 6); }
    x.save(); body(x);
    x.fillStyle = grad(x, -17, 0, 17, 0, [[0, '#d6e77e'], [0.3, '#b8c95a'], [0.7, '#7d8a3c'], [1, '#525c22']]);
    x.fill(); x.clip();
    x.fillStyle = '#2b2b2b';
    x.fillRect(-17, -8, 34, 7);
    x.fillRect(-17, 6, 34, 7);
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.fillRect(-17, -8, 34, 1.4); x.fillRect(-17, 6, 34, 1.4);
    x.fillStyle = 'rgba(255,255,255,0.3)';
    x.beginPath(); x.moveTo(-12, -21); x.lineTo(-6, -21); x.lineTo(-6, 21); x.lineTo(-12, 21); x.closePath(); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.4; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 3.6, '#0a1a29', 0, 0);
    rim(x, body, 1.8, 'rgba(246,255,190,0.8)', 0, 0);
    // hazard label
    x.beginPath(); x.moveTo(0, -4); x.lineTo(9, 12); x.lineTo(-9, 12); x.closePath();
    x.fillStyle = grad(x, 0, -4, 0, 12, [[0, '#ffe873'], [1, '#e0b81c']]);
    x.fill(); x.lineWidth = 1.6; x.strokeStyle = '#2b2b2b'; x.stroke();
    x.fillStyle = '#2b2b2b'; x.font = 'bold 11px sans-serif'; x.textAlign = 'center';
    x.fillText('!', 0, 10);
    // drip
    x.beginPath(); x.moveTo(-6, 22); x.quadraticCurveTo(-4, 29, 0, 29); x.quadraticCurveTo(4, 29, 6, 22); x.closePath();
    x.fillStyle = grad(x, 0, 22, 0, 29, [[0, '#b6e86a'], [1, '#6f9c2a']]);
    x.fill(); x.lineWidth = 1.4; x.strokeStyle = OUT; x.stroke();
    x.restore();
    return s;
  }
  function pearlSprite() {
    var s = C(64, 64), x = s.x;
    x.save(); x.translate(32, 34);
    x.fillStyle = rgrad(x, 0, -4, 2, 30, [[0, 'rgba(255,248,214,0.5)'], [0.5, 'rgba(255,240,190,0.12)'], [1, 'rgba(255,240,190,0)']]);
    x.beginPath(); x.arc(0, -4, 30, 0, 6.2832); x.fill();

    function low(x2) {
      x2.beginPath();
      x2.moveTo(0, 1);
      x2.bezierCurveTo(-14, 2, -24, 9, -22, 17);
      x2.bezierCurveTo(-14, 26, 14, 26, 22, 17);
      x2.bezierCurveTo(24, 9, 14, 2, 0, 1);
      x2.closePath();
    }
    x.save(); low(x);
    x.fillStyle = grad(x, -18, 4, 18, 25, [[0, '#fdeef1'], [0.45, '#f4ccd3'], [0.8, '#e2a3b0'], [1, '#c1798a']]);
    x.fill(); x.clip();
    x.strokeStyle = 'rgba(186,104,120,0.5)'; x.lineWidth = 1.3;
    for (var i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(0, 2); x.lineTo(i * 6.2, 24); x.stroke(); }
    x.restore();
    low(x); x.lineWidth = 2.36; x.strokeStyle = OUT; x.stroke();
    edge(x, low, 5.2, '#0a1a29', 0, 10, 0.5, 0.87);
    rim(x, low, 2, 'rgba(255,255,255,0.6)', 0, 10);

    contact(x, 0, 3, 13, 8, 0.3);
    x.beginPath(); x.arc(0, -2, 10.5, 0, 6.2832);
    x.fillStyle = rgrad(x, -4, -6, 1, 13, [[0, '#ffffff'], [0.4, '#f8fcff'], [0.75, '#e0ebf8'], [1, '#b6cbe2']]);
    x.fill();
    x.lineWidth = 2.4; x.strokeStyle = '#5f7f9c'; x.stroke();
    x.save(); x.beginPath(); x.arc(0, -2, 10.5, 0, 6.2832); x.clip();
    x.fillStyle = 'rgba(246,196,208,0.5)';
    x.beginPath(); x.ellipse(3.4, 5, 8, 5, 0.5, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(176,214,246,0.5)';
    x.beginPath(); x.ellipse(-5, -6.4, 6, 4, -0.6, 0, 6.2832); x.fill();
    x.restore();
    x.fillStyle = '#ffffff';
    x.beginPath(); x.ellipse(-3.6, -5.6, 3.1, 2.2, -0.5, 0, 6.2832); x.fill();
    x.globalAlpha = 0.7;
    x.beginPath(); x.ellipse(4.2, 2.4, 1.5, 1.1, -0.4, 0, 6.2832); x.fill();
    x.globalAlpha = 1;

    function up(x2) {
      x2.beginPath();
      x2.moveTo(0, 0);
      x2.bezierCurveTo(-16, -2, -26, -12, -21, -19);
      x2.bezierCurveTo(-10, -28, 10, -28, 21, -19);
      x2.bezierCurveTo(26, -12, 16, -2, 0, 0);
      x2.closePath();
    }
    x.save(); up(x);
    x.fillStyle = grad(x, -14, -27, 14, -1, [[0, '#fdf3f6'], [0.45, '#f7d8de'], [0.8, '#e6aeba'], [1, '#cc8a9b']]);
    x.fill(); x.clip();
    x.strokeStyle = 'rgba(196,120,136,0.45)'; x.lineWidth = 1.3;
    for (var j = -4; j <= 4; j++) { x.beginPath(); x.moveTo(0, -1); x.lineTo(j * 5.4, -26); x.stroke(); }
    x.restore();
    up(x); x.lineWidth = 2.36; x.strokeStyle = OUT; x.stroke();
    edge(x, up, 5.2, '#0a1a29', 0, -12, 0.5, 0.87);
    rim(x, up, 2, 'rgba(255,255,255,0.7)', 0, -12);

    x.restore();
    return s;
  }
  function hookSprite() {
    var s = C(48, 56), x = s.x;
    x.save(); x.translate(24, 28);

    x.beginPath(); x.arc(0, -21, 5, 0, 6.2832);
    x.lineWidth = 3.6; x.strokeStyle = '#4d5c6b'; x.stroke();
    x.lineWidth = 1.8; x.strokeStyle = '#e2ecf4'; x.stroke();
    x.beginPath(); x.ellipse(0, -14, 4.2, 3.4, 0, 0, 6.2832);
    x.fillStyle = grad(x, -4, -17, 4, -11, [[0, '#e6eef5'], [0.5, '#b3c1cd'], [1, '#78889a']]);
    x.fill(); x.lineWidth = 2.2; x.strokeStyle = '#3d4c5b'; x.stroke();

    function shank(x2) {
      x2.beginPath();
      x2.moveTo(-2.4, -12); x2.lineTo(2.4, -12); x2.lineTo(1.6, 4); x2.lineTo(-1.6, 4);
      x2.closePath();
    }
    x.save(); shank(x);
    x.fillStyle = grad(x, -2.6, 0, 2.6, 0, [[0, '#f2f8fd'], [0.35, '#c3d0db'], [0.75, '#8b9aa9'], [1, '#63717f']]);
    x.fill(); x.restore();
    shank(x); x.lineWidth = 1.8; x.strokeStyle = '#3d4c5b'; x.stroke();

    for (var k = -1; k <= 1; k++) {
      var bend = k * 0.55;
      var prong = (function (kk, bb) {
        return function (x2) {
          x2.beginPath();
          x2.moveTo(0, 3);
          x2.quadraticCurveTo(kk * 11, 9 + Math.abs(kk) * 2, kk * 14.5 + bb * 2, 20);
          x2.quadraticCurveTo(kk * 15.5 + bb * 2, 25, kk * 11, 24);
          x2.quadraticCurveTo(kk * 12.5, 21, kk * 11.5 + bb, 17);
          x2.quadraticCurveTo(kk * 8, 9, 0, 1);
          x2.closePath();
        };
      })(k, bend);
      x.save(); prong(x);
      x.fillStyle = grad(x, k * 6 - 4, 4, k * 12 + 4, 22, [[0, '#f2f8fd'], [0.4, '#c8d4df'], [0.8, '#8b9aa9'], [1, '#5d6b79']]);
      x.fill(); x.restore();
      prong(x); x.lineWidth = 1.6; x.strokeStyle = '#3d4c5b'; x.stroke();
      x.beginPath();
      x.moveTo(k * 14 + bend * 2, 18);
      x.lineTo(k * 11.6 + bend * 2, 15.4);
      x.lineTo(k * 11.4 + bend * 2, 18.6);
      x.closePath();
      x.fillStyle = '#b6c3cf'; x.fill();
      x.lineWidth = 1.1; x.strokeStyle = '#3d4c5b'; x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.8)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(k * 3, 5); x.quadraticCurveTo(k * 10, 11, k * 12.4, 18); x.stroke();
    }

    x.restore();
    return s;
  }
  /* ---------------- characters ---------------- */

  function boatSprite() {
    // hull + rail, side view. Design box 320x210, waterline at y=114, the rod
    // fork at the bow sits at (304,58) where the game hangs the line.
    var s = C(320, 210), x = s.x;

    // shadow the hull throws on the water
    contact(x, 162, 178, 152, 19, 0.38);

    function hull(x2) {
      x2.beginPath();
      x2.moveTo(16, 112);
      x2.quadraticCurveTo(22, 170, 96, 178);
      x2.quadraticCurveTo(196, 185, 277, 171);
      x2.quadraticCurveTo(305, 161, 303, 110);
      x2.closePath();
    }
    x.save(); hull(x);
    x.fillStyle = grad(x, 0, 110, 0, 186, [[0, '#d3975a'], [0.28, '#b7763a'], [0.66, '#8d5726'], [1, '#5c3517']]);
    x.fill(); x.clip();
    // plank seams, with a lit lip under each one
    for (var p = 0; p < 3; p++) {
      var py = 136 + p * 17;
      x.strokeStyle = 'rgba(66,36,13,0.6)'; x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(18, py); x.quadraticCurveTo(160, py + 13, 302, py - 4); x.stroke();
      x.strokeStyle = 'rgba(255,216,166,0.3)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(18, py + 3.6); x.quadraticCurveTo(160, py + 16.6, 302, py - 0.4); x.stroke();
    }
    // grain
    x.globalAlpha = 0.09; x.strokeStyle = '#42260e'; x.lineWidth = 1.4;
    for (var g = 0; g < 6; g++) {
      x.beginPath();
      x.moveTo(24 + g * 7, 118 + (g % 3) * 7);
      x.quadraticCurveTo(110 + g * 13, 148 + (g % 4) * 9, 292 - g * 5, 146 + (g % 5) * 6);
      x.stroke();
    }
    x.globalAlpha = 1;
    // alternate plank tone so the side reads as boards, not one slab
    x.fillStyle = 'rgba(255,222,178,0.1)'; x.fillRect(0, 120, 320, 17);
    x.fillStyle = 'rgba(40,20,6,0.12)'; x.fillRect(0, 154, 320, 18);
    x.fillStyle = 'rgba(255,222,178,0.08)'; x.fillRect(0, 172, 320, 12);
    x.fillStyle = 'rgba(60,34,12,0.5)';
    for (var n = 0; n < 7; n++) {
      var nx = 36 + n * 38;
      x.beginPath(); x.arc(nx, 140 + Math.sin(nx * 0.02) * 3, 1.5, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(nx + 12, 158 + Math.sin(nx * 0.02) * 3, 1.5, 0, 6.2832); x.fill();
    }
    // wet band + a bright caustic where the hull meets the water
    x.fillStyle = grad(x, 0, 152, 0, 186, [[0, 'rgba(14,42,56,0)'], [1, 'rgba(9,32,44,0.45)']]);
    x.fillRect(0, 146, 320, 64);
    x.fillStyle = 'rgba(198,242,255,0.42)'; x.fillRect(0, 171, 320, 2.6);
    x.restore();
    hull(x); x.lineWidth = 3.22; x.strokeStyle = OUT; x.stroke();
    edge(x, hull, 7, '#08131f', 168, 150);

    // top rail
    function rail(x2) {
      x2.beginPath();
      x2.moveTo(9, 106);
      x2.quadraticCurveTo(160, 94, 307, 104);
      x2.lineTo(305, 121);
      x2.quadraticCurveTo(160, 111, 13, 123);
      x2.closePath();
    }
    x.save(); rail(x);
    x.fillStyle = grad(x, 0, 94, 0, 123, [[0, '#f3bf7b'], [0.4, '#d79a55'], [1, '#a2662f']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,240,205,0.55)'; x.fillRect(0, 96, 320, 5);
    x.fillStyle = 'rgba(64,34,12,0.38)'; x.fillRect(0, 114, 320, 10);
    x.restore();
    rail(x); x.lineWidth = 2.73; x.strokeStyle = OUT; x.stroke();
    edge(x, rail, 6, '#08131f', 160, 112, 0.6, 0.8);

    // dark inside of the hull showing above the rail, with ribs
    x.beginPath();
    x.moveTo(18, 102); x.quadraticCurveTo(160, 90, 302, 100);
    x.lineTo(302, 107); x.quadraticCurveTo(160, 97, 18, 109);
    x.closePath();
    x.fillStyle = '#5a3718'; x.fill();
    x.strokeStyle = 'rgba(34,19,7,0.6)'; x.lineWidth = 3;
    for (var r = 0; r < 6; r++) {
      var rx0 = 44 + r * 44;
      x.beginPath(); x.moveTo(rx0, 103 + Math.sin(r) * 1.5); x.lineTo(rx0 + 1.5, 95 + Math.sin(r) * 1.5); x.stroke();
    }

    // stern board
    function stern(x2) {
      x2.beginPath();
      x2.moveTo(10, 103); x2.lineTo(31, 98); x2.lineTo(36, 121); x2.lineTo(11, 121); x2.closePath();
    }
    x.save(); stern(x);
    x.fillStyle = grad(x, 10, 98, 36, 121, [[0, '#e0a55f'], [0.6, '#b7763a'], [1, '#8a5522']]);
    x.fill();
    x.strokeStyle = 'rgba(60,32,10,0.5)'; x.lineWidth = 1.8;
    x.beginPath(); x.moveTo(14, 110); x.lineTo(34, 106); x.stroke();
    x.restore();
    stern(x); x.lineWidth = 2.48; x.strokeStyle = OUT; x.stroke();

    // bow stem, with the rod fork at the top where the line hangs
    function stem(x2) {
      x2.beginPath();
      x2.moveTo(287, 112); x2.lineTo(291, 66); x2.lineTo(303, 60); x2.lineTo(305, 112);
      x2.closePath();
    }
    x.save(); stem(x);
    x.fillStyle = grad(x, 287, 60, 305, 112, [[0, '#eab273'], [0.45, '#c1853f'], [1, '#87511f']]);
    x.fill(); x.clip();
    // rope wrapped round the stem
    for (var w = 0; w < 4; w++) {
      x.strokeStyle = '#efe0bc'; x.lineWidth = 3.2;
      x.beginPath(); x.moveTo(286, 84 + w * 6); x.lineTo(306, 82 + w * 6); x.stroke();
      x.strokeStyle = 'rgba(74,44,16,0.4)'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(286, 86.4 + w * 6); x.lineTo(306, 84.4 + w * 6); x.stroke();
    }
    x.restore();
    stem(x); x.lineWidth = 2.73; x.strokeStyle = OUT; x.stroke();
    edge(x, stem, 6, '#08131f', 297, 88, 0.7, 0.71);

    // the fork: two prongs that cradle the line at (304,58)
    function fork(x2) {
      x2.beginPath();
      x2.moveTo(288, 64);
      x2.quadraticCurveTo(293, 52, 301, 54);
      x2.quadraticCurveTo(307, 55, 309, 62);
      x2.quadraticCurveTo(303, 57, 297, 62);
      x2.closePath();
    }
    x.save(); fork(x);
    x.fillStyle = grad(x, 288, 52, 309, 66, [[0, '#f0bd7d'], [1, '#a86a33']]);
    x.fill();
    x.restore();
    fork(x); x.lineWidth = 2.11; x.strokeStyle = OUT; x.stroke();
    return s;
  }
  function heroBodySprite() {
    var s = C(120, 130), x = s.x;
    x.save(); x.translate(60, 62);

    // he sits in the boat, so the shadow is under him, on the rail
    contact(x, 0, 57, 33, 10, 0.36);

    // ---- torso in the teal shirt ----
    function torso(x2) {
      x2.beginPath();
      x2.moveTo(-22, 56);
      x2.bezierCurveTo(-25, 36, -24, 21, -16, 14);
      x2.bezierCurveTo(-6, 9, 6, 9, 16, 14);
      x2.bezierCurveTo(24, 21, 25, 36, 22, 56);
      x2.closePath();
    }
    x.save(); torso(x);
    x.fillStyle = grad(x, -22, 10, 22, 58, [[0, '#49b4aa'], [0.45, '#2e8f8a'], [1, '#1d6260']]);
    x.fill(); x.clip();
    x.fillStyle = grad(x, 0, 0, 24, 0, [[0, 'rgba(6,38,42,0)'], [1, 'rgba(6,38,42,0.5)']]);
    x.fillRect(-30, 0, 60, 70);
    x.restore();
    torso(x); x.lineWidth = 2.98; x.strokeStyle = OUT; x.stroke();
    edge(x, torso, 6.2, '#0a1a29', 0, 38);
    rim(x, torso, 2.2, 'rgba(158,244,236,0.45)', 0, 38);

    // ---- neck ----
    function neck(x2) {
      x2.beginPath();
      x2.moveTo(-7, 0); x2.quadraticCurveTo(-8, 12, -6, 17);
      x2.lineTo(7, 17); x2.quadraticCurveTo(8, 10, 7, -1);
      x2.closePath();
    }
    x.save(); neck(x);
    x.fillStyle = grad(x, -7, 0, 7, 17, [[0, '#dda274'], [0.6, '#c98b5e'], [1, '#a3653c']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(116,60,30,0.45)';
    x.beginPath(); x.ellipse(0, 4, 10, 5.5, 0, 0, 6.2832); x.fill();
    x.restore();
    neck(x); x.lineWidth = 2.11; x.strokeStyle = OUT; x.stroke();

    // ---- life vest ----
    function vest(x2) {
      x2.beginPath();
      x2.moveTo(-20, 17);
      x2.lineTo(-8, 17); x2.quadraticCurveTo(0, 24, 8, 17);
      x2.lineTo(20, 17);
      x2.bezierCurveTo(25, 31, 24, 46, 20, 55);
      x2.quadraticCurveTo(0, 59, -20, 55);
      x2.bezierCurveTo(-24, 46, -25, 31, -20, 17);
      x2.closePath();
    }
    x.save(); vest(x);
    x.fillStyle = grad(x, -22, 15, 22, 57, [[0, '#ffa877'], [0.3, '#f2733f'], [0.72, '#d0522a'], [1, '#a13a1b']]);
    x.fill(); x.clip();
    x.fillStyle = grad(x, 4, 0, 25, 0, [[0, 'rgba(112,34,8,0)'], [1, 'rgba(112,34,8,0.45)']]);
    x.fillRect(-30, 0, 60, 70);
    x.fillStyle = 'rgba(255,226,190,0.32)';
    x.beginPath(); x.moveTo(-19, 20); x.quadraticCurveTo(-13, 32, -15, 52); x.lineTo(-19, 52); x.closePath(); x.fill();
    x.restore();
    vest(x); x.lineWidth = 2.73; x.strokeStyle = OUT; x.stroke();
    edge(x, vest, 5.8, '#0a1a29', 0, 38);

    // reflective band across the chest
    x.save(); vest(x); x.clip();
    x.fillStyle = 'rgba(226,240,238,0.6)';
    x.fillRect(-26, 28.5, 52, 3.4);
    x.fillStyle = 'rgba(120,140,145,0.35)';
    x.fillRect(-26, 31.9, 52, 1.1);
    x.restore();
    // panel seams + zip
    x.strokeStyle = '#9c3517'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(-6.5, 22); x.quadraticCurveTo(-8, 38, -6, 55); x.stroke();
    x.beginPath(); x.moveTo(6.5, 22); x.quadraticCurveTo(8, 38, 6, 55); x.stroke();
    // waist strap + buckle
    x.strokeStyle = '#33251d'; x.lineWidth = 4.2;
    x.beginPath(); x.moveTo(-19, 44); x.quadraticCurveTo(0, 47, 19, 44); x.stroke();
    x.beginPath(); x.moveTo(-19, 44); x.quadraticCurveTo(0, 47, 19, 44); x.stroke();
    x.fillStyle = grad(x, -6, 40, 6, 49, [[0, '#ffe08a'], [1, '#d9a326']]);
    rr(x, -6, 40.5, 12, 8, 2.5); x.fill();
    x.lineWidth = 1.8; x.strokeStyle = '#7a5a18'; x.stroke();
    x.fillStyle = '#4a3812'; x.fillRect(-2.2, 42.5, 4.4, 4);
    // pocket on the left panel
    x.beginPath();
    x.moveTo(-17, 34); x.lineTo(-8, 34); x.lineTo(-8, 40);
    x.quadraticCurveTo(-12.5, 42, -17, 40); x.closePath();
    x.fillStyle = 'rgba(255,178,132,0.55)'; x.fill();
    x.strokeStyle = '#9c3517'; x.lineWidth = 1.5; x.stroke();

    // ---- left arm (his right): down to a fist on the rail ----
    var armL = [-18, 21, -29, 33, -31, 47];
    x.save(); limb(x, armL, 13, 9);
    x.fillStyle = grad(x, -32, 22, -22, 50, [[0, '#49b4aa'], [0.5, '#2e8f8a'], [1, '#1d6260']]);
    x.fill();
    x.clip();
    x.fillStyle = 'rgba(6,38,42,0.32)'; x.fillRect(-40, 30, 30, 30);
    x.restore();
    limb(x, armL, 13, 9); x.lineWidth = 2.23; x.strokeStyle = OUT; x.stroke();
    // forearm: sleeve ends at the elbow, skin from there
    var foreL = [-30, 40, -32, 44, -31, 49];
    x.save(); limb(x, foreL, 9.4, 8);
    x.fillStyle = grad(x, -34, 40, -28, 50, [[0, '#dda274'], [1, '#a3653c']]);
    x.fill(); x.restore();
    limb(x, foreL, 9.4, 8); x.lineWidth = 1.86; x.strokeStyle = OUT; x.stroke();
    // rolled cuff
    x.strokeStyle = '#1d6260'; x.lineWidth = 3.4;
    x.beginPath(); x.moveTo(-35, 40); x.quadraticCurveTo(-30, 42, -26.5, 40); x.stroke();
    hand(x, -31, 53, 0.92, false);

    // ---- right arm (his left): resting on the rail ----
    var armR = [18, 21, 27, 33, 27, 46];
    x.save(); limb(x, armR, 13, 9);
    x.fillStyle = grad(x, 20, 22, 32, 50, [[0, '#3ea79f'], [0.5, '#247a76'], [1, '#17514f']]);
    x.fill();
    x.clip();
    x.fillStyle = 'rgba(6,38,42,0.35)'; x.fillRect(18, 30, 24, 30);
    x.restore();
    limb(x, armR, 13, 9); x.lineWidth = 2.23; x.strokeStyle = OUT; x.stroke();
    var foreR = [26.5, 40, 27, 44, 27, 48];
    x.save(); limb(x, foreR, 9.4, 8);
    x.fillStyle = grad(x, 24, 40, 31, 50, [[0, '#d79a6b'], [1, '#a3653c']]);
    x.fill(); x.restore();
    limb(x, foreR, 9.4, 8); x.lineWidth = 1.86; x.strokeStyle = OUT; x.stroke();
    x.strokeStyle = '#17514f'; x.lineWidth = 3.4;
    x.beginPath(); x.moveTo(23, 40); x.quadraticCurveTo(27, 42, 31, 40); x.stroke();
    hand(x, 27, 52, 0.9, true);

    x.restore();
    return s;
  }
  function heroHeadSprite(blink) {
    var s = C(90, 90), x = s.x;
    x.save(); x.translate(45, 45);

    function head(x2) {
      x2.beginPath();
      x2.moveTo(-1, 23);
      x2.bezierCurveTo(-11, 23, -18, 16, -19, 6);
      x2.bezierCurveTo(-20, -2, -19, -12, -14, -18);
      x2.bezierCurveTo(-8, -25, 8, -25, 14, -18);
      x2.bezierCurveTo(19, -12, 20, -2, 19, 6);
      x2.bezierCurveTo(18, 16, 11, 23, 1, 23);
      x2.closePath();
    }
    // ear
    x.beginPath(); x.ellipse(18.6, 2.4, 2.9, 4.4, 0.12, 0, 6.2832);
    x.fillStyle = '#c1845a'; x.fill();
    x.lineWidth = 2.2; x.strokeStyle = '#123049'; x.stroke();
    x.strokeStyle = 'rgba(120,66,34,0.7)'; x.lineWidth = 1.3;
    x.beginPath(); x.arc(18.6, 2, 2.2, -1.2, 1.6); x.stroke();

    // face
    x.save(); head(x);
    x.fillStyle = grad(x, -14, -22, 16, 24, [[0, '#e8b487'], [0.42, '#cf9163'], [0.8, '#b06f45'], [1, '#8e5330']]);
    x.fill(); x.clip();
    x.fillStyle = grad(x, 2, 0, 20, 0, [[0, 'rgba(104,52,22,0)'], [1, 'rgba(104,52,22,0.3)']]);
    x.fillRect(-24, -30, 48, 60);
    x.fillStyle = 'rgba(104,52,22,0.3)';
    x.beginPath(); x.ellipse(0, 21, 13, 6, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(255,232,200,0.4)';
    x.beginPath(); x.ellipse(-7, -12, 11, 7, -0.2, 0, 6.2832); x.fill();
    x.restore();
    head(x); x.lineWidth = 2.85; x.strokeStyle = OUT; x.stroke();
    edge(x, head, 6, '#0a1a29', 0, 4);
    rim(x, head, 2, 'rgba(255,214,170,0.5)', 0, 4);

    // hair
    function hair(x2) {
      x2.beginPath();
      x2.moveTo(-19, -1);
      x2.bezierCurveTo(-22, -8, -22, -16, -17, -20);
      x2.quadraticCurveTo(-20, -25, -14, -26);
      x2.quadraticCurveTo(-12, -31, -6, -28);
      x2.quadraticCurveTo(-2, -32, 3, -28);
      x2.quadraticCurveTo(9, -31, 12, -26);
      x2.quadraticCurveTo(18, -25, 18, -19);
      x2.bezierCurveTo(20, -14, 20, -6, 19, -1);
      x2.quadraticCurveTo(16, -13, 10, -16);
      x2.quadraticCurveTo(4, -19, 0, -15);
      x2.quadraticCurveTo(-4, -19, -10, -16);
      x2.quadraticCurveTo(-16, -13, -19, -1);
      x2.closePath();
    }
    x.save(); hair(x);
    x.fillStyle = grad(x, -16, -28, 14, 0, [[0, '#463029'], [0.45, '#2a1d1a'], [1, '#150e0d']]);
    x.fill(); x.clip();
    x.strokeStyle = 'rgba(120,92,80,0.55)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(-13, -20); x.quadraticCurveTo(-6, -14, -5, -8); x.stroke();
    x.beginPath(); x.moveTo(-6, -24); x.quadraticCurveTo(-1, -17, 0, -10); x.stroke();
    x.beginPath(); x.moveTo(4, -24); x.quadraticCurveTo(8, -17, 9, -11); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(6, -26); x.quadraticCurveTo(14, -20, 17, -10); x.stroke();
    x.restore();
    hair(x); x.lineWidth = 2.48; x.strokeStyle = OUT; x.stroke();
    edge(x, hair, 5, '#08131f', 0, -14);

    // eyes
    function eye(cx, cy, w, h) {
      x.beginPath();
      x.moveTo(cx - w, cy + 0.4);
      x.quadraticCurveTo(cx - w * 0.4, cy - h * 1.5, cx + w * 0.62, cy - h * 0.72);
      x.quadraticCurveTo(cx + w * 1.12, cy - h * 0.1, cx + w * 0.7, cy + h * 0.72);
      x.quadraticCurveTo(cx, cy + h * 1.55, cx - w * 0.62, cy + h * 0.7);
      x.quadraticCurveTo(cx - w * 1.12, cy + h * 0.3, cx - w, cy + 0.4);
      x.closePath();
    }
    function iris(cx, cy, r) {
      x.save(); eye(cx, cy, 6.4, 4.6); x.clip();
      x.beginPath(); x.arc(cx + 0.6, cy + 0.6, r, 0, 6.2832);
      x.fillStyle = rgrad(x, cx - 0.6, cy - 0.8, 0.4, r, [[0, '#5b3b23'], [0.55, '#33200f'], [1, '#1a0f08']]);
      x.fill();
      x.beginPath(); x.arc(cx + 0.7, cy + 0.8, r * 0.46, 0, 6.2832);
      x.fillStyle = '#0c0805'; x.fill();
      x.restore();
    }
    if (blink) {
      x.strokeStyle = '#2a1d1a'; x.lineWidth = 2.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-14.2, 1); x.quadraticCurveTo(-8, 4.2, -1.8, 1); x.stroke();
      x.beginPath(); x.moveTo(1.8, 1); x.quadraticCurveTo(8, 4.2, 14.2, 1); x.stroke();
      x.strokeStyle = 'rgba(120,66,34,0.5)'; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(-13, 2.6); x.quadraticCurveTo(-8, 5.2, -3, 2.6); x.stroke();
      x.beginPath(); x.moveTo(3, 2.6); x.quadraticCurveTo(8, 5.2, 13, 2.6); x.stroke();
    } else {
      eye(-8, 1, 6.4, 4.6); x.fillStyle = '#fdfaf4'; x.fill();
      eye(8, 1, 6.4, 4.6); x.fillStyle = '#fdfaf4'; x.fill();
      iris(-8, 1, 4.1); iris(8, 1, 4.1);
      x.strokeStyle = '#2a1d1a'; x.lineWidth = 1.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(-14.3, 0.6); x.quadraticCurveTo(-8, -6.2, -1.9, -0.2); x.stroke();
      x.beginPath(); x.moveTo(1.9, -0.2); x.quadraticCurveTo(8, -6.2, 14.3, 0.6); x.stroke();
      x.strokeStyle = 'rgba(120,66,34,0.55)'; x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(-13.6, 3.2); x.quadraticCurveTo(-8, 7.6, -2.6, 3.4); x.stroke();
      x.beginPath(); x.moveTo(2.6, 3.4); x.quadraticCurveTo(8, 7.6, 13.6, 3.2); x.stroke();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.ellipse(-9.6, -1.4, 1.7, 1.3, -0.4, 0, 6.2832); x.fill();
      x.beginPath(); x.ellipse(6.4, -1.4, 1.7, 1.3, -0.4, 0, 6.2832); x.fill();
      x.globalAlpha = 0.55;
      x.beginPath(); x.arc(-6.2, 2.8, 0.8, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(9.8, 2.8, 0.8, 0, 6.2832); x.fill();
      x.globalAlpha = 1;
    }

    // brows
    x.fillStyle = '#2a1d1a';
    x.beginPath(); x.moveTo(-14.4, -9); x.quadraticCurveTo(-9, -12.2, -2.4, -9.4);
    x.quadraticCurveTo(-9, -10.9, -14, -7.6); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(14.4, -9); x.quadraticCurveTo(9, -12.2, 2.4, -9.4);
    x.quadraticCurveTo(9, -10.9, 14, -7.6); x.closePath(); x.fill();

    // nose
    x.strokeStyle = 'rgba(120,66,34,0.75)'; x.lineWidth = 1.6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(1.6, -1.2); x.quadraticCurveTo(3.4, 5.2, 1.2, 6.6); x.stroke();
    x.fillStyle = 'rgba(255,226,196,0.5)';
    x.beginPath(); x.ellipse(0.2, 5.4, 2.4, 1.5, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(96,48,22,0.55)';
    x.beginPath(); x.ellipse(-2.6, 6.6, 1.3, 0.9, 0.3, 0, 6.2832); x.fill();
    x.beginPath(); x.ellipse(3.2, 6.8, 1.2, 0.9, -0.3, 0, 6.2832); x.fill();

    // mouth
    x.beginPath();
    x.moveTo(-7, 12.4);
    x.quadraticCurveTo(0, 13.4, 7, 12.4);
    x.quadraticCurveTo(0, 19.4, -7, 12.4);
    x.closePath();
    x.fillStyle = '#7d3a2b'; x.fill();
    x.strokeStyle = '#4a1f16'; x.lineWidth = 1.6; x.stroke();
    x.beginPath(); x.moveTo(-4.6, 16.4); x.quadraticCurveTo(0, 18.4, 4.6, 16.4);
    x.quadraticCurveTo(0, 15.4, -4.6, 16.4); x.closePath();
    x.fillStyle = '#f2b0a0'; x.fill();
    x.strokeStyle = 'rgba(120,66,34,0.5)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(-7.4, 11.8); x.lineTo(-7.8, 13.6); x.stroke();
    x.beginPath(); x.moveTo(7.4, 11.8); x.lineTo(7.8, 13.6); x.stroke();
    x.fillStyle = 'rgba(255,196,168,0.45)';
    x.beginPath(); x.ellipse(0, 20.4, 5.4, 2.2, 0, 0, 6.2832); x.fill();

    // cheeks
    x.globalAlpha = 0.3; x.fillStyle = '#e0695c';
    x.beginPath(); x.ellipse(-13, 9.6, 5, 3.2, 0, 0, 6.2832); x.fill();
    x.beginPath(); x.ellipse(14, 9.6, 4.6, 3, 0, 0, 6.2832); x.fill();
    x.globalAlpha = 1;

    x.restore();
    return s;
  }
  function pelicanBodySprite() {
    var s = C(110, 90), x = s.x;
    x.save(); x.translate(55, 46);

    contact(x, 0, 30, 26, 6, 0.34);

    // tail: three overlapping feathers, so it reads as a fan and never as a rake
    function tailFeather(x2, rot, len, wid) {
      x2.save(); x2.translate(-17, 4); x2.rotate(rot);
      x2.beginPath();
      x2.moveTo(2, -wid);
      x2.quadraticCurveTo(-len * 0.55, -wid * 0.95, -len, -wid * 0.15);
      x2.quadraticCurveTo(-len * 1.02, wid * 0.25, -len * 0.8, wid * 0.55);
      x2.quadraticCurveTo(-len * 0.4, wid * 0.95, 2, wid);
      x2.closePath();
      x2.fillStyle = grad(x2, -len, -wid, 0, wid, [[0, '#c8c6b8'], [0.6, '#eeece2'], [1, '#f8f6ee']]);
      x2.fill();
      x2.lineWidth = 2.0; x2.strokeStyle = OUT; x2.lineJoin = 'round'; x2.stroke();
      x2.restore();
    }
    tailFeather(x, -0.34, 20, 5.2);
    tailFeather(x, 0.20, 19, 5.0);
    tailFeather(x, -0.07, 23, 5.6);

    function body(x2) {
      x2.beginPath();
      x2.moveTo(-24, 4);
      x2.bezierCurveTo(-26, -10, -16, -18, 0, -17);
      x2.bezierCurveTo(14, -16, 24, -6, 25, 6);
      x2.bezierCurveTo(26, 18, 16, 25, 2, 25);
      x2.bezierCurveTo(-12, 25, -22, 18, -24, 4);
      x2.closePath();
    }
    x.save(); body(x);
    x.fillStyle = grad(x, -18, -18, 18, 26, [[0, '#ffffff'], [0.45, '#f7f6f1'], [0.8, '#e2e0d4'], [1, '#c6c4b6']]);
    x.fill(); x.clip();
    x.fillStyle = rgrad(x, -6, -8, 2, 22, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    x.fillRect(-30, -20, 60, 50);
    x.fillStyle = 'rgba(150,148,136,0.35)';
    x.beginPath(); x.ellipse(6, 22, 18, 7, 0, 0, 6.2832); x.fill();
    x.restore();
    body(x); x.lineWidth = 2.85; x.strokeStyle = OUT; x.stroke();
    edge(x, body, 5.8, '#0a1a29', 0, 6);

    function wing(x2) {
      x2.beginPath();
      x2.moveTo(-20, -6);
      x2.bezierCurveTo(-10, -14, 8, -12, 16, 0);
      x2.bezierCurveTo(20, 10, 10, 18, -4, 17);
      x2.bezierCurveTo(-16, 16, -24, 6, -20, -6);
      x2.closePath();
    }
    x.save(); wing(x);
    x.fillStyle = grad(x, -18, -14, 16, 18, [[0, '#fbfaf3'], [0.45, '#eae7d9'], [1, '#c0beaf']]);
    x.fill(); x.clip();
    x.strokeStyle = 'rgba(148,146,132,0.4)'; x.lineWidth = 1.2;
    for (var f = 0; f < 3; f++) {
      x.beginPath();
      x.moveTo(-16 + f * 3, -4 + f * 6);
      x.quadraticCurveTo(2, 2 + f * 6, 16, 6 + f * 5);
      x.stroke();
    }
    x.restore();
    // only the trailing edge is outlined, so the wing grows out of the body
    function wingEdge(x2) {
      x2.beginPath();
      x2.moveTo(-21, -4);
      x2.bezierCurveTo(-24, 8, -14, 17, -2, 17.5);
      x2.bezierCurveTo(10, 18, 17, 12, 19, 3);
    }
    wingEdge(x); x.lineWidth = 2.7; x.strokeStyle = '#0a1a29'; x.lineCap = 'round'; x.stroke();
    wingEdge(x); x.lineWidth = 1.7; x.strokeStyle = OUT; x.stroke();
    x.strokeStyle = 'rgba(160,158,142,0.55)'; x.lineWidth = 1.2;
    for (var w2 = 0; w2 < 3; w2++) {
      x.beginPath(); x.moveTo(-10 + w2 * 8, 8); x.quadraticCurveTo(-6 + w2 * 8, 15, -2 + w2 * 8, 17); x.stroke();
    }

    function foot(cx, dir) {
      x.save(); x.translate(cx, 25); x.scale(dir, 1);
      x.beginPath();
      x.moveTo(-4, 0);
      x.quadraticCurveTo(4, -1, 11, 3);
      x.quadraticCurveTo(6, 6, 1, 5);
      x.quadraticCurveTo(-1, 8, -5, 6);
      x.quadraticCurveTo(-7, 3, -4, 0);
      x.closePath();
      x.fillStyle = grad(x, -4, -1, 11, 7, [[0, '#f5a83c'], [1, '#c9761d']]);
      x.fill();
      x.lineWidth = 1.49; x.strokeStyle = OUT; x.stroke();
      x.strokeStyle = 'rgba(120,64,12,0.6)'; x.lineWidth = 1.2;
      x.beginPath(); x.moveTo(2, 0); x.lineTo(3, 5); x.stroke();
      x.beginPath(); x.moveTo(6, 1); x.lineTo(7, 4); x.stroke();
      x.restore();
    }
    foot(-9, 1); foot(7, 1);
    x.strokeStyle = '#d98a26'; x.lineWidth = 3.4; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-9, 18); x.lineTo(-9, 26); x.stroke();
    x.beginPath(); x.moveTo(7, 18); x.lineTo(7, 26); x.stroke();

    x.restore();
    return s;
  }
  function pelicanHeadSprite() {
    var s = C(100, 100), x = s.x;
    x.save(); x.translate(42, 74);

    // the S: neck rises from the body, leans back, then the head sits forward of it
    function neck(x2) {
      x2.beginPath();
      x2.moveTo(-12, 4);
      x2.bezierCurveTo(-23, -7, -18, -23, -5, -27);
      x2.bezierCurveTo(2, -29, 7, -30, 9, -33);
      x2.lineTo(11, -26);
      x2.bezierCurveTo(7, -20, 1, -16, 1, -9);
      x2.bezierCurveTo(1, -4, 4, 0, 7, 4);
      x2.closePath();
    }
    x.save(); neck(x);
    x.fillStyle = grad(x, -14, -26, 8, 4, [[0, '#ffffff'], [0.5, '#f4f2e8'], [0.82, '#dcdacc'], [1, '#bfbdaf']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(150,148,136,0.35)';
    x.beginPath(); x.ellipse(6, -12, 10, 16, 0.1, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.75)';
    x.beginPath(); x.ellipse(-6, -16, 5, 12, 0.2, 0, 6.2832); x.fill();
    x.restore();
    x.beginPath(); x.moveTo(-12, 4); x.bezierCurveTo(-23, -7, -18, -23, -5, -27);
    x.lineWidth = 2.6; x.strokeStyle = OUT; x.lineCap = 'round'; x.stroke();
    x.beginPath(); x.moveTo(7, 4); x.bezierCurveTo(4, 0, 1, -4, 1, -9);
    x.bezierCurveTo(1, -16, 7, -20, 11, -26); x.stroke();
    edge(x, neck, 4.6, '#0a1a29', -2, -12);

    // head, forward of the neck
    function head(x2) {
      x2.beginPath();
      x2.moveTo(-9, -34);
      x2.bezierCurveTo(-9, -45, 1, -49, 9, -46);
      x2.bezierCurveTo(16, -43, 17, -35, 13, -30);
      x2.bezierCurveTo(7, -26, -5, -27, -9, -34);
      x2.closePath();
    }
    x.save(); head(x);
    x.fillStyle = grad(x, -7, -47, 15, -28, [[0, '#ffffff'], [0.55, '#f8f7f2'], [1, '#d5d3c5']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(150,148,136,0.32)';
    x.beginPath(); x.ellipse(11, -30, 10, 7, 0, 0, 6.2832); x.fill();
    x.restore();
    head(x); x.lineWidth = 2.6; x.strokeStyle = OUT; x.stroke();
    edge(x, head, 3.6, '#0a1a29', 4, -38);

    // beak: upper mandible and pouch as one form
    function beak(x2) {
      x2.beginPath();
      x2.moveTo(9, -42);
      x2.quadraticCurveTo(31, -43, 45, -35);
      x2.quadraticCurveTo(48, -33, 46, -30);
      x2.quadraticCurveTo(43, -32, 40, -31);
      x2.quadraticCurveTo(37, -18, 25, -15);
      x2.quadraticCurveTo(15, -14, 11, -24);
      x2.quadraticCurveTo(9, -32, 9, -42);
      x2.closePath();
    }
    x.save(); beak(x);
    x.fillStyle = grad(x, 9, -44, 45, -14, [[0, '#ffd08a'], [0.32, '#f6b44e'], [0.7, '#e2912a'], [1, '#b96413']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,232,186,0.6)';
    x.beginPath(); x.moveTo(11, -40); x.quadraticCurveTo(31, -41, 44, -34);
    x.quadraticCurveTo(31, -36, 13, -35); x.closePath(); x.fill();
    x.fillStyle = 'rgba(140,68,6,0.35)';
    x.beginPath(); x.moveTo(15, -26); x.quadraticCurveTo(29, -20, 39, -29);
    x.quadraticCurveTo(31, -16, 21, -16); x.closePath(); x.fill();
    x.restore();
    beak(x); x.lineWidth = 2.3; x.strokeStyle = OUT; x.stroke();
    edge(x, beak, 3.4, '#0a1a29', 27, -28, 0.5, 0.87);
    // mouth line, folds in the pouch
    x.strokeStyle = '#8a4a0a'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(11, -32); x.quadraticCurveTo(29, -32, 42, -31); x.stroke();
    x.strokeStyle = 'rgba(150,74,8,0.5)'; x.lineWidth = 1.1;
    x.beginPath(); x.moveTo(19, -22); x.quadraticCurveTo(29, -21, 36, -27); x.stroke();
    x.beginPath(); x.moveTo(16, -27); x.quadraticCurveTo(25, -26, 31, -30); x.stroke();
    x.strokeStyle = 'rgba(255,222,168,0.8)'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(15, -28); x.quadraticCurveTo(29, -26, 38, -30); x.stroke();

    // nostril
    x.fillStyle = '#8a4f0c';
    x.beginPath(); x.ellipse(18, -37, 1.8, 1.1, -0.3, 0, 6.2832); x.fill();

    // eye
    x.beginPath(); x.arc(2, -38, 5.2, 0, 6.2832);
    x.fillStyle = '#f0c9a0'; x.fill();
    x.lineWidth = 1.8; x.strokeStyle = OUT; x.stroke();
    x.beginPath(); x.arc(2, -38, 3.5, 0, 6.2832);
    x.fillStyle = rgrad(x, 1, -39.2, 0.4, 3.8, [[0, '#ffffff'], [0.5, '#f6f2e4'], [1, '#d3c8a6']]);
    x.fill();
    x.beginPath(); x.arc(2.6, -38, 2.1, 0, 6.2832);
    x.fillStyle = '#241a10'; x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(1.6, -39, 0.85, 0, 6.2832); x.fill();
    x.strokeStyle = '#8a6a48'; x.lineWidth = 1.4;
    x.beginPath(); x.arc(2, -38, 4.2, -2.5, -0.7); x.stroke();

    // crown feathers
    x.strokeStyle = 'rgba(148,146,132,0.65)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(-5, -44); x.quadraticCurveTo(-1, -48, 5, -48); x.stroke();

    x.restore();
    return s;
  }
  function wingSprite() {
    var s = C(80, 56), x = s.x;
    x.save(); x.translate(64, 30);
    for (var i = 4; i >= 0; i--) {
      var a = -0.62 + i * 0.3;
      var len = 42 - i * 2.4, wid = 8;
      x.save(); x.rotate(a);
      x.beginPath();
      x.moveTo(0, -wid * 0.55);
      x.quadraticCurveTo(-len * 0.6, -wid * 1.05, -len, -wid * 0.25);
      x.quadraticCurveTo(-len * 0.88, wid * 0.95, -len * 0.42, wid * 0.85);
      x.quadraticCurveTo(-len * 0.18, wid * 0.6, 0, wid * 0.6);
      x.closePath();
      x.fillStyle = grad(x, 0, -wid, -len, wid, [[0, '#ffffff'], [0.5, '#f3f1e7'], [1, i > 2 ? '#c2c0b1' : '#dcdacb']]);
      x.fill();
      x.lineWidth = 1.7; x.strokeStyle = OUT; x.stroke();
      x.strokeStyle = 'rgba(150,148,136,0.45)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(-4, 0); x.quadraticCurveTo(-len * 0.55, -wid * 0.1, -len * 0.85, wid * 0.2); x.stroke();
      x.restore();
    }
    x.restore();
    return s;
  }

  /* ---------------- scenery ---------------- */

  function cloudSprite(seed) {
    var s = C(220, 90), x = s.x;
    var blobs = [[58, 58, 38], [100, 42, 32], [142, 52, 30], [88, 64, 28], [174, 62, 20], [34, 66, 20]];
    function puff(x2) {
      x2.beginPath();
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        x2.moveTo(b[0] + b[2], b[1]);
        x2.arc(b[0], b[1], b[2], 0, 6.2832);
      }
    }
    x.save(); puff(x);
    x.fillStyle = grad(x, 0, 20, 0, 88, [[0, '#ffffff'], [0.55, '#f4fbff'], [1, '#c9e3f3']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.95)';
    x.beginPath(); x.ellipse(96, 34, 66, 22, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(146,190,214,0.55)';
    x.beginPath(); x.ellipse(110, 78, 96, 18, 0, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(176,212,232,0.35)';
    x.beginPath(); x.ellipse(64, 60, 40, 16, 0, 0, 6.2832); x.fill();
    x.restore();
    return s;
  }
  function islandSprite(palette) {
    var W = 760, H = 300;
    var s = C(W, H), x = s.x;
    var p = palette;

    function far(x2) {
      x2.beginPath();
      x2.moveTo(-10, H);
      x2.quadraticCurveTo(150, 100, 330, 120);
      x2.quadraticCurveTo(520, 142, 646, 76);
      x2.quadraticCurveTo(706, 48, 770, 68);
      x2.lineTo(770, H); x2.closePath();
    }
    x.save(); far(x);
    x.fillStyle = grad(x, 0, 80, 0, H, [[0, p.far], [1, 'rgba(255,255,255,0.25)']]);
    x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1;
    x.restore();

    function hill(x2) {
      x2.beginPath();
      x2.moveTo(-10, H);
      x2.quadraticCurveTo(110, 160, 300, 172);
      x2.quadraticCurveTo(470, 182, 600, 138);
      x2.quadraticCurveTo(700, 108, 770, 130);
      x2.lineTo(770, H); x2.closePath();
    }
    x.save(); hill(x);
    x.fillStyle = grad(x, 0, 110, 0, H, [[0, p.hill], [0.55, p.hill], [1, p.bush]]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.14)';
    x.beginPath(); x.ellipse(180, 200, 200, 60, -0.08, 0, 6.2832); x.fill();
    x.fillStyle = 'rgba(20,60,40,0.18)';
    x.beginPath(); x.ellipse(600, 230, 260, 80, 0.05, 0, 6.2832); x.fill();
    x.restore();

    function beach(x2) {
      x2.beginPath();
      x2.moveTo(-10, H);
      x2.quadraticCurveTo(180, 222, 380, 232);
      x2.quadraticCurveTo(580, 242, 770, 210);
      x2.lineTo(770, H); x2.closePath();
    }
    x.save(); beach(x);
    x.fillStyle = grad(x, 0, 210, 0, H, [[0, p.sand], [0.6, p.sand], [1, '#e8cfa0']]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.28)';
    x.beginPath(); x.moveTo(-10, 258); x.quadraticCurveTo(380, 242, 770, 232);
    x.lineTo(770, 246); x.quadraticCurveTo(380, 258, -10, 276); x.closePath(); x.fill();
    x.fillStyle = 'rgba(196,160,110,0.35)';
    x.beginPath(); x.moveTo(-10, 284); x.quadraticCurveTo(380, 270, 770, 258);
    x.lineTo(770, H); x.lineTo(-10, H); x.closePath(); x.fill();
    x.restore();

    for (var i = 0; i < 11; i++) {
      var cx = 12 + i * 70, cy = 206 + Math.sin(i * 1.7) * 12, r = 15 + (i % 3) * 5;
      x.fillStyle = 'rgba(30,70,50,0.18)';
      x.beginPath(); x.ellipse(cx + 6, cy + r * 0.72, r * 0.95, r * 0.34, 0, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(cx, cy, r, 0, 6.2832);
      x.fillStyle = rgrad(x, cx - r * 0.4, cy - r * 0.5, 1, r, [[0, p.bush2], [1, p.bush]]);
      x.fill();
    }

    function house(cx, cy, w, h, roof) {
      x.fillStyle = 'rgba(40,60,50,0.18)';
      x.beginPath(); x.ellipse(cx + 8, cy + 3, w * 0.62, 7, 0, 0, 6.2832); x.fill();
      x.fillStyle = grad(x, cx - w / 2, cy - h, cx + w / 2, cy, [[0, '#fdfaf0'], [0.6, '#f4eedd'], [1, '#ded4bd']]);
      x.fillRect(cx - w / 2, cy - h, w, h);
      x.strokeStyle = 'rgba(150,132,104,0.85)'; x.lineWidth = 1.6;
      x.strokeRect(cx - w / 2, cy - h, w, h);
      x.fillStyle = 'rgba(120,104,80,0.28)';
      x.fillRect(cx - w / 2, cy - h, w, 5);
      x.fillStyle = grad(x, cx - w / 2, cy - h - 8, cx + w / 2, cy - h, [[0, roof], [1, 'rgba(0,0,0,0.25)']]);
      x.fillRect(cx - w / 2 - 4, cy - h - 7, w + 8, 8);
      x.strokeStyle = 'rgba(80,70,60,0.4)'; x.lineWidth = 1.2;
      x.strokeRect(cx - w / 2 - 4, cy - h - 7, w + 8, 8);
      x.fillStyle = grad(x, cx - 6, 0, cx + 6, 0, [[0, '#4a90ad'], [1, '#2c6480']]);
      x.fillRect(cx - 5, cy - h * 0.52, 10, h * 0.52);
      x.strokeStyle = 'rgba(30,60,74,0.8)'; x.lineWidth = 1.2;
      x.strokeRect(cx - 5, cy - h * 0.52, 10, h * 0.52);
      function win(wx, wy) {
        x.fillStyle = '#2c6480'; x.fillRect(wx, wy, 8, 8);
        x.fillStyle = 'rgba(196,232,244,0.85)'; x.fillRect(wx + 1.2, wy + 1.2, 3, 3.2);
        x.strokeStyle = 'rgba(120,104,80,0.9)'; x.lineWidth = 1.4; x.strokeRect(wx, wy, 8, 8);
      }
      win(cx - w / 2 + 5, cy - h * 0.8);
      win(cx + w / 2 - 13, cy - h * 0.8);
    }
    house(250, 246, 46, 34, p.roof);
    house(318, 250, 58, 46, p.roof);
    house(390, 248, 42, 30, p.roof);

    x.fillStyle = 'rgba(40,60,50,0.16)';
    x.beginPath(); x.ellipse(447, 250, 26, 6, 0, 0, 6.2832); x.fill();
    x.fillStyle = grad(x, 430, 190, 464, 248, [[0, '#fdfaf0'], [1, '#ddd3bc']]);
    x.fillRect(430, 190, 34, 58);
    x.strokeStyle = 'rgba(150,132,104,0.85)'; x.lineWidth = 1.4; x.strokeRect(430, 190, 34, 58);
    x.fillStyle = p.roof; x.fillRect(424, 182, 46, 9);
    x.strokeStyle = 'rgba(80,70,60,0.4)'; x.lineWidth = 1.2; x.strokeRect(424, 182, 46, 9);
    x.fillStyle = '#2c6480'; x.fillRect(436, 200, 8, 11); x.fillRect(450, 200, 8, 11);
    x.fillStyle = 'rgba(196,232,244,0.7)'; x.fillRect(437, 201, 3, 4); x.fillRect(451, 201, 3, 4);

    x.fillStyle = 'rgba(40,60,50,0.16)';
    x.beginPath(); x.ellipse(590, 248, 26, 6, 0, 0, 6.2832); x.fill();
    function tower(x2) {
      x2.beginPath();
      x2.moveTo(566, 246); x2.lineTo(574, 158); x2.lineTo(596, 158); x2.lineTo(604, 246);
      x2.closePath();
    }
    x.save(); tower(x);
    x.fillStyle = grad(x, 566, 0, 604, 0, [[0, '#fffdf4'], [0.55, '#f7f2e2'], [1, '#d8cfb6']]);
    x.fill(); x.clip();
    x.fillStyle = p.roof;
    x.fillRect(568, 178, 34, 13); x.fillRect(570, 204, 32, 13); x.fillRect(572, 226, 30, 10);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(566, 236, 40, 12);
    x.restore();
    tower(x); x.lineWidth = 2.6; x.strokeStyle = '#6b5f48'; x.stroke();
    edge(x, tower, 3.6, '#4a4030', 586, 200);
    x.fillStyle = '#e9e1cb'; x.fillRect(566, 150, 40, 8);
    x.strokeStyle = '#6b5f48'; x.lineWidth = 1.6; x.strokeRect(566, 150, 40, 8);
    x.fillStyle = 'rgba(40,40,40,0.35)'; x.fillRect(572, 141, 28, 10);
    x.fillStyle = grad(x, 572, 130, 600, 152, [[0, '#ffe9a8'], [1, '#f2c14a']]);
    x.fillRect(572, 132, 28, 18);
    x.strokeStyle = '#6b5f48'; x.lineWidth = 1.4; x.strokeRect(572, 132, 28, 18);
    x.strokeStyle = 'rgba(120,100,60,0.7)'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(586, 132); x.lineTo(586, 150); x.stroke();
    x.fillStyle = p.roof;
    x.beginPath(); x.moveTo(566, 132); x.lineTo(586, 116); x.lineTo(606, 132); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(60,50,40,0.5)'; x.lineWidth = 1.4; x.stroke();
    x.fillStyle = '#3b6f88'; x.fillRect(580, 232, 10, 14);
    x.strokeStyle = 'rgba(30,60,74,0.8)'; x.lineWidth = 1.2; x.strokeRect(580, 232, 10, 14);

    function palm(cx, cy, h, lean, sc) {
      sc = sc || 1;
      x.save(); x.translate(cx, cy); x.scale(sc, sc);
      x.fillStyle = 'rgba(40,60,50,0.18)';
      x.beginPath(); x.ellipse(10, 2, 34, 7, 0, 0, 6.2832); x.fill();
      function trunk(x2) {
        x2.beginPath();
        x2.moveTo(-7, 0);
        x2.quadraticCurveTo(lean * 0.3 - 4, -h * 0.55, lean - 4, -h);
        x2.lineTo(lean + 5, -h + 2);
        x2.quadraticCurveTo(lean * 0.3 + 6, -h * 0.55, 7, 0);
        x2.closePath();
      }
      x.save(); trunk(x);
      x.fillStyle = grad(x, -7, 0, 7, 0, [[0, '#a9773e'], [0.45, '#8b5c2c'], [1, '#5e3c1b']]);
      x.fill(); x.clip();
      x.strokeStyle = 'rgba(52,32,12,0.45)'; x.lineWidth = 1.8;
      for (var t = 1; t < 9; t++) {
        var tt = t / 9;
        var yy = -h * tt, xx = lean * tt * tt;
        x.beginPath(); x.moveTo(xx - 7, yy); x.quadraticCurveTo(xx, yy + 4, xx + 7, yy); x.stroke();
      }
      x.restore();
      trunk(x); x.lineWidth = 2.6; x.strokeStyle = '#4a2e12'; x.stroke();
      for (var k = 0; k < 8; k++) {
        var a = -2.75 + k * 0.42;
        var ex = lean + Math.cos(a) * 52, ey = -h + Math.sin(a) * 34 + 18;
        var mx = lean + Math.cos(a) * 26, my = -h + Math.sin(a) * 20 - 8;
        x.strokeStyle = k % 2 ? '#2f9e63' : '#39b877';
        x.lineWidth = 3.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(lean, -h);
        x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
        x.lineWidth = 1.6;
        for (var l = 1; l <= 6; l++) {
          var lt = l / 7;
          var lx = (1 - lt) * (1 - lt) * lean + 2 * (1 - lt) * lt * mx + lt * lt * ex;
          var ly = (1 - lt) * (1 - lt) * (-h) + 2 * (1 - lt) * lt * my + lt * lt * ey;
          var dx = 2 * (1 - lt) * (mx - lean) + 2 * lt * (ex - mx);
          var dy = 2 * (1 - lt) * (my + h) + 2 * lt * (ey - my);
          var dl = Math.sqrt(dx * dx + dy * dy) || 1;
          var nx = -dy / dl, ny = dx / dl;
          x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx + nx * 7 - dx * 0.1, ly + ny * 7 + 5); x.stroke();
          x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx - nx * 7 - dx * 0.1, ly - ny * 7 + 5); x.stroke();
        }
      }
      x.fillStyle = '#6b3f1c';
      x.beginPath(); x.arc(lean - 4, -h + 4, 5, 0, 6.2832); x.fill();
      x.beginPath(); x.arc(lean + 5, -h + 6, 4.4, 0, 6.2832); x.fill();
      x.fillStyle = 'rgba(255,220,170,0.35)';
      x.beginPath(); x.arc(lean - 5.6, -h + 2.4, 1.8, 0, 6.2832); x.fill();
      x.restore();
    }
    palm(196, 244, 92, -16, 0.92);
    palm(500, 240, 104, 18, 1);
    palm(664, 236, 78, -12, 0.8);

    x.fillStyle = 'rgba(30,50,50,0.22)';
    x.beginPath(); x.ellipse(112, 262, 52, 7, 0, 0, 6.2832); x.fill();
    for (var q = 0; q < 4; q++) {
      x.fillStyle = grad(x, 70, 0, 90, 0, [[0, '#a9763c'], [1, '#7d5227']]);
      x.fillRect(70, 250 + q * 2, 84, 6);
      x.fillStyle = 'rgba(60,36,12,0.5)'; x.fillRect(70, 255 + q * 2, 84, 1.4);
    }
    for (var q2 = 0; q2 < 4; q2++) {
      x.fillStyle = grad(x, 76 + q2 * 22, 0, 82 + q2 * 22, 0, [[0, '#8a5c2e'], [1, '#5c3a17']]);
      x.fillRect(76 + q2 * 22, 256, 6, 20);
    }
    x.fillStyle = 'rgba(255,220,170,0.3)'; x.fillRect(70, 250, 84, 1.6);
    return s;
  }
  function rocksSprite(seed, color) {
    var s = C(260, 150), x = s.x;
    function rock(x2) {
      x2.beginPath();
      x2.moveTo(8, 142);
      x2.quadraticCurveTo(24, 74, 78, 54);
      x2.quadraticCurveTo(120, 40, 150, 70);
      x2.quadraticCurveTo(172, 92, 196, 88);
      x2.quadraticCurveTo(224, 92, 232, 136);
      x2.lineTo(232, 148); x2.lineTo(8, 148);
      x2.closePath();
    }
    x.save(); rock(x);
    x.fillStyle = grad(x, 40, 40, 200, 148, [[0, '#3d6a83'], [0.4, color], [1, '#0a2131']]);
    x.fill(); x.clip();
    // top plane: a flat facet, hard edge along the crest so it reads as stone not glass
    x.beginPath();
    x.moveTo(22, 132); x.lineTo(64, 62); x.lineTo(120, 47); x.lineTo(152, 68);
    x.lineTo(120, 82); x.lineTo(58, 100); x.closePath();
    x.fillStyle = 'rgba(176,222,244,0.20)'; x.fill();
    x.strokeStyle = 'rgba(196,236,255,0.34)'; x.lineWidth = 1.6; x.stroke();
    // right face in shadow, straight edges
    x.beginPath();
    x.moveTo(152, 68); x.lineTo(196, 88); x.lineTo(232, 136); x.lineTo(232, 148); x.lineTo(138, 148);
    x.lineTo(120, 82); x.closePath();
    x.fillStyle = 'rgba(4,20,32,0.46)'; x.fill();
    // front face between the two, mid tone
    x.beginPath();
    x.moveTo(58, 100); x.lineTo(120, 82); x.lineTo(138, 148); x.lineTo(40, 148); x.closePath();
    x.fillStyle = 'rgba(8,30,44,0.20)'; x.fill();
    // facet edges
    x.strokeStyle = 'rgba(4,16,26,0.55)'; x.lineWidth = 2.4; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(120, 47); x.lineTo(120, 82); x.lineTo(58, 100); x.stroke();
    x.beginPath(); x.moveTo(120, 82); x.lineTo(138, 148); x.stroke();
    // a lit sliver on the shadow-side facet so the corner reads
    x.strokeStyle = 'rgba(150,206,232,0.28)'; x.lineWidth = 1.8;
    x.beginPath(); x.moveTo(124, 86); x.lineTo(142, 146); x.stroke();
    // cracks
    x.strokeStyle = 'rgba(4,16,26,0.6)'; x.lineWidth = 2.6;
    x.beginPath(); x.moveTo(96, 62); x.lineTo(106, 96); x.lineTo(90, 134); x.stroke();
    x.strokeStyle = 'rgba(6,22,34,0.4)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(172, 76); x.lineTo(186, 118); x.stroke();
    // stone speckle, kept faint
    x.fillStyle = 'rgba(180,226,246,0.10)';
    for (var i = 0; i < 14; i++) {
      x.beginPath(); x.arc(40 + i * 13, 78 + Math.sin(i * 2.1) * 26, 1.6, 0, 6.2832); x.fill();
    }
    x.restore();
    rock(x); x.lineWidth = 3; x.strokeStyle = '#08131f'; x.stroke();
    edge(x, rock, 4.4, '#040d15', 130, 110);
    rim(x, rock, 2, 'rgba(150,214,240,0.35)', 130, 110);
    // pebbles at the foot
    for (var p = 0; p < 4; p++) {
      var px = 46 + p * 52, pr = 6 + (p % 2) * 3;
      x.beginPath(); x.ellipse(px, 144, pr * 1.5, pr, 0, 0, 6.2832);
      x.fillStyle = grad(x, px - pr, 140, px + pr, 148, [[0, '#4f88a4'], [1, '#12303f']]);
      x.fill(); x.lineWidth = 2; x.strokeStyle = '#08131f'; x.stroke();
    }
    return s;
  }
  function weedSprite(color) {
    var s = C(110, 230), x = s.x;
    function blade(bx, h, bend, w, dark, light) {
      function path(x2) {
        x2.beginPath();
        x2.moveTo(bx - w, 226);
        x2.quadraticCurveTo(bx - w * 0.4 + bend * 0.4, 226 - h * 0.55, bx + bend, 226 - h);
        x2.quadraticCurveTo(bx + w * 0.5 + bend * 0.4, 226 - h * 0.5, bx + w, 226);
        x2.closePath();
      }
      x.save(); path(x);
      x.fillStyle = grad(x, bx - w, 226, bx + w, 226 - h, [[0, dark], [0.55, color], [1, light]]);
      x.fill();
      x.clip();
      // spine
      x.strokeStyle = 'rgba(200,255,224,0.28)'; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(bx, 226); x.quadraticCurveTo(bx + bend * 0.45, 226 - h * 0.5, bx + bend, 226 - h); x.stroke();
      x.fillStyle = 'rgba(4,32,24,0.25)';
      x.beginPath(); x.moveTo(bx + w * 0.2, 226); x.lineTo(bx + w, 226);
      x.quadraticCurveTo(bx + w * 0.6 + bend * 0.4, 226 - h * 0.5, bx + bend, 226 - h);
      x.quadraticCurveTo(bx + bend * 0.6, 226 - h * 0.5, bx + w * 0.2, 226); x.closePath(); x.fill();
      x.restore();
      path(x); x.lineWidth = 1.6; x.strokeStyle = 'rgba(4,28,22,0.55)'; x.stroke();
    }
    var blades = [[28, 150, -34, 9], [46, 205, 16, 11], [62, 168, 30, 8], [78, 128, -14, 7], [40, 112, -22, 6]];
    for (var i = 0; i < blades.length; i++) {
      var b = blades[i];
      blade(b[0], b[1], b[2], b[3], '#1c5a41', '#5fc48d');
    }
    return s;
  }
  function fishSprite(body, belly, fin) {
    var s = C(90, 60), x = s.x;
    x.save(); x.translate(45, 30);
    // tail
    x.beginPath(); x.moveTo(-28, 0); x.lineTo(-44, -13); x.quadraticCurveTo(-40, 0, -44, 13); x.closePath();
    x.fillStyle = fin; x.fill(); x.lineWidth = 1.8; x.strokeStyle = '#0d2130'; x.stroke();
    // dorsal
    x.beginPath(); x.moveTo(-6, -13); x.quadraticCurveTo(2, -24, 14, -10); x.closePath();
    x.fillStyle = fin; x.fill(); x.lineWidth = 1.6; x.strokeStyle = '#0d2130'; x.stroke();
    function shape(x2) {
      x2.beginPath();
      x2.moveTo(-30, 0);
      x2.quadraticCurveTo(-6, -20, 20, -6);
      x2.quadraticCurveTo(28, 0, 20, 8);
      x2.quadraticCurveTo(-6, 22, -30, 0);
      x2.closePath();
    }
    x.save(); shape(x);
    x.fillStyle = grad(x, 0, -18, 0, 18, [[0, body], [0.55, body], [1, belly]]);
    x.fill(); x.clip();
    x.fillStyle = 'rgba(255,255,255,0.28)';
    x.beginPath(); x.ellipse(0, 9, 24, 8, 0, 0, 6.2832); x.fill();
    // gill line
    x.strokeStyle = 'rgba(10,30,44,0.4)'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(12, -8); x.quadraticCurveTo(8, 0, 12, 8); x.stroke();
    // scales
    x.strokeStyle = 'rgba(10,30,44,0.18)'; x.lineWidth = 1.2;
    for (var i = 0; i < 4; i++) {
      x.beginPath(); x.arc(-4 - i * 6, 0, 6, -1.1, 1.1); x.stroke();
    }
    x.restore();
    shape(x); x.lineWidth = 2; x.strokeStyle = '#0d2130'; x.stroke();
    rim(x, shape, 1.6, 'rgba(255,255,255,0.35)', 0, 0);
    // eye
    x.beginPath(); x.arc(18, -3, 3, 0, 6.2832);
    x.fillStyle = '#fdfaf2'; x.fill(); x.lineWidth = 1.2; x.strokeStyle = '#0d2130'; x.stroke();
    x.beginPath(); x.arc(18.4, -3, 1.5, 0, 6.2832); x.fillStyle = '#14202c'; x.fill();
    x.restore();
    return s;
  }

  window.ART = {
    OUT: OUT,
    S: S,
    build: function () {
      this.spr = {
        boat: boatSprite(),
        heroBody: heroBodySprite(),
        heroHead: heroHeadSprite(false),
        heroHeadBlink: heroHeadSprite(true),
        pelBody: pelicanBodySprite(),
        pelHead: pelicanHeadSprite(),
        cloud: [cloudSprite(1), cloudSprite(2), cloudSprite(3)],
        items: {
          can: canSprite(), bottle: bottleSprite(), bag: bagSprite(), tire: tireSprite(),
          paper: paperSprite(), bucket: bucketSprite(), net: netSprite(), crate: crateSprite()
        },
        puffer: pufferSprite(),
        drum: drumSprite(),
        pearl: pearlSprite(),
        wing: wingSprite(),
        hook: hookSprite(),
        rocks: [rocksSprite(1, '#1d4a63'), rocksSprite(2, '#204f68')],
        weed: [weedSprite('#2f7d5e'), weedSprite('#276a51')],
        fish: [fishSprite('#f2a13c', '#ffd79a', '#d97e22'), fishSprite('#63b8e0', '#bfe6f6', '#3f93b8'), fishSprite('#e0645c', '#f7b3ac', '#b8453f')]
      };
      // per-location island art
      this.islands = {
        shore: islandSprite({ far: '#a8d0a0', hill: '#8fbf6a', sand: '#f0d7a1', bush: '#3f9e63', bush2: '#57b878', roof: '#3fb6b0' }),
        reef: islandSprite({ far: '#9cc7a8', hill: '#79b487', sand: '#eed6a8', bush: '#2f8f6a', bush2: '#45a97c', roof: '#e2725b' }),
        harbor: islandSprite({ far: '#b3c79a', hill: '#9db87a', sand: '#e6cfa0', bush: '#4a8f63', bush2: '#5faa74', roof: '#3f7fb6' }),
        trench: islandSprite({ far: '#9cb3a2', hill: '#7d9a76', sand: '#dcc69a', bush: '#3a7d5c', bush2: '#4f9a6d', roof: '#7a6fa8' }),
        night: islandSprite({ far: '#4a6b74', hill: '#6f8f8a', sand: '#d4c49c', bush: '#356f5c', bush2: '#48836d', roof: '#4a6fa8' })
      };
      return this;
    },
    // draw a pre-rendered sprite at design coords with its design size
    draw: function (ctx, spr, x, y, w, h) {
      var dw = w == null ? spr.w : w;
      var dh = h == null ? spr.h : h;
      ctx.drawImage(spr.c, x - dw / 2, y - dh / 2, dw, dh);
    },
    drawAt: function (ctx, spr, x, y, w, h, rot, alpha) {
      var dw = w == null ? spr.w : w;
      var dh = h == null ? spr.h : h;
      if (rot || alpha != null) {
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        if (alpha != null) ctx.globalAlpha = alpha;
        ctx.drawImage(spr.c, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(spr.c, x - dw / 2, y - dh / 2, dw, dh);
      }
    }
  };
})();
