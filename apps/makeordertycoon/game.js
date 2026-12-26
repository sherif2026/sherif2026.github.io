(function(){
'use strict';

var cvs = document.getElementById('c');
var ctx = cvs.getContext('2d', { alpha:false });
var W = 0, H = 0, DPR = 1, FOCAL = 620, HOR = 0;

function resize(){
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = cvs.clientWidth || window.innerWidth;
  H = cvs.clientHeight || window.innerHeight;
  cvs.width = Math.round(W * DPR);
  cvs.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  FOCAL = Math.max(330, W * 0.72);
  HOR = Math.round(H * 0.29);
  ctx.lineJoin = 'round';
}
window.addEventListener('resize', resize);

/* ---------------- المدينة ---------------- */
var RW = 17;            /* عرض الشارع */
var B  = 50;            /* عرض البلوك */
var P  = B + RW;        /* المسافة بين محاور الشوارع */
var SK = 4;             /* محاور الشوارع من -4..4 */
var NK = 8;             /* 8x8 بلوك */
var HALF = SK * P + RW/2 + 24;   /* حدود المدينة */

function rnd(seed){
  var s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return function(){ s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
}

var PAL = [
  { wall:'#c9b79c', dark:'#a9967c', roof:'#8a6f57' },
  { wall:'#b9a88f', dark:'#96866f', roof:'#7d6449' },
  { wall:'#d8c9ae', dark:'#b8a88d', roof:'#96795d' },
  { wall:'#a8b3ad', dark:'#8b9691', roof:'#6d7b76' },
  { wall:'#c98f6e', dark:'#a97357', roof:'#8a5b43' },
  { wall:'#9fb0c4', dark:'#8496aa', roof:'#69798c' }
];

/* كل بلوك: مبنى رئيسي + ملحقات. كل وجه بيتحسب مرة واحدة. */
var buildings = [];   /* {x,z,w,d,h,col,winCol} */
var blocks = [];

function buildCity(){
  buildings.length = 0; blocks.length = 0;
  var i, j, s, k;
  for (i = 0; i < NK; i++){
    for (j = 0; j < NK; j++){
      var bx = (i - (NK-1)/2) * P;
      var bz = (j - (NK-1)/2) * P;
      blocks.push({ x:bx, z:bz });
      var r = rnd(1000 + i * 37 + j * 91);
      var sides = ['n','e'];
      if (r() > 0.35) sides.push('w');
      if (r() > 0.6) sides.push('s');
      for (s = 0; s < sides.length; s++){
        var side = sides[s];
        for (k = 0; k < 2; k++){
          var depth = 9 + r() * 4.5;
          var along = (k - 0.5) * (B/2);
          var wid = B/2 - 2.4;
          var h = 7 + r() * 7;
          if (r() > 0.80) h = 15 + r() * 9;
          var cx2, cz2, ww, dd;
          var inset = 3.2;
          if (side === 'n'){ cx2 = bx + along; cz2 = bz + B/2 - inset - depth/2; ww = wid; dd = depth; }
          else if (side === 's'){ cx2 = bx + along; cz2 = bz - B/2 + inset + depth/2; ww = wid; dd = depth; }
          else if (side === 'e'){ cx2 = bx + B/2 - inset - depth/2; cz2 = bz + along; ww = depth; dd = wid; }
          else { cx2 = bx - B/2 + inset + depth/2; cz2 = bz + along; ww = depth; dd = wid; }
          buildings.push({ x:cx2, z:cz2, w:ww, d:dd, h:h, col:PAL[Math.floor(r()*PAL.length)], seed:Math.floor(r()*9999), win:side });
        }
      }
    }
  }
}

/* نقاط على الشارع: يختار محور ويحدد نقطة عليه */
function streetPoint(x, z){
  /* يزقّ النقطة لأقرب محور شارع */
  var kx = Math.round(x / P), kz = Math.round(z / P);
  var dx = Math.abs(x - kx * P), dz = Math.abs(z - kz * P);
  if (dx < dz) return { x: kx * P, z: z };
  return { x: x, z: kz * P };
}

/* ---------------- الإسقاط ---------------- */
var cam = { x:0, z:0, h:0, y:8.6, back:8.2 };
var NEAR = 1.2;
var PX = 0, PY = 0, PZ = 0;

function toCam(px, py, pz){
  var dx = px - cam.x, dz = pz - cam.z;
  var sh = Math.sin(cam.h), ch = Math.cos(cam.h);
  PX = dx * ch - dz * sh;
  PZ = dx * sh + dz * ch;
  PY = py - cam.y;
  return PZ > NEAR;
}
function sxOf(){ return W * 0.5 + FOCAL * PX / PZ; }
function syOf(){ return HOR + FOCAL * (-PY) / PZ; }

/* قص الوجه على المستوى القريب (Sutherland–Hodgman في z) */
var clipBuf = [];
function clipNear(pts){
  clipBuf.length = 0;
  var n = pts.length, i, a, b, t;
  for (i = 0; i < n; i++){
    a = pts[i]; b = pts[(i+1) % n];
    var ain = a.z > NEAR, bin = b.z > NEAR;
    if (ain) clipBuf.push(a);
    if (ain !== bin){
      t = (NEAR - a.z) / (b.z - a.z);
      clipBuf.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
    }
  }
  return clipBuf;
}

/* ---------------- بناء الأوجه ---------------- */
var faces = [];        /* {pts:[{x,y,z}], col, kind, cx, cz} */
var dyn = [];          /* عناصر متحركة: عربيات، نخيل */

/* ---------- ألوان: خلط وتظليل ---------- */
function hex2rgb(h){
  h = h.replace('#', '');
  if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function rgb2hex(r, g, b){
  function c(v){ v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
  return '#' + c(r) + c(g) + c(b);
}
function mixHex(a, b, t){ var A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0]+(B[0]-A[0])*t, A[1]+(B[1]-A[1])*t, A[2]+(B[2]-A[2])*t); }
function shadeHex(a, k){ var A = hex2rgb(a); return rgb2hex(A[0]*k, A[1]*k, A[2]*k); }

var SUN = { x:0.52, y:0.60, z:0.58 };
var NO_SHADE = { line:1, win:1, grass:1, road:1, side:1, kerb:1 };
/* طبقات الأرضية بتترسم بترتيب ثابت قبل أي حاجة واقفة:
   نجيلة → رصيف → حافة → أسفلت → خطوط. كده مستحيل رصيف يغطي الطريق. */
var GKIND = { grass:1, side:2, kerb:3, road:4, line:5 };
var KIND_BIAS = {};

function quad(a, b, c, d, col, kind){
  kind = kind || 'w';
  if (!NO_SHADE[kind]){
    var ux = b.x-a.x, uy = b.y-a.y, uz = b.z-a.z;
    var vx = d.x-a.x, vy = d.y-a.y, vz = d.z-a.z;
    var nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    var L = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
    var lam = (nx*SUN.x + ny*SUN.y + nz*SUN.z) / L;
    if (lam < 0) lam = lam * 0.30;
    col = shadeHex(col, 0.84 + 0.26*lam);
  }
  faces.push({ pts:[a,b,c,d], col:col, kind:kind, cx:(a.x+c.x)/2, cz:(a.z+c.z)/2 });
}
function boxFaces(x, z, w, d, h, col, kind, y0){
  y0 = y0 || 0;
  var x0 = x - w/2, x1 = x + w/2, z0 = z - d/2, z1 = z + d/2;
  var wall = col.wall, roof = col.roof;
  /* أربع حوائط بلون واحد — التظليل بيفرّق بينها حسب اتجاه الشمس */
  quad({x:x0,y:y0,z:z1},{x:x1,y:y0,z:z1},{x:x1,y:y0+h,z:z1},{x:x0,y:y0+h,z:z1}, wall, 'w');
  quad({x:x1,y:y0,z:z1},{x:x1,y:y0,z:z0},{x:x1,y:y0+h,z:z0},{x:x1,y:y0+h,z:z1}, wall, 'w');
  quad({x:x1,y:y0,z:z0},{x:x0,y:y0,z:z0},{x:x0,y:y0+h,z:z0},{x:x1,y:y0+h,z:z0}, wall, 'w');
  quad({x:x0,y:y0,z:z0},{x:x0,y:y0,z:z1},{x:x0,y:y0+h,z:z1},{x:x0,y:y0+h,z:z0}, wall, 'w');
  /* سطح + حافة */
  quad({x:x0,y:y0+h,z:z0},{x:x1,y:y0+h,z:z0},{x:x1,y:y0+h,z:z1},{x:x0,y:y0+h,z:z1}, roof, 'roof');
}

function buildStatic(){
  faces.length = 0;
  var t = THEMES[CITY] || THEMES.cairo;
  var asphalt = mixHex(t.road, '#6d5b45', 0.30);
  var wear    = shadeHex(asphalt, 0.88);
  var patch   = mixHex(asphalt, '#2b2925', 0.28);
  var kerbCol = mixHex('#cdc6b6', t.side, 0.22);
  var pave    = mixHex(t.side, '#b3a48d', 0.30);
  var i, k, j, c, r, x0, x1, z0, z1, seg, o, b;

  /* الشارع مقسّم لقطع بين التقاطعات — كده التآكل والترقيع يبانوا */
  for (k = -SK; k <= SK; k++){
    c = k * P;
    for (j = -SK; j <= SK; j++){
      seg = j * P; x0 = seg - P/2; x1 = seg + P/2;
      r = rnd(7000 + k * 131 + j * 17);
      /* شارع أفقي */
      quad({x:x0,y:0.01,z:c-RW/2},{x:x1,y:0.01,z:c-RW/2},{x:x1,y:0.01,z:c+RW/2},{x:x0,y:0.01,z:c+RW/2}, asphalt, 'road');
      quad({x:x0,y:0.014,z:c-RW*0.36},{x:x1,y:0.014,z:c-RW*0.36},{x:x1,y:0.014,z:c-RW*0.21},{x:x0,y:0.014,z:c-RW*0.21}, wear, 'road');
      quad({x:x0,y:0.014,z:c+RW*0.21},{x:x1,y:0.014,z:c+RW*0.21},{x:x1,y:0.014,z:c+RW*0.36},{x:x0,y:0.014,z:c+RW*0.36}, wear, 'road');
      quad({x:x0,y:0.13,z:c-RW/2-0.95},{x:x1,y:0.13,z:c-RW/2-0.95},{x:x1,y:0.13,z:c-RW/2},{x:x0,y:0.13,z:c-RW/2}, kerbCol, 'kerb');
      quad({x:x0,y:0.13,z:c+RW/2},{x:x1,y:0.13,z:c+RW/2},{x:x1,y:0.13,z:c+RW/2+0.95},{x:x0,y:0.13,z:c+RW/2+0.95}, kerbCol, 'kerb');
      for (i = 0; i < 2; i++){
        var px = x0 + 4 + r() * (P - 14), pz = c - RW*0.34 + r() * RW*0.62;
        quad({x:px,y:0.016,z:pz},{x:px+3+r()*4,y:0.016,z:pz},{x:px+3+r()*4,y:0.016,z:pz+1.6},{x:px,y:0.016,z:pz+1.6}, patch, 'road');
      }
      /* شارع رأسي */
      quad({x:c-RW/2,y:0.011,z:x0},{x:c+RW/2,y:0.011,z:x0},{x:c+RW/2,y:0.011,z:x1},{x:c-RW/2,y:0.011,z:x1}, asphalt, 'road');
      quad({x:c-RW*0.36,y:0.015,z:x0},{x:c-RW*0.21,y:0.015,z:x0},{x:c-RW*0.21,y:0.015,z:x1},{x:c-RW*0.36,y:0.015,z:x1}, wear, 'road');
      quad({x:c+RW*0.21,y:0.015,z:x0},{x:c+RW*0.36,y:0.015,z:x0},{x:c+RW*0.36,y:0.015,z:x1},{x:c+RW*0.21,y:0.015,z:x1}, wear, 'road');
      quad({x:c-RW/2-0.95,y:0.13,z:x0},{x:c-RW/2,y:0.13,z:x0},{x:c-RW/2,y:0.13,z:x1},{x:c-RW/2-0.95,y:0.13,z:x1}, kerbCol, 'kerb');
      quad({x:c+RW/2,y:0.13,z:x0},{x:c+RW/2+0.95,y:0.13,z:x0},{x:c+RW/2+0.95,y:0.13,z:x1},{x:c+RW/2,y:0.13,z:x1}, kerbCol, 'kerb');
      for (i = 0; i < 2; i++){
        var pz2 = x0 + 4 + r() * (P - 14), px2 = c - RW*0.34 + r() * RW*0.62;
        quad({x:px2,y:0.017,z:pz2},{x:px2+1.6,y:0.017,z:pz2},{x:px2+1.6,y:0.017,z:pz2+3+r()*4},{x:px2,y:0.017,z:pz2+3+r()*4}, patch, 'road');
      }
    }
  }
  /* أرصفة البلوكات + الفناء الداخلي */
  for (i = 0; i < blocks.length; i++){
    b = blocks[i];
    o = B/2;
    var ti, tj, tsz = (o * 2) / 3;
    for (ti = 0; ti < 3; ti++){
      for (tj = 0; tj < 3; tj++){
        var tx0 = b.x - o + ti * tsz, tz0 = b.z - o + tj * tsz;
        quad({x:tx0,y:0.22,z:tz0},{x:tx0+tsz,y:0.22,z:tz0},{x:tx0+tsz,y:0.22,z:tz0+tsz},{x:tx0,y:0.22,z:tz0+tsz}, pave, 'side');
      }
    }
    /* حافة الرصيف */
    quad({x:b.x-o,y:0.26,z:b.z-o},{x:b.x+o,y:0.26,z:b.z-o},{x:b.x+o,y:0.26,z:b.z-o+0.7},{x:b.x-o,y:0.26,z:b.z-o+0.7}, kerbCol, 'kerb');
    quad({x:b.x-o,y:0.26,z:b.z+o-0.7},{x:b.x+o,y:0.26,z:b.z+o-0.7},{x:b.x+o,y:0.26,z:b.z+o},{x:b.x-o,y:0.26,z:b.z+o}, kerbCol, 'kerb');
    quad({x:b.x-o,y:0.26,z:b.z-o},{x:b.x-o+0.7,y:0.26,z:b.z-o},{x:b.x-o+0.7,y:0.26,z:b.z+o},{x:b.x-o,y:0.26,z:b.z+o}, kerbCol, 'kerb');
    quad({x:b.x+o-0.7,y:0.26,z:b.z-o},{x:b.x+o,y:0.26,z:b.z-o},{x:b.x+o,y:0.26,z:b.z+o},{x:b.x+o-0.7,y:0.26,z:b.z+o}, kerbCol, 'kerb');
    /* فناء داخلي مرصوف + رقعة خضرا */
    quad({x:b.x-o+2,y:0.24,z:b.z-o+2},{x:b.x+o-2,y:0.24,z:b.z-o+2},{x:b.x+o-2,y:0.24,z:b.z+o-2},{x:b.x-o+2,y:0.24,z:b.z+o-2}, mixHex(pave, '#9a9182', 0.35), 'side');
    quad({x:b.x-o+11,y:0.26,z:b.z-o+11},{x:b.x+o-11,y:0.26,z:b.z-o+11},{x:b.x+o-11,y:0.26,z:b.z+o-11},{x:b.x-o+11,y:0.26,z:b.z+o-11}, mixHex(t.grass, '#4f7048', 0.35), 'grass');
  }
  for (i = 0; i < buildings.length; i++){
    var bd = buildings[i];
    boxFaces(bd.x, bd.z, bd.w, bd.d, bd.h, bd.col, 'w');
  }
  /* خطوط منتصف الشارع */
  for (k = -SK; k <= SK; k++){
    var cc = k * P;
    for (var ss = -HALF - 30; ss < HALF + 30; ss += 7){
      quad({x:cc-0.32,y:0.03,z:ss},{x:cc+0.32,y:0.03,z:ss},{x:cc+0.32,y:0.03,z:ss+3.4},{x:cc-0.32,y:0.03,z:ss+3.4}, '#ded7c4', 'line');
      quad({x:ss,y:0.03,z:cc-0.32},{x:ss+3.4,y:0.03,z:cc-0.32},{x:ss+3.4,y:0.03,z:cc+0.32},{x:ss,y:0.03,z:cc+0.32}, '#ded7c4', 'line');
    }
  }
  /* خطوط عبور عند التقاطعات */
  for (i = -SK; i <= SK; i++){
    for (k = -SK; k <= SK; k++){
      var ix = i * P, iz = k * P, q;
      for (q = 0; q < 5; q++){
        var o2 = -RW/2 + 1.4 + q * 3.3;
        quad({x:ix+o2,y:0.035,z:iz+RW/2+0.6},{x:ix+o2+1.5,y:0.035,z:iz+RW/2+0.6},{x:ix+o2+1.5,y:0.035,z:iz+RW/2+3.4},{x:ix+o2,y:0.035,z:iz+RW/2+3.4}, '#e6e2d6', 'line');
        quad({x:ix+o2,y:0.035,z:iz-RW/2-3.4},{x:ix+o2+1.5,y:0.035,z:iz-RW/2-3.4},{x:ix+o2+1.5,y:0.035,z:iz-RW/2-0.6},{x:ix+o2,y:0.035,z:iz-RW/2-0.6}, '#e6e2d6', 'line');
      }
    }
  }
}

/* ---------------- رسم المشهد ---------------- */
var VIEW = [];  /* الأوجه المرئية مرتبة */

function buildWindows(){
  var i, b, fl, floors, c, cols, y0, r, lit, col, isZ, span, wallPos, off, cx3, cz3, t;
  var wW = 1.45, wH = 1.35;
  for (i = 0; i < buildings.length; i++){
    b = buildings[i];
    r = rnd(b.seed + 7);
    floors = Math.min(3, Math.max(1, Math.floor(b.h / 3.6)));
    cols = 3;
    isZ = (b.win === 'n' || b.win === 's');
    span = isZ ? b.w : b.d;
    wallPos = b.win === 'n' ? b.z + b.d/2 + 0.07
            : b.win === 's' ? b.z - b.d/2 - 0.07
            : b.win === 'e' ? b.x + b.w/2 + 0.07
            : b.x - b.w/2 - 0.07;
    var perp = (b.win === 'n' || b.win === 's') ? (b.x > 0 ? 'w' : 'e') : (b.z > 0 ? 's' : 'n');
    var isZ2 = (perp === 'n' || perp === 's');
    var span2 = isZ2 ? b.w : b.d;
    var wall2 = perp === 'n' ? b.z + b.d/2 + 0.07
              : perp === 's' ? b.z - b.d/2 - 0.07
              : perp === 'e' ? b.x + b.w/2 + 0.07
              : b.x - b.w/2 - 0.07;
    for (fl = 0; fl < floors; fl++){
      y0 = 2.2 + fl * 3.3;
      for (c = 0; c < cols; c++){
        t = (c + 0.5) / cols;
        off = (t - 0.5) * span * 0.78;
        lit = r() > 0.45;
        col = lit ? '#ffd98a' : '#2b3d4f';
        if (isZ){
          cx3 = b.x + off;
          quad({x:cx3-wW/2,y:y0,z:wallPos},{x:cx3+wW/2,y:y0,z:wallPos},
               {x:cx3+wW/2,y:y0+wH,z:wallPos},{x:cx3-wW/2,y:y0+wH,z:wallPos}, col, 'win');
        } else {
          cz3 = b.z + off;
          quad({x:wallPos,y:y0,z:cz3-wW/2},{x:wallPos,y:y0,z:cz3+wW/2},
               {x:wallPos,y:y0+wH,z:cz3+wW/2},{x:wallPos,y:y0+wH,z:cz3-wW/2}, col, 'win');
        }
        if (c < 2){
          off = (c === 0 ? -0.18 : 0.18) * span2;
          if (isZ2){
            cx3 = b.x + off;
            quad({x:cx3-wW/2,y:y0,z:wall2},{x:cx3+wW/2,y:y0,z:wall2},
                 {x:cx3+wW/2,y:y0+wH,z:wall2},{x:cx3-wW/2,y:y0+wH,z:wall2}, col, 'win');
          } else {
            cz3 = b.z + off;
            quad({x:wall2,y:y0,z:cz3-wW/2},{x:wall2,y:y0,z:cz3+wW/2},
                 {x:wall2,y:y0+wH,z:cz3+wW/2},{x:wall2,y:y0+wH,z:cz3-wW/2}, col, 'win');
          }
        }
      }
    }
  }
}

/* ---------------- محلات، مظلات، لافتات، حاجات على الرصيف ---------------- */
var SHOP_COLS = ['#2f6f63','#8a3f2f','#3c5a86','#7a5a20','#5b3d63','#2f5c46','#8c4a1e'];
var AWN_COLS  = ['#c2452f','#1f7a6a','#c9a227','#2f5f9e','#8d3b6b'];
var SCOOT_COLS = ['#c43b2f','#2b4a72','#3f7d52','#8a8f96','#a8631f'];

function wallQuad(side, plane, center, len, y0, y1, off, col, kind){
  var a, b2, c2, d2;
  if (side === 'n' || side === 's'){
    var zz = plane + off;
    a  = { x:center - len/2, y:y0, z:zz }; b2 = { x:center + len/2, y:y0, z:zz };
    c2 = { x:center + len/2, y:y1, z:zz }; d2 = { x:center - len/2, y:y1, z:zz };
  } else {
    var xx = plane + off;
    a  = { x:xx, y:y0, z:center - len/2 }; b2 = { x:xx, y:y0, z:center + len/2 };
    c2 = { x:xx, y:y1, z:center + len/2 }; d2 = { x:xx, y:y1, z:center - len/2 };
  }
  quad(a, b2, c2, d2, col, kind);
}
function awningQuad(side, plane, center, len, out, yIn, yOut, col){
  var o1 = 0.04, o2 = out;
  if (side === 'n' || side === 's'){
    var z1 = plane + o1, z2 = plane + o2;
    quad({x:center-len/2,y:yIn,z:z1},{x:center+len/2,y:yIn,z:z1},{x:center+len/2,y:yOut,z:z2},{x:center-len/2,y:yOut,z:z2}, col, 'w');
  } else {
    var x1 = plane + o1, x2 = plane + o2;
    quad({x:x1,y:yIn,z:center-len/2},{x:x1,y:yIn,z:center+len/2},{x:x2,y:yOut,z:center+len/2},{x:x2,y:yOut,z:center-len/2}, col, 'w');
  }
}
function buildProps(){
  var i, b, r, side, plane, center, span, out, off, n, col, pal, y;
  for (i = 0; i < buildings.length; i++){
    b = buildings[i];
    r = rnd(b.seed + 31);
    side = b.win;
    if (side === 'n'){ plane = b.z + b.d/2; center = b.x; span = b.w; out = 1; }
    else if (side === 's'){ plane = b.z - b.d/2; center = b.x; span = b.w; out = -1; }
    else if (side === 'e'){ plane = b.x + b.w/2; center = b.z; span = b.d; out = 1; }
    else { plane = b.x - b.w/2; center = b.z; span = b.d; out = -1; }
    if (span < 5) continue;
    /* محل في الدور الأرضي: شباك عريض غامق */
    var shop = SHOP_COLS[Math.floor(r() * SHOP_COLS.length)];
    if (r() > 0.18){
      wallQuad(side, plane, center, span * 0.74, 0.15, 2.15, 0.05 * out, mixHex(shop, '#101820', 0.45), 'w');
      /* فاصل بين الشبابيك */
      wallQuad(side, plane, center - span * 0.37, 0.35, 0.15, 2.15, 0.07 * out, shadeHex(shop, 1.15), 'w');
      wallQuad(side, plane, center + span * 0.37, 0.35, 0.15, 2.15, 0.07 * out, shadeHex(shop, 1.15), 'w');
    }
    /* مظلة مخططة */
    if (r() > 0.45){
      var aw = AWN_COLS[Math.floor(r() * AWN_COLS.length)];
      var awLen = span * 0.68, stripes = 5, sw = awLen / stripes, q;
      for (q = 0; q < stripes; q++){
        col = (q % 2 === 0) ? aw : mixHex(aw, '#ffffff', 0.72);
        awningQuad(side, plane, center - awLen/2 + sw*(q+0.5), sw, 1.35 * out, 2.72, 2.38, col);
      }
    }
    /* لافتة فوق المحل */
    if (r() > 0.35){
      var signCol = AWN_COLS[Math.floor(r() * AWN_COLS.length)];
      wallQuad(side, plane, center, span * 0.5, 2.95, 3.7, 0.10 * out, shadeHex(signCol, 0.55), 'w');
      wallQuad(side, plane, center, span * 0.44, 3.02, 3.62, 0.16 * out, mixHex(signCol, '#ffe9b0', 0.55), 'w');
    }
  }
  /* حاجات على الرصيف: موتوسيكلات واقفة، صناديق، زبالة */
  for (i = 0; i < blocks.length; i++){
    b = blocks[i];
    r = rnd(i * 53 + 11);
    var o = B/2 - 1.6;
    if (r() > 0.45){
      var sc = SCOOT_COLS[Math.floor(r() * SCOOT_COLS.length)];
      var sxs = (r() > 0.5 ? 1 : -1), szs = (r() > 0.5 ? 1 : -1);
      var sx0 = b.x + sxs * (o - 1.2), sz0 = b.z + szs * (o - 3.5);
      quad({x:sx0-0.5,y:0.235,z:sz0-1.1},{x:sx0+0.5,y:0.235,z:sz0-1.1},{x:sx0+0.5,y:0.235,z:sz0+1.1},{x:sx0-0.5,y:0.235,z:sz0+1.1}, 'rgba(0,0,0,.18)', 'road');
      boxFaces(sx0, sz0, 0.55, 1.75, 0.52, { wall:sc, roof:shadeHex(sc, 0.8) }, 'w', 0.26);
      boxFaces(sx0, sz0 + 0.35, 0.62, 0.75, 0.22, { wall:'#20262e', roof:'#2c333c' }, 'w', 0.80);
      boxFaces(sx0, sz0 - 0.55, 0.18, 0.18, 0.75, { wall:'#2a3038', roof:'#2a3038' }, 'w', 0.26);
    }
    if (r() > 0.62){
      var bx0 = b.x - sxs * (o - 2.2), bz0 = b.z + (r() > 0.5 ? 1 : -1) * (o - 2.0);
      boxFaces(bx0, bz0, 0.75, 0.75, 0.95, { wall:'#2f5c46', roof:'#264a39' }, 'w', 0.24);
      quad({x:bx0-0.42,y:1.20,z:bz0-0.42},{x:bx0+0.42,y:1.20,z:bz0-0.42},{x:bx0+0.42,y:1.20,z:bz0+0.42},{x:bx0-0.42,y:1.20,z:bz0+0.42}, '#3b6d54', 'w');
    }
    if (r() > 0.55){
      var cx0 = b.x + (r() > 0.5 ? 1 : -1) * (o - 3.0), cz0 = b.z - (o - 3.0);
      for (y = 0; y < 2; y++){
        boxFaces(cx0 + (y * 0.12), cz0, 0.8, 0.8, 0.55, { wall:'#8a6a45', roof:'#6f5436' }, 'w', 0.24 + y * 0.55);
      }
    }
    /* طبق دش على سطح عمارة عالية */
    if (r() > 0.72){
      var bb = buildings[Math.floor(r() * buildings.length)];
      if (bb && bb.h > 10){
        boxFaces(bb.x + 1.5, bb.z - 1.5, 0.14, 0.14, 1.5, { wall:'#5a5f66', roof:'#5a5f66' }, 'w', bb.h);
        quad({x:bb.x+1.5,y:bb.h+1.5,z:bb.z-1.5},{x:bb.x+1.5,y:bb.h+1.5,z:bb.z-2.4},{x:bb.x+1.5,y:bb.h+2.2,z:bb.z-2.4},{x:bb.x+1.5,y:bb.h+2.2,z:bb.z-1.5}, '#e8e6df', 'w');
      }
    }
  }
}

/* ---------------- نخيل وعلامات ---------------- */
var trees = [];
function buildTrees(){
  trees.length = 0;
  var i, b, r;
  for (i = 0; i < blocks.length; i++){
    b = blocks[i]; r = rnd(i * 13 + 5);
    trees.push({ x: b.x - B/2 + 2.5, z: b.z - B/2 + 2.5, h: 5.4 + r() * 2.2 });
    if (r() > 0.45) trees.push({ x: b.x + B/2 - 2.5, z: b.z + B/2 - 2.5, h: 5.0 + r() * 2.0 });
    if (r() > 0.6) trees.push({ x: b.x + B/2 - 2.5, z: b.z - B/2 + 2.5, h: 5.2 + r() * 1.6 });
  }
}

/* ---------------- عربيات الشارع ---------------- */
var cars = [];
function buildCars(){
  cars.length = 0;
  var r = rnd(99), i;
  var nCars = Math.min(26, 10 + Math.floor((S.deliveries || 0) * 1.2));
  for (i = 0; i < nCars; i++){
    var axis = r() > 0.5 ? 'x' : 'z';
    var lane = (r() > 0.5 ? 1 : -1) * (RW/4 + 1.2);
    cars.push({
      axis: axis, line: Math.round(r() * 4 - 2) * P, off: lane,
      pos: (r() * 2 - 1) * (HALF - 20), dir: r() > 0.5 ? 1 : -1,
      spd: 7 + r() * 7, col: ['#c94f3d','#3f6fb5','#d8b13a','#4a8a63','#c9c9c9'][Math.floor(r()*5)]
    });
  }
}
function stepCars(dt){
  for (var i = 0; i < cars.length; i++){
    var c = cars[i];
    c.pos += c.spd * c.dir * dt;
    if (c.pos > HALF - 6) { c.pos = HALF - 6; c.dir = -1; }
    if (c.pos < -HALF + 6) { c.pos = -HALF + 6; c.dir = 1; }
  }
}
var dynFaces = [];
function routeFaces(){
  if (!CM.on || !CM.path || CM.path.length < 2) return;
  var i, a, b, dx, dz, len, nx, nz, w = 0.9;
  var before = faces.length;
  for (i = 0; i < CM.path.length - 1; i++){
    a = CM.path[i]; b = CM.path[i + 1];
    dx = b.x - a.x; dz = b.z - a.z;
    len = Math.sqrt(dx*dx + dz*dz);
    if (len < 0.2) continue;
    nx = -dz / len * w; nz = dx / len * w;
    var col = 'rgba(79,209,255,.85)';
    quad({x:a.x+nx,y:0.07,z:a.z+nz},{x:b.x+nx,y:0.07,z:b.z+nz},
         {x:b.x-nx,y:0.07,z:b.z-nz},{x:a.x-nx,y:0.07,z:a.z-nz}, col, 'route');
  }
  for (var k = before; k < faces.length; k++) dynFaces.push(faces[k]);
  faces.length = before;
}
function carFaces(){
  dynFaces.length = 0;
  routeFaces();
  for (var i = 0; i < cars.length; i++){
    var c = cars[i];
    var dx = c.axis === 'x' ? c.pos : c.line + c.off;
    var dz = c.axis === 'x' ? c.line + c.off : c.pos;
    var ddx = dx - cam.x, ddz = dz - cam.z;
    if (ddx*ddx + ddz*ddz > 130*130) continue;
    var w = c.axis === 'x' ? 4.4 : 2.1, d = c.axis === 'x' ? 2.1 : 4.4;
    var before = faces.length;
    boxFaces(dx, dz, w, d, 1.5, { wall:c.col, dark:'#2a2f35', roof:'#e8e2d6' }, 'car');
    for (var k = before; k < faces.length; k++) dynFaces.push(faces[k]);
    faces.length = before;
  }
}

/* ---------------- عناصر متحركة على الشاشة (سبرايت) ---------------- */
var SPRITES = [];
function addSprite(x, y, z, fn){
  SPRITES.push({ x:x, y:y, z:z, fn:fn });
}
function collectSprites(){
  var i, s;
  for (i = 0; i < SPRITES.length; i++){
    s = SPRITES[i];
    var dx = s.x - cam.x, dz = s.z - cam.z;
    if (dx*dx + dz*dz > 150*150) continue;
    if (!toCam(s.x, s.y, s.z)) continue;
    var sxp = sxOf(), syp = syOf(), sc = FOCAL / PZ;
    VIEW.push({ spr: s.fn, sx: sxp, sy: syp, sc: sc, d: PZ, col: null, p: null, gk: 9 });
  }
}

/* ---------------- رسم السبرايتات ---------------- */
function drawPalm(x, y, sc, h){
  var th = h * sc, tw = Math.max(1.2, 0.34 * sc);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - tw/2, y - th, tw, th);
  ctx.fillStyle = '#2f6b3a';
  var n = 7, i, a, r = h * 0.42 * sc;
  for (i = 0; i < n; i++){
    a = -Math.PI * 0.92 + (Math.PI * 0.84) * (i / (n - 1));
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y - th + Math.sin(a) * r * 0.32, r * 0.62, Math.max(1.4, r * 0.16), a, 0, 6.284);
    ctx.fill();
  }
  ctx.fillStyle = '#3d8a4a';
  ctx.beginPath(); ctx.arc(x, y - th - r * 0.12, r * 0.34, 0, 6.284); ctx.fill();
}

function drawPin(x, y, sc, col, label){
  var s = Math.max(0.5, Math.min(1.5, sc * 0.32));
  var bob = Math.sin(Date.now() / 300) * 4 * s;
  var cy = y - 46 * s + bob;
  /* شعاع */
  var g = ctx.createLinearGradient(0, cy, 0, y);
  g.addColorStop(0, 'rgba(255,179,32,.0)');
  g.addColorStop(1, 'rgba(255,179,32,.35)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 9 * s, y); ctx.lineTo(x + 9 * s, y);
  ctx.lineTo(x + 5 * s, cy); ctx.lineTo(x - 5 * s, cy);
  ctx.closePath(); ctx.fill();
  /* دبوس */
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, cy, 11 * s, 0, 6.284); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, cy + 8 * s); ctx.lineTo(x + 6 * s, cy + 8 * s); ctx.lineTo(x, cy + 20 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#101820';
  ctx.beginPath(); ctx.arc(x, cy, 4.4 * s, 0, 6.284); ctx.fill();
  if (label){
    ctx.font = '700 ' + Math.round(12 * s) + 'px "Noto Kufi Arabic",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,12,17,.8)';
    var wdt = ctx.measureText(label).width + 14 * s;
    var lx2 = Math.max(wdt/2 + 6, Math.min(W - wdt/2 - 6, x));
    ctx.fillRect(lx2 - wdt/2, cy - 40 * s, wdt, 20 * s);
    ctx.fillStyle = '#ffd34d';
    ctx.textAlign = 'center';
    ctx.fillText(window.LT ? window.LT(label) : label, lx2, cy - 26 * s);
  }
}

/* ---------------- الدراجة ---------------- */
var bike = {
  x: 0, z: 0, h: 0, spd: 0, lean: 0, bob: 0, shake: 0, wheel: 0
};

/* العربية — نفس الكادر بس بهيكل عربية */
function drawCar(bx, by, s){
  var lean = bike.lean * 0.35, sh = bike.shake;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(bx, by + 6 * s, 52 * s, 12 * s, 0, 0, 6.284); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(bx + sh * 3, by);
  ctx.rotate(lean * 0.06);
  ctx.scale(s, s);
  /* عجلات */
  ctx.fillStyle = '#15181c';
  ctx.beginPath(); ctx.ellipse(-34, -10, 9, 17, 0, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.ellipse(34, -10, 9, 17, 0, 0, 6.284); ctx.fill();
  /* جسم */
  ctx.fillStyle = '#2b6fd6';
  ctx.beginPath();
  ctx.moveTo(-44, -16); ctx.lineTo(44, -16); ctx.lineTo(40, -48); ctx.lineTo(-40, -48);
  ctx.closePath(); ctx.fill();
  /* كابينة وزجاج */
  ctx.fillStyle = '#1f3f74';
  ctx.beginPath();
  ctx.moveTo(-32, -48); ctx.lineTo(32, -48); ctx.lineTo(26, -74); ctx.lineTo(-26, -74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(160,205,255,.55)';
  ctx.beginPath();
  ctx.moveTo(-24, -52); ctx.lineTo(24, -52); ctx.lineTo(20, -70); ctx.lineTo(-20, -70);
  ctx.closePath(); ctx.fill();
  /* شنطة التوصيل على السقف */
  ctx.fillStyle = '#ff6b2c';
  ctx.beginPath();
  ctx.moveTo(-18, -74); ctx.lineTo(18, -74); ctx.lineTo(16, -92); ctx.lineTo(-16, -92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 11px "Noto Kufi Arabic",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MO', 0, -80);
  /* فوانيس */
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(-30, -22, 4, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.arc(30, -22, 4, 0, 6.284); ctx.fill();
  ctx.restore();
}

function drawBike(){
  var vis = toCam(bike.x, 0, bike.z);
  var bxp = vis ? sxOf() : W * 0.5;
  var byp = vis ? syOf() : H * 0.72;
  var s = (FOCAL / Math.max(1, PZ)) / 40;
  s = Math.max(0.55, Math.min(1.5, s));
  if (myVehId() === 'car') return drawCar(bxp, byp, s);
  if (myVehId() === 'bike') s *= 0.82;
  var bx = bxp, by = byp + Math.sin(bike.bob) * 2.2;
  var lean = bike.lean;
  var sh = bike.shake;

  /* ظل */
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(bx, by + 6 * s, 40 * s, 10 * s, 0, 0, 6.284); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(bx + sh * 3, by);
  ctx.rotate(lean * 0.10);
  ctx.scale(s, s);

  /* عجلة خلفية */
  ctx.fillStyle = '#1b1f24';
  ctx.beginPath(); ctx.ellipse(0, -8, 12, 20, 0, 0, 6.284); ctx.fill();
  ctx.fillStyle = '#3a424c';
  ctx.beginPath(); ctx.ellipse(0, -8, 5.5, 11, 0, 0, 6.284); ctx.fill();

  /* شنطة التوصيل */
  ctx.fillStyle = '#ff6b2c';
  ctx.beginPath();
  ctx.moveTo(-24, -46); ctx.lineTo(24, -46); ctx.lineTo(21, -18); ctx.lineTo(-21, -18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e2551a';
  ctx.fillRect(-24, -40, 48, 6);
  ctx.fillStyle = '#fff';
  ctx.font = '700 13px "Noto Kufi Arabic",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MO', 0, -26);

  /* جسم الموتوسيكل */
  ctx.fillStyle = '#2b6fd6';
  ctx.beginPath();
  ctx.moveTo(-15, -18); ctx.lineTo(15, -18); ctx.lineTo(11, -6); ctx.lineTo(-11, -6);
  ctx.closePath(); ctx.fill();
  /* مقبض + مرايا */
  ctx.strokeStyle = '#cfd8e3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-20, -52); ctx.lineTo(20, -52); ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(-22, -55, 3.4, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.arc(22, -55, 3.4, 0, 6.284); ctx.fill();

  /* الراكب */
  ctx.fillStyle = '#1f2a36';
  ctx.beginPath();
  ctx.moveTo(-17, -50); ctx.lineTo(17, -50); ctx.lineTo(13, -84); ctx.lineTo(-13, -84);
  ctx.closePath(); ctx.fill();
  /* ذراعين */
  ctx.strokeStyle = '#1f2a36'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -58); ctx.lineTo(-19, -52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -58); ctx.lineTo(19, -52); ctx.stroke();
  /* خوذة */
  ctx.fillStyle = '#ffb020';
  ctx.beginPath(); ctx.arc(0, -94, 13, 0, 6.284); ctx.fill();
  ctx.fillStyle = '#22303d';
  ctx.beginPath(); ctx.arc(0, -96, 8.6, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();

  ctx.restore();
}

/* ---------------- خريطة صغيرة ---------------- */
var mapc = document.getElementById('minimap');
var mctx = mapc.getContext('2d');
function drawMinimap(){
  var navb = document.getElementById('navbadge');
  if (!mapc) return;
  var show = mapc.style.display !== 'none';
  if (navb) navb.style.display = show ? 'flex' : 'none';
  if (!show) return;
  var tx = target ? target.x : (MY_REST ? MY_REST.x : bike.x);
  var tz = target ? target.z : (MY_REST ? MY_REST.z : bike.z);
  var dx = tx - bike.x, dz = tz - bike.z;
  var dist = Math.sqrt(dx*dx + dz*dz);
  var want = Math.atan2(dx, dz);
  var a = angDiff(want, bike.h);
  var ar = document.getElementById('navarrow');
  if (ar){
    ar.style.transform = 'rotate(' + (a * 180 / Math.PI).toFixed(1) + 'deg)';
    ar.style.color = Math.abs(a) < 0.32 ? '#7ff0b6' : '#ffb020';
  }
  var nd = document.getElementById('navdist');
  if (nd) nd.textContent = dist.toFixed(0) + (window.curLang && window.curLang()==='en' ? ' m' : ' م');
}

/* ============================================================
   المدن
   ============================================================ */
var THEMES = {
  cairo: {
    name:'القاهرة', nameEn:'Cairo', openLvl:1,
    sky:['#2a5b7d','#5b93b0','#d7c9a8'], sun:'rgba(255,232,180,.9)',
    road:'#41454b', side:'#a89a86', grass:'#7a7a4e', far:'#8d8b6a',
    pal:[{wall:'#d8c7a6',dark:'#b6a488',roof:'#9c7f5f'},{wall:'#c9b48d',dark:'#a69372',roof:'#8a6f52'},
         {wall:'#e0d2b4',dark:'#bfae8f',roof:'#a2866a'},{wall:'#b9a68a',dark:'#98876e',roof:'#7f6449'},
         {wall:'#c98f6e',dark:'#a97357',roof:'#8a5b43'},{wall:'#a9a294',dark:'#8b8577',roof:'#6f6a5e'}],
    rw:15, b:44, hMin:9, hMax:24, cars:9, palm:1, sea:false, dust:true
  },
  alex: {
    name:'الإسكندرية', nameEn:'Alexandria', openLvl:2,
    sky:['#2f7fa8','#6fb4cf','#cfe6ea'], sun:'rgba(255,248,214,.95)',
    road:'#4a4f56', side:'#cfd6d8', grass:'#5f8f57', far:'#9fc0b8',
    pal:[{wall:'#eef3f4',dark:'#cdd8dc',roof:'#b8c8cf'},{wall:'#dfe9ec',dark:'#bfcdd3',roof:'#a9bcc4'},
         {wall:'#f2ece0',dark:'#d6cdbd',roof:'#c0b5a3'},{wall:'#cfe2ea',dark:'#aecad6',roof:'#96b6c3'},
         {wall:'#f6e7cf',dark:'#d9c6a9',roof:'#c2ab8b'},{wall:'#dbe7e0',dark:'#bccfc4',roof:'#a3b9ac'}],
    rw:19, b:50, hMin:11, hMax:30, cars:11, palm:3, sea:true, dust:false
  }
};
var CITY = 'cairo';
function applyTheme(id){
  CITY = id;
  var t = THEMES[id] || THEMES.cairo;
  RW = t.rw; B = t.b; P = B + RW; HALF = SK * P + RW/2 + 24;
  buildCity(); buildStatic(); buildWindows(); buildProps(); buildTrees(); buildCars(); buildMyRest(); buildHome(); buildObstacles();
}

/* ============================================================
   الحالة
   ============================================================ */
var SAVE_KEY = 'makeorder_game_save_v1';
var S = {
  cash: 260, rating: 4.6, deliveries: 0, lvl: 1,
  speedLvl: 0, bagLvl: 0, areaLvl: 0,
  best: 0, bestRate: 0, dailyDate: '', bonusDate: '',
  mis: { d1: 0, d2: 0, d3: 0 }, misDone: { d1: false, d2: false, d3: false },
  cities: { cairo: true }, city: 'cairo',
  assets: { bike: 0, moto: 0, car: 0 }, kitchenLvl: 0, stock: 14, avgManual: 45, lastSeen: 0,
  fleet: null, coToday: 0, coDay: ''
};
var VEH = [
  { id:'foot',  name:'ماشي',      spd:0.70, cost:0 },
  { id:'moto',  name:'موتوسيكل',  spd:1.00, cost:140 },
  { id:'car',   name:'عربية',     spd:1.35, cost:380 }
];
var HIRE_NAMES = ['كريم','أيمن','شادي','بلال','طارق','منى','هشام','عمر'];
function todayKey(){
  var d = new Date();
  return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
}
function save(){
  S.lastSeen = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){}
}
function load(){
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (raw){
      var o = JSON.parse(raw);
      for (var k in o) if (o.hasOwnProperty(k)) S[k] = o[k];
    }
  } catch(e){}
  if (S.misDone === undefined) S.misDone = { d1:false, d2:false, d3:false };
  if (S.mis === undefined) S.mis = { d1:0, d2:0, d3:0 };
  if (S.mis.d3 === undefined) S.mis.d3 = 0;
  if (!S.assets) S.assets = { bike:0, moto:0, car:0 };
  if (!S.avgManual) S.avgManual = 45;
  if (S.stock === undefined) S.stock = 14;
  /* المهام اليومية تتصفّر كل يوم */
  if (S.dailyDate !== todayKey()){
    S.dailyDate = todayKey();
    S.mis = { d1:0, d2:0, d3:0 };
    S.misDone = { d1:false, d2:false, d3:false };
  }
  if (S.coToday === undefined) S.coToday = 0;
  if (S.coDay !== todayKey()){ S.coDay = todayKey(); S.coToday = 0; }
}

var MAXSPD = [23, 26.5, 30, 33.5];
var BAGCAP = [1, 2, 3];
var SPEED_COST = [0, 220, 520, 980];
var BAG_COST = [0, 260, 620];
var AREA_COST = 0;
var KITCHEN_COST = [0, 150, 400];

/* مواصفات المركبات — بتفرق في السرعة والتسارع واللف والمطبات */
var VEHSPEC = {
  bike: { name:'عجلة',      spd:0.70, accel:0.78, turn:1.35, bump:0.42 },
  moto: { name:'موتوسيكل',  spd:1.00, accel:1.00, turn:1.00, bump:0.55 },
  car:  { name:'عربية',     spd:1.30, accel:1.45, turn:0.72, bump:0.88 }
};
function myVeh(){
  var v = (S.player && S.player.vehicle) || 'moto';
  return VEHSPEC[v] || VEHSPEC.moto;
}
function myVehId(){ return (S.player && S.player.vehicle) || 'moto'; }
function maxSpd(){ return (MAXSPD[S.speedLvl] || 23) * myVeh().spd; }
function bagCap(){ return BAGCAP[S.bagLvl] || 1; }

/* ============================================================
   الشيفت والطلب
   ============================================================ */
var SHIFT_ORDERS = 8, SHIFT_LOST = 3;
var shift = { cash:0, orders:0, lost:0, onTime:0, streak:0 };
var order = null, offer = null, target = null;
var nextOfferIn = 3.2, running = false, paused = true;

var REST_NAMES = ['مطعم الفانوس الأزرق','مطبخ السنبلة','بيتزا المرجان','شاورما النورس','فول الصباح الهادئ','كافيه الرصيف الرملي'];
var CUST_NAMES = ['عميل ١٢','عميل ٢٧','عميل ٣٤','عميل ٤١','عميل ٥٨','عميل ٦٣','عميل ٧٧','عميل ٨٩','عميل ٩٤','عميل ١٠٦'];
var DISHES = ['كشري كبير + سلطة','2 شاورما فراخ','بيتزا مارجريتا','فول وطعمية ×2','برجر دوبل + بطاطس','شاي وكنافة'];

function rand(a, b){ return a + Math.random() * (b - a); }
function pick(a){ return a[Math.floor(Math.random() * a.length)]; }

function randomStreetSpot(minDistFromBike){
  var tries = 0, p;
  do {
    var gx = Math.round(rand(-SK, SK)) * P;
    var gz = Math.round(rand(-SK, SK)) * P;
    if (Math.random() > 0.5) p = { x: gx, z: rand(-HALF, HALF) };
    else p = { x: rand(-HALF, HALF), z: gz };
    tries++;
  } while (tries < 40 && Math.sqrt(Math.pow(p.x-bike.x,2) + Math.pow(p.z-bike.z,2)) < minDistFromBike);
  return p;
}

function acceptOffer(){
  if (!offer) return;
  if (offer.items > bagCap()){
    toast('الشنطة صغيرة على الطلب ده — ترقّى الشنطة في الجراج');
    return;
  }
  if ((S.stock || 0) < offer.items){
    toast(T('stock_out'));
    return;
  }
  S.stock -= offer.items;
  order = offer; offer = null;
  order.phase = 'toRest';
  order.timeLeft = order.limit;
  target = { x: order.rest.x, z: order.rest.z, pickup: true };
  hideSheet();
  banner('الطلب معاك', 'روح للمطعم', '#4fd1ff', true);
  sfx('ok');
  updateHud();
}

function negotiate(){
  if (!offer) return;
  if (Math.random() < 0.55){
    offer.pay = Math.round(offer.pay * 1.3);
    offer.nego = false;
    document.getElementById('sheet-money').textContent = offer.pay + ' ' + T('cash');
    document.getElementById('btn-nego').style.display = 'none';
    document.getElementById('btn-accept').textContent = T('accept');
    toast('العميل وافق على السعر الأعلى');
    sfx('ok');
  } else {
    toast('العميل ساب الطلب وخلاص');
    offer = null; hideSheet(); nextOfferIn = rand(3, 5); sfx('fail');
  }
}

function declineOffer(){
  offer = null; hideSheet(); nextOfferIn = 3.0;
  toast('رفضت الطلب');
}

function tryPickup(){
  if (!order || order.phase !== 'toRest') return;
  order.phase = 'toCust';
  target = { x: order.cust.x, z: order.cust.z, pickup: false };
  sfx('pickup');
  banner('الطلب في الشنطة', 'روح للعميل', '#4fd1ff', true);
  updateHud();
}

function finishDelivery(){
  if (!order || order.phase !== 'toCust') return;
  var left = order.timeLeft;
  var frac = Math.max(0, Math.min(1, left / order.limit));
  var onTime = left >= 0;
  /* بقشيش على السرعة: نص الوقت أو أسرع = زيادة، وبطء = ينزل لحد صفر */
  var tip = 0;
  if (frac > 0){
    tip = Math.round(4 + 8 * Math.min(1, frac));
    if (frac >= 0.5) tip += Math.round(6 * ((frac - 0.5) / 0.5));
  }
  if (frac <= 0) tip = 0;
  var pay = Math.round(order.pay * (onTime ? 1 : 0.6));
  var fuel = 2 + Math.floor(order.dist / 140);
  var gain = Math.max(1, pay + tip - fuel);
  S.cash += gain; shift.cash += gain;
  shift.orders++; S.deliveries++;
  var newLvl = 1 + Math.floor(S.deliveries / 5);
  if (newLvl > S.lvl){ S.lvl = newLvl; banner('لفل ' + S.lvl, 'حاجات جديدة اتفتحت', '#9fe6ff'); checkCityUnlock(); }
  if (onTime){
    shift.onTime++; shift.streak++;
    S.rating = Math.min(5, S.rating + 0.03);
    S.mis.d1 = Math.min(5, S.mis.d1 + 1);
    S.mis.d2 = Math.min(3, S.mis.d2 + 1);
    banner(T('tip_line2', [gain]), T('tip_sub', [tip, fuel]), '#31d18b', true);
    coinBurst(gain);
    sfx('win');
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch(e){} }
  } else {
    shift.streak = 0;
    S.rating = Math.max(3, S.rating - 0.12);
    S.mis.d1 = Math.min(5, S.mis.d1 + 1);
    S.mis.d2 = 0;
    banner('متأخر', 'الأجر اتخصم', '#ffb020', true);
    sfx('late');
  }
  order = null; target = null;
  checkMissions();
  if (shift.orders >= SHIFT_ORDERS){ endShift(true); return; }
  nextOfferIn = rand(2.5, 4.5);
  updateHud(); save();
}

function expireOrder(){
  if (!order) return;
  shift.lost++; shift.streak = 0;
  S.rating = Math.max(3, S.rating - 0.22);
  S.mis.d2 = 0;
  banner('الطلب ضاع', 'التقييم نزل', '#ff4d5e', true);
  sfx('fail');
  order = null; target = null;
  if (shift.lost >= SHIFT_LOST){ endShift(false); return; }
  nextOfferIn = rand(2.5, 4);
  updateHud(); save();
}

function checkCityUnlock(){
  var i, t;
  for (i in THEMES){
    if (!THEMES.hasOwnProperty(i)) continue;
    t = THEMES[i];
    if (!S.cities[i] && S.lvl >= t.openLvl){ S.cities[i] = true; toast('مدينة جديدة: ' + t.name); }
  }
}

/* ---------------- المهام اليومية ---------------- */
var MIS_DEF = [
  { id:'d1', em:'1', txt:'وصّل 5 طلبات', goal:5, reward:80 },
  { id:'d2', em:'2', txt:'3 توصيلات في الوقت ورا بعض', goal:3, reward:60 },
  { id:'d3', em:'3', txt:'خلّي تقييمك 4.5 أو أعلى في 3 توصيلات', goal:3, reward:50 }
];
function misProgress(id){
  if (id === 'd1') return S.mis.d1 || 0;
  if (id === 'd2') return S.mis.d2 || 0;
  return S.mis.d3 || 0;
}
function checkMissions(){
  var i, m, p;
  for (i = 0; i < MIS_DEF.length; i++){
    m = MIS_DEF[i];
    if (S.misDone[m.id]) continue;
    p = misProgress(m.id);
    if (p >= m.goal){
      S.misDone[m.id] = true;
      S.cash += m.reward;
      banner('مهمة خلصت', '+' + m.reward + ' كوينز', '#ffd34d');
      coinBurst(m.reward);
      sfx('win');
      save();
    }
  }
  renderMissions();
}

/* ---------------- الشيفت ---------------- */
function startShift(){
  shift = { cash:0, orders:0, lost:0, onTime:0, streak:0 };
  order = null; offer = null; target = null; nextOfferIn = 1.6;
  var sx0 = MY_REST ? MY_REST.x - 10 : 0, sz0 = MY_REST ? MY_REST.z - 6.2 : 0;
  bike.x = sx0; bike.z = sz0; bike.h = Math.PI / 2; bike.spd = 0; bike.lean = 0;
  cam.x = sx0 - Math.sin(bike.h) * cam.back; cam.z = sz0 - Math.cos(bike.h) * cam.back; cam.h = bike.h;
  running = true; paused = false;
  showScreen(null);
  document.getElementById('hud').style.display = 'block';
  document.getElementById('controls').style.display = 'flex';
  document.getElementById('minimap').style.display = 'block';
  resize();   /* المقاسات بتتحسب من جديد بعد ما الشاشة تظهر — مش قبلها */
  updateHud(); renderMissions();
}
function endShift(completed){
  running = false; paused = true;
  var best = S.best || 0;
  var isBest = shift.cash > best;
  if (isBest) S.best = shift.cash;
  if (S.rating > (S.bestRate || 0)) S.bestRate = S.rating;
  save();
  document.getElementById('end-cash').textContent = shift.cash + ' كوينز';
  document.getElementById('end-rate').textContent = S.rating.toFixed(1);
  document.getElementById('end-ord').textContent = shift.orders;
  document.getElementById('end-title').textContent = completed ? T('shift_over') : T('miss_fail');
  document.getElementById('end-sub').textContent = completed
    ? T('tip_line', [shift.onTime]) : T('miss_fail');
  var rk = rankOf(S.rating, S.deliveries);
  document.getElementById('end-best').innerHTML =
    (isBest ? '<b>' + T('new_best') + '</b><br>' : '') +
    T('best_shift') + ': <b>' + S.best + ' كوينز</b> · ' + T('your_rank') + ': <b>' + rk + '</b>';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('controls').style.display = 'none';
  document.getElementById('minimap').style.display = 'none';
  hideSheet();
  showScreen('screen-end');
  renderTitle();
}
function rankOf(rate, n){
  if (n >= 40 && rate >= 4.8) return T('rank_legend');
  if (n >= 20 && rate >= 4.6) return T('rank_pro');
  if (n >= 8) return T('rank_worker');
  return T('rank_rookie');
}

/* ============================================================
   الأماكن: كل مكان له شكل ودور
   ============================================================ */
var PTYPES = [
  { id:'rest',   col:'#ff6b2c', name:'مطعم',       role:'طلب عادي',    tMul:1.0,  pMul:1.0,  items:0 },
  { id:'market', col:'#31d18b', name:'سوبرماركت',  role:'طلب كبير',    tMul:1.15, pMul:1.2,  items:1 },
  { id:'pharm',  col:'#4fd1ff', name:'صيدلية',     role:'مستعجل',      tMul:0.78, pMul:1.25, items:0 },
  { id:'bakery', col:'#ffb020', name:'مخبز',       role:'وقت مريح',    tMul:1.3,  pMul:0.85, items:0 },
  { id:'tower',  col:'#a78bfa', name:'برج',        role:'أوردر مكتبي', tMul:1.0,  pMul:1.15, items:0 },
  { id:'fuel',   col:'#ffd34d', name:'محطة بنزين', role:'طلب طارئ',    tMul:0.9,  pMul:1.1,  items:0 }
];
var PLACES = [];
var MY_REST = null;
var HOME = null;
function buildHome(){
  /* عنوان العميل — نقطة ثابتة على رصيف بلوك بعيد شوية عن المطعم */
  HOME = { x: P * 1.5, z: P * 2.5 - B/2 + 1.8, name: 'بيت', addr: 'بيت — شارع النيل ١٢ · السويس' };
}
function buildMyRest(){
  var bx = P * 0.5, bz = P * 0.5;   /* البلوك اللي جنب أول تقاطع */
  MY_REST = { x: bx, z: bz - B/2 + 1.0, name: 'مطعمك — أبو النور', type: { id:'mine', col:'#ffb020', name:'مطعمك' } };
}
var nameCounter = {};
function pickPlaceName(id){
  if (nameCounter[id] === undefined) nameCounter[id] = 0;
  var n = {
    rest: ['الفانوس الأزرق','السنبلة','المرجان','النورس','الرصيف'],
    market: ['النجمة الخضراء','الواحة الصغيرة','سلة البيت'],
    pharm: ['القمر','العافية','البلسم'],
    bakery: ['السنبلة الذهبية','الفرن الدافئ','الصباح'],
    tower: ['المرجان بلازا','برج النورس','المنارة'],
    fuel: ['الوفرة','الطريق','المسافر']
  }[id] || ['المركز'];
  var nm = n[nameCounter[id] % n.length];
  nameCounter[id]++;
  return nm;
}
function buildPlaces(){
  PLACES.length = 0;
  var i, b, r, t, s, n, side, pt, sides = ['n','s','e','w'];
  for (i = 0; i < blocks.length; i++){
    b = blocks[i]; r = rnd(i * 71 + 3);
    n = 1 + (r() > 0.5 ? 1 : 0);
    for (s = 0; s < n; s++){
      side = sides[Math.floor(r() * 4)];
      if (side === 'n') pt = { x: b.x + (r()*2-1) * (B*0.3), z: b.z + B/2 - 1.8 };
      else if (side === 's') pt = { x: b.x + (r()*2-1) * (B*0.3), z: b.z - B/2 + 1.8 };
      else if (side === 'e') pt = { x: b.x + B/2 - 1.8, z: b.z + (r()*2-1) * (B*0.3) };
      else pt = { x: b.x - B/2 + 1.8, z: b.z + (r()*2-1) * (B*0.3) };
      t = PTYPES[Math.floor(r() * PTYPES.length)];
      var pn = pickPlaceName(t.id);
      if (pn.indexOf(t.name + ' ') === 0) pn = pn.slice(t.name.length + 1);
      PLACES.push({ x: pt.x, z: pt.z, type: t, name: t.name + ' ' + pn });
    }
  }
}

/* ============================================================
   المؤثرات
   ============================================================ */
var audioOn = true, actx = null;
function ac(){
  if (!audioOn) return null;
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch(e){ return null; }
}
function tone(freq, dur, type, gain, delay){
  var a = ac(); if (!a) return;
  var o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.value = freq;
  var t0 = a.currentTime + (delay || 0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain || 0.16, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function sfx(kind){
  if (!audioOn) return;
  if (kind === 'win'){ tone(660, .12, 'triangle', .18, 0); tone(880, .14, 'triangle', .16, .09); tone(1180, .18, 'triangle', .14, .18); }
  else if (kind === 'ok' || kind === 'pickup'){ tone(520, .09, 'square', .10, 0); tone(700, .1, 'square', .09, .07); }
  else if (kind === 'offer'){ tone(880, .07, 'sine', .10, 0); tone(1040, .09, 'sine', .09, .07); }
  else if (kind === 'late'){ tone(300, .18, 'sawtooth', .10, 0); }
  else if (kind === 'fail'){ tone(220, .28, 'sawtooth', .12, 0); tone(160, .3, 'sawtooth', .1, .1); }
  else if (kind === 'buy'){ tone(700, .09, 'triangle', .14, 0); tone(1050, .12, 'triangle', .12, .08); }
}
var bannerEl = document.getElementById('bigbanner');
var bannerBusy = 0, bannerQueue = [];
function banner(main, sub, col, force){
  var now = Date.now();
  if (force){ bannerQueue.length = 0; bannerBusy = 0; }
  if (now < bannerBusy){
    if (bannerQueue.length < 3) bannerQueue.push([main, sub, col]);
    return;
  }
  bannerBusy = now + 1600;
  bannerEl.innerHTML = main + (sub ? '<small>' + sub + '</small>' : '');
  bannerEl.style.color = col || '#fff';
  bannerEl.className = '';
  void bannerEl.offsetWidth;
  bannerEl.className = 'show';
  setTimeout(function(){
    if (bannerQueue.length){
      var b = bannerQueue.shift();
      bannerBusy = 0;
      banner(b[0], b[1], b[2]);
    }
  }, 1700);
}
var toastEl = document.getElementById('toast'), toastTimer = null;
function toast(msg){
  toastEl.textContent = msg;
  toastEl.className = 'on';
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.className = ''; }, 2200);
}
var fxEl = document.getElementById('fx');
function coinBurst(amount){
  var i, el;
  for (i = 0; i < 9; i++){
    el = document.createElement('div');
    el.className = 'coin';
    el.textContent = (i === 0 ? '+' + amount + ' كوينز' : '◆');
    el.style.left = (46 + Math.random() * 8) + '%';
    el.style.top = (52 + Math.random() * 6) + '%';
    el.style.transform = 'translate(-50%,0) scale(1)';
    el.style.transition = 'transform 1s ease-out, opacity 1s ease-out';
    fxEl.appendChild(el);
    (function(e, dx){
      setTimeout(function(){
        e.style.transform = 'translate(' + dx + 'px,-170px) scale(.7)';
        e.style.opacity = '0';
      }, 30);
      setTimeout(function(){ if (e.parentNode) e.parentNode.removeChild(e); }, 1250);
    })(el, (Math.random() * 2 - 1) * 90);
  }
}

/* ============================================================
   واجهة: شاشات وبطاقات
   ============================================================ */
function showScreen(id){
  var scr = document.querySelectorAll('.screen');
  for (var i = 0; i < scr.length; i++) scr[i].className = scr[i].getAttribute('data-base') || 'screen';
  if (id){
    var t = document.getElementById(id);
    t.className = (t.getAttribute('data-base') || 'screen') + ' on';
  }
  var lw = document.getElementById('langwrap');
  if (lw) lw.style.display = (id && id !== 'screen-lock') ? 'flex' : 'none';
  var hud = document.getElementById('hud');
  if (hud && id) hud.style.display = 'none';
  document.body.className = id ? 'screenup' : '';
}
var sheetEl = document.getElementById('sheet');
function showOffer(){
  if (!offer) return;
  document.getElementById('sheet-title').textContent = T('order_new') + ' · ' + offer.rest.name;
  document.getElementById('sheet-money').textContent = offer.pay + ' ' + T('cash');
  document.getElementById('sheet-from').textContent = offer.rest.name;
  document.getElementById('sheet-to').textContent = offer.cust.name + ' · ' + offer.cust.type.role;
  document.getElementById('sheet-dist').textContent = offer.dist + ' ' + T('km');
  document.getElementById('sheet-limit').textContent = offer.limit + ' ' + T('sec');
  document.getElementById('sheet-items').textContent = offer.dish + ' · ' + offer.items + ' ×';
  document.getElementById('sheet-game').textContent = 'دي محاكاة داخل لعبة — مفيش أكل بيتعمل ومفيش حد مستني الطلب ده فعلاً.';
  var nb = document.getElementById('btn-nego');
  if (nb) nb.style.display = offer.nego ? 'block' : 'none';
  var ab = document.getElementById('btn-accept');
  if (ab) ab.textContent = offer.nego ? 'اقبل السعر' : T('accept');
  sheetEl.style.display = 'block';
  setTimeout(function(){ sheetEl.className = 'up'; }, 10);
}
function hideSheet(){
  sheetEl.className = '';
  setTimeout(function(){ if (!sheetEl.className) sheetEl.style.display = 'none'; }, 300);
}
function updateHud(){
  document.getElementById('hud-cash').textContent = S.cash;
  var tag = document.getElementById('income-tag');
  if (tag){
    var inc = incomePerMin();
    if (inc > 0){ tag.style.display = 'block'; tag.textContent = '+' + inc + ' كوينز/د من الأصول'; }
    else tag.style.display = 'none';
  }
  document.getElementById('hud-rate').textContent = S.rating.toFixed(1);
  document.getElementById('hud-lvl').textContent = S.lvl;
  var enH = (window.curLang && window.curLang() === 'en');
  document.getElementById('hud-ord').textContent = enH
    ? (shift.orders + ' of ' + SHIFT_ORDERS + ' · stock ' + (S.stock||0))
    : (shift.orders + ' من ' + SHIFT_ORDERS + ' · مخزون ' + (S.stock||0));
  var tb = document.getElementById('timerbox');
  if (order && order.phase === 'toCust'){
    tb.style.display = 'flex';
    var f = Math.max(0, Math.min(1, order.timeLeft / order.limit));
    var fill = document.getElementById('timerfill');
    fill.style.width = (f * 100) + '%';
    fill.style.background = order.timeLeft < 0 ? '#ff4d5e' : (f < 0.3 ? '#ffb020' : '#31d18b');
    document.getElementById('timertext').textContent = Math.max(0, Math.ceil(order.timeLeft)) + ' ' + T('sec');
    document.getElementById('timertext').style.color = order.timeLeft < 0 ? '#ff4d5e' : '#fff';
  } else tb.style.display = 'none';
}
function renderMissions(){
  var box = document.getElementById('mis-list');
  if (!box) return;
  var html = '', i, m, p, done, c = 0;
  for (i = 0; i < MIS_DEF.length; i++){
    m = MIS_DEF[i];
    p = Math.min(m.goal, misProgress(m.id));
    done = !!S.misDone[m.id];
    if (done) c++;
    html += '<div class="mis' + (done ? ' done' : '') + '">' +
      '<span class="em">' + m.em + '</span>' +
      '<span class="tt">' + T(m.txt) + '<div class="bar"><i style="width:' + Math.round(p / m.goal * 100) + '%"></i></div></span>' +
      '<span class="rw">' + (done ? '✔ ' + m.reward : p + '/' + m.goal) + '</span></div>';
  }
  box.innerHTML = html;
  /* البطاقة بتتحرك مع كل توصيلة — بتعرض تقدم أول مهمة لسه مخلصتش */
  var st = document.getElementById('mis-state');
  if (st){
    var open = null;
    for (i = 0; i < MIS_DEF.length; i++){ if (!S.misDone[MIS_DEF[i].id]){ open = MIS_DEF[i]; break; } }
    st.textContent = open ? Math.min(open.goal, misProgress(open.id)) + '/' + open.goal : '3/3';
  }
}
function renderShop(){
  var box = document.getElementById('shop-list');
  if (!box) return;
  var rows = [], i;
  var spdCost = SPEED_COST[Math.min(S.speedLvl + 1, 3)];
  var spdMax = S.speedLvl >= 3;
  var bagCost = BAG_COST[Math.min(S.bagLvl + 1, 2)];
  var bagMax = S.bagLvl >= 2;
  rows.push({ em:'س', t:T('stronger_engine'), sub:T('speed_line', [Math.round(maxSpd() * 3.6), (S.speedLvl + 1)]),
    off: spdMax || S.cash < spdCost, label: spdMax ? T('maxed') : T('upgrade_line', [spdCost]), id:'speed' });
  rows.push({ em:'ش', t:T('bigger_bag'), sub:T(bagCap() === 1 ? 'bag_line_1' : 'bag_line', [bagCap(), (S.bagLvl + 1)]),
    off: bagMax || S.cash < bagCost, label: bagMax ? T('maxed') : T('upgrade_line', [bagCost]), id:'bag' });
  var kitCost = KITCHEN_COST[Math.min(S.kitchenLvl + 1, 2)];
  var kitMax = S.kitchenLvl >= 2;
  rows.push({ em:'ط', t:T('bigger_kitchen'), sub:T('kitchen_line', [(S.kitchenLvl * 15), (S.kitchenLvl + 1)]),
    off: kitMax || S.cash < kitCost, label: kitMax ? T('maxed') : T('upgrade_line', [kitCost]), id:'kitchen' });
  rows.push({ em:'م', t:T('harbour'), sub: S.lvl >= 3 ? T('area_open') : T('area_locked'),
    off: S.lvl < 3, label: S.lvl >= 3 ? T('open_btn') : T('level3'), id:'area' });
  var html = '<div class="sect">مركبتك</div>';
  var MYV = [
    { id:'bike', name:'عجلة',     cost:0,   sub:'خفيفة · 16 كم/س' },
    { id:'moto', name:'موتوسيكل', cost:140, sub:'متوازن · 23 كم/س' },
    { id:'car',  name:'عربية',    cost:380, sub:'أسرع قدام · 30 كم/س' }
  ];
  var curV = myVehId(), k, vv, isCur, canBuy;
  for (k = 0; k < MYV.length; k++){
    vv = MYV[k];
    isCur = (vv.id === curV);
    canBuy = !isCur && S.cash >= vv.cost;
    html += '<div class="up"><span class="em">' + (vv.id === 'car' ? 'ع' : (vv.id === 'moto' ? 'م' : 'د')) + '</span>' +
      '<span class="tt"><b>' + vv.name + '<span class="own">' + (isCur ? ' مركبتك' : '') + '</span></b><i>' + vv.sub + '</i></span>' +
      '<button class="buy' + (isCur || !canBuy ? ' off' : '') + '" data-veh="' + vv.id + '" type="button">' +
      (isCur ? 'الحالية' : (vv.cost === 0 ? 'بدّل' : vv.cost + ' كوينز')) + '</button></div>';
  }
  html += '<div class="sect">المطبخ — شراء وبيع</div>';
  html += '<div class="up"><span class="em">ص</span><span class="tt"><b>مكوّنات المطبخ <span class="own">' + (S.stock||0) + ((S.stock||0) === 1 ? ' وحدة' : ' وحدات') + '</span></b>' +
    '<i>كل أوردر بياكل وحدة — الشراء 3 كوينز والبيع في الأوردر بيغطيه</i></span>' +
    '<button class="buy' + (S.cash < 30 ? ' off' : '') + '" data-stock="1" type="button">10 وحدات · 30 كوينز</button></div>';
  html += '<div class="sect">الأصول — دخل بيشتغل لوحده</div>';
  html += '<div class="income">دخل الأصول الحالي: <b>' + incomePerMin() + ' كوينز/د</b> · السقف ' + Math.round(PASSIVE_CAP * 100) + '% من دخل شغلك اليدوي</div>';
  var j, a2, owned, rate;
  for (j = 0; j < ASSETS.length; j++){
    a2 = ASSETS[j]; owned = S.assets[a2.id] || 0;
    rate = Math.round(a2.share * S.avgManual * 10) / 10;
    html += '<div class="up"><span class="em">' + a2.em + '</span><span class="tt"><b>' + a2.name +
      ' <span class="own">' + owned + '/' + a2.max + '</span></b><i>+' + rate + ' كوينز/د للوحدة</i></span>' +
      '<button class="buy' + ((owned >= a2.max || S.cash < a2.price) ? ' off' : '') +
      '" data-asset="' + a2.id + '" type="button">' + (owned >= a2.max ? 'أعلى عدد' : a2.price + ' كوينز') + '</button></div>';
  }
  html += '<div class="sect">ترقية المحرك — ' + myVeh().name + '</div>';
  for (i = 0; i < rows.length; i++){
    html += '<div class="up"><span class="em">' + rows[i].em + '</span><span class="tt"><b>' + rows[i].t +
      '</b><i>' + rows[i].sub + '</i></span><button class="buy' + (rows[i].off ? ' off' : '') +
      '" data-buy="' + rows[i].id + '" type="button">' + rows[i].label + '</button></div>';
  }
  box.innerHTML = html;
  var btns = box.querySelectorAll('[data-buy]');
  for (i = 0; i < btns.length; i++){
    btns[i].onclick = function(){ buy(this.getAttribute('data-buy')); };
  }
  var sbtn = box.querySelector('[data-stock]');
  if (sbtn) sbtn.onclick = function(){ buyStock(); };
  var vbtns = box.querySelectorAll('[data-veh]');
  for (var q = 0; q < vbtns.length; q++){
    vbtns[q].onclick = function(){ buyVehicle(this.getAttribute('data-veh')); };
  }
  var abtns = box.querySelectorAll('[data-asset]');
  for (i = 0; i < abtns.length; i++){
    abtns[i].onclick = function(){ buyAsset(this.getAttribute('data-asset')); };
  }
  var st = document.getElementById('shop-state');
  if (st) st.textContent = (S.speedLvl + S.bagLvl + S.kitchenLvl) + '/7';
}
function buy(id){
  if (id === 'speed'){
    if (S.speedLvl >= 3) return;
    var c = SPEED_COST[S.speedLvl + 1];
    if (S.cash < c){ toast(T('no_cash')); return; }
    S.cash -= c; S.speedLvl++;
    banner('موتوسيكل أسرع', 'السرعة بقت ' + Math.round(maxSpd() * 3.6) + ' كم/س', '#4fd1ff');
  } else if (id === 'kitchen'){
    if (S.kitchenLvl >= 2) return;
    var c3 = KITCHEN_COST[S.kitchenLvl + 1];
    if (S.cash < c3){ toast(T('no_cash')); return; }
    S.cash -= c3; S.kitchenLvl++;
    banner('مطبخ أكبر', 'أوردر أغلى +' + (S.kitchenLvl * 15) + '%', '#4fd1ff');
  } else if (id === 'bag'){
    if (S.bagLvl >= 2) return;
    var c2 = BAG_COST[S.bagLvl + 1];
    if (S.cash < c2){ toast(T('no_cash')); return; }
    S.cash -= c2; S.bagLvl++;
    banner('شنطة أكبر', 'بتشيل ' + bagCap() + ' طلب', '#4fd1ff');
  } else return;
  sfx('buy'); save(); renderShop(); updateHud(); renderTitle();
}
function renderTitle(){
  var bl = document.getElementById('best-line');
  if (!bl) return;
  var who = '';
  if (S.player && S.player.name){
    var vn = myVeh().name, pl = S.player.plate ? ' · ' + S.player.plate : '';
    who = '<b>' + S.player.name + '</b> · ' + vn + pl + '<br>';
  }
  bl.innerHTML = who + T('best_shift') + ': <b>' + (S.best || 0) + ' كوينز</b><br>' +
    T('your_rank') + ': <b>' + rankOf(S.rating, S.deliveries) + '</b> · ' + T('rating') + ' <b>' + S.rating.toFixed(1) + '</b>';
  var lk1 = document.getElementById('lock1'), lk2 = document.getElementById('lock2'), lk3 = document.getElementById('lock3');
  if (lk1) lk1.textContent = 'متوقف';
  if (lk2) lk2.textContent = 'مستوى 4 — انت ' + S.lvl;
  if (lk3) lk3.textContent = 'مستوى 6 — انت ' + S.lvl;
  var ds = document.getElementById('daily-state');
  if (ds) ds.textContent = (S.bonusDate === todayKey()) ? T('daily_wait') : T('daily_ready');
  renderMissions(); renderShop();
}
function claimDaily(){
  if (S.bonusDate === todayKey()){ toast(T('daily_done')); return; }
  S.bonusDate = todayKey();
  S.cash += 60;
  save();
  var dsNow = document.getElementById('daily-state');
  if (dsNow) dsNow.textContent = T('daily_wait');
  banner('مكافأة اليوم +60', 'ترجع بكرة لمكافأة تانية', '#ffd34d');
  coinBurst(60); sfx('win');
  renderTitle(); updateHud();
}

/* ============================================================
   الإدخال
   ============================================================ */
var keys = { left:false, right:false, gas:false, brake:false };
function bindHold(el, on, off){
  if (!el) return;
  el.addEventListener('pointerdown', function(e){ e.preventDefault(); on(); });
  el.addEventListener('pointerup', function(e){ e.preventDefault(); off(); });
  el.addEventListener('pointercancel', function(){ off(); });
  el.addEventListener('pointerleave', function(){ off(); });
}
bindHold(document.getElementById('btn-left'), function(){ keys.left = true; }, function(){ keys.left = false; });
bindHold(document.getElementById('btn-right'), function(){ keys.right = true; }, function(){ keys.right = false; });
bindHold(document.getElementById('btn-gas'), function(){ keys.gas = true; }, function(){ keys.gas = false; });
bindHold(document.getElementById('btn-brake'), function(){ keys.brake = true; }, function(){ keys.brake = false; });

var actBtn = document.createElement('button');
actBtn.className = 'cbtn act';
actBtn.type = 'button';
actBtn.style.display = 'none';
document.getElementById('controls').appendChild(actBtn);
actBtn.onclick = function(){
  if (!order) return;
  if (order.phase === 'toRest') tryPickup();
  else if (order.phase === 'toCust') finishDelivery();
};

document.getElementById('btn-mode-delivery').onclick = function(){ ac(); coEnter(); };
document.getElementById('btn-mode-customer').onclick = function(){ ac(); cmEnter(); };
document.getElementById('btn-mode-biz').onclick = function(){ ac(); bizEnter(); };
document.getElementById('btn-daily').onclick = function(){ ac(); claimDaily(); };
document.getElementById('btn-missions').onclick = function(){ renderMissions(); showScreen('screen-missions'); };
document.getElementById('btn-shop').onclick = function(){ renderShop(); showScreen('screen-shop'); };
document.getElementById('btn-mis-back').onclick = function(){ showScreen('screen-title'); };
document.getElementById('btn-shop-back').onclick = function(){ showScreen('screen-title'); };
document.getElementById('btn-accept').onclick = function(){ ac(); acceptOffer(); };
document.getElementById('btn-decline').onclick = function(){ declineOffer(); };
document.getElementById('btn-nego').onclick = function(){ negotiate(); };
document.getElementById('btn-again').onclick = function(){ startShift(); };
document.getElementById('btn-home').onclick = function(){ renderTitle(); showScreen('screen-title'); };
document.getElementById('btn-lang').onclick = function(){ setLang(curLang() === 'en' ? 'ar' : 'en'); };
document.getElementById('btn-sound').onclick = function(){
  audioOn = !audioOn;
  this.textContent = audioOn ? '🔊' : '🔇';
  toast(audioOn ? T('sound_on') : T('sound_off'));
};
window.addEventListener('keydown', function(e){
  if (e.key === 'ArrowLeft') keys.left = true;
  if (e.key === 'ArrowRight') keys.right = true;
  if (e.key === 'ArrowUp') keys.gas = true;
  if (e.key === 'ArrowDown') keys.brake = true;
  if (e.key === ' ' && order){
    if (order.phase === 'toRest') tryPickup(); else finishDelivery();
  }
});
window.addEventListener('keyup', function(e){
  if (e.key === 'ArrowLeft') keys.left = false;
  if (e.key === 'ArrowRight') keys.right = false;
  if (e.key === 'ArrowUp') keys.gas = false;
  if (e.key === 'ArrowDown') keys.brake = false;
});

/* ============================================================
   إعادة تعريف الرسم ليشمل المدينة والعناصر المتحركة
   ============================================================ */
function collect(){
  VIEW.length = 0;
  var pass, list, i, i2, p, f;
  for (pass = 0; pass < 2; pass++){
    list = pass === 0 ? faces : dynFaces;
    for (i = 0; i < list.length; i++){
      f = list[i];
      var dx = f.cx - cam.x, dz = f.cz - cam.z;
      if (dx*dx + dz*dz > 135*135) continue;
      var pts = f.pts, buf = [], allBehind = true;
      for (i2 = 0; i2 < pts.length; i2++){
        p = pts[i2];
        var vis = toCam(p.x, p.y, p.z);
        buf.push({ x: PX, y: p.y, z: PZ });
        if (vis) allBehind = false;
      }
      if (allBehind) continue;
      var clipped = clipNear(buf);
      if (clipped.length < 3) continue;
      var proj = [], minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, sumz = 0, sxx, syy;
      for (i2 = 0; i2 < clipped.length; i2++){
        p = clipped[i2];
        sxx = W * 0.5 + FOCAL * p.x / p.z;
        syy = HOR + FOCAL * (-(p.y - cam.y)) / p.z;
        proj.push({ x: sxx, y: syy });
        if (sxx < minX) minX = sxx; if (sxx > maxX) maxX = sxx;
        if (syy < minY) minY = syy; if (syy > maxY) maxY = syy;
        sumz += p.z;
      }
      if (maxX < -50 || minX > W + 50 || maxY < -80 || minY > H + 80) continue;
      VIEW.push({ p: proj, col: (window.MO_KINDCOL && window.MO_KINDCOL[f.kind]) || f.col, d: sumz / clipped.length, gk: (GKIND[f.kind] || 9) });
    }
  }
  collectSprites();
  VIEW.sort(function(a, b){
    if (a.gk !== b.gk) return a.gk - b.gk;
    return b.d - a.d;
  });
}

function paint(){
  var t = THEMES[CITY] || THEMES.cairo;
  var g = ctx.createLinearGradient(0, 0, 0, HOR + 60);
  g.addColorStop(0, t.sky[0]);
  g.addColorStop(0.6, t.sky[1]);
  g.addColorStop(1, t.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HOR + 62);
  /* شمس */
  ctx.fillStyle = t.sun;
  ctx.beginPath(); ctx.arc(W * 0.76, HOR - 96, 30, 0, 6.284); ctx.fill();
  var hg = ctx.createRadialGradient(W * 0.76, HOR - 96, 24, W * 0.76, HOR - 96, 84);
  hg.addColorStop(0, 'rgba(255,242,205,.55)');
  hg.addColorStop(0.45, 'rgba(255,236,192,.17)');
  hg.addColorStop(1, 'rgba(255,236,192,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(W * 0.76, HOR - 96, 84, 0, 6.284); ctx.fill();
  /* سحاب */
  ctx.fillStyle = 'rgba(255,255,255,.42)';
  cloud(W * 0.18, HOR - 128, 46);
  cloud(W * 0.52, HOR - 152, 34);
  cloud(W * 0.86, HOR - 118, 40);
  /* خط سماء بعيد */
  var sk = rnd(77), bx0 = -20;
  while (bx0 < W + 20){
    var bw = 22 + sk() * 46, bh = 14 + sk() * 54;
    ctx.fillStyle = 'rgba(120,140,150,.30)';
    ctx.fillRect(bx0, HOR + 58 - bh, bw, bh);
    ctx.fillStyle = 'rgba(120,140,150,.16)';
    ctx.fillRect(bx0, HOR + 58 - bh - 3, bw * 0.6, 3);
    bx0 += bw + 6 + sk() * 10;
  }
  /* أرضية بعيدة */
  ctx.fillStyle = t.far; ctx.fillRect(0, HOR + 58, W, H - HOR - 58);

  var i, j, f;
  for (i = 0; i < VIEW.length; i++){
    f = VIEW[i];
    if (f.spr){ f.spr(f.sx, f.sy, f.sc); continue; }
    ctx.beginPath();
    ctx.moveTo(f.p[0].x, f.p[0].y);
    for (j = 1; j < f.p.length; j++) ctx.lineTo(f.p[j].x, f.p[j].y);
    ctx.closePath();
    ctx.fillStyle = f.col;
    ctx.fill();
  }
  /* ضباب خفيف عند الأفق */
  var hz = ctx.createLinearGradient(0, HOR - 40, 0, HOR + 70);
  hz.addColorStop(0, 'rgba(255,255,255,0)');
  hz.addColorStop(0.55, 'rgba(255,255,255,.13)');
  hz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, HOR - 40, W, 110);
}
function cloud(x, y, r){
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, 6.284);
  ctx.arc(x + r * 0.5, y - r * 0.22, r * 0.46, 0, 6.284);
  ctx.arc(x - r * 0.5, y + r * 0.08, r * 0.42, 0, 6.284);
  ctx.fill();
}

/* ============================================================
   الأماكن على الخريطة
   ============================================================ */
function drawPlace(x, y, sc, place){
  if (sc < 0.55) return;
  /* أي لافتة أو محل يفضل جوه حدود الشاشة — بنزح المكان كله لو قرب من الحافة */
  var halfW = Math.max(34, 4.2 * sc);
  var nx = Math.max(halfW + 6, Math.min(W - halfW - 6, x));
  var shifted = (nx !== x);
  if (shifted){ ctx.save(); ctx.translate(nx - x, 0); x = nx; }
  var t = place.type;
  var w = 7.2 * sc, h = 4.0 * sc;
  ctx.fillStyle = 'rgba(0,0,0,.20)';
  ctx.beginPath(); ctx.ellipse(x, y + 0.1*sc, w * 0.55, 0.5*sc, 0, 0, 6.284); ctx.fill();
  ctx.fillStyle = '#efe8da';
  ctx.fillRect(x - w/2, y - h, w, h);
  ctx.fillStyle = '#31465c';
  ctx.fillRect(x - w*0.36, y - h*0.72, w*0.28, h*0.46);
  ctx.fillRect(x + w*0.08, y - h*0.72, w*0.28, h*0.46);
  ctx.fillStyle = '#7a6a55';
  ctx.fillRect(x + w*0.30, y - h*0.55, w*0.13, h*0.55);
  ctx.fillStyle = t.col;
  ctx.fillRect(x - w/2 - 0.35*sc, y - h - 0.75*sc, w + 0.7*sc, 0.8*sc);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  var st = 1.1 * sc, sx0 = x - w/2;
  while (sx0 < x + w/2){ ctx.fillRect(sx0, y - h - 0.75*sc, st*0.45, 0.8*sc); sx0 += st; }
  if (sc > 5){
    var fs = Math.max(8, Math.min(13, Math.round(0.5 * sc))), tw, guard = 0;
    var nm = (window.LT ? window.LT(place.name) : place.name);
    ctx.font = '700 ' + fs + 'px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
    tw = ctx.measureText(nm).width + 1.1*sc;
    while (tw > W - 18 && fs > 8 && guard++ < 30){
      fs--; ctx.font = '700 ' + fs + 'px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
      tw = ctx.measureText(nm).width + 1.1*sc;
    }
    var lx = Math.max(tw/2 + 6, Math.min(W - tw/2 - 6, x));
    var ly = y - h - 1.35*sc;
    ctx.fillStyle = 'rgba(8,12,17,.72)';
    ctx.fillRect(lx - tw/2, ly - 1.35*sc, tw, 1.6*sc);
    ctx.fillStyle = '#eaf3fa';
    ctx.textAlign = 'center';
    ctx.fillText(nm, lx, ly - 0.25*sc);
  }
  if (shifted) ctx.restore();
}

function buildSprites(){
  SPRITES.length = 0;
  var i, t;
  if (MY_REST){
    (function(p){
      addSprite(p.x, 0, p.z, function(x, y, sc){
        drawPlace(x, y, sc * 1.25, p);
      });
    })(MY_REST);
  }
  for (i = 0; i < trees.length; i++){
    (function(tr){
      addSprite(tr.x, 0, tr.z, function(x, y, sc){ drawPalm(x, y, sc, tr.h); });
    })(trees[i]);
  }
  for (i = 0; i < PLACES.length; i++){
    (function(p){
      addSprite(p.x, 0, p.z, function(x, y, sc){ drawPlace(x, y, sc, p); });
    })(PLACES[i]);
  }
}

/* ============================================================
   الحركة والقواعد
   ============================================================ */
function angDiff(a, b){
  var d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function isOnRoad(x, z){
  for (var k = -SK; k <= SK; k++){
    if (Math.abs(x - k * P) <= RW/2 + 1.5) return true;
    if (Math.abs(z - k * P) <= RW/2 + 1.5) return true;
  }
  return false;
}
var hitCount = 0;
function blockedAt(x, z){
  var i, b;
  for (i = 0; i < buildings.length; i++){
    b = buildings[i];
    if (Math.abs(x - b.x) < b.w/2 + 1.1 && Math.abs(z - b.z) < b.d/2 + 1.1) return true;
  }
  return false;
}
function collideBuildings(){
  var i, b, dx, dz, px, pz;
  for (i = 0; i < buildings.length; i++){
    b = buildings[i];
    dx = bike.x - b.x; dz = bike.z - b.z;
    var ex = b.w/2 + 1.1, ez = b.d/2 + 1.1;
    if (Math.abs(dx) < ex && Math.abs(dz) < ez){
      px = ex - Math.abs(dx); pz = ez - Math.abs(dz);
      if (px < pz) bike.x = b.x + (dx < 0 ? -ex : ex);
      else bike.z = b.z + (dz < 0 ? -ez : ez);
      bike.spd *= 0.3; bike.shake = 0.6; hitCount++;
    }
  }
}


/* ============================================================
   العقبات: مطبات + شوارع مقفولة + زحمة تزيد مع كل طلب
   ============================================================ */
var OBS = { potholes: [], closed: [] };

function buildObstacles(){
  OBS.potholes.length = 0;
  OBS.closed.length = 0;
  var d = S.deliveries || 0;
  var np = Math.min(18, 3 + Math.floor(d / 2));
  var i, gx, gz, p;
  for (i = 0; i < np; i++){
    p = randomStreetSpot(18);
    OBS.potholes.push({ x: p.x, z: p.z, r: 2.6, last: 0 });
  }
  var nc = Math.min(5, Math.floor(d / 4));
  for (i = 0; i < nc; i++){
    var axis = Math.random() > 0.5 ? 'x' : 'z';
    var line = Math.round(rand(-2, 2)) * P;
    var from = rand(-HALF * 0.7, HALF * 0.1), to = from + rand(26, 46);
    OBS.closed.push({ axis: axis, line: line, from: from, to: to });
  }
  drawObstacles();
}

function drawObstacles(){
  var i;
  for (i = 0; i < OBS.potholes.length; i++){
    (function(p){
      addSprite(p.x, 0, p.z, function(x, y, sc){
        ctx.fillStyle = 'rgba(12,14,16,.82)';
        ctx.beginPath(); ctx.ellipse(x, y, Math.max(6, 2.6 * sc * 0.05 + 8), Math.max(3, 2.2 * sc * 0.05 + 4), 0, 0, 6.284); ctx.fill();
        ctx.fillStyle = 'rgba(70,70,70,.7)';
        ctx.beginPath(); ctx.ellipse(x, y, 5, 2.4, 0, 0, 6.284); ctx.fill();
      });
    })(OBS.potholes[i]);
  }
  for (i = 0; i < OBS.closed.length; i++){
    (function(c){
      var n = 3;
      for (var k = 0; k < n; k++){
        var t = c.from + (c.to - c.from) * (k / (n - 1));
        var bx2 = c.axis === 'x' ? t : c.line;
        var bz2 = c.axis === 'x' ? c.line : t;
        addSprite(bx2, 0, bz2, function(x, y, sc){
          var w = Math.max(10, 1.6 * sc * 0.06 + 14), h = Math.max(10, 1.2 * sc * 0.06 + 14);
          ctx.fillStyle = '#e04a3a';
          ctx.fillRect(x - w/2, y - h, w, h);
          ctx.fillStyle = '#fff';
          for (var q = 0; q < 3; q++) ctx.fillRect(x - w/2 + 2, y - h + 3 + q * (h/3), w - 4, h/7);
        });
      }
    })(OBS.closed[i]);
  }
}

function inClosed(x, z){
  for (var i = 0; i < OBS.closed.length; i++){
    var c = OBS.closed[i];
    var across = c.axis === 'x' ? Math.abs(z - c.line) : Math.abs(x - c.line);
    var along = c.axis === 'x' ? x : z;
    if (across < RW/2 && along > c.from && along < c.to) return true;
  }
  return false;
}

function bumpCheck(now){
  var V = myVeh();
  for (var i = 0; i < OBS.potholes.length; i++){
    var p = OBS.potholes[i];
    var dx = bike.x - p.x, dz = bike.z - p.z;
    if (dx*dx + dz*dz < p.r * p.r && now - p.last > 1100){
      p.last = now;
      bike.spd *= V.bump;
      bike.shake = 0.7;
      sfx('fail');
    }
  }
}

var hudTick = 0;
function update(dt){
  var steer = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
  var road = isOnRoad(bike.x, bike.z);
  var cap = road ? maxSpd() : Math.min(maxSpd() * 0.45, 9);
  var V = myVeh();
  if (keys.gas) bike.spd += (bike.spd < cap ? 16 * V.accel : -12) * dt;
  else if (keys.brake) bike.spd -= 36 * dt;
  else bike.spd -= 6 * dt;
  if (bike.spd < 0) bike.spd = 0;
  if (bike.spd > cap) bike.spd -= 14 * dt;
  if (bike.spd > cap + 0.4) bike.spd = cap + 0.4;

  var turnRate = 2.7 * V.turn * Math.min(1, bike.spd / 7);
  bike.h += steer * turnRate * dt;
  bike.lean += (steer * 0.9 - bike.lean) * Math.min(1, dt * 8);
  bike.bob += dt * (3 + bike.spd * 0.55);
  if (bike.shake > 0) bike.shake = Math.max(0, bike.shake - dt * 2.4);

  var nx = bike.x + Math.sin(bike.h) * bike.spd * dt;
  var nz = bike.z + Math.cos(bike.h) * bike.spd * dt;
  if (blockedAt(nx, nz) || inClosed(nx, nz)){
    bike.spd *= 0.35; bike.shake = 0.6;
  } else {
    bike.x = nx; bike.z = nz;
  }
  bumpCheck(Date.now());
  if (bike.x < -HALF + 4) bike.x = -HALF + 4;
  if (bike.x > HALF - 4) bike.x = HALF - 4;
  if (bike.z < -HALF + 4) bike.z = -HALF + 4;
  if (bike.z > HALF - 4) bike.z = HALF - 4;
  collideBuildings();

  var tx = bike.x - Math.sin(cam.h) * cam.back;
  var tz = bike.z - Math.cos(cam.h) * cam.back;
  var k = Math.min(1, dt * 8);
  cam.x += (tx - cam.x) * k;
  cam.z += (tz - cam.z) * k;
  cam.h += angDiff(bike.h, cam.h) * Math.min(1, dt * 5);

  stepCars(dt);

  /* الطلبات */
  if (offer){
    offer.t -= dt;
    if (offer.t <= 0) declineOffer();
  } else if (!order && !CM.on){
    nextOfferIn -= dt;
    if (nextOfferIn <= 0) makeOffer();
  }
  if (order && order.phase === 'toCust'){
    order.timeLeft -= dt;
    if (order.timeLeft < -12) expireOrder();
  }

  /* زر الحركة + التلميح */
  var dist = 0, near = false;
  if (target && order){
    dist = Math.sqrt(Math.pow(target.x - bike.x, 2) + Math.pow(target.z - bike.z, 2));
    near = dist < 9.5;
  }
  if (near){
    actBtn.style.display = 'block';
    actBtn.textContent = (order.phase === 'toRest') ? T('pickup') + ' ✓' : T('dropoff') + ' ✓';
  } else {
    actBtn.style.display = 'none';
  }
  var th = document.getElementById('turnhint');
  if (target && order && !near){
    var want = Math.atan2(target.x - bike.x, target.z - bike.z);
    var a = angDiff(want, bike.h);
    th.style.display = 'none';
    th.dir = 'ltr';
    if (Math.abs(a) < 0.32) th.textContent = '▲ ' + dist.toFixed(0) + (window.curLang && window.curLang()==='en' ? ' m' : ' م');
    else if (a > 0) th.textContent = '▶ ' + dist.toFixed(0) + (window.curLang && window.curLang()==='en' ? ' m' : ' م');
    else th.textContent = '◀ ' + dist.toFixed(0) + (window.curLang && window.curLang()==='en' ? ' m' : ' م');
    th.style.color = Math.abs(a) < 0.32 ? '#9fe6ff' : '#ffd34d';
  } else th.style.display = 'none';

  creditPassive(dt);
  hudTick += dt;
  if (hudTick > 0.12){ hudTick = 0; updateHud(); }
}

/* ============================================================
   الحلقة الرئيسية
   ============================================================ */
var lastTs = 0;
function tmHash(n){ var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }

function drawTrackMap(){
  var W2 = W, H2 = H, i, j, k;
  ctx.fillStyle = '#080e14';
  ctx.fillRect(0, 0, W2, H2);

  /* حدود المسار */
  var minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (i = 0; i < CM.path.length; i++){
    var p = CM.path[i];
    if (p.x < minx) minx = p.x; if (p.x > maxx) maxx = p.x;
    if (p.z < minz) minz = p.z; if (p.z > maxz) maxz = p.z;
  }
  var pad = 30;
  var spanx = Math.max(190, maxx - minx), spanz = Math.max(190, maxz - minz);
  var mapH = H2 * 0.58;
  var sc = Math.min((W2 - pad * 2) / spanx, (mapH - pad) / spanz);
  var cxw = (minx + maxx) / 2, czw = (minz + maxz) / 2;
  var ox = W2 / 2, oy = mapH * 0.52;
  function mx(x){ return ox + (x - cxw) * sc; }
  function mz(z){ return oy - (z - czw) * sc; }

  var half = B / 2, blkPx = B * sc, stPx = Math.max(5, RW * sc);

  /* أرضية المدينة */
  ctx.fillStyle = '#0c151d';
  ctx.fillRect(mx(-HALF), mz(HALF), (HALF * 2) * sc, (HALF * 2) * sc);

  /* ---------- المباني: أحجام وأشكال مختلفة ---------- */
  var BCOL = ['#1f2c3a', '#243342', '#1a2531', '#2a3b4c', '#22303c', '#2e3f50'];
  var PARK = { x: -1, z: -1 };
  for (i = 0; i < blocks.length; i++){
    var b = blocks[i];
    var bx0 = mx(b.x - half), bz0 = mz(b.z + half);
    if (bx0 > W2 || bz0 > H2 || bx0 + blkPx < 0 || bz0 + blkPx < 0) continue;
    var r0 = tmHash(i + 1), r1 = tmHash(i + 11), r2 = tmHash(i + 21);

    /* حديقة */
    if (r0 < 0.13){
      ctx.fillStyle = '#15301f';
      ctx.fillRect(bx0, bz0, blkPx, blkPx);
      ctx.fillStyle = '#1d4229';
      ctx.fillRect(bx0 + blkPx * 0.1, bz0 + blkPx * 0.12, blkPx * 0.8, blkPx * 0.76);
      for (k = 0; k < 4; k++){
        var tx = bx0 + blkPx * (0.24 + (k % 2) * 0.46), tz = bz0 + blkPx * (0.3 + Math.floor(k / 2) * 0.4);
        ctx.fillStyle = '#3a2a1a';
        ctx.fillRect(tx - 1, tz - 2, 2, Math.max(3, blkPx * 0.12));
        ctx.fillStyle = '#2f8a4e';
        for (j = 0; j < 5; j++){
          ctx.beginPath();
          var rr = Math.max(2.5, blkPx * 0.12);
          if (ctx.ellipse) ctx.ellipse(tx, tz - 3, rr, rr * 0.34, j * 0.7, 0, 6.284);
          else ctx.arc(tx, tz - 3, rr * 0.6, 0, 6.284);
          ctx.fill();
        }
      }
      if (PARK.x < 0){ PARK.x = bx0; PARK.z = bz0; }
      continue;
    }

    /* ساحة/أرض فاضية */
    if (r0 < 0.2){
      ctx.fillStyle = '#2b3742';
      ctx.fillRect(bx0, bz0, blkPx, blkPx);
      ctx.fillStyle = '#33424f';
      ctx.fillRect(bx0 + blkPx * 0.18, bz0 + blkPx * 0.2, blkPx * 0.64, blkPx * 0.6);
      continue;
    }

    /* ٢ أو ٣ مبانٍ بأحجام مختلفة */
    var parts = [];
    if (r1 < 0.4){
      parts.push([0.04, 0.05, 0.55, 0.9]);
      parts.push([0.63, 0.12, 0.33, 0.5]);
    } else if (r1 < 0.72){
      parts.push([0.05, 0.08, 0.4, 0.42]);
      parts.push([0.5, 0.05, 0.45, 0.62]);
      parts.push([0.1, 0.6, 0.5, 0.33]);
    } else {
      parts.push([0.06, 0.06, 0.88, 0.55]);
      parts.push([0.16, 0.68, 0.62, 0.26]);
    }
    for (k = 0; k < parts.length; k++){
      var pt = parts[k];
      var px0 = bx0 + pt[0] * blkPx, pz0 = bz0 + pt[1] * blkPx;
      var pw = pt[2] * blkPx, ph = pt[3] * blkPx;
      var ci = Math.floor(tmHash(i * 7 + k * 3 + 5) * BCOL.length);
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      ctx.fillRect(px0 + 2.5, pz0 + 2.5, pw, ph);
      ctx.fillStyle = BCOL[ci];
      ctx.fillRect(px0, pz0, pw, ph);
      /* سقف أفتح = ارتفاع */
      ctx.fillStyle = 'rgba(150,185,215,.16)';
      ctx.fillRect(px0, pz0, pw, Math.max(2, ph * 0.16));
      ctx.strokeStyle = 'rgba(120,155,185,.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px0 + 0.5, pz0 + 0.5, pw - 1, ph - 1);
      /* شبابيك مضيئة */
      if (pw > 22 && ph > 18){
        ctx.fillStyle = 'rgba(255,205,120,.20)';
        var wc = Math.max(2, Math.floor(pw / 13)), wr = Math.max(2, Math.floor(ph / 13));
        for (j = 0; j < wc; j++){
          for (k = k; k < 0; k++){}
          for (var w2 = 0; w2 < wr; w2++){
            if (tmHash(i * 31 + j * 7 + w2 * 13) < 0.45) continue;
            ctx.fillRect(px0 + 4 + j * (pw - 6) / wc, pz0 + ph * 0.24 + w2 * (ph * 0.66) / wr, Math.max(1.6, pw * 0.05), Math.max(1.6, ph * 0.05));
          }
        }
      }
    }
  }

  /* ---------- الشوارع فوق المباني: فاتحة وواضحة ---------- */
  ctx.strokeStyle = '#4a5f73';
  ctx.lineWidth = stPx;
  ctx.lineCap = 'butt';
  for (i = -SK; i <= SK; i++){
    ctx.beginPath(); ctx.moveTo(mx(-HALF), mz(i * P)); ctx.lineTo(mx(HALF), mz(i * P)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx(i * P), mz(-HALF)); ctx.lineTo(mx(i * P), mz(HALF)); ctx.stroke();
  }
  /* أرصفة */
  ctx.strokeStyle = 'rgba(160,190,215,.22)';
  ctx.lineWidth = Math.max(1, stPx * 0.10);
  for (i = -SK; i <= SK; i++){
    ctx.beginPath(); ctx.moveTo(mx(-HALF), mz(i * P) - stPx / 2); ctx.lineTo(mx(HALF), mz(i * P) - stPx / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx(-HALF), mz(i * P) + stPx / 2); ctx.lineTo(mx(HALF), mz(i * P) + stPx / 2); ctx.stroke();
  }
  /* خط منتصف */
  ctx.strokeStyle = 'rgba(235,245,255,.45)';
  ctx.lineWidth = Math.max(1, stPx * 0.10);
  ctx.setLineDash([7, 9]);
  for (i = -SK; i <= SK; i++){
    ctx.beginPath(); ctx.moveTo(mx(-HALF), mz(i * P)); ctx.lineTo(mx(HALF), mz(i * P)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(mx(i * P), mz(-HALF)); ctx.lineTo(mx(i * P), mz(HALF)); ctx.stroke();
  }
  ctx.setLineDash([]);

  /* ---------- أماكن المدينة على الخريطة ---------- */
  var shown = 0;
  for (i = 0; i < PLACES.length; i++){
    var pp = PLACES[i];
    var ppx = mx(pp.x), ppz = mz(pp.z);
    if (ppx < 8 || ppx > W2 - 8 || ppz < 8 || ppz > mapH - 8) continue;
    if (CM.store && Math.abs(pp.x - CM.store.x) < 0.6 && Math.abs(pp.z - CM.store.z) < 0.6) continue;
    if (CM.path.length){
      var e0p = CM.path[CM.path.length - 1];
      if (Math.abs(pp.x - e0p.x) < 0.6 && Math.abs(pp.z - e0p.z) < 0.6) continue;
    }
    ctx.fillStyle = pp.type.col;
    ctx.beginPath(); ctx.arc(ppx, ppz, 3.4, 0, 6.284); ctx.fill();
    ctx.strokeStyle = 'rgba(8,14,20,.85)'; ctx.lineWidth = 1.2; ctx.stroke();
    if (shown < 5 && blkPx > 34){
      ctx.font = '600 9px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
      ctx.textAlign = 'center';
      var lw = ctx.measureText(pp.name).width;
      if (ppx - lw / 2 < 4 || ppx + lw / 2 > W2 - 4) continue;
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(8,14,20,.85)';
      ctx.strokeText(pp.name, ppx, ppz + 13);
      ctx.fillStyle = 'rgba(205,222,236,.92)';
      ctx.fillText(window.LT ? window.LT(pp.name) : pp.name, ppx, ppz + 13);
      shown++;
    }
  }

  /* ---------- الجامع: دايماً جوه الكادر ---------- */
  var mid = CM.path[Math.floor(CM.path.length / 2)];
  var midX = mx(mid.x), midZ = mz(mid.z);
  var best = null, bestD = 1e9;
  var pinA = { x: mx(CM.path[0].x), z: mz(CM.path[0].z) };
  var pinB = { x: mx(CM.path[CM.path.length - 1].x), z: mz(CM.path[CM.path.length - 1].z) };
  for (i = 0; i < blocks.length; i++){
    var bb = blocks[i];
    var sx = mx(bb.x), sz = mz(bb.z);
    if (sx < pad + 34 || sx > W2 - pad - 34 || sz < pad + 34 || sz > mapH - pad - 34) continue;
    if (Math.sqrt(Math.pow(sx - pinA.x, 2) + Math.pow(sz - pinA.z, 2)) < blkPx * 1.05) continue;
    if (Math.sqrt(Math.pow(sx - pinB.x, 2) + Math.pow(sz - pinB.z, 2)) < blkPx * 1.05) continue;
    var d = Math.sqrt(Math.pow(sx - midX, 2) + Math.pow(sz - midZ, 2));
    if (d < bestD){ bestD = d; best = { x: sx, z: sz }; }
  }
  if (best){
    var lmX = best.x, lmZ = best.z, r1 = Math.max(8, blkPx * 0.24);
    ctx.fillStyle = '#20303c';
    ctx.beginPath(); ctx.arc(lmX, lmZ, r1 * 1.45, 0, 6.284); ctx.fill();
    ctx.strokeStyle = '#5b7f96'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#3f5f74';
    ctx.fillRect(lmX - r1 * 0.8, lmZ - r1 * 0.05, r1 * 1.6, r1 * 0.55);
    ctx.fillStyle = '#6d94ab';
    ctx.beginPath(); ctx.arc(lmX, lmZ - r1 * 0.05, r1 * 0.8, Math.PI, 0); ctx.fill();
    var mw = Math.max(2.5, r1 * 0.22);
    ctx.fillStyle = '#7fa8bf';
    ctx.fillRect(lmX + r1 * 0.92, lmZ - r1 * 1.1, mw, r1 * 1.65);
    ctx.beginPath();
    ctx.moveTo(lmX + r1 * 0.92 - 2, lmZ - r1 * 1.1);
    ctx.lineTo(lmX + r1 * 0.92 + mw / 2, lmZ - r1 * 1.58);
    ctx.lineTo(lmX + r1 * 0.92 + mw + 2, lmZ - r1 * 1.1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(lmX, lmZ - r1 * 0.98, Math.max(2, r1 * 0.12), 0, 6.284); ctx.fill();
    ctx.font = '700 10px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,14,20,.85)';
    ctx.strokeText('الجامع', lmX, lmZ + r1 * 1.85);
    ctx.fillStyle = '#bcd8e8'; ctx.fillText('الجامع', lmX, lmZ + r1 * 1.85);
  }

  /* ---------- المسار: أوضح حاجة ---------- */
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  function pathLine(w, col, dash){
    ctx.strokeStyle = col; ctx.lineWidth = w;
    if (dash) ctx.setLineDash(dash); else ctx.setLineDash([]);
    ctx.beginPath();
    for (var pi = 0; pi < CM.path.length; pi++){
      var q = CM.path[pi];
      if (pi === 0) ctx.moveTo(mx(q.x), mz(q.z)); else ctx.lineTo(mx(q.x), mz(q.z));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  pathLine(20, 'rgba(56,182,232,.16)');
  pathLine(11, 'rgba(79,209,255,.55)');
  pathLine(7, '#4fd1ff');
  pathLine(2, 'rgba(235,252,255,.9)', [8, 10]);

  /* ---------- المطعم والعميل ---------- */
  var s0 = CM.path[0], e0 = CM.path[CM.path.length - 1];
  function pin(x, z, col, label){
    var px = mx(x), pz = mz(z);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.arc(px, pz + 2, 10, 0, 6.284); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(px, pz, 8, 0, 6.284); ctx.fill();
    ctx.strokeStyle = '#0b1219'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '700 12px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(8,14,20,.92)';
    ctx.strokeText(label, px, pz - 15);
    ctx.fillStyle = col; ctx.fillText(window.LT ? window.LT(label) : label, px, pz - 15);
  }
  pin(s0.x, s0.z, '#ffb020', CM.store ? CM.store.name : 'المتجر');
  pin(e0.x, e0.z, '#31d18b', CM.custName || 'العميل');

  /* ---------- الدليفري ---------- */
  var pulse = 0.55 + 0.45 * Math.sin(Date.now() / 300);
  var dx = mx(bike.x), dz = mz(bike.z);
  ctx.beginPath();
  ctx.arc(dx, dz, 13 + 5 * pulse, 0, 6.284);
  ctx.strokeStyle = 'rgba(79,209,255,.45)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(10,20,28,.9)';
  ctx.beginPath(); ctx.arc(dx, dz, 11, 0, 6.284); ctx.fill();
  ctx.save();
  ctx.translate(dx, dz);
  ctx.rotate(bike.h);
  ctx.fillStyle = '#4fd1ff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
  ctx.restore();

  /* ---------- تعتيم سفلي ---------- */
  var g = ctx.createLinearGradient(0, mapH - 60, 0, mapH);
  g.addColorStop(0, 'rgba(8,14,20,0)');
  g.addColorStop(1, 'rgba(8,14,20,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, mapH - 60, W2, 62);
  ctx.fillStyle = '#080e14';
  ctx.fillRect(0, mapH, W2, H2 - mapH);
}

function render(){
  if (CM.on && CM.stage === 'track'){ drawTrackMap(); return; }
  var baseLen = SPRITES.length;
  if (target && order){
    var tt = target;
    addSprite(tt.x, 0, tt.z, function(x, y, sc){
      drawPin(x, y, sc, tt.pickup ? '#4fd1ff' : '#ffd34d', tt.pickup ? T('pickup') : T('dropoff'));
    });
  }
  carFaces();
  collect();
  paint();
  drawRoute();
  SPRITES.length = baseLen;
  drawBike();
  drawMinimap();
}
function frame(ts){
  var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  if (running) update(dt);
  else { stepCars(dt * 0.4); }
  if (CM.on) cmUpdate(dt);
  if (CM.on && CM.stage === 'track') cmMapSync();
  capMapTick(dt);
  render();
  requestAnimationFrame(frame);
}

/* ============================================================
   التشغيل
   ============================================================ */

/* ============================================================
   شاشة البداية — اسم + دور. مفيش تسجيل ولا باسورد ولا سيرفر.
   التقدم كله في ملف الحفظ المحلي.
   ============================================================ */
var START = { role: '' };

function startShow(){
  START.role = (S.player && S.player.role) || '';
  START.veh = (S.player && S.player.vehicle) || 'moto';
  var pl = document.getElementById('start-plate');
  if (pl) pl.value = (S.player && S.player.plate) || '';
  var nameEl = document.getElementById('start-name');
  if (nameEl) nameEl.value = (S.player && S.player.name) || '';
  startMark();
  startMsg('');
  showScreen('screen-lock');
}
function startMark(){
  var b = document.querySelectorAll('.start-role');
  for (var i = 0; i < b.length; i++)
    b[i].className = 'start-role' + (b[i].getAttribute('data-role') === START.role ? ' on' : '');
  var v = document.querySelectorAll('.vehopt');
  for (var j = 0; j < v.length; j++)
    v[j].className = 'vehopt' + (v[j].getAttribute('data-veh') === START.veh ? ' on' : '');
  var w = document.getElementById('veh-wrap');
  if (w) w.className = 'vehwrap' + (START.role === 'captain' ? '' : ' hide');
}
function startPickVeh(v){ START.veh = v; startMark(); }
function startMsg(t){
  var e = document.getElementById('start-err');
  if (e) e.textContent = t || '';
}
function startPick(role){
  START.role = role;
  startMark();
  startMsg('');
}
function startGo(){
  var nameEl = document.getElementById('start-name');
  var nm = (nameEl && nameEl.value || '').replace(/\s+/g, ' ').trim();
  if (nm.length < 2){ startMsg('اكتب اسمك الأول'); return; }
  if (!START.role){ startMsg('اختار كابتن ولا عميل'); return; }
  var plateEl = document.getElementById('start-plate');
  var plate = (plateEl && plateEl.value || '').replace(/\s+/g, ' ').trim();
  S.player = { name: nm, role: START.role, vehicle: START.role === 'captain' ? START.veh : (S.player && S.player.vehicle) || 'moto',
               plate: START.role === 'captain' ? (plate || 'بدون لوحة') : ((S.player && S.player.plate) || ''),
               since: (S.player && S.player.since) || Date.now() };
  if (START.role === 'captain' && !S.fleet) S.fleet = null;
  save();
  renderTitle();
  showScreen('screen-title');
}
window.startPick = startPick;
window.startPickVeh = startPickVeh;
window.startGo = startGo;
window.startShow = startShow;

function boot(){
  load();
  applyTheme(S.city || 'cairo');
  buildPlaces();
  buildSprites();
  resize();
  renderTitle();
  if (S.player && S.player.name && S.player.role) { showScreen('screen-title'); } else { startShow(); }
  var off = creditOffline();
  if (off > 0) setTimeout(function(){ toast('دخل الأصول وانت مش بتلعب: +' + off + ' كوينز'); }, 900);
  updateHud();
  requestAnimationFrame(frame);
}


/* ============================================================
   الطلب: المكان بيحدد نوع الطلب
   ============================================================ */
function makeOffer(){
  if (!PLACES.length) buildPlaces();
  var rest = MY_REST || PLACES[0];
  var cust = PLACES[Math.floor(Math.random() * PLACES.length)];
  var guard = 0;
  while (Math.sqrt(Math.pow(cust.x-rest.x,2)+Math.pow(cust.z-rest.z,2)) < 55 && guard++ < 60){
    cust = PLACES[Math.floor(Math.random() * PLACES.length)];
  }
  var role = cust.type;
  var d1 = Math.sqrt(Math.pow(rest.x-bike.x,2)+Math.pow(rest.z-bike.z,2));
  var d2 = Math.sqrt(Math.pow(cust.x-rest.x,2)+Math.pow(cust.z-rest.z,2));
  var total = d1 + d2;
  var cap = bagCap();
  var items = Math.min(cap, 1 + (role.items || 0));
  if (cap > items && Math.random() > 0.5) items++;
  if (cap > items && Math.random() > 0.75) items++;
  var pay = Math.round((9 + total * 0.075 + (items - 1) * 4) * (1 + 0.12 * S.lvl) * (1 + 0.15 * (S.kitchenLvl || 0)) * role.pMul);
  var lim = Math.round((total / (maxSpd() * 0.62) + 14) * role.tMul);
  var nego = (pay >= 30 && Math.random() < 0.2);
  offer = {
    rest: { x: rest.x, z: rest.z, name: rest.name, type: rest.type },
    cust: { x: cust.x, z: cust.z, name: cust.name, type: role },
    dish: DISHES[Math.floor(Math.random()*DISHES.length)], items: items,
    pay: pay, dist: Math.round(total), limit: lim, nego: nego, t: 14
  };
  showOffer();
  sfx('offer');
}


/* ============================================================
   الأصول: دخل سلبي — نسبة من متوسط دخلك اليدوي، بسقف
   ============================================================ */
var ASSETS = [
  { id:'bike', name:'عجلة دليفري', price:60,  max:3, share:0.08, em:'ع' },
  { id:'moto', name:'موتوسيكل',   price:190, max:3, share:0.12, em:'م' },
  { id:'car',  name:'عربية توصيل', price:420, max:2, share:0.18, em:'س' }
];
var PASSIVE_CAP = 0.45;   /* أقصى دخل سلبي = 45% من متوسط الدخل اليدوي */
var OFFLINE_CAP_S = 7200; /* ساعتين */

function assetCount(){
  var n = 0, i;
  for (i = 0; i < ASSETS.length; i++) n += (S.assets[ASSETS[i].id] || 0);
  return n;
}
function passiveShare(){
  var i, a, c, sh = 0;
  for (i = 0; i < ASSETS.length; i++){
    a = ASSETS[i]; c = S.assets[a.id] || 0;
    sh += c * a.share;
  }
  return Math.min(PASSIVE_CAP, sh);
}
function incomePerMin(){
  return Math.round(passiveShare() * S.avgManual * 10) / 10;
}
var coinAcc = 0;
function creditPassive(dt){
  var rate = incomePerMin();
  if (rate <= 0) return;
  coinAcc += rate / 60 * dt;
  if (coinAcc >= 1){
    var whole = Math.floor(coinAcc);
    coinAcc -= whole;
    S.cash += whole;
    updateHud();
  }
}
function creditOffline(){
  var now = Date.now();
  if (!S.lastSeen) { S.lastSeen = now; return 0; }
  var secs = Math.min(OFFLINE_CAP_S, Math.max(0, (now - S.lastSeen) / 1000));
  var rate = incomePerMin();
  var gain = Math.floor(rate / 60 * secs);
  if (gain > 0){
    S.cash += gain;
    return gain;
  }
  return 0;
}
function buyStock(){
  if (S.cash < 30){ toast(T('no_cash')); return; }
  S.cash -= 30; S.stock = (S.stock || 0) + 10;
  sfx('buy'); save(); renderShop(); updateHud();
  toast('المكوّنات: ' + S.stock + (S.stock === 1 ? ' وحدة' : ' وحدات'));
}
function buyVehicle(id){
  var cost = id === 'car' ? 380 : (id === 'moto' ? 140 : 0);
  if (id === myVehId()) return;
  if (S.cash < cost){ toast('مش معاك فلوس كفاية'); sfx('fail'); return; }
  S.cash -= cost;
  if (!S.player) S.player = { name:'لاعب', role:'captain' };
  S.player.vehicle = id;
  save(); renderShop(); renderTitle(); updateHud();
  toast('بقيت راكب ' + myVeh().name + ' — سرعتك بقت ' + Math.round(maxSpd() * 3.6) + ' كم/س');
  sfx('ok');
}

function buyAsset(id){
  var i, a = null;
  for (i = 0; i < ASSETS.length; i++) if (ASSETS[i].id === id) a = ASSETS[i];
  if (!a) return;
  var owned = S.assets[a.id] || 0;
  if (owned >= a.max){ toast(T('maxed')); return; }
  if (S.cash < a.price){ toast(T('no_cash')); return; }
  S.cash -= a.price;
  S.assets[a.id] = owned + 1;
  save(); renderShop(); updateHud(); renderTitle();
  banner(a.name + ' اتشترى', 'دخل +' + (Math.round(a.share * S.avgManual * 10) / 10) + ' كوينز/د', '#31d18b');
  sfx('buy');
}

/* ============================================================
   وضع العميل — نفس تدفق التطبيق: رئيسية → متجر → تأكيد → تتبع →
   استلام → تقييم → محفظة/ترتيب. نفس المصطلحات، هوية لعبة.
   ============================================================ */
var DRIVERS = [
  { id:'d1', name:'حسام',   col:'#4fd1ff', spd:1.30, care:0.70, rating:4.35, orders:34, onTime:0.71, tag:'سريع بس بيسقط حاجات' },
  { id:'d2', name:'مصطفى', col:'#31d18b', spd:0.74, care:0.98, rating:4.90, orders:41, onTime:0.95, tag:'بطيء بس مبيغلطش' },
  { id:'d3', name:'رامي',   col:'#ffb020', spd:1.00, care:0.88, rating:4.60, orders:28, onTime:0.86, tag:'متوسط في كل حاجة' },
  { id:'d4', name:'سيف',    col:'#a78bfa', spd:1.12, care:0.82, rating:4.50, orders:19, onTime:0.80, tag:'جديد وطموح' }
];
var MENU = [
  { id:'m1', name:'كشري كبير + سلطة', price:48, em:'ط' },
  { id:'m2', name:'2 شاورما فراخ',    price:55, em:'ش' },
  { id:'m3', name:'بيتزا مارجريتا وسط', price:72, em:'ب' },
  { id:'m4', name:'برجر دوبل + بطاطس', price:64, em:'ج' },
  { id:'m5', name:'شاي وكنافة',        price:26, em:'ح' }
];
/* ---------- المتاجر (وضع العميل) ---------- */
var STORE_MENU = {
  rest:  [{name:'كشري كبير + سلطة',price:48,em:'ط'},{name:'2 شاورما فراخ',price:55,em:'ش'},
          {name:'بيتزا مارجريتا وسط',price:72,em:'ب'},{name:'برجر دوبل + بطاطس',price:64,em:'ج'},{name:'شاي وكنافة',price:26,em:'ح'}],
  market:[{name:'لبن ٢ لتر',price:38,em:'ل'},{name:'بيض ٣٠ بيضة',price:65,em:'ب'},
          {name:'عيش فينو',price:12,em:'ع'},{name:'زيت ١ لتر',price:52,em:'ز'}],
  pharm: [{name:'مسكن صداع',price:24,em:'د'},{name:'فيتامين سي',price:60,em:'ف'},{name:'كمامات ٥٠',price:35,em:'ك'}],
  bakery:[{name:'كرواسون ×٣',price:30,em:'ك'},{name:'كيك شوكولاتة',price:95,em:'ش'},{name:'عيش بلدي ٥ أرغفة',price:15,em:'ع'}],
  tower: [{name:'قهوة سادة',price:22,em:'ق'},{name:'ساندوتش تونة',price:40,em:'س'},{name:'مياه ١.٥ لتر',price:8,em:'م'}],
  fuel:  [{name:'بنزين ١٠ لتر',price:115,em:'ب'},{name:'مياه وثلج',price:18,em:'م'}]
};
var STORES = [];
function buildStores(){
  STORES.length = 0;
  if (!PLACES.length) buildPlaces();
  var rest = MY_REST || { x:0, z:0 }, used = {}, i, ti, k, pl, best, bd, d;
  for (ti = 0; ti < PTYPES.length; ti++){
    var t = PTYPES[ti]; best = -1; bd = 1e9;
    for (i = 0; i < PLACES.length; i++){
      pl = PLACES[i];
      if (pl.type.id !== t.id || used[i]) continue;
      d = Math.hypot(pl.x - rest.x, pl.z - rest.z);
      if (d < bd){ bd = d; best = i; }
    }
    if (best < 0) continue;
    used[best] = 1; pl = PLACES[best];
    var tpl = STORE_MENU[t.id] || STORE_MENU.rest, items = [];
    for (k = 0; k < tpl.length; k++){
      items.push({ id:'s' + ti + 'i' + k, name:tpl[k].name, price:tpl[k].price, em:tpl[k].em });
    }
    var nm = pl.name;
    if (nm.indexOf(t.name + ' ') === 0) nm = nm.slice(t.name.length + 1);
    STORES.push({ id:'s' + ti, name:nm, type:t, x:pl.x, z:pl.z, items:items,
      rating: 3.9 + tmHash(ti + 3) * 1.0,
      mins: 12 + Math.round(tmHash(ti + 9) * 18),
      dist: Math.max(120, Math.round(bd * 3.4)) });
  }
}

var FEE = 0.035;
var CASHBACK = 0.02;

var CM = {
  on:false, stage:'home', cart:{}, item:null, store:null, custName:'', driver:null, path:[], seg:0,
  dist:0, t:0, eta:0, total:0, fee:0, cashback:0, late:false, stars:0, note:'',
  route:null, routeState:'idle', prog:0, slow:1, remainM:0, arriveAt:0, penalty:0
};
/* نص حسب اللغة — من غير ما نعتمد على المترجم التلقائي */
function TL(ar, en){ return (window.curLang && window.curLang() === 'en') ? en : ar; }
/* رسالة صريحة فوق أي خريطة التايلز مش بتيجي — نفس اللي في شاشة التتبع */
function mapNote(host, on){
  if (!host) return;
  var n = host.querySelector ? host.querySelector('.mapnote') : null;
  if (!on){ if (n && n.parentNode) n.parentNode.removeChild(n); return; }
  if (!n){ n = document.createElement('div'); n.className = 'mapnote'; host.appendChild(n); }
  n.textContent = TL('الخريطة مش بتحمل دلوقتي — الطلبات والوقت شغالين',
                     'Map tiles are not loading — orders and timers keep running');
}

function money(n){ return n + ' كوينز'; }

/* ---------- بناء الشاشات ---------- */
function buildCustomerScreens(){
  var app = document.getElementById('app');
  var html =
  '<div class="screen applight" data-base="screen applight" id="screen-home">' +
    '<div class="panelhead"><h2>الرئيسية</h2><button class="back" id="cm-close" type="button">رجوع للعبة</button></div>' +
    '<div class="list" id="home-body"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-store">' +
    '<div class="panelhead"><h2>المتجر</h2><button class="back" id="store-back" type="button">رجوع</button></div>' +
    '<div class="list" id="store-body"></div>' +
    '<div class="cartbar" id="store-cart"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-confirm">' +
    '<div class="panelhead"><h2>تأكيد الأوردر</h2><button class="back" id="confirm-back" type="button">رجوع</button></div>' +
    '<div class="list" id="confirm-body"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-track">' +
    '<div id="cm-map"></div>' +
    '<div id="cm-mapnote"></div>' +
    '<div class="panelhead"><h2>تتبع الأوردر</h2><button class="back" id="track-back" type="button">رجوع</button></div>' +
    '<div class="list" id="track-body"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-rate">' +
    '<div class="panelhead"><h2>قيّم الدليفري</h2></div>' +
    '<div class="list" id="rate-body"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-wallet">' +
    '<div class="panelhead"><h2>المحفظة</h2><button class="back" id="wallet-back" type="button">رجوع</button></div>' +
    '<div class="list" id="wallet-body"></div>' +
  '</div>' +
  '<div class="screen applight" data-base="screen applight" id="screen-board">' +
    '<div class="panelhead"><h2>ترتيب الدليفريين</h2><button class="back" id="board-back" type="button">رجوع</button></div>' +
    '<div class="list" id="board-body"></div>' +
  '</div>';
  var wrap = document.createElement('div');
  wrap.innerHTML = html;
  while (wrap.firstChild) app.appendChild(wrap.firstChild);

  document.getElementById('cm-close').onclick = function(){ cmExit(); };
  document.getElementById('store-back').onclick = function(){ renderHome(); showScreen('screen-home'); };
  document.getElementById('confirm-back').onclick = function(){ renderStore(); showScreen('screen-store'); };
  document.getElementById('track-back').onclick = function(){ renderHome(); showScreen('screen-home'); };
  document.getElementById('wallet-back').onclick = function(){ renderHome(); showScreen('screen-home'); };
  document.getElementById('board-back').onclick = function(){ renderHome(); showScreen('screen-home'); };
}

/* ---------- الرئيسية ---------- */
var ICON_SHOP = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">' +
  '<path d="M3.6 9.2h16.8l-1.1-4.1a1.6 1.6 0 0 0-1.5-1.2H6.2a1.6 1.6 0 0 0-1.5 1.2L3.6 9.2z" fill="#ffb020"/>' +
  '<path d="M5.2 10.4v8.4a1.7 1.7 0 0 0 1.7 1.7h10.2a1.7 1.7 0 0 0 1.7-1.7v-8.4" fill="none" stroke="#ffb020" stroke-width="1.7" stroke-linecap="round"/>' +
  '<path d="M9.8 20.5v-5.2h4.4v5.2" fill="none" stroke="#ffb020" stroke-width="1.7" stroke-linejoin="round"/>' +
  '</svg>';

var HMAP = { m:null, layer:null, tileFail:false };
function cmHomeMap(){
  var el = document.getElementById('cm-home-map');
  if (!el || !window.L) return;
  if (!HMAP.m){
    var m = L.map(el, { zoomControl:false, attributionControl:true, dragging:true });
    m.setView(toLL(0, 0), 15);
    var hTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:19, minZoom:12, attribution:'&copy; OpenStreetMap'
    }).addTo(m);
    hTiles.on('tileerror', function(){
      if (HMAP.tileFail) return;
      HMAP.tileFail = true;
      var hEl = document.getElementById('cm-home-map');
      if (hEl){ hEl.className = 'mapless'; mapNote(hEl, true); }
    });
    HMAP.layer = L.layerGroup().addTo(m);
    HMAP.m = m;
  }
  HMAP.layer.clearLayers();
  var i, st;
  for (i = 0; i < STORES.length; i++){
    st = STORES[i];
    (function(idx, store){
      var mk = L.marker(toLL(store.x, store.z), { icon: pinIcon('#f99c00','store') });
      mk.bindTooltip(store.name, { direction:'top', className:'mklabel', offset:[0,-12] });
      mk.on('click', function(){ cmOpenStore(idx); });
      mk.addTo(HMAP.layer);
    })(i, st);
  }
  if (HOME){
    var hm = L.marker(toLL(HOME.x, HOME.z), { icon: pinIcon('#31d18b','store'), interactive:false });
    hm.bindTooltip('بيت', { permanent:true, direction:'top', className:'mklabel', offset:[0,-12] });
    hm.addTo(HMAP.layer);
  }
  var me = L.marker(toLL(bike.x, bike.z), { icon: pinIcon('#111418','cust'), interactive:false });
  me.bindTooltip('موقعك', { permanent:true, direction:'top', className:'mklabel', offset:[0,-12] });
  me.addTo(HMAP.layer);
  var pts = [[GEO.lat + bike.z * GEO.k, GEO.lng + bike.x * GEO.k]];
  for (i = 0; i < STORES.length; i++) pts.push(toLL(STORES[i].x, STORES[i].z));
  if (HOME) pts.push(toLL(HOME.x, HOME.z));
  setTimeout(function(){
    try {
      HMAP.m.invalidateSize();
      HMAP.m.fitBounds(L.latLngBounds(pts), { padding:[26,26], maxZoom:15 });
    } catch(e){}
  }, 350);
}

function renderHome(){
  var box = document.getElementById('home-body');
  if (!box) return;
  if (!STORES.length) buildStores();
  var active = (CM.stage === 'track' && CM.on) ? CM : null;
  var h = '';
  /* خريطة المتاجر */
  h += '<div class="card mapcard"><div class="cardrow"><b>المتاجر على الخريطة</b><span class="badge">دوس على المتجر</span></div>' +
       '<div id="cm-home-map"' + (HMAP.tileFail ? ' class="mapless"' : '') + '></div></div>';
  /* العنوان */
  h += '<div class="card addr"><div class="cardrow"><b>التوصيل إلى</b><span class="badge">بيت</span></div>' +
       '<div class="cardsub">شارع النيل ١٢ — السويس · الدور ٣</div></div>';
  /* رصيد */
  h += '<div class="walletrow">' +
       '<div class="walletbox"><span>رصيد المحفظة</span><b>' + money(S.cash) + '</b></div>' +
       '<button class="mini" id="go-wallet" type="button">المحفظة</button>' +
       '<button class="mini" id="go-board" type="button">ترتيب الدليفريين</button>' +
       '</div>';
  /* أوردر جاري */
  if (active){
    h += '<div class="sect">أوردر جاري</div>';
    h += '<div class="card"><div class="cardrow"><b>' + (CM.item ? CM.item.name : 'أوردر') + '</b><span class="badge go">في الطريق</span></div>' +
         '<div class="cardsub">' + CM.store.name + ' · ' + CM.driver.name + ' · الوصول بعد ' + Math.max(0, Math.ceil(CM.eta - CM.t)) + ' ث</div>' +
         '<button class="buy wide" id="go-track" type="button">تتبع على الخريطة</button></div>';
  }
  /* المتاجر */
  h += '<div class="sect">المتاجر القريبة منك</div>';
  for (var si = 0; si < STORES.length; si++){
    var st = STORES[si];
    h += '<button class="mode play storerow" data-store="' + si + '" type="button">' +
         '<span class="em" style="background:' + st.type.col + '22;color:' + st.type.col + '">' + st.type.name.charAt(0) + '</span>' +
         '<span class="tt"><b>' + st.name + '</b><i>' + st.type.name + ' · ' + st.mins + ' دقيقة · ' + st.dist + ' م · ★ ' + st.rating.toFixed(1) + '</i></span>' +
         '<span class="arrow">›</span></button>';
  }
  box.innerHTML = h;
  cmHomeMap();

  var rows = box.querySelectorAll('[data-store]');
  for (var r = 0; r < rows.length; r++){
    rows[r].onclick = function(){
      cmOpenStore(parseInt(this.getAttribute('data-store'), 10));
    };
  }
  var gw = document.getElementById('go-wallet');
  if (gw) gw.onclick = function(){ renderWallet(); showScreen('screen-wallet'); };
  var gb = document.getElementById('go-board');
  if (gb) gb.onclick = function(){ renderBoard('rating'); showScreen('screen-board'); };
  var gt = document.getElementById('go-track');
  if (gt) gt.onclick = function(){ renderTrack(); showScreen('screen-track'); };
}

function cmOpenStore(i){
  var st = STORES[i];
  if (!st) return;
  CM.store = st;
  CM.cart = {};
  CM.stage = 'store';
  sfx('ok');
  renderStore();
  showScreen('screen-store');
}

function cartTotal(){
  var t = 0;
  for (var k in CM.cart) if (CM.cart.hasOwnProperty(k)){
    var it = menuById(k);
    if (it) t += it.price * CM.cart[k];
  }
  return t;
}
function cartCount(){
  var n = 0;
  for (var k in CM.cart) if (CM.cart.hasOwnProperty(k)) n += CM.cart[k];
  return n;
}
function menuById(id){
  var it = (CM.store && CM.store.items) ? CM.store.items : MENU;
  for (var i = 0; i < it.length; i++) if (it[i].id === id) return it[i];
  return null;
}
function renderStore(){
  var box = document.getElementById('store-body');
  if (!box) return;
  var st = CM.store || STORES[0];
  if (!st) return;
  var head = document.querySelector('#screen-store .panelhead h2');
  if (head) head.textContent = st.name;
  var h = '<div class="card"><div class="cardrow"><b>' + st.name + '</b><span class="badge open">مفتوح</span></div>' +
          '<div class="cardsub">' + st.type.name + ' · توصيل ' + st.mins + ' دقيقة · ' + st.dist + ' م · ★ ' + st.rating.toFixed(1) + '</div></div>';
  for (var i = 0; i < st.items.length; i++){
    var m = st.items[i], q = CM.cart[m.id] || 0;
    h += '<div class="itemrow"><span class="em">' + m.em + '</span>' +
         '<span class="tt"><b>' + m.name + '</b><i>' + money(m.price) + '</i></span>' +
         '<span class="qty">' +
         (q > 0 ? '<button class="qbtn" data-minus="' + m.id + '" type="button">−</button><b>' + q + '</b>' : '') +
         '<button class="qbtn add" data-plus="' + m.id + '" type="button">+</button></span></div>';
  }
  box.innerHTML = h;
  var b1 = box.querySelectorAll('[data-plus]'), b2 = box.querySelectorAll('[data-minus]');
  for (i = 0; i < b1.length; i++) b1[i].onclick = function(){ cmAdd(this.getAttribute('data-plus'), 1); };
  for (i = 0; i < b2.length; i++) b2[i].onclick = function(){ cmAdd(this.getAttribute('data-minus'), -1); };
  var cart = document.getElementById('store-cart');
  var n = cartCount(), tot = cartTotal();
  cart.innerHTML = '<div class="cartsum"><span>' + (n ? n + ' صنف · ' + money(tot) : 'السلة فاضية') + '</span>' +
    '<button class="buy' + (n ? '' : ' off') + '" id="to-confirm" type="button">' + (n ? 'كمّل للأوردر' : 'اختار صنف') + '</button></div>';
  var tc = document.getElementById('to-confirm');
  if (tc) tc.onclick = function(){ if (cartCount()){ renderConfirm(); showScreen('screen-confirm'); } };
}
function cmAdd(id, d){
  var q = (CM.cart[id] || 0) + d;
  if (q <= 0) delete CM.cart[id]; else CM.cart[id] = q;
  renderStore(); sfx('ok');
}

/* ---------- التأكيد ---------- */
function renderConfirm(){
  var box = document.getElementById('confirm-body');
  if (!box) return;
  var sub = cartTotal(), fee = Math.round(sub * FEE), cb = Math.round(sub * CASHBACK);
  CM.total = sub + fee; CM.fee = fee; CM.cashback = cb;
  var h = '<div class="card"><div class="cardrow"><b>' + (CM.store ? CM.store.name : 'الأوردر') + '</b><span class="badge go">' + cartCount() + ' صنف</span></div>';
  for (var k in CM.cart) if (CM.cart.hasOwnProperty(k)){
    var it = menuById(k);
    h += '<div class="kv"><span>' + it.name + ' × ' + CM.cart[k] + '</span><b>' + money(it.price * CM.cart[k]) + '</b></div>';
  }
  h += '<div class="kv"><span>الإجمالي</span><b>' + money(sub) + '</b></div>';
  h += '<div class="kv"><span>رسوم الخدمة 3.5%</span><b>' + money(fee) + '</b></div>';
  h += '<div class="kv total"><span>المطلوب</span><b>' + money(CM.total) + '</b></div>';
  h += '<div class="kv"><span>كاش باك كوينز 2%</span><b class="good">+' + cb + '</b></div>';
  h += '</div>';
  h += '<div class="card"><div class="cardrow"><b>الدفع</b><span class="badge">وهمي</span></div>' +
       '<div class="cardsub">الدفع من رصيد اللعبة. مفيش أي دفع حقيقي ومفيش بيانات دفع.</div>' +
       '<button class="buy wide" id="do-pay" type="button">تأكيد الأوردر · ' + money(CM.total) + '</button></div>';
  box.innerHTML = h;
  document.getElementById('do-pay').onclick = function(){ cmPay(); };
}

/* ---------- التتبع ---------- */
function nearestStreet(x, z){
  var kx = Math.round(x / P), kz = Math.round(z / P);
  var dx = Math.abs(x - kx * P), dz = Math.abs(z - kz * P);
  if (dx < dz) return { x: kx * P, z: z };
  return { x: x, z: kz * P };
}
function buildPath(from, to){
  var a = nearestStreet(from.x, from.z), b = nearestStreet(to.x, to.z);
  var pts = [{ x:from.x, z:from.z }, { x:a.x, z:a.z }];
  if (Math.abs(a.x - b.x) > 1 && Math.abs(a.z - b.z) > 1) pts.push({ x:a.x, z:b.z });
  pts.push({ x:b.x, z:b.z });
  pts.push({ x:to.x, z:to.z });
  for (var i = 1; i < pts.length; i++) pts[i]._p = 0;
  return pts;
}
function cmAssign(){
  var pool = [], i, k;
  for (i = 0; i < DRIVERS.length; i++){
    var w = Math.round((DRIVERS[i].rating - 3.5) * 10) + 2;
    for (k = 0; k < w; k++) pool.push(DRIVERS[i]);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
/* ---------- خريطة التتبع (Leaflet) ---------- */
var CMAP = { m:null, route:null, done:null, drv:null, store:null, cust:null, conns:[], tileFail:false, fitSig:'', doneIdx:-1 };
function cmMapInit(){
  var el = document.getElementById('cm-map');
  if (!el || !window.L) return;
  if (!el.clientWidth || !el.clientHeight){ setTimeout(cmMapInit, 140); return; }
  if (CMAP.m && !CMAP.m.getSize().x){
    try { CMAP.m.remove(); } catch(e){}
    CMAP.m = null; CMAP.route = null; CMAP.done = null; CMAP.drv = null; CMAP.casing = null;
    CMAP.store = null; CMAP.cust = null; CMAP.conns = []; CMAP.fitSig = ''; CMAP.doneIdx = -1;
  }
  if (!CMAP.m){
    var m = L.map(el, { zoomControl:false, attributionControl:true });
    m.setView(toLL(0, 0), 15);
    var tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:19, minZoom:12, attribution:'&copy; OpenStreetMap'
    }).addTo(m);
    tiles.on('tileerror', function(){ cmMapTilesFailed(); });
    CMAP.casing = L.polyline([], { color:'#ffffff', weight:10, opacity:.9, lineCap:'round', lineJoin:'round' }).addTo(m);
    CMAP.route  = L.polyline([], { color:'#ff6b2c', weight:6, opacity:.95, lineCap:'round', lineJoin:'round' }).addTo(m);
    CMAP.done   = L.polyline([], { color:'#009767', weight:6, opacity:.95, lineCap:'round', lineJoin:'round' }).addTo(m);
    CMAP.m = m;
  }
  cmMapDraw();
  setTimeout(function(){ try { CMAP.m.invalidateSize(); } catch(e){} CMAP.fitSig = ''; cmMapFit(); }, 360);
}
function cmMapTilesFailed(){
  if (CMAP.tileFail) return;
  CMAP.tileFail = true;
  var el = document.getElementById('cm-map');
  if (el) el.className = 'mapless';
  var note = document.getElementById('cm-mapnote');
  if (note){
    note.style.display = 'block';
    note.textContent = TL('الخريطة مش بتحمل دلوقتي — الأوردر ماشي والوقت بيعد', 'Map tiles are not loading — the order still moves and the timer still counts');
  }
}
function cmMapConn(i, a, b){
  if (!CMAP.conns[i]) CMAP.conns[i] = L.polyline([], { color:'#111418', weight:2, opacity:.35, dashArray:'3 6' }).addTo(CMAP.m);
  CMAP.conns[i].setLatLngs((a && b && havM(a, b) > 22) ? [a, b] : []);
}
function cmMapDraw(){
  if (!CMAP.m || !CM.path || CM.path.length < 2) return;
  var s = CM.path[0], e = CM.path[CM.path.length - 1];
  var sLL = toLL(s.x, s.z), eLL = toLL(e.x, e.z);
  if (!CMAP.store) CMAP.store = L.marker(sLL, { icon: pinIcon('#f99c00','store'), interactive:false }).addTo(CMAP.m);
  else CMAP.store.setLatLng(sLL);
  if (!CMAP.cust) CMAP.cust = L.marker(eLL, { icon: pinIcon('#009767','cust'), interactive:false }).addTo(CMAP.m);
  else CMAP.cust.setLatLng(eLL);
  var pts = [], i;
  if (CM.route && CM.route.pts && CM.route.pts.length > 1){
    pts = CM.route.pts;
    cmMapConn(0, sLL, pts[0]);
    cmMapConn(1, pts[pts.length - 1], eLL);
  } else {
    for (i = 0; i < CM.path.length; i++) pts.push(toLL(CM.path[i].x, CM.path[i].z));
    cmMapConn(0, null, null); cmMapConn(1, null, null);
  }
  CMAP.route.setLatLngs(pts);
  if (CMAP.casing) CMAP.casing.setLatLngs(pts);
  CMAP.done.setLatLngs([]);
  CMAP.doneIdx = -1;
  if (!CMAP.drv){
    CMAP.drv = L.marker(pts[0], { icon: courierIcon({ col:'#fe6e00' }), interactive:false, zIndexOffset:600 }).addTo(CMAP.m);
    CMAP.drv.bindTooltip(CM.driver ? CM.driver.name : '', { permanent:true, direction:'top', className:'mklabel', offset:[0,-18] });
  } else {
    CMAP.drv.setLatLng(pts[0]);
  }
  var sig = CM.eta + ':' + (CM.custName || '') + ':' + (CM.route ? CM.route.meters : 0) + ':' + pts.length;
  if (sig !== CMAP.fitSig){ CMAP.fitSig = sig; cmMapFit(); }
  cmMapSync();
}
function cmMapFit(){
  if (!CMAP.m) return;
  var pts = (CM.route && CM.route.pts && CM.route.pts.length > 1) ? CM.route.pts : null;
  if (!pts) return;
  if (!CMAP.m.getSize().x){ CMAP.fixN = (CMAP.fixN || 0) + 1; if (CMAP.fixN < 12) setTimeout(cmMapFit, 160); return; }
  try { CMAP.m.invalidateSize(); } catch(e){}
  var padB = Math.round(((window.innerHeight || 800) * 0.46)) + 64;
  try {
    CMAP.m.fitBounds(L.latLngBounds(pts), { paddingTopLeft:[30, 96], paddingBottomRight:[30, padB], maxZoom:16 });
    CMAP.fitDbg = { z:CMAP.m.getZoom(), size:[CMAP.m.getSize().x, CMAP.m.getSize().y], padB:padB, pts:pts.length,
                    bodyH:(document.getElementById('track-body') || {}).offsetHeight || 0 };
  } catch(e){ CMAP.fitDbg = { err:String(e) }; }
}
function cmMapSync(){
  if (!CMAP.m || !CMAP.drv) return;
  var pts = (CM.route && CM.route.pts && CM.route.pts.length > 1) ? CM.route.pts : null;
  if (!pts){ CMAP.drv.setLatLng(toLL(bike.x, bike.z)); return; }
  var at = routeAt(pts, CM.prog);
  if (!at) return;
  CMAP.drv.setLatLng(at.ll);
  rotateCourier(CMAP.drv, at.brg);
  if (CMAP.doneIdx !== at.i){
    CMAP.doneIdx = at.i;
    CMAP.done.setLatLngs(routeSlice(pts, at.i, at.ll));
  }
  CM.remainM = Math.max(0, Math.round(CM.route.meters * (1 - CM.prog)));
  /* الخريطة بتفضل على المسار كله — الدليفري بيمشي جواها لحد العميل */
}

function cmPay(){
  if (S.cash < CM.total){ toast('الرصيد مش كافي — اشحن من المحفظة'); return; }
  S.cash -= CM.total;
  S.tx = S.tx || [];
  S.tx.unshift({ t:'أوردر ' + cartCount() + ' صنف', a:-CM.total });
  if (S.tx.length > 20) S.tx.length = 20;
  CM.on = true; CM.stage = 'track'; CM.t = 0; CM.seg = 0; CM.late = false; CM.penalty = 0;
  CM.item = menuById(Object.keys(CM.cart)[0]);
  CM.driver = cmAssign();
  var st = CM.store || { x: MY_REST.x, z: MY_REST.z };
  var from = { x: st.x, z: st.z };
  if (!HOME) buildHome();
  /* العنوان اللي في الشاشة الرئيسية هو نفسه عنوان التوصيل — مفيش عنوانين */
  var to = { x: HOME.x, z: HOME.z };
  CM.custName = HOME.addr;
  CM.cbPaid = false;
  CM.path = buildPath(from, to);
  CM.dist = 0;
  for (var j = 1; j < CM.path.length; j++){
    CM.dist += Math.hypot(CM.path[j].x - CM.path[j-1].x, CM.path[j].z - CM.path[j-1].z);
  }
  CM.route = null; CM.routeState = 'loading'; CM.prog = 0; CM.remainM = 0;
  CM.eta = Math.max(8, Math.round(CM.dist / (15 * CM.driver.spd)));
  CM.slow = Math.random() < 0.22 ? 1.16 : 1;
  CM.late = false;
  bike.x = from.x; bike.z = from.z;
  var h0 = Math.atan2(CM.path[1].x - from.x, CM.path[1].z - from.z);
  bike.h = h0;
  cam.y = 8.8; cam.back = 9.6;
  cam.h = h0;
  cam.x = from.x - Math.sin(h0) * cam.back;
  cam.z = from.z - Math.cos(h0) * cam.back;
  save();
  renderTrack(); showScreen('screen-track');
  cmMapInit();
  routeFetch(toLL(from.x, from.z), toLL(to.x, to.z), function(res){
    if (CM.stage !== 'track' && CM.stage !== 'arrived') return;
    cmRouteApply(res);
  });
}
/* المسار وصل من خدمة الطرق (أو البديل) — نحدّث الوقت ونرسم على الخريطة */
function cmRouteApply(res){
  if (!res || !res.pts || res.pts.length < 2) return;
  CM.route = res;
  CM.routeState = (res.src === 'osrm') ? 'ready' : 'fallback';
  var base = Math.max(9, Math.min(26, Math.round(res.meters / 90)));
  var target = Math.round(base * CM.slow);
  CM.eta = Math.max(CM.eta, target);
  CM.remainM = res.meters;
  cmMapDraw();
  cmMapFit();
  renderTrack();
}
function renderTrack(){
  var box = document.getElementById('track-body');
  if (!box) return;
  var left = Math.max(0, Math.ceil(CM.eta - CM.t));
  var arrived = (CM.stage === 'arrived' || CM.stage === 'rate');
  var steps = [
    { n:TL('اتقبل الأوردر', 'Order accepted'), ok:true },
    { n:TL('المطبخ حضّره', 'Kitchen prepared it'), ok:CM.t > 1.2 },
    { n:TL('الدليفري في الطريق', 'Courier on the way'), ok:CM.t > 1.6 },
    { n:TL('وصل', 'Arrived'), ok:arrived }
  ];
  var stateTxt;
  if (CM.routeState === 'ready') stateTxt = TL('مسار على الشوارع', 'Street route');
  else if (CM.routeState === 'fallback') stateTxt = TL('مسار تقديري — خدمة الطرق مش متاحة', 'Estimated route — road service unavailable');
  else stateTxt = TL('بنجهّز المسار…', 'Loading the route…');
  var statusTxt = arrived ? TL('الدليفري وصل', 'The courier arrived')
    : (CM.prog > 0.85 ? TL('الدليفري على بعد شوية', 'The courier is close')
    : TL('الدليفري جاي في السكة', 'The courier is on the way'));
  var etaTxt = arrived ? TL('وصل', 'Arrived') : (left > 0 ? left + TL(' ث', ' s') : TL('قرب يوصل', 'Almost there'));
  var h = '<div class="card"><div class="cardrow"><b>' + (CM.store ? CM.store.name : '') + ' · ' + (CM.item ? CM.item.name : TL('أوردر', 'order')) + '</b>' +
          '<span class="badge go" id="cm-eta">' + etaTxt + '</span></div>' +
          '<div class="cardsub">' + CM.driver.name + ' · ' + CM.driver.tag + ' · ' + TL('إلى', 'to') + ' ' + (CM.custName || TL('عنوانك', 'your address')) + '</div>' +
          '<div class="routebar"><span class="rstate' + (CM.routeState === 'fallback' ? ' est' : '') + '">' + stateTxt + '</span>' +
          '<span class="rleft"><b id="cm-dist">' + (CM.remainM > 999 ? (CM.remainM / 1000).toFixed(1) + TL(' كم', ' km') : CM.remainM + TL(' م', ' m')) + '</b></span></div>' +
          '<div class="rstatus" id="track-status">' + statusTxt + '</div>' +
          (CM.cashback ? '<div class="cardsub">' + (CM.cbPaid ? TL('كاش باك اتحسب في المحفظة +', 'Cashback credited to your wallet +') : TL('كاش باك عند الوصول +', 'Cashback on arrival +')) + CM.cashback + '</div>' : '') + '</div>';
  h += '<div class="card"><div class="timeline">';
  for (var i = 0; i < steps.length; i++){
    h += '<div class="tlrow' + (steps[i].ok ? ' done' : '') + '"><span class="dot"></span><span>' + steps[i].n + '</span></div>';
  }
  h += '</div></div>';
  box.innerHTML = h;
  var note = document.getElementById('cm-mapnote');
  if (note && CMAP.tileFail){
    note.style.display = 'block';
    note.textContent = TL('الخريطة مش بتحمل دلوقتي — الأوردر ماشي والوقت بيعد', 'Map tiles are not loading — the order still moves and the timer still counts');
  }
}


/* ---------- التقييم ---------- */
function renderRate(){
  var box = document.getElementById('rate-body');
  if (!box) return;
  var late = CM.late ? 'اتأخر ' + Math.max(1, Math.round(CM.t - CM.eta)) + ' ث' : 'وصل في الوقت';
  var sub = CM.total - CM.fee;
  var h = '';
  h += '<div class="card"><div class="cardrow"><b>وصل الأوردر</b><span class="badge open">تم التوصيل</span></div>' +
       '<div class="cardsub">' + CM.driver.name + ' · ' + late + '</div>' +
       '<div class="kv"><span>الأصناف</span><b>' + money(sub) + '</b></div>' +
       '<div class="kv"><span>رسوم الخدمة 3.5%</span><b>' + money(CM.fee) + '</b></div>' +
       '<div class="kv total"><span>دفعت</span><b>' + money(CM.total) + '</b></div>' +
       (CM.penalty ? '<div class="kv"><span>خصم التأخير</span><b class="bad">-' + money(CM.penalty) + '</b></div>' : '') +
       '<div class="kv"><span>كاش باك رجعلك</span><b class="good">+' + money(CM.cashback) + '</b></div></div>';
  h += '<div class="card"><div class="cardrow"><b>قيّم الدليفري</b><span class="badge">' + CM.driver.name + '</span></div>' +
       '<div class="stars" id="rate-stars">';
  for (var i = 1; i <= 5; i++) h += '<button class="star" data-star="' + i + '" type="button">★</button>';
  h += '</div><div class="cardsub" id="rate-tip">دوس على النجمة وده يبعت التقييم على طول — التقييم بيغيّر ترتيب الدليفري.</div></div>';
  h += '<button class="buy wide ghostbtn" id="rate-skip" type="button">تخطي التقييم</button>';
  box.innerHTML = h;

  var bs = box.querySelectorAll('[data-star]');
  for (i = 0; i < bs.length; i++){
    bs[i].onclick = function(){
      var v = parseInt(this.getAttribute('data-star'), 10);
      var all = box.querySelectorAll('[data-star]');
      for (var j = 0; j < all.length; j++) all[j].className = 'star' + (parseInt(all[j].getAttribute('data-star'), 10) <= v ? ' on' : '');
      cmSubmitRating(v);
    };
  }
  var sk = document.getElementById('rate-skip');
  if (sk) sk.onclick = function(){ cmSubmitRating(0); };
}
function cmSubmitRating(stars){
  var d = CM.driver;
  if (stars > 0){
    d.orders++;
    d.rating = Math.round(((d.rating * (d.orders - 1)) + stars) / d.orders * 100) / 100;
  }
  /* الكاش باك بيتحسب وقت الوصول — التقييم مش شرط ليه */
  S.customerOrders = (S.customerOrders || 0) + 1;
  /* أوردر العميل بيغذي مهام اليوم زي الشيفت بالظبط */
  S.mis.d1 = Math.min(5, S.mis.d1 + 1);
  if (!CM.late) S.mis.d2 = Math.min(3, S.mis.d2 + 1); else S.mis.d2 = 0;
  if (S.rating >= 4.5) S.mis.d3 = Math.min(3, (S.mis.d3 || 0) + 1);
  S.deliveries = (S.deliveries || 0) + 1;
  checkMissions();
  CM.stage = 'home';
  save(); updateHud();
  renderBoard('rating');
  showScreen('screen-board');
  toast(stars > 0 ? 'تقييمك اتسجل — شكراً' : 'اتخطى التقييم — الكاش باك اتحسب');
}

/* ---------- المحفظة ---------- */
function renderWallet(){
  var box = document.getElementById('wallet-body');
  if (!box) return;
  var h = '<div class="card big"><div class="cardrow"><b>الرصيد</b><span class="badge go">' + money(S.cash) + '</span></div>' +
          '<div class="cardsub">رصيد داخل اللعبة فقط — مفيش سحب ولا تحويل ولا شراء حقيقي.</div>' +
          '<button class="buy wide" id="do-topup" type="button">شحن وهمي +100</button></div>';
  h += '<div class="sect">آخر الحركات</div>';
  var tx = S.tx || [];
  if (!tx.length) h += '<div class="card empty">مفيش حركات لسه.</div>';
  for (var i = 0; i < tx.length; i++){
    h += '<div class="itemrow"><span class="tt"><b>' + tx[i].t + '</b></span><span class="' + (tx[i].a > 0 ? 'good' : 'bad') + '">' + (tx[i].a > 0 ? '+' : '') + tx[i].a + '</span></div>';
  }
  box.innerHTML = h;
  document.getElementById('do-topup').onclick = function(){
    S.cash += 100;
    S.tx = S.tx || []; S.tx.unshift({ t:'شحن وهمي', a:100 });
    save(); updateHud(); renderWallet();
    toast('شحن وهمي +100');
  };
}

/* ---------- الترتيب ---------- */
function renderBoard(sort){
  var box = document.getElementById('board-body');
  if (!box) return;
  var list = DRIVERS.slice(0);
  if (sort === 'speed') list.sort(function(a, b){ return b.spd - a.spd; });
  else if (sort === 'ontime') list.sort(function(a, b){ return b.onTime - a.onTime; });
  else list.sort(function(a, b){ return b.rating - a.rating; });
  var h = '<div class="tabs">' +
    '<button class="tab' + (sort === 'rating' ? ' on' : '') + '" data-sort="rating" type="button">الأعلى تقييم</button>' +
    '<button class="tab' + (sort === 'speed' ? ' on' : '') + '" data-sort="speed" type="button">الأسرع</button>' +
    '<button class="tab' + (sort === 'ontime' ? ' on' : '') + '" data-sort="ontime" type="button">الأنظم</button>' +
    '</div>';
  for (var i = 0; i < list.length; i++){
    var d = list[i];
    h += '<div class="up"><span class="em" style="background:' + d.col + '22;color:' + d.col + '">' + (i + 1) + '</span>' +
         '<span class="tt"><b>' + d.name + ' <span class="own">★ ' + d.rating.toFixed(2) + '</span></b>' +
         '<i>' + d.tag + ' · ' + d.orders + ' أوردر · في الوقت ' + Math.round(d.onTime * 100) + '%</i></span></div>';
  }
  h += '<div class="noticeline">اللاعب اللي بيوصّل بإيده بيظهر هنا كمان لما يوصل 5 توصيلات.</div>';
  box.innerHTML = h;
  var tb = box.querySelectorAll('[data-sort]');
  for (i = 0; i < tb.length; i++){
    tb[i].onclick = function(){ renderBoard(this.getAttribute('data-sort')); };
  }
}

/* ---------- دخول وخروج ---------- */
function cmEnter(){
  CM.on = true; CM.stage = 'home';
  running = false; paused = true;
  order = null; offer = null; target = null;
  hideSheet();
  if (!document.getElementById('screen-home')) buildCustomerScreens();
  if (!STORES.length) buildStores();
  document.getElementById('hud').style.display = 'none';
  document.getElementById('controls').style.display = 'none';
  document.getElementById('minimap').style.display = 'none';
  renderHome();
  showScreen('screen-home');
}
function cmExit(){
  CM.on = false; CM.stage = 'home';
  document.getElementById('langwrap').style.display = 'flex';
  renderTitle();
  showScreen('screen-title');
}
function cmUpdate(dt){
  if (!CM.on) return;
  if (CM.stage === 'arrived') return;
  if (CM.stage !== 'track') return;
  CM.t += dt;
  /* لو خدمة الطرق ما ردتش، بنكمل على مسار الشوارع المحلي */
  if (!CM.route && CM.t > 4.5 && CM.path && CM.path.length > 1){
    var s0 = CM.path[0], e0 = CM.path[CM.path.length - 1];
    cmRouteApply(gridRoute(toLL(s0.x, s0.z), toLL(e0.x, e0.z)));
  }
  var eta = Math.max(1, CM.eta);
  CM.prog = Math.max(0, Math.min(1, CM.t / eta));
  if (CM.route && CM.route.pts && CM.route.pts.length > 1){
    var at = routeAt(CM.route.pts, CM.prog);
    if (at){
      var g = fromLL(at.ll);
      bike.x = g.x; bike.z = g.z; bike.h = Math.atan2(Math.cos(at.brg * Math.PI / 180), Math.sin(at.brg * Math.PI / 180));
    }
  }
  var el = document.getElementById('cm-eta');
  if (el && CM.stage === 'track'){
    var left = Math.max(0, Math.ceil(CM.eta - CM.t));
    el.textContent = left > 0 ? left + TL(' ث', ' s') : TL('قرب يوصل', 'Almost there');
  }
  var dist = document.getElementById('cm-dist');
  if (dist){
    dist.textContent = CM.remainM > 999 ? (CM.remainM / 1000).toFixed(1) + TL(' كم', ' km') : CM.remainM + TL(' م', ' m');
  }
  var stepNow = CM.prog > 0.9 ? 4 : (CM.prog > 0.12 ? 3 : (CM.prog > 0 ? 2 : 1));
  if (CM.lastStep !== stepNow){ CM.lastStep = stepNow; renderTrack(); }
  if (CM.prog >= 1) cmArrive();
}
/* وصول الدليفري — حالة واضحة قبل شاشة التقييم */
function cmArrive(){
  if (CM.stage !== 'track') return;
  CM.stage = 'arrived';
  CM.prog = 1;
  CM.remainM = 0;
  if (CM.late){
    CM.cashback = 0;
    CM.penalty = Math.round(CM.total * 0.15);
    S.cash -= CM.penalty;
    S.rating = Math.max(3, S.rating - 0.1);
    save();
  }
  /* الكاش باك المعلن في التأكيد بيتحسب هنا — مش معلّق على التقييم */
  if (!CM.late && CM.cashback > 0 && !CM.cbPaid){
    CM.cbPaid = true;
    S.cash += CM.cashback;
    S.tx = S.tx || [];
    S.tx.unshift({ t:'كاش باك', a:CM.cashback });
    if (S.tx.length > 20) S.tx.length = 20;
    save(); updateHud();
  }
  var last = (CM.route && CM.route.pts && CM.route.pts.length) ? CM.route.pts[CM.route.pts.length - 1] : null;
  if (CMAP.drv){
    if (last) CMAP.drv.setLatLng(last);
    CMAP.drv.setIcon(courierIcon({ col:'#009767', arrived:true }));
  }
  if (CMAP.route) CMAP.route.setStyle({ color:'#009767', opacity:.6 });
  if (CMAP.casing) CMAP.casing.setStyle({ color:'#e8f5ee', opacity:.9 });
  if (CMAP.done && CM.route) CMAP.done.setLatLngs(CM.route.pts);
  var el = document.getElementById('cm-eta');
  if (el){ el.textContent = TL('وصل', 'Arrived'); el.className = 'badge open'; }
  renderTrack();
  var st = document.getElementById('track-status');
  if (st) st.textContent = TL('تم التوصيل — الدليفري واقف عند عنوانك', 'Delivered — the courier is at your address');
  banner(TL('الدليفري وصل', 'Courier arrived'), (CM.driver ? CM.driver.name : '') + ' · ' + TL('الأوردر عند الباب', 'Order at the door'), '#009767', true);
  sfx('ok');
  setTimeout(function(){
    if (CM.stage !== 'arrived') return;
    CM.stage = 'rate';
    renderRate();
    showScreen('screen-rate');
  }, 1900);
}


/* ---------- رسم المسار والتتبع على الخريطة ---------- */
function drawRoute(){
  if (!CM.on || !CM.path || CM.path.length < 2) return;
  var i, a, b, pts = [];
  for (i = 0; i < CM.path.length; i++){
    var p = CM.path[i];
    if (!toCam(p.x, 0.1, p.z)) { pts.push(null); continue; }
    pts.push({ x: sxOf(), y: syOf() });
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (i = 0; i < pts.length - 1; i++){
    a = pts[i]; b = pts[i + 1];
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(10,20,30,.55)';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(79,209,255,.95)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  var s = CM.path[0], e = CM.path[CM.path.length - 1];
  if (toCam(s.x, 0, s.z)) drawPin(sxOf(), syOf(), FOCAL / PZ, '#ffb020', 'المطعم');
  if (toCam(e.x, 0, e.z)) drawPin(sxOf(), syOf(), FOCAL / PZ, '#31d18b', 'العميل');
  if (toCam(bike.x, 0, bike.z)){
    var px = sxOf(), py = syOf(), sc2 = Math.max(0.4, (FOCAL / PZ) / 40);
    var pulse = 0.6 + 0.4 * Math.sin(Date.now() / 260);
    ctx.beginPath();
    ctx.arc(px, py - 10 * sc2, Math.max(14, 26 * sc2), 0, 6.284);
    ctx.strokeStyle = 'rgba(79,209,255,' + (0.35 + 0.45 * pulse) + ')';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/* تغيير اللغة يعيد رسم الشاشة المفتوحة */
window.onLangChanged = function(){
  try {
    if (CM.on){
      if (CM.stage === 'track' || CM.stage === 'arrived') renderTrack();
      else if (CM.stage === 'home') renderHome();
      else if (CM.stage === 'store') renderStore();
      else if (CM.stage === 'confirm') renderConfirm();
      else if (CM.stage === 'rate') renderRate();
    }
    var t = document.getElementById('screen-title');
    if (t && t.className.indexOf('on') >= 0) renderTitle();
    var hm = document.getElementById('screen-home');
    if (hm && hm.className.indexOf('on') >= 0) renderHome();
    var cp = document.getElementById('screen-company');
    if (cp && cp.className.indexOf('on') >= 0 && window.coRender) coRender();
  } catch(e){}
};

/* خطافات للتجربة والتصوير */
window.MO_DEBUG = {
  buyVehicle: function(id){ buyVehicle(id); },
  vehId: function(){ return myVehId(); },
  maxSpd: function(){ return maxSpd(); },
  obs: function(){ return { potholes: OBS.potholes.length, closed: OBS.closed.length, cars: cars.length }; },
  places: function(){ var a=[],i; for(i=0;i<PLACES.length;i++) a.push([PLACES[i].x, PLACES[i].z]); return {geo:GEO, pts:a}; },
  start: function(){ startShift(); },
  makeOffer: function(nego){ if (!offer && !order){ makeOffer(); if (nego && offer && !offer.nego){ offer.pay = Math.max(35, offer.pay); offer.nego = true; showOffer(); } } },
  accept: function(){ acceptOffer(); },
  pickup: function(){ tryPickup(); },
  deliver: function(){ finishDelivery(); },
  snap: function(x, z, h){
    bike.x = x; bike.z = z; bike.h = h || 0; bike.spd = 0;
    cam.h = bike.h; cam.x = x - Math.sin(bike.h) * cam.back; cam.z = z - Math.cos(bike.h) * cam.back;
  },
  approach: function(d){
    if (!target) return;
    var kx = Math.round(target.x / P), kz = Math.round(target.z / P);
    var onVertical = Math.abs(target.x - kx * P) < Math.abs(target.z - kz * P);
    if (onVertical) MO_DEBUG.snap(kx * P, target.z - d, 0);
    else MO_DEBUG.snap(target.x - d, kz * P, Math.PI / 2);
  },
  toTarget: function(off){
    if (!target) return;
    var o = off === undefined ? 9 : off;
    var a = Math.atan2(target.x - bike.x, target.z - bike.z);
    MO_DEBUG.snap(target.x - Math.sin(a) * o, target.z - Math.cos(a) * o, a);
  },
  setTime: function(t){ if (order) order.timeLeft = t; },
  ride: function(sec, gas){
    keys.gas = gas !== false;
    for (var i = 0; i < sec * 30; i++) update(1/30);
    keys.gas = false;
  },
  state: function(){
    return {
      running: running, cash: S.cash, rating: S.rating, lvl: S.lvl, shift: shift,
      order: order ? { phase: order.phase, timeLeft: order.timeLeft, pay: order.pay } : null,
      offer: offer ? { pay: offer.pay, dist: offer.dist, nego: !!offer.nego, items: offer.items, limit: offer.limit, dest: offer.cust.name, role: offer.cust.type.role } : null,
      target: target, bike: { x: bike.x, z: bike.z, h: bike.h },
      places: PLACES.length, faces: faces.length
    };
  },
  customer: function(){ cmEnter(); },
  co: function(){ return { orders: CO.orders.length, fleet: CO.fleet.map(function(f){ return f.name + ':' + f.status; }),
    cash: S.cash, done: CO.completed, today: CO.todayCash, failed: CO.failed }; },
  coEnter: function(){ coEnter(); },
  coAssign: function(o, d){ coAssign(o, d); coRender(); },
  cm: function(){ return { stage: CM.stage, cart: CM.cart, total: CM.total, driver: CM.driver && CM.driver.name, eta: CM.eta, t: CM.t }; },
  pay: function(){ cmPay(); },
  cmFast: function(sec){ for (var i=0;i<sec*10;i++) cmUpdate(0.1); return CM.stage; },
  track: function(){
    var at = (CM.route && CM.route.pts) ? routeAt(CM.route.pts, CM.prog) : null;
    return { stage:CM.stage, routeState:CM.routeState, src:CM.route ? CM.route.src : null,
      meters:CM.route ? CM.route.meters : 0, pts:CM.route ? CM.route.pts.length : 0,
      snap:CM.route && CM.route.snap ? CM.route.snap : null,
      prog:Math.round(CM.prog * 1000) / 1000, eta:CM.eta, t:Math.round(CM.t * 10) / 10,
      remain:CM.remainM, ll:at ? [Math.round(at.ll[0]*1e5)/1e5, Math.round(at.ll[1]*1e5)/1e5] : null,
      brg:at ? Math.round(at.brg) : null, tileFail:CMAP.tileFail };
  },
  capmap: function(){
    return { on:CAPM.on, big:CAPM.big, pts:CAPM.data && CAPM.data.pts ? CAPM.data.pts.length : 0,
      src:CAPM.data ? CAPM.data.src : null, remain:CAPM.remain, tileFail:CAPM.tileFail };
  },
  capMapToggle: function(){ capMapToggle(); },
  cmapDbg: function(){
    if (!CMAP.m) return null;
    var svg = document.querySelector('#cm-map .leaflet-overlay-pane svg');
    var el = document.getElementById('cm-map');
    var sz = CMAP.m.getSize();
    return { size:[sz.x, sz.y], cw:el.clientWidth, ch:el.clientHeight,
      zoom:CMAP.m.getZoom(), center:CMAP.m.getCenter(),
      svg:[svg && svg.getAttribute('width'), svg && svg.getAttribute('height'), svg && svg.getAttribute('viewBox')],
      svgRect: svg ? svg.getBoundingClientRect().toJSON() : null,
      pathRect: (function(){ var q = document.querySelector('#cm-map .leaflet-overlay-pane path'); return q ? q.getBoundingClientRect().toJSON() : null; })(),
      mapRect: el.getBoundingClientRect().toJSON(), fit:CMAP.fitDbg || null };
  },
  routeInfo: function(){ return { cache:Object.keys(ROUTE.cache).length }; },
  near: function(){ if (target) MO_DEBUG.snap(target.x, target.z - 3, 0); },
  rate: function(n){ cmSubmitRating(n); },
  theme: function(id){ applyTheme(id); buildPlaces(); buildSprites(); },
  buyAsset: function(id){ buyAsset(id); },
  shop: function(){ renderShop(); showScreen('screen-shop'); },
  passive: function(sec){
    var a = S.cash;
    for (var i = 0; i < sec * 10; i++) creditPassive(0.1);
    return { from: a, to: S.cash, income: incomePerMin() };
  },
  fps: function(){
    return new Promise(function(res){
      var n = 0, t0 = 0;
      function tick(t){ if (!t0) t0 = t; n++; if (t - t0 < 1500) requestAnimationFrame(tick); else res(Math.round(n / ((t - t0) / 1000))); }
      requestAnimationFrame(tick);
    });
  },
  dbg: function(){ return { spd: bike.spd, keys: keys, hits: hitCount, onRoad: isOnRoad(bike.x, bike.z), h: bike.h }; },
  income: function(){ return { perMin: incomePerMin(), share: passiveShare(), assets: S.assets, cash: S.cash }; }
};

/* ============================================================
   شركة التوصيل — إدارة الأسطول
   ============================================================ */
var CO = { on:false, orders:[], fleet:[], nextOrder:3, completed:0, failed:0, todayCash:0, nid:0, timer:null, tickN:0 };

/* ================= خريطة Leaflet الحقيقية ================= */
var GEO = { lat: 29.9762, lng: 32.5148, k: 0.000085 };
var LMAP = { m:null, route:null, drivers:{}, stores:{}, custs:{} };
function toLL(x, z){ return [GEO.lat + z * GEO.k, GEO.lng + x * GEO.k]; }
function vehSrc(veh){ return veh >= 2 ? 'vehicles/car-clean.png' : (veh === 1 ? 'vehicles/motorcycle-clean.png' : 'vehicles/bicycle-clean.png'); }
function vehIcon(veh){
  return L.divIcon({ className:'vehpin', html:'<img src="' + vehSrc(veh) + '" alt="">', iconSize:[30,30], iconAnchor:[15,15] });
}
var PIN_SVG = {
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linejoin="round"><path d="M4 10h16v10H4z"/><path d="M3.4 10 6 5h12l2.6 5"/></svg>',
  cust: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"><circle cx="12" cy="7.6" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>'
};
function pinIcon(col, glyph){
  var inner = PIN_SVG[glyph] || ('<span>' + glyph + '</span>');
  return L.divIcon({ className:'', html:'<div class="mkpin" style="background:' + col + '"><i>' + inner + '</i></div>', iconSize:[28,28], iconAnchor:[14,28] });
}
function fromLL(ll){ return { x:(ll[1] - GEO.lng) / GEO.k, z:(ll[0] - GEO.lat) / GEO.k }; }

/* ================= محرك المسار على الشوارع الحقيقية ================= */
var ROUTE = { cache:{}, pending:{}, key:'mo_route_cache_v1', loaded:false };
function routeCacheLoad(){
  if (ROUTE.loaded) return;
  ROUTE.loaded = true;
  try {
    var raw = localStorage.getItem(ROUTE.key), j, k;
    if (!raw) return;
    j = JSON.parse(raw);
    for (k in j) if (j.hasOwnProperty(k) && j[k] && j[k].pts && j[k].pts.length > 1) ROUTE.cache[k] = j[k];
  } catch(e){}
}
function routeCacheSave(){
  try {
    var keys = Object.keys(ROUTE.cache), i;
    if (keys.length > 20){
      keys.sort(function(a, b){ return (ROUTE.cache[a].at || 0) - (ROUTE.cache[b].at || 0); });
      for (i = 0; i < keys.length - 20; i++) delete ROUTE.cache[keys[i]];
    }
    localStorage.setItem(ROUTE.key, JSON.stringify(ROUTE.cache));
  } catch(e){}
}
function routeLLKey(a, b){
  return a[0].toFixed(5) + ',' + a[1].toFixed(5) + '|' + b[0].toFixed(5) + ',' + b[1].toFixed(5);
}
function havM(a, b){
  var R = 6371000, dLat = (b[0] - a[0]) * Math.PI / 180, dLng = (b[1] - a[1]) * Math.PI / 180;
  var la = a[0] * Math.PI / 180, lb = b[0] * Math.PI / 180;
  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la) * Math.cos(lb) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function routeLen(pts){
  var d = 0, i;
  for (i = 1; i < pts.length; i++) d += havM(pts[i - 1], pts[i]);
  return d;
}
function bearingOf(a, b){
  var y = Math.sin((b[1] - a[1]) * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180);
  var x = Math.cos(a[0] * Math.PI / 180) * Math.sin(b[0] * Math.PI / 180) -
          Math.sin(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.cos((b[1] - a[1]) * Math.PI / 180);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
/* مسار بديل من غير شبكة: ماشي على شبكة شوارع المدينة نفسها (مش خط مايل) */
function gridRoute(a, b){
  var A = fromLL(a), B2 = fromLL(b);
  var xs = Math.round(A.x / P) * P, xe = Math.round(B2.x / P) * P;
  var zm = Math.round(((A.z + B2.z) / 2) / P) * P;
  var raw = [[A.x, A.z], [xs, A.z], [xs, zm], [xe, zm], [xe, B2.z], [B2.x, B2.z]];
  var pts = [], i, last = null;
  for (i = 0; i < raw.length; i++){
    if (last && Math.abs(raw[i][0] - last[0]) < 0.6 && Math.abs(raw[i][1] - last[1]) < 0.6) continue;
    last = raw[i];
    pts.push(toLL(last[0], last[1]));
  }
  if (pts.length < 2) pts = [a, b];
  var m = routeLen(pts);
  return { pts:pts, meters:Math.round(m), secs:Math.round(m / 7.5), src:'grid', at:Date.now() };
}
function osrmURL(host, a, b){
  return 'https://' + host + '/route/v1/driving/' + a[1].toFixed(5) + ',' + a[0].toFixed(5) + ';' +
         b[1].toFixed(5) + ',' + b[0].toFixed(5) + '?overview=full&geometries=geojson&alternatives=false&steps=false';
}
function routeFetch(a, b, cb){
  routeCacheLoad();
  var key = routeLLKey(a, b);
  if (ROUTE.cache[key]) return cb(ROUTE.cache[key]);
  if (ROUTE.pending[key]){ ROUTE.pending[key].push(cb); return; }
  ROUTE.pending[key] = [cb];
  var hosts = ['router.project-osrm.org', 'routing.openstreetmap.de/routed-car'], hi = 0;
  function done(res){
    var q = ROUTE.pending[key] || [], i;
    delete ROUTE.pending[key];
    if (res.src === 'osrm'){ ROUTE.cache[key] = res; routeCacheSave(); }
    for (i = 0; i < q.length; i++) { try { q[i](res); } catch(e){} }
  }
  function attempt(){
    if (hi >= hosts.length){ done(gridRoute(a, b)); return; }
    var host = hosts[hi++], ctl = null, timer = null;
    try { ctl = new AbortController(); timer = setTimeout(function(){ try { ctl.abort(); } catch(e){} }, 4500); } catch(e){}
    fetch(osrmURL(host, a, b), ctl ? { signal:ctl.signal } : {}).then(function(r){
      if (!r.ok) throw 0;
      return r.json();
    }).then(function(j){
      if (timer) clearTimeout(timer);
      var r = j && j.routes && j.routes[0];
      if (!r || !r.geometry || !r.geometry.coordinates || r.geometry.coordinates.length < 2) throw 0;
      var c = r.geometry.coordinates, pts = [], i;
      for (i = 0; i < c.length; i++) pts.push([c[i][1], c[i][0]]);
      var wp = j.waypoints || [];
      done({ pts:pts, meters:Math.round(r.distance), secs:Math.round(r.duration), src:'osrm',
             snap:[wp[0] ? Math.round(wp[0].distance) : 0, wp[1] ? Math.round(wp[1].distance) : 0], at:Date.now() });
    }).catch(function(){
      if (timer) clearTimeout(timer);
      attempt();
    });
  }
  attempt();
}
/* نقطة على المسار عند نسبة من طوله، ومعاها اتجاه السير */
function routeAt(pts, frac){
  if (!pts || pts.length < 2) return null;
  if (frac <= 0) return { ll:pts[0], brg:bearingOf(pts[0], pts[1]), i:0 };
  if (frac >= 1) return { ll:pts[pts.length - 1], brg:bearingOf(pts[pts.length - 2], pts[pts.length - 1]), i:pts.length - 1 };
  var total = 0, segs = [], i, d;
  for (i = 1; i < pts.length; i++){ d = havM(pts[i - 1], pts[i]); segs.push(d); total += d; }
  if (total <= 0) return { ll:pts[0], brg:0, i:0 };
  var want = total * frac, acc = 0;
  for (i = 0; i < segs.length; i++){
    if (acc + segs[i] >= want){
      var t = segs[i] > 0 ? (want - acc) / segs[i] : 0;
      var p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      return { ll:p, brg:bearingOf(pts[i], pts[i + 1]), i:i + 1 };
    }
    acc += segs[i];
  }
  return { ll:pts[pts.length - 1], brg:bearingOf(pts[pts.length - 2], pts[pts.length - 1]), i:pts.length - 1 };
}
function routeSlice(pts, idx, fracPoint){
  if (!pts || !pts.length) return [];
  var out = [], i;
  for (i = 0; i <= Math.min(idx, pts.length - 1); i++) out.push(pts[i]);
  if (fracPoint) out.push(fracPoint);
  return out;
}
/* ================= أيقونة الدليفري ================= */
function courierSVG(col){
  return '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">' +
    '<ellipse cx="20" cy="21.5" rx="11" ry="15.5" fill="rgba(0,0,0,.16)"/>' +
    '<rect x="15.5" y="1.4" width="9" height="9" rx="4.2" fill="#161b21"/>' +
    '<rect x="15.5" y="29.6" width="9" height="9" rx="4.2" fill="#161b21"/>' +
    '<rect x="13.4" y="7.6" width="13.2" height="24.4" rx="6" fill="' + col + '" stroke="#0e1218" stroke-width="1.7"/>' +
    '<rect x="10.4" y="20.2" width="19.2" height="12.2" rx="3.6" fill="#ffcf4d" stroke="#0e1218" stroke-width="1.9"/>' +
    '<path d="M12.4 24.4h15.2" stroke="#0e1218" stroke-width="1.4" opacity=".45"/>' +
    '<circle cx="20" cy="13.6" r="5.1" fill="#2c3947" stroke="#0e1218" stroke-width="1.3"/>' +
    '<circle cx="20" cy="13.6" r="2.2" fill="#bfe3ff"/>' +
    '<path d="M9.4 9.4h21.2" stroke="#0e1218" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M9.4 9.4h21.2" stroke="#eef3f8" stroke-width="1.3" stroke-linecap="round"/>' +
    '</svg>';
}
function courierIcon(opt){
  opt = opt || {};
  var col = opt.col || '#f99c00';
  return L.divIcon({ className:'courierpin', html:
    '<div class="crwrap' + (opt.arrived ? ' arrived' : '') + '">' +
      '<span class="crhalo"></span>' +
      '<div class="crbody">' + courierSVG(col) + '</div>' +
      (opt.label ? '<span class="crtag">' + opt.label + '</span>' : '') +
    '</div>', iconSize:[40,40], iconAnchor:[20,20] });
}
function rotateCourier(mk, deg){
  if (!mk || !mk.getElement) return;
  var el = mk.getElement();
  if (!el) return;
  var b = el.querySelector('.crbody');
  if (b) b.style.transform = 'rotate(' + Math.round(deg) + 'deg)';
}
function coMapInit(){
  if (LMAP.m || !window.L) return;
  var el = document.getElementById('co-map');
  if (!el) return;
  var m = L.map(el, { zoomControl:false, attributionControl:true });
  m.setView(toLL(0, 0), 15);
  var tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, minZoom: 12, attribution: '&copy; OpenStreetMap'
  }).addTo(m);
  tiles.on('tileerror', function(){
    var w = document.querySelector('.mapwrap');
    if (w && w.className.indexOf('mapless') < 0) w.className = 'mapwrap mapless';
    if (w) mapNote(w, true);
  });
  LMAP.m = m;
  LMAP.route = L.polyline([], { color:'#f99c00', weight:5, opacity:.92 }).addTo(m);
  setTimeout(function(){ try { m.invalidateSize(); } catch(e){} }, 350);
}
function coMapFit(){
  if (!LMAP.m) return;
  var pts = [], i, o;
  for (i = 0; i < CO.fleet.length; i++){
    if (isFinite(CO.fleet[i].x)) pts.push(toLL(CO.fleet[i].x, CO.fleet[i].z));
  }
  for (i = 0; i < CO.orders.length; i++){
    o = CO.orders[i];
    if (o.driver){ pts.push(toLL(o.store.x, o.store.z)); pts.push(toLL(o.cust.x, o.cust.z)); }
  }
  if (pts.length < 2) return;
  try { LMAP.m.fitBounds(L.latLngBounds(pts), { paddingTopLeft:[44,74], paddingBottomRight:[44,44], maxZoom:15 }); } catch(e){}
}

function coMapSync(){
  if (!LMAP.m) return;
  var i, f, o;
  for (i = 0; i < CO.fleet.length; i++){
    f = CO.fleet[i];
    var mk = LMAP.drivers[f.id];
    if (!mk){
      mk = L.marker(toLL(f.x, f.z), { icon: vehIcon(f.veh || 0), interactive:false }).addTo(LMAP.m);
      mk.bindTooltip(f.name, { permanent:true, direction:'top', className:'mklabel', offset:[0,-12] });
      LMAP.drivers[f.id] = mk;
    } else {
      mk.setLatLng(toLL(f.x, f.z));
      if (mk._veh !== (f.veh || 0)){ mk._veh = (f.veh || 0); mk.setIcon(vehIcon(f.veh || 0)); }
    }
  }
  var routePts = [];
  for (i = 0; i < CO.orders.length; i++){
    o = CO.orders[i];
    if (!o.driver) continue;
    var sid = o.id + 's', cid = o.id + 'c';
    if (!LMAP.stores[sid]){
      LMAP.stores[sid] = L.marker(toLL(o.store.x, o.store.z), { icon: pinIcon('#f99c00', 'store'), interactive:false }).addTo(LMAP.m);
      LMAP.custs[cid] = L.marker(toLL(o.cust.x, o.cust.z), { icon: pinIcon('#009767', 'cust'), interactive:false }).addTo(LMAP.m);
    }
    var p = o.driver.path, k;
    for (k = 0; k < p.length; k++) routePts.push(toLL(p[k].x, p[k].z));
    routePts.push(null);
  }
  var clean = [], q;
  for (q = 0; q < routePts.length; q++) if (routePts[q]) clean.push(routePts[q]);
  LMAP.route.setLatLngs(clean);
  var sig = '';
  for (i = 0; i < CO.orders.length; i++) if (CO.orders[i].driver) sig += CO.orders[i].id + ',';
  sig += '|' + CO.fleet.length;
  if (sig !== LMAP.sig){ LMAP.sig = sig; coMapFit(); }
}

function coInit(){
  if (!PLACES.length) buildPlaces();
  CO.todayCash = S.coToday || 0;
  if (!S.fleet || !S.fleet.length){
    S.fleet = [];
    for (var i = 0; i < 2; i++){
      var d = DRIVERS[i];
      S.fleet.push({ id:d.id, name:d.name, col:d.col, rating:d.rating, veh:1 });
    }
    save();
  }
  if (CO.fleet.length) return;
  for (var j = 0; j < S.fleet.length; j++){
    var e = S.fleet[j];
    var st = PLACES[Math.floor(Math.random() * PLACES.length)];
    CO.fleet.push({ id:e.id, name:e.name, col:e.col, rating:e.rating, veh:e.veh || 0,
      spd: VEH[Math.min(2, e.veh || 0)].spd, status:'idle', order:null, path:null, seg:0,
      x:st.x, z:st.z, h:0, eta:0, t:0, earned:0, done:0, rides:0 });
  }
  coSpawn(); coSpawn();
}

function coHireCost(){ return 180 + 70 * Math.max(0, S.fleet.length - 2); }

function coHire(){
  var cost = coHireCost();
  if (S.cash < cost){ toast('محتاج ' + cost + ' كوينز عشان تعيّن دليفري'); return; }
  var name = HIRE_NAMES[(S.fleet.length * 3 + 1) % HIRE_NAMES.length];
  var cols = ['#4fd1ff', '#31d18b', '#ffb020', '#a78bfa', '#ff6b2c', '#ffd34d'];
  var id = 'h' + Date.now();
  S.cash -= cost;
  S.tx = S.tx || [];
  S.tx.unshift({ t:'تعيين دليفري — ' + name, a:-cost });
  S.fleet.push({ id:id, name:name, col:cols[S.fleet.length % cols.length], rating:4.2, veh:0 });
  save();
  var st = PLACES[Math.floor(Math.random() * PLACES.length)];
  CO.fleet.push({ id:id, name:name, col:cols[(S.fleet.length - 1) % cols.length], rating:4.2, veh:0,
    spd: VEH[0].spd, status:'idle', order:null, path:null, seg:0, x:st.x, z:st.z, h:0, eta:0, t:0, earned:0, done:0, rides:0 });
  toast('اتعيّن ' + name + ' في الأسطول');
  updateHud(); coRender();
}

function coUpgrade(did){
  var e = null, f = null, i;
  for (i = 0; i < S.fleet.length; i++) if (S.fleet[i].id === did) e = S.fleet[i];
  for (i = 0; i < CO.fleet.length; i++) if (CO.fleet[i].id === did) f = CO.fleet[i];
  if (!e) return;
  var nv = Math.min(2, (e.veh || 0) + 1);
  if (nv === (e.veh || 0)){ toast('الدليفري ده معاه أعلى عربية'); return; }
  var cost = VEH[nv].cost;
  if (S.cash < cost){ toast('محتاج ' + cost + ' كوينز'); return; }
  S.cash -= cost;
  S.tx = S.tx || [];
  S.tx.unshift({ t:VEH[nv].name + ' — ' + e.name, a:-cost });
  e.veh = nv;
  if (f){ f.veh = nv; f.spd = VEH[nv].spd; }
  save(); updateHud();
  toast(e.name + ' بقى معاه ' + VEH[nv].name);
  coRender();
}

function coSpawn(){
  var st = PLACES[Math.floor(Math.random() * PLACES.length)];
  var cu = PLACES[(PLACES.indexOf(st) + 5 + Math.floor(Math.random() * 9)) % PLACES.length];
  var dist = Math.hypot(cu.x - st.x, cu.z - st.z);
  CO.orders.push({ id:'o' + (++CO.nid), store:st, cust:cu, dist:dist,
    pay: Math.round(24 + dist * 0.16 + Math.random() * 12),
    ttl: 30 + Math.random() * 12, driver:null, t:0 });
}

function coAssign(oid, did){
  var o = null, f = null, i;
  for (i = 0; i < CO.orders.length; i++) if (CO.orders[i].id === oid) o = CO.orders[i];
  for (i = 0; i < CO.fleet.length; i++) if (CO.fleet[i].id === did) f = CO.fleet[i];
  if (!o || !f || o.driver || f.status !== 'idle') return;
  o.driver = f;
  f.status = 'busy'; f.order = o; f.path = buildPath(o.store, o.cust);
  f.seg = 0; f.t = 0; f.rides++;
  var d = 0;
  for (i = 1; i < f.path.length; i++) d += Math.hypot(f.path[i].x - f.path[i-1].x, f.path[i].z - f.path[i-1].z);
  f.eta = Math.max(5, Math.round(d / (15 * f.spd)));
  f.path[1] && (f.h = Math.atan2(f.path[1].x - f.path[0].x, f.path[1].z - f.path[0].z));
  sfx('ok');
}

function coComplete(f){
  var o = f.order; if (!o) return;
  var fee = 12;
  var profit = Math.max(0, o.pay - fee);
  S.cash += profit;
  S.tx = S.tx || [];
  S.tx.unshift({ t:'توصيل — ' + f.name, a: profit });
  if (S.tx.length > 20) S.tx.length = 20;
  CO.todayCash += profit; S.coToday = CO.todayCash; S.coDay = todayKey(); CO.completed++;
  /* توصيلة الأسطول بتغذي مهام اليوم كمان */
  S.mis.d1 = Math.min(5, S.mis.d1 + 1);
  S.mis.d2 = Math.min(3, S.mis.d2 + 1);
  if (S.rating >= 4.5) S.mis.d3 = Math.min(3, (S.mis.d3 || 0) + 1);
  S.deliveries = (S.deliveries || 0) + 1;
  checkMissions();
  f.earned += fee; f.done++;
  if (o.biz && o.food){
    bizInit();
    S.biz.today += o.food; S.biz.done = (S.biz.done || 0) + 1;
    S.cash += o.food;
    S.tx = S.tx || [];
    S.tx.unshift({ t:'مطعمي — طلب اتسلّم', a: o.food });
    if (S.tx.length > 20) S.tx.length = 20;
    if (document.getElementById('biz-body')) bizRender();
  }
  var idx = CO.orders.indexOf(o); if (idx >= 0) CO.orders.splice(idx, 1);
  f.status = 'idle'; f.order = null; f.path = null; f.seg = 0;
  save(); updateHud();
}

function coTick(dt){
  var i, f, o;
  CO.nextOrder -= dt;
  if (CO.nextOrder <= 0 && CO.orders.length < 4){ coSpawn(); CO.nextOrder = 7 + Math.random() * 6; }
  for (i = CO.orders.length - 1; i >= 0; i--){
    o = CO.orders[i];
    if (!o.driver){
      o.ttl -= dt;
      if (o.ttl <= 0){ CO.orders.splice(i, 1); CO.failed++; }
    }
  }
  for (i = 0; i < CO.fleet.length; i++){
    f = CO.fleet[i];
    if (f.status !== 'busy' || !f.path) continue;
    f.t += dt;
    var step = 15 * f.spd * dt;
    while (step > 0 && f.seg < f.path.length - 1){
      var a = f.path[f.seg], b = f.path[f.seg + 1];
      var segLen = Math.hypot(b.x - a.x, b.z - a.z);
      var remain = segLen - (b._p || 0);
      if (step < remain){ b._p = (b._p || 0) + step; step = 0; }
      else { step -= remain; b._p = segLen; f.seg++; }
    }
    var a2 = f.path[f.seg], b2 = f.path[f.seg + 1];
    var segLen2 = b2 ? Math.max(0.001, Math.hypot(b2.x - a2.x, b2.z - a2.z)) : 1;
    var pr = b2 ? Math.max(0, Math.min(1, (b2._p || 0) / segLen2)) : 1;
    f.x = a2.x + (b2 ? (b2.x - a2.x) * pr : 0);
    f.z = a2.z + (b2 ? (b2.z - a2.z) * pr : 0);
    if (b2) f.h = Math.atan2(b2.x - a2.x, b2.z - a2.z);
    if (f.seg >= f.path.length - 1) coComplete(f);
  }
}

/* خريطة الشركة: المدينة + الأسطول + الأوردرات */
function coDrawCity(c, w, h, pad){
  var sc = Math.min((w - pad * 2) / (HALF * 2), (h - pad * 2) / (HALF * 2));
  var cx = w / 2, cy = h / 2;
  function X(x){ return cx + x * sc; }
  function Z(z){ return cy - z * sc; }
  c.fillStyle = '#0b1219'; c.fillRect(0, 0, w, h);
  var half = B / 2, i;
  for (i = 0; i < blocks.length; i++){
    var b = blocks[i];
    c.fillStyle = '#22303d';
    c.fillRect(X(b.x - half), Z(b.z + half), B * sc, B * sc);
    c.strokeStyle = '#3a4d60'; c.lineWidth = 1;
    c.strokeRect(X(b.x - half) + 0.5, Z(b.z + half) + 0.5, B * sc - 1, B * sc - 1);
  }
  c.strokeStyle = '#4a5f73';
  c.lineWidth = Math.max(2, RW * sc);
  for (i = -SK; i <= SK; i++){
    c.beginPath(); c.moveTo(X(-HALF), Z(i * P)); c.lineTo(X(HALF), Z(i * P)); c.stroke();
    c.beginPath(); c.moveTo(X(i * P), Z(-HALF)); c.lineTo(X(i * P), Z(HALF)); c.stroke();
  }
  return { X: X, Z: Z, sc: sc };
}

function coDrawMap(){
  var cv = document.getElementById('co-map');
  if (!cv) return;
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr)){ cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  var c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  var m = coDrawCity(c, w, h, 8);
  var i, o, f;
  /* الأوردرات */
  for (i = 0; i < CO.orders.length; i++){
    o = CO.orders[i];
    if (!o.driver) continue;
    c.strokeStyle = 'rgba(79,209,255,.55)'; c.lineWidth = 2;
    c.beginPath();
    for (var k = 0; k < o.driver.path.length; k++){
      var q = o.driver.path[k];
      if (k === 0) c.moveTo(m.X(q.x), m.Z(q.z)); else c.lineTo(m.X(q.x), m.Z(q.z));
    }
    c.stroke();
    c.fillStyle = '#ffb020';
    c.beginPath(); c.arc(m.X(o.store.x), m.Z(o.store.z), 3, 0, 6.284); c.fill();
    c.fillStyle = '#31d18b';
    c.beginPath(); c.arc(m.X(o.cust.x), m.Z(o.cust.z), 3, 0, 6.284); c.fill();
  }
  /* الأسطول */
  for (i = 0; i < CO.fleet.length; i++){
    f = CO.fleet[i];
    var px = m.X(f.x), pz = m.Z(f.z);
    if (f.status === 'busy'){
      c.beginPath(); c.arc(px, pz, 8, 0, 6.284);
      c.strokeStyle = 'rgba(79,209,255,.35)'; c.lineWidth = 2; c.stroke();
    }
    c.fillStyle = f.col;
    c.beginPath(); c.arc(px, pz, 5.5, 0, 6.284); c.fill();
    c.strokeStyle = '#0b1219'; c.lineWidth = 1.5; c.stroke();
    c.font = '700 9px "Noto Kufi Arabic","Noto Sans Arabic",sans-serif';
    c.textAlign = 'center';
    var ly = (i % 2 === 0) ? pz + 15 : pz - 9;
    var tw = c.measureText(f.name).width;
    c.fillStyle = 'rgba(10,16,22,.85)';
    c.fillRect(px - tw / 2 - 2, ly - 8, tw + 4, 11);
    c.fillStyle = f.col;
    c.fillText(f.name, px, ly);
  }
}

function coRender(){
  var stats = document.getElementById('co-stats');
  var ordBox = document.getElementById('co-orders');
  var fltBox = document.getElementById('co-fleet');
  if (!stats || !ordBox || !fltBox) return;
  var idle = 0, busy = 0, i, j, f, o;
  for (i = 0; i < CO.fleet.length; i++){ if (CO.fleet[i].status === 'idle') idle++; else busy++; }

  var waiting0 = 0, running0 = 0;
  for (i = 0; i < CO.orders.length; i++){ if (CO.orders[i].driver) running0++; else waiting0++; }
  stats.innerHTML =
    '<div class="card big"><div class="cardrow"><b>رصيد الشركة</b><span class="badge open">شغالة</span></div>' +
      '<div class="bigcash">' + money(S.cash) + '</div>' +
      '<div class="cardsub">مكسب اليوم: ' + money(CO.todayCash) + '</div></div>' +
    '<div class="statgrid">' +
      '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg></span><span class="sv"><b>' + waiting0 + '</b><i>طلبات مستنية</i></span></div>' +
      '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><circle cx="5.5" cy="17.5" r="2.6"/><circle cx="18.5" cy="17.5" r="2.6"/><path d="M8 17.5h7.5M14 6h3l1.5 5"/><path d="M8 17.5 11 9h4"/></svg></span><span class="sv"><b>' + running0 + '</b><i>قيد التوصيل</i></span></div>' +
      '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span><span class="sv"><b>' + CO.completed + '</b><i>توصيلات مكتملة</i></span></div>' +
      '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.3a3.2 3.2 0 0 1 0 5.4"/><path d="M17.5 14.6A6.5 6.5 0 0 1 21.5 20"/></svg></span><span class="sv"><b>' + CO.fleet.length + '</b><i>دليفريين</i></span></div>' +
    '</div>';

  var waiting = [], running = [];
  for (i = 0; i < CO.orders.length; i++) (CO.orders[i].driver ? running : waiting).push(CO.orders[i]);

  var h = '<div class="sect">طلبات مستنية توزيع (' + waiting.length + ')</div>';
  if (!waiting.length){
    h += '<div class="card empty">مفيش طلبات مستنية — وزّعت كل اللي جالك.</div>';
  } else {
    for (i = 0; i < waiting.length; i++){
      o = waiting[i];
      h += '<div class="card ocard">' +
           '<div class="cardrow"><b>' + o.store.name + '</b><span class="badge go">' + o.pay + ' كوينز</span></div>' +
           '<div class="cardsub">إلى ' + o.cust.name + ' · ' + Math.round(o.dist * 3.4) + ' م · يستنى ' + Math.max(0, Math.ceil(o.ttl)) + ' ث</div>' +
           '<div class="chiprow">';
      for (j = 0; j < CO.fleet.length; j++){
        f = CO.fleet[j];
        if (f.status === 'idle') h += '<button class="dchip" data-assign="' + o.id + ':' + f.id + '" type="button">' + f.name + ' · ' + Math.max(5, Math.round(o.dist / (15 * f.spd))) + ' ث</button>';
      }
      if (idle === 0) h += '<span class="cardsub">كل الدليفريين مشغولين</span>';
      h += '</div></div>';
    }
  }

  h += '<div class="sect">أوردرات شغالة (' + running.length + ')</div>';
  if (!running.length){
    h += '<div class="card empty">مفيش أوردر في الطريق.</div>';
  } else {
    for (i = 0; i < running.length; i++){
      o = running[i]; f = o.driver;
      var left = Math.max(0, Math.ceil(f.eta - f.t));
      h += '<div class="card ocard">' +
           '<div class="cardrow"><b>' + f.name + ' → ' + o.cust.name + '</b><span class="badge">' + left + ' ث</span></div>' +
           '<div class="cardsub">من ' + o.store.name + ' · ' + o.pay + ' كوينز</div></div>';
    }
  }
  ordBox.innerHTML = h;

  var fh = '<div class="sect">الأسطول (' + CO.fleet.length + ' دليفري)</div>';
  for (i = 0; i < CO.fleet.length; i++){
    f = CO.fleet[i];
    var stTxt = f.status === 'idle' ? 'متاح' : ('في أوردر · باقي ' + Math.max(0, Math.ceil(f.eta - f.t)) + ' ث');
    var vn = VEH[Math.min(2, f.veh || 0)];
    fh += '<div class="card ocard">' +
          '<div class="cardrow"><b>' + f.name + ' · ★ ' + f.rating.toFixed(1) + '</b><span class="badge">' + vn.name + '</span></div>' +
          '<div class="cardsub">' + stTxt + ' · ' + f.done + ' توصيلة · كسب ' + f.earned + ' كوينز</div>';
    if ((f.veh || 0) < 2){
      var nv = Math.min(2, (f.veh || 0) + 1);
      fh += '<button class="dchip" data-up="' + f.id + '" type="button">طوّر لـ' + VEH[nv].name + ' · ' + VEH[nv].cost + ' كوينز</button>';
    }
    fh += '</div>';
  }
  fh += '<button class="buy wide" id="co-hire" type="button">عيّن دليفري جديد · ' + coHireCost() + ' كوينز</button>';
  fltBox.innerHTML = fh;

  var bs = document.querySelectorAll('[data-assign]');
  for (i = 0; i < bs.length; i++){
    bs[i].onclick = function(){
      var v = this.getAttribute('data-assign').split(':');
      coAssign(v[0], v[1]); coRender(); coMapSync();
    };
  }
  var ups = document.querySelectorAll('[data-up]');
  for (i = 0; i < ups.length; i++) ups[i].onclick = function(){ coUpgrade(this.getAttribute('data-up')); };
  var hire = document.getElementById('co-hire');
  if (hire) hire.onclick = function(){ coHire(); };
  coMapSync();
}

function coEnter(){
  coInit();
  coBuildScreens();
  CM.on = true; CM.stage = 'home';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('controls').style.display = 'none';
  document.getElementById('minimap').style.display = 'none';
  var lw = document.getElementById('langwrap');
  if (lw) lw.style.display = 'none';
  coRender();
  showScreen('screen-company');
  coMapInit();
  coMapSync();
  if (CO.timer) clearInterval(CO.timer);
  CO.timer = setInterval(function(){
    coTick(0.2);
    coMapSync();
    CO.tickN++;
    if (CO.tickN % 5 === 0) coRender();
  }, 200);
}

function coExit(){
  CM.on = false;
  if (CO.timer){ clearInterval(CO.timer); CO.timer = null; }
  var lw = document.getElementById('langwrap');
  if (lw) lw.style.display = 'flex';
  renderTitle();
  showScreen('screen-title');
}

function coBuildScreens(){
  if (document.getElementById('screen-company')) return;
  var app = document.getElementById('app');
  var d = document.createElement('div');
  d.innerHTML =
    '<div class="screen adminui" data-base="screen adminui" id="screen-company">' +
      '<div class="panelhead"><h2>شركة ميك أوردر</h2><button class="back" id="co-close" type="button">رجوع</button></div>' +
      '<div class="list" id="co-body">' +
        '<div id="co-stats"></div>' +
        '<div class="mapwrap"><div id="co-map"></div></div>' +
        '<div class="maplegend"><span><i class="dot" style="background:#f99c00"></i>المتجر</span><span><i class="dot" style="background:#009767"></i>العميل</span><span><img src="vehicles/motorcycle-clean.png" alt="">الدليفري</span><span class="maphint">خريطة حقيقية — شوارع السويس</span></div>' +
        '<div id="co-orders"></div>' +
        '<div id="co-fleet"></div>' +
      '</div>' +
    '</div>';
  while (d.firstChild) app.appendChild(d.firstChild);
  document.getElementById('co-close').onclick = function(){ coExit(); };
}



/* ================= خريطة الكابتن — اللاعب هو اللي ماشي على الخريطة ================= */
var CAPM = { m:null, line:null, data:null, done:null, drv:null, dest:null, conns:[], on:false, big:false,
             key:'', origin:null, tileFail:false, tick:0, remain:0, sig:'' };
function capMapWant(){
  return !!(running && order && target && !CM.on && S.player && S.player.role === 'captain' &&
            !document.body.className.match(/screenup/));
}
function capMapInit(){
  if (!window.L) return;
  var el = document.getElementById('capmap-el');
  if (!el) return;
  if (!el.clientWidth || !el.clientHeight){ setTimeout(capMapInit, 140); return; }
  if (CAPM.m && !CAPM.m.getSize().x){
    try { CAPM.m.remove(); } catch(e){}
    CAPM.m = null; CAPM.line = null; CAPM.done = null; CAPM.casing = null; CAPM.drv = null; CAPM.dest = null; CAPM.conns = []; CAPM.sig = ''; CAPM.data = null;
  }
  if (CAPM.m) return;
  var m = L.map(el, { zoomControl:false, attributionControl:true, scrollWheelZoom:false });
  m.setView(toLL(bike.x, bike.z), 16);
  var tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom:19, minZoom:12, attribution:'&copy; OSM'
  }).addTo(m);
  tiles.on('tileerror', function(){ capMapTilesFailed(); });
  CAPM.casing = L.polyline([], { color:'#ffffff', weight:9, opacity:.85, lineCap:'round', lineJoin:'round' }).addTo(m);
  CAPM.line = L.polyline([], { color:'#ff6b2c', weight:5.5, opacity:.95, lineCap:'round', lineJoin:'round' }).addTo(m);
  CAPM.done  = L.polyline([], { color:'#009767', weight:5.5, opacity:.9, lineCap:'round' }).addTo(m);
  CAPM.m = m;
  m.on('click', function(){ if (!CAPM.big) capMapToggle(); });
  var x = document.getElementById('capmap-x');
  if (x) x.onclick = function(e){ e.stopPropagation(); if (CAPM.big) capMapToggle(); };
  setTimeout(function(){ try { m.invalidateSize(); } catch(e){} }, 200);
}
function capMapTilesFailed(){
  if (CAPM.tileFail) return;
  CAPM.tileFail = true;
  mapNote(document.getElementById('capmap'), true);
  var el = document.getElementById('capmap');
  if (el) el.className = (el.className.indexOf('on') >= 0 ? 'on' : '') + (CAPM.big ? ' big' : '') + ' mapless';
}
function capMapShow(on){
  var el = document.getElementById('capmap');
  if (!el) return;
  CAPM.on = on;
  el.className = on ? ('on' + (CAPM.big ? ' big' : '') + (CAPM.tileFail ? ' mapless' : '')) : '';
  if (on){
    capMapInit();
    setTimeout(function(){ try { CAPM.m.invalidateSize(); } catch(e){} CAPM.sized = true; capMapDraw(); capMapFit(); }, 180);
  }
}
function capMapToggle(){
  if (!CAPM.on) return;
  CAPM.big = !CAPM.big;
  var el = document.getElementById('capmap');
  if (el) el.className = 'on' + (CAPM.big ? ' big' : '') + (CAPM.tileFail ? ' mapless' : '');
  setTimeout(function(){ try { CAPM.m.invalidateSize(); } catch(e){} capMapFit(); }, 200);
  sfx('ok');
}
function capMapKey(){ return target ? (Math.round(target.x) + ':' + Math.round(target.z)) : ''; }
function capMapFit(){
  if (!CAPM.m || !target) return;
  var pts = [toLL(bike.x, bike.z), toLL(target.x, target.z)], i;
  if (CAPM.data && CAPM.data.pts) for (i = 0; i < CAPM.data.pts.length; i += 4) pts.push(CAPM.data.pts[i]);
  try { CAPM.m.fitBounds(L.latLngBounds(pts), { padding:[26, 26], maxZoom:16 }); } catch(e){}
}
function capMapDraw(){
  if (!CAPM.m || !target || !CAPM.data || !CAPM.data.pts || CAPM.data.pts.length < 2) return;
  if (!CAPM.sized || !CAPM.m.getSize().x){
    try { CAPM.m.invalidateSize(); } catch(e){}
    CAPM.sized = (CAPM.m.getSize().x > 0);
  }
  var a = toLL(bike.x, bike.z), b = toLL(target.x, target.z), pts = CAPM.data.pts;
  CAPM.line.setLatLngs(pts);
  if (CAPM.casing) CAPM.casing.setLatLngs(pts);
  if (!CAPM.drv) CAPM.drv = L.marker(a, { icon: courierIcon({ col:'#4fd1ff' }), interactive:false, zIndexOffset:600 }).addTo(CAPM.m);
  if (!CAPM.dest) CAPM.dest = L.marker(b, { icon: pinIcon('#ffd34d', 'cust'), interactive:false }).addTo(CAPM.m);
  else CAPM.dest.setLatLng(b);
  if (havM(a, pts[0]) > 22){
    if (!CAPM.conns[0]) CAPM.conns[0] = L.polyline([], { color:'#111418', weight:2, opacity:.35, dashArray:'3 6' }).addTo(CAPM.m);
    CAPM.conns[0].setLatLngs([a, pts[0]]);
  } else if (CAPM.conns[0]) CAPM.conns[0].setLatLngs([]);
  CAPM.needDraw = false;
}
function capMapRoute(){
  if (!target) return;
  var o = CAPM.origin;
  if (CAPM.key === capMapKey() && o && Math.hypot(bike.x - o.x, bike.z - o.z) < 60) return;
  CAPM.key = capMapKey();
  CAPM.origin = { x:bike.x, z:bike.z };
  var a = toLL(bike.x, bike.z), b = toLL(target.x, target.z);
  routeFetch(a, b, function(res){
    if (CAPM.key !== capMapKey()) return;
    CAPM.data = res;
    CAPM.needDraw = true;
    if (!CAPM.m) return;
    capMapDraw();
    var sig = CAPM.key + ':' + res.meters;
    if (sig !== CAPM.sig){ CAPM.sig = sig; capMapFit(); }
  });
}
function capMapRemain(pll){
  if (!CAPM.data || !CAPM.data.pts || CAPM.data.pts.length < 2) return;
  var pts = CAPM.data.pts, best = 0, bestD = 1e12, i, d;
  for (i = 0; i < pts.length; i++){ d = havM(pll, pts[i]); if (d < bestD){ bestD = d; best = i; } }
  var m = 0;
  for (i = best; i < pts.length - 1; i++) m += havM(pts[i], pts[i + 1]);
  CAPM.remain = Math.round(m);
}
function capMapTick(dt){
  var want = capMapWant();
  if (want !== CAPM.on) capMapShow(want);
  if (!CAPM.on || !CAPM.m) return;
  var pll = toLL(bike.x, bike.z);
  if (CAPM.drv){ CAPM.drv.setLatLng(pll); rotateCourier(CAPM.drv, bike.h * 180 / Math.PI); }
  CAPM.tick += dt;
  if (CAPM.tick < 0.4) return;
  CAPM.tick = 0;
  capMapRoute();
  if (CAPM.needDraw) capMapDraw();
  capMapRemain(pll);
  var b = CAPM.m.getBounds().pad(-0.3);
  if (!b.contains(pll)){ try { CAPM.m.panTo(pll, { animate:true, duration:.5 }); } catch(e){ try { CAPM.m.panTo(pll); } catch(e2){} } }
  var chip = document.getElementById('capmap-dist');
  if (chip){
    var r = CAPM.remain > 0 ? CAPM.remain : Math.round(havM(pll, toLL(target.x, target.z)));
    chip.textContent = r > 999 ? (r / 1000).toFixed(1) + TL(' كم', ' km') : r + TL(' م', ' m');
  }
}

/* ============================================================
   وضع التاجر — مطعم بيديره اللاعب، وبيحتاج الأسطول يوصّل
   ============================================================ */
var BIZ = { orders:[], timer:null, nid:0, tickN:0 };
var BIZ_CUST = ['محمد سيد','هدى فتحي','أحمد كمال','سلمى عبد الله','كريم فؤاد','نور حسن','طارق منير','مي إبراهيم','يوسف رامي','دعاء علي'];

function bizInit(){
  if (!S.biz) S.biz = { lvl:1, today:0, day:todayKey(), done:0 };
  if (S.biz.day !== todayKey()){ S.biz.day = todayKey(); S.biz.today = 0; S.biz.done = 0; }
}
function bizUpgradeCost(){ return 320 * (S.biz.lvl || 1); }
function bizPrepTime(){ return Math.max(3.5, 7 - (S.biz.lvl - 1) * 0.8); }

function bizBuildScreens(){
  if (document.getElementById('screen-biz')) return;
  var app = document.getElementById('app');
  var d = document.createElement('div');
  d.innerHTML =
    '<div class="screen adminui" data-base="screen adminui" id="screen-biz">' +
      '<div class="panelhead"><h2>مطعمي</h2><button class="back" id="biz-close" type="button">رجوع</button></div>' +
      '<div class="list" id="biz-body"></div>' +
    '</div>';
  while (d.firstChild) app.appendChild(d.firstChild);
  document.getElementById('biz-close').onclick = function(){ bizExit(); };
}

function bizEnter(){
  bizInit();
  if (!PLACES.length) buildPlaces();
  if (!document.getElementById('screen-biz')) bizBuildScreens();
  if (!BIZ.orders.length){ bizSpawn(); bizSpawn(); }
  bizRender();
  showScreen('screen-biz');
  if (BIZ.timer) clearInterval(BIZ.timer);
  BIZ.timer = setInterval(function(){
    bizTick(0.2);
    BIZ.tickN++;
    if (BIZ.tickN % 5 === 0) bizRender();
  }, 200);
}
function bizExit(){
  if (BIZ.timer){ clearInterval(BIZ.timer); BIZ.timer = null; }
  renderTitle();
  showScreen('screen-title');
}

function bizSpawn(){
  var lvl = S.biz.lvl || 1;
  var n = 1 + Math.floor(Math.random() * Math.min(3, lvl));
  var items = [], total = 0, i;
  for (i = 0; i < n; i++){
    var it = MENU[Math.floor(Math.random() * MENU.length)];
    var qty = 1 + Math.floor(Math.random() * 2);
    items.push({ name:it.name, qty:qty, price:it.price });
    total += it.price * qty;
  }
  BIZ.orders.push({
    id:'bz' + (++BIZ.nid),
    cust: BIZ_CUST[Math.floor(Math.random() * BIZ_CUST.length)],
    items: items, total: total,
    ttl: 34 + Math.random() * 16,
    state: 'new', t: 0, prep: bizPrepTime()
  });
}

function bizTick(dt){
  var keep = [], i, o;
  for (i = 0; i < BIZ.orders.length; i++){
    o = BIZ.orders[i];
    if (o.state === 'new'){
      o.ttl -= dt;
      if (o.ttl <= 0){ continue; }
    } else if (o.state === 'prep'){
      o.t += dt;
      if (o.t >= o.prep) o.state = 'ready';
    }
    keep.push(o);
  }
  BIZ.orders = keep;
  BIZ.t = (BIZ.t || 0) + dt;
  var every = Math.max(4.5, 9 - (S.biz.lvl - 1) * 1.2);
  if (BIZ.t > every){ BIZ.t = 0; if (BIZ.orders.length < 7) bizSpawn(); }
}

function bizAccept(id){
  var o = bizOrder(id);
  if (!o || o.state !== 'new') return;
  o.state = 'prep'; o.t = 0;
  sfx('ok'); bizRender();
}
function bizOrder(id){
  for (var i = 0; i < BIZ.orders.length; i++) if (BIZ.orders[i].id === id) return BIZ.orders[i];
  return null;
}
function bizHandoff(id){
  var o = bizOrder(id);
  if (!o || o.state !== 'ready') return;
  coInit();
  var pl = PLACES[Math.floor(Math.random() * PLACES.length)];
  var st = MY_REST || { x:0, z:0, name:'مطعمي' };
  var dist = Math.hypot(pl.x - st.x, pl.z - st.z);
  var pay = Math.round(18 + dist * 0.12 + (S.biz.lvl - 1) * 3);
  CO.orders.push({
    id:'b' + o.id, store:{ x:st.x, z:st.z, name:'مطعمك — أبو النور' },
    cust:{ x:pl.x, z:pl.z, name:o.cust }, dist:dist, pay:pay,
    ttl: 40, driver:null, t:0, biz:true, food:o.total
  });
  var idx = BIZ.orders.indexOf(o);
  if (idx >= 0) BIZ.orders.splice(idx, 1);
  toast('الطلب راح لطابور الشركة — عيّن دليفري');
  sfx('ok'); bizRender();
}

function bizUpgrade(){
  bizInit();
  var cost = bizUpgradeCost();
  if (S.cash < cost){ toast('محتاج ' + cost + ' كوينز عشان ترقّي المطعم'); return; }
  S.cash -= cost;
  S.biz.lvl++;
  S.tx = S.tx || [];
  S.tx.unshift({ t:'ترقية المطعم — مستوى ' + S.biz.lvl, a:-cost });
  save(); updateHud(); sfx('buy');
  toast('المطعم بقى مستوى ' + S.biz.lvl + ' — طلبات أكتر وأسرع');
  bizRender();
}

function bizRender(){
  var box = document.getElementById('biz-body');
  if (!box) return;
  bizInit();
  var i, o, j, nw = 0, pr = 0, rd = 0;
  for (i = 0; i < BIZ.orders.length; i++){
    if (BIZ.orders[i].state === 'new') nw++;
    else if (BIZ.orders[i].state === 'prep') pr++;
    else rd++;
  }
  var h = '';
  h += '<div class="card big"><div class="cardrow"><b>مطعمك — أبو النور</b><span class="badge open">مستوى ' + S.biz.lvl + '</span></div>' +
       '<div class="bigcash">' + money(S.biz.today) + '</div>' +
       '<div class="cardsub">إيراد المطعم النهاردة · ' + (S.biz.done || 0) + ' طلب اتسلّم</div></div>';
  h += '<div class="statgrid">' +
       '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg></span><span class="sv"><b>' + nw + '</b><i>طلبات جديدة</i></span></div>' +
       '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/></svg></span><span class="sv"><b>' + pr + '</b><i>في المطبخ</i></span></div>' +
       '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span><span class="sv"><b>' + rd + '</b><i>جاهز للتسليم</i></span></div>' +
       '<div class="statcard"><span class="si"><svg viewBox="0 0 24 24"><path d="M4 7h11l4 4v7H4z"/><path d="M4 11h11"/></svg></span><span class="sv"><b>' + (S.biz.done || 0) + '</b><i>اتسلّم</i></span></div>' +
       '</div>';

  h += '<div class="sect">الطلبات اللي جاية (' + BIZ.orders.length + ')</div>';
  if (!BIZ.orders.length){
    h += '<div class="card empty">مفيش طلبات دلوقتي — استنى شوية.</div>';
  } else {
    for (i = 0; i < BIZ.orders.length; i++){
      o = BIZ.orders[i];
      var badge = o.state === 'new' ? '<span class="badge go">جديد</span>' :
                  (o.state === 'prep' ? '<span class="badge">في المطبخ · ' + Math.max(0, Math.ceil(o.prep - o.t)) + ' ث</span>' :
                   '<span class="badge open">جاهز</span>');
      h += '<div class="card ocard"><div class="cardrow"><b>' + o.cust + '</b>' + badge + '</div>';
      var line = [];
      for (j = 0; j < o.items.length; j++) line.push(o.items[j].name + ' × ' + o.items[j].qty);
      h += '<div class="cardsub">' + line.join(' · ') + '</div>';
      h += '<div class="cardsub">' + money(o.total) + (o.state === 'new' ? ' · يستنى ' + Math.max(0, Math.ceil(o.ttl)) + ' ث' : '') + '</div>';
      h += '<div class="chiprow">';
      if (o.state === 'new') h += '<button class="dchip" data-biz-accept="' + o.id + '" type="button">اقبل الطلب</button>';
      else if (o.state === 'ready') h += '<button class="dchip" data-biz-hand="' + o.id + '" type="button">سلّمه للدليفري</button>';
      h += '</div></div>';
    }
  }

  h += '<div class="sect">المطعم</div>';
  h += '<div class="card"><div class="cardrow"><b>ترقية المطعم</b><span class="badge go">مستوى ' + S.biz.lvl + '</span></div>' +
       '<div class="cardsub">كل مستوى بيجيب طلبات أكتر، وأوردر أكبر، والمطبخ بيخلص أسرع.</div>' +
       '<button class="buy wide" id="biz-up" type="button">ترقية · ' + money(bizUpgradeCost()) + '</button></div>';
  box.innerHTML = h;

  var b1 = box.querySelectorAll('[data-biz-accept]'), b2 = box.querySelectorAll('[data-biz-hand]');
  for (i = 0; i < b1.length; i++) b1[i].onclick = function(){ bizAccept(this.getAttribute('data-biz-accept')); };
  for (i = 0; i < b2.length; i++) b2[i].onclick = function(){ bizHandoff(this.getAttribute('data-biz-hand')); };
  var up = document.getElementById('biz-up');
  if (up) up.onclick = function(){ bizUpgrade(); };
}

boot();
})();

/* أسلاك شاشة البداية */
(function(){
  var roles = document.querySelectorAll('.start-role');
  for (var i = 0; i < roles.length; i++){
    roles[i].onclick = function(){ if (window.startPick) window.startPick(this.getAttribute('data-role')); };
  }
  var vo = document.querySelectorAll('.vehopt');
  for (var k = 0; k < vo.length; k++){
    vo[k].onclick = function(){ if (window.startPickVeh) window.startPickVeh(this.getAttribute('data-veh')); };
  }
  var go = document.getElementById('start-go');
  if (go) go.onclick = function(){ if (window.startGo) window.startGo(); };
  var nm = document.getElementById('start-name');
  if (nm) nm.onkeydown = function(e){ if (e.key === 'Enter' && window.startGo) window.startGo(); };
})();
