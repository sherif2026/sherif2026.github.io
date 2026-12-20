/* Pearl Bay - world rendering. Everything here is drawn, nothing is a bitmap asset. */
(function () {
  'use strict';
  var G = window.G, ART = window.ART;
  var W = G.W, H = G.H, WATER_Y = G.WATER_Y;

  var SC = {
    gradSky: null, gradSea: null, gradDeep: null,
    clouds: [], bubbles: [], fish: [], shafts: [], lastLoc: null,
    ballon: null, balloonTimer: 6
  };

  SC.init = function () {
    SC.clouds = [
      { s: 0, x: 120, y: 90, sc: 1.05, v: 7 },
      { s: 1, x: 470, y: 60, sc: 0.8, v: 4.5 },
      { s: 2, x: 620, y: 170, sc: 0.7, v: 9 },
      { s: 0, x: 260, y: 210, sc: 0.55, v: 3 }
    ];
    for (var i = 0; i < 26; i++) {
      SC.bubbles.push({ x: Math.random() * W, y: WATER_Y + Math.random() * (H - WATER_Y), r: 1.5 + Math.random() * 4, v: 14 + Math.random() * 34, ph: Math.random() * 6.28 });
    }
    for (var f = 0; f < 5; f++) {
      SC.fish.push({ s: f % 3, x: Math.random() * W, y: WATER_Y + 90 + Math.random() * 420, sc: 0.5 + Math.random() * 0.5, v: (12 + Math.random() * 24) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 6.28 });
    }
    SC.shafts = [];
    for (var s = 0; s < 5; s++) SC.shafts.push({ x: 40 + s * 165, w: 60 + Math.random() * 60, ph: Math.random() * 6.28, g: null });
  };

  function skyGrad(ctx) {
    if (!SC.gradSky) {
      var g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
      g.addColorStop(0, '#3fa9dd');
      g.addColorStop(0.45, '#8fd6ef');
      g.addColorStop(1, '#dff3f8');
      SC.gradSky = g;
    }
    return SC.gradSky;
  }
  function seaGrad(ctx, loc) {
    if (!SC.gradSea || SC.lastLoc !== loc.key) {
      var g = ctx.createLinearGradient(0, WATER_Y, 0, H);
      g.addColorStop(0, loc.top);
      g.addColorStop(0.45, loc.deep);
      g.addColorStop(1, '#04141f');
      SC.gradSea = g;
      SC.lastLoc = loc.key;
    }
    return SC.gradSea;
  }

  function wavePath(ctx, y, amp, len, phase, flatTop) {
    ctx.beginPath();
    ctx.moveTo(-20, y + 40);
    ctx.lineTo(-20, y);
    for (var x = -20; x <= W + 20; x += 8) {
      var yy = y + Math.sin((x / len) + phase) * amp + Math.sin((x / (len * 0.37)) + phase * 1.7) * amp * 0.35;
      ctx.lineTo(x, yy);
    }
    ctx.lineTo(W + 20, y + 40);
    ctx.closePath();
  }

  SC.drawSky = function (ctx) {
    var loc = G.loc();
    var g = skyGrad(ctx);
    ctx.fillStyle = loc.key === 'night' ? '#0d2b45' : g;
    ctx.fillRect(0, 0, W, WATER_Y + 6);

    if (loc.key === 'night') {
      // stars
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (var i = 0; i < 60; i++) {
        var sx = (i * 137.5) % W, sy = (i * 53.7) % (WATER_Y - 120);
        var tw = 0.4 + 0.6 * Math.abs(Math.sin(G.t * 1.4 + i));
        ctx.globalAlpha = tw * 0.8;
        ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 6.28); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fdf6d8';
      ctx.beginPath(); ctx.arc(140, 120, 44, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(253,246,216,0.12)';
      ctx.beginPath(); ctx.arc(140, 120, 78, 0, 6.28); ctx.fill();
    } else {
      // sun
      var sunX = 600, sunY = 120;
      var sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
      sg.addColorStop(0, 'rgba(255,247,200,0.95)');
      sg.addColorStop(0.35, 'rgba(255,236,150,0.45)');
      sg.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, 6.28); ctx.fill();
    }

    // clouds
    for (var c = 0; c < SC.clouds.length; c++) {
      var cl = SC.clouds[c];
      cl.x += cl.v * 0.016;
      if (cl.x > W + 140) cl.x = -140;
      ART.drawAt(ctx, ART.spr.cloud[cl.s], cl.x, cl.y, 220 * cl.sc, 90 * cl.sc, 0, loc.key === 'night' ? 0.35 : 0.95);
    }

    // island
    var isl = ART.islands[loc.key] || ART.islands.shore;
    var iw = 820, ih = 820 * (300 / 760);
    ART.drawAt(ctx, isl, W / 2 + 20, WATER_Y - ih * 0.52, iw, ih, 0, loc.key === 'night' ? 0.55 : 1);

    // birds
    ctx.strokeStyle = 'rgba(30,50,70,0.55)'; ctx.lineWidth = 2.4;
    for (var b = 0; b < 3; b++) {
      var bx = ((G.t * 18 + b * 220) % (W + 160)) - 80;
      var by = 200 + b * 34 + Math.sin(G.t + b) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 4, by - 6, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 6, bx + 9, by);
      ctx.stroke();
    }
  };

  SC.drawSea = function (ctx) {
    var loc = G.loc();
    // water body
    ctx.fillStyle = seaGrad(ctx, loc);
    ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

    // light shafts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var s = 0; s < SC.shafts.length; s++) {
      var sh = SC.shafts[s];
      var a = 0.035 + 0.022 * Math.sin(G.t * 0.6 + sh.ph);
      var x0 = sh.x + Math.sin(G.t * 0.25 + sh.ph) * 18;
      if (!sh.g) {
        sh.g = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 560);
        sh.g.addColorStop(0, 'rgba(255,255,255,0.09)');
        sh.g.addColorStop(0.6, 'rgba(255,255,255,0.03)');
        sh.g.addColorStop(1, 'rgba(255,255,255,0)');
      }
      var g = sh.g;
      for (var pass = 0; pass < 4; pass++) {
        var spread = 1 + pass * 0.16;
        var w0 = sh.w * (1 - pass * 0.16);
        ctx.globalAlpha = (0.35 - pass * 0.07) * (0.7 + 0.6 * (a / 0.057));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0 + sh.w * 0.5 - w0 / 2, WATER_Y);
        ctx.lineTo(x0 + sh.w * 0.5 + w0 / 2, WATER_Y);
        ctx.lineTo(x0 + sh.w * 0.5 + w0 * spread + 40, WATER_Y + 580);
        ctx.lineTo(x0 + sh.w * 0.5 - w0 * spread + 40, WATER_Y + 580);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // background fish
    for (var f = 0; f < SC.fish.length; f++) {
      var fi = SC.fish[f];
      fi.x += fi.v * 0.016;
      if (fi.x < -60) fi.x = W + 60;
      if (fi.x > W + 60) fi.x = -60;
      var bedLimit = Math.min(1010, G.maxHookY() + 54) - 30;
      if (fi.y > bedLimit) fi.y = bedLimit - Math.random() * 120;
      var flip = fi.v > 0 ? -1 : 1;
      ctx.save();
      ctx.translate(fi.x, fi.y + Math.sin(G.t * 0.9 + fi.ph) * 8);
      ctx.scale(flip * fi.sc, fi.sc);
      ctx.globalAlpha = 0.5;
      ART.drawAt(ctx, ART.spr.fish[fi.s], 0, 0, 90, 60);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // seabed: a sand strip, then dark water below so the play area reads as depth
    var bedY = 958;
    ctx.beginPath();
    ctx.moveTo(-20, bedY + 90);
    ctx.lineTo(-20, bedY + 26);
    for (var x = -20; x <= W + 20; x += 40) {
      ctx.quadraticCurveTo(x + 20, bedY - 10 + Math.sin(x * 0.02) * 9, x + 40, bedY + 8 + Math.cos(x * 0.017) * 7);
    }
    ctx.lineTo(W + 20, bedY + 90);
    ctx.closePath();
    var sandG = ctx.createLinearGradient(0, bedY - 12, 0, bedY + 80);
    sandG.addColorStop(0, '#fbe6b8');
    sandG.addColorStop(0.25, loc.sand);
    sandG.addColorStop(1, 'rgba(120,100,66,0.95)');
    ctx.fillStyle = sandG;
    ctx.fill();
    ctx.save(); ctx.clip();
    // crest lit, trough in shadow
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, bedY - 8, W, 10);
    ctx.fillStyle = 'rgba(70,56,32,0.22)'; ctx.fillRect(0, bedY + 30, W, 70);
    // grain
    ctx.fillStyle = 'rgba(120,96,60,0.35)';
    for (var gr = 0; gr < 120; gr++) {
      var gx2 = (gr * 97) % W, gy2 = bedY + 6 + ((gr * 53) % 62);
      ctx.beginPath(); ctx.arc(gx2, gy2, 1.2, 0, 6.2832); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,246,220,0.5)';
    for (var gr2 = 0; gr2 < 70; gr2++) {
      var gx3 = (gr2 * 131 + 40) % W, gy3 = bedY + 4 + ((gr2 * 71) % 50);
      ctx.beginPath(); ctx.arc(gx3, gy3, 1.1, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
    var dg = ctx.createLinearGradient(0, bedY + 40, 0, H);
    dg.addColorStop(0, 'rgba(3,18,28,0)');
    dg.addColorStop(0.35, 'rgba(3,18,28,0.72)');
    dg.addColorStop(1, 'rgba(2,12,20,0.95)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, bedY + 40, W, H - bedY - 40);

    // props on the bed
    var prop = loc.prop;
    // tapered limb: thick at the base, thin at the tip, so branches read as grown
    function limb(x0, y0, x1, y1, w0, w1, c0, c1, cx, cy) {
      cx = cx || 0; cy = cy || 0;
      var buildOnly = c0 === 'build';
      var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var mx = (x0 + x1) / 2 + cx, my = (y0 + y1) / 2 + cy;
      var mw = (w0 + w1) * 0.5;
      if (!buildOnly) ctx.beginPath();
      ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
      ctx.quadraticCurveTo(mx + nx * mw, my + ny * mw, x1 + nx * w1, y1 + ny * w1);
      ctx.quadraticCurveTo(x1 + nx * w1 * 1.5, y1 + ny * w1 * 1.5, x1 - nx * w1, y1 - ny * w1);
      ctx.quadraticCurveTo(mx - nx * mw, my - ny * mw, x0 - nx * w0, y0 - ny * w0);
      ctx.closePath();
      if (buildOnly) return;
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(58,16,10,0.42)'; ctx.stroke();
    }
    if (prop === 'rocks' || prop === 'glow') {
      ART.drawAt(ctx, ART.spr.rocks[0], 140, bedY - 14, 250, 144);
      ART.drawAt(ctx, ART.spr.rocks[1], 560, bedY - 6, 230, 132);
    }
    if (prop === 'trench') {
      // rock shelf: lit top plane, shadowed undercut, broken edge along the top
      function stone(cx, w, h, flip) {
        var by = bedY + 12, seed = cx * 0.37;
        // undercut: the rock sits in the sand and throws a hard shadow forward
        ctx.fillStyle = 'rgba(2,14,22,0.55)';
        ctx.beginPath(); ctx.ellipse(cx + 8, by + 4, w * 0.52, h * 0.20, 0, 0, 6.2832); ctx.fill();
        // silhouette with a jagged crest
        var pts = [], n = 9;
        for (var i = 0; i <= n; i++) {
          var t = i / n, px2 = cx - w / 2 + w * t;
          var jag = Math.sin(t * 5 + seed) * 0.11 + Math.sin(t * 9 + seed * 2) * 0.04;
          var py2 = by - h * (0.62 + 0.30 * Math.sin(Math.PI * t) + jag);
          pts.push([px2, py2]);
        }
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, by);
        for (var q = 0; q < pts.length; q++) ctx.lineTo(pts[q][0], pts[q][1]);
        ctx.lineTo(cx + w / 2, by);
        ctx.closePath();
        var rg = ctx.createLinearGradient(cx - w / 2, by - h, cx + w / 2, by);
        rg.addColorStop(0, '#7d93a4'); rg.addColorStop(0.42, '#54707f');
        rg.addColorStop(0.78, '#2f4653'); rg.addColorStop(1, '#1b2c36');
        ctx.fillStyle = rg; ctx.fill();
        ctx.save(); ctx.clip();
        // lit top plane: a band just under the crest catching the light
        ctx.beginPath();
        ctx.moveTo(cx - w / 2, by - h * 0.55);
        for (var k2 = 0; k2 < pts.length; k2++) ctx.lineTo(pts[k2][0], pts[k2][1] + h * 0.13);
        ctx.lineTo(cx + w / 2, by - h * 0.55);
        ctx.lineTo(cx + w / 2, by - h);
        ctx.lineTo(cx - w / 2, by - h);
        ctx.closePath();
        var tg = ctx.createLinearGradient(0, by - h, 0, by - h * 0.42);
        tg.addColorStop(0, 'rgba(206,226,236,0.85)'); tg.addColorStop(1, 'rgba(150,180,196,0.10)');
        ctx.fillStyle = tg; ctx.fill();
        // facet crease and cracks
        ctx.strokeStyle = 'rgba(16,32,42,0.55)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.16, by - h * 0.86);
        ctx.lineTo(cx - w * 0.05, by - h * 0.35); ctx.lineTo(cx + w * 0.10, by); ctx.stroke();
        ctx.strokeStyle = 'rgba(14,30,40,0.40)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx + w * 0.26, by - h * 0.70);
        ctx.lineTo(cx + w * 0.20, by - h * 0.30); ctx.stroke();
        ctx.strokeStyle = 'rgba(190,214,226,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.30, by - h * 0.72);
        ctx.lineTo(cx - w * 0.34, by - h * 0.34); ctx.stroke();
        ctx.restore();
        // hard crest line
        ctx.beginPath();
        for (var m2 = 0; m2 < pts.length; m2++) { if (m2) ctx.lineTo(pts[m2][0], pts[m2][1]); else ctx.moveTo(pts[m2][0], pts[m2][1]); }
        ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(10,26,34,0.75)'; ctx.stroke();
        // a few pebbles at the foot
        ctx.fillStyle = '#3a525f';
        for (var pb = 0; pb < 4; pb++) {
          var pxb = cx - w * 0.42 + pb * w * 0.26 + (flip ? 9 : -9);
          ctx.beginPath(); ctx.ellipse(pxb, by + 2, 9 - pb, 5, 0, 0, 6.2832); ctx.fill();
        }
      }
      stone(140, 232, 104, false);
      stone(372, 176, 76, true);
      stone(596, 196, 88, false);
    }
    if (prop === 'coral') {
      // a colony: clustered, mixed heights and colours, thicker at the base,
      // with low mounds and fans between the branches
      function colony(cx, by, sc, hue) {
        var cols = hue === 0 ? ['#ffb08c', '#e07a56'] : ['#f6bcd8', '#c06fa0'];
        var deep = hue === 0 ? '#9c3f26' : '#8f3a72';
        var tips = [];
        // coral branches by splitting: a stem narrows and forks, and the fork is
        // narrower than the trunk, so it never reads as a finger
        function branch(x, y, ang, len, w, depth) {
          var ex = x + Math.sin(ang) * len, ey = y - Math.cos(ang) * len;
          limb(x, y, ex, ey, w, Math.max(1.7, w * 0.5), 'build', '',
            Math.sin(ang) * len * 0.10, -len * 0.05);
          if (depth <= 0) { tips.push([ex, ey, Math.max(2.4, w * 0.52)]); return; }
          var spread = 0.25 + Math.random() * 0.11;
          var cl = len * 0.63, cw = w * 0.56;
          branch(ex, ey, ang - spread, cl, cw, depth - 1);
          branch(ex, ey, ang + spread, cl, cw, depth - 1);
        }
        var stems = [[-0.42, 84, 15], [-0.05, 104, 17], [0.34, 72, 13]];
        for (var pass = 0; pass < 2; pass++) {
          if (pass === 0) { ctx.beginPath(); tips = []; }
          for (var st = 0; st < stems.length; st++) {
            var sa = stems[st][0] + (hue === 0 ? 0 : 0.06);
            branch(cx + Math.sin(sa) * 8 * sc, by - 2, sa, stems[st][1] * sc, stems[st][2] * sc, 3);
          }
          if (pass === 0) {
            var cg = ctx.createLinearGradient(0, by - 110 * sc, 0, by + 6);
            cg.addColorStop(0, cols[0]); cg.addColorStop(0.5, cols[1]); cg.addColorStop(1, deep);
            ctx.fillStyle = cg; ctx.fill();
          }
        }
        // root shadow, so the colony sits in its own base
        ctx.save();
        ctx.beginPath(); ctx.rect(cx - 130 * sc, by - 30 * sc, 260 * sc, 36 * sc); ctx.clip();
        var rg2 = ctx.createLinearGradient(0, by - 30 * sc, 0, by);
        rg2.addColorStop(0, 'rgba(40,8,4,0)'); rg2.addColorStop(1, 'rgba(40,8,4,0.50)');
        ctx.fillStyle = rg2; ctx.fillRect(cx - 130 * sc, by - 30 * sc, 260 * sc, 36 * sc);
        ctx.restore();
        // lit polyp tips on the ends of the forks
        for (var tp = 0; tp < tips.length; tp++) {
          ctx.fillStyle = cols[0];
          ctx.beginPath(); ctx.arc(tips[tp][0], tips[tp][1], tips[tp][2], 0, 6.2832); ctx.fill();
        }
        // sea fan: the ribs are clipped to the fan's own path
        var fx = cx + 34 * sc, fy = by - 2;
        ctx.save(); ctx.translate(fx, fy);
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-34 * sc, -40 * sc, -2 * sc, -62 * sc);
        ctx.quadraticCurveTo(30 * sc, -44 * sc, 0, 0); ctx.closePath();
        var fg = ctx.createLinearGradient(0, -62 * sc, 0, 0);
        fg.addColorStop(0, 'rgba(246,188,216,0.95)'); fg.addColorStop(1, 'rgba(150,80,140,0.55)');
        ctx.fillStyle = fg; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(110,50,100,0.45)'; ctx.lineWidth = 1.4;
        for (var rb = -3; rb <= 3; rb++) {
          ctx.beginPath(); ctx.moveTo(0, 2);
          ctx.quadraticCurveTo(rb * 7 * sc, -34 * sc, rb * 9 * sc, -56 * sc); ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-34 * sc, -40 * sc, -2 * sc, -62 * sc);
        ctx.quadraticCurveTo(30 * sc, -44 * sc, 0, 0); ctx.closePath();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,36,80,0.5)'; ctx.stroke();
        ctx.restore();
        // low mound beside it, with a lit rim
        var mx = cx - 84 * sc;
        var lg2 = ctx.createLinearGradient(mx, by - 20 * sc, mx, by + 4);
        lg2.addColorStop(0, '#a06a86'); lg2.addColorStop(1, '#3e2334');
        ctx.fillStyle = lg2;
        ctx.beginPath(); ctx.ellipse(mx, by + 2, 26 * sc, 13 * sc, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,240,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(mx, by + 2, 26 * sc, 13 * sc, Math.PI, 0, 6.2832); ctx.stroke();
      }
      colony(96, bedY + 18, 0.60, 0);
      colony(300, bedY + 22, 0.48, 1);
      colony(520, bedY + 16, 0.64, 0);
      colony(676, bedY + 20, 0.44, 1);
    }
    if (prop === 'wreck') {
      ctx.save();
      ctx.translate(170, bedY - 4);
      ctx.rotate(-0.16);
      ctx.scale(0.85, 0.85);
      ctx.fillStyle = 'rgba(4,18,26,0.45)';
      ctx.beginPath(); ctx.ellipse(4, 40, 126, 16, 0, 0, 6.2832); ctx.fill();
      function hullPath(c) {
        c.beginPath();
        c.moveTo(-110, 0);
        c.quadraticCurveTo(-80, 56, 40, 58);
        c.quadraticCurveTo(120, 54, 116, -6);
        c.lineTo(103, -2);
        c.quadraticCurveTo(99, 44, 38, 46);
        c.quadraticCurveTo(-72, 44, -98, -2);
        c.closePath();
      }
      ctx.save(); hullPath(ctx);
      var hg = ctx.createLinearGradient(-110, -6, 110, 58);
      hg.addColorStop(0, '#8b9a78'); hg.addColorStop(0.45, '#5b6b5a'); hg.addColorStop(1, '#2f3b2b');
      ctx.fillStyle = hg; ctx.fill(); ctx.clip();
      ctx.strokeStyle = 'rgba(28,38,26,0.5)'; ctx.lineWidth = 3;
      for (var pl = 1; pl < 4; pl++) {
        ctx.beginPath(); ctx.moveTo(-104, pl * 13); ctx.quadraticCurveTo(0, pl * 13 + 7, 110, pl * 11); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(126,144,112,0.4)'; ctx.lineWidth = 5;
      for (var rb = 0; rb < 5; rb++) {
        var rx = -84 + rb * 44;
        ctx.beginPath(); ctx.moveTo(rx, -4); ctx.lineTo(rx + 5, 56); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(84,158,112,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (var wq = 0; wq < 6; wq++) {
        ctx.beginPath(); ctx.moveTo(-92 + wq * 34, 6);
        ctx.quadraticCurveTo(-88 + wq * 34, -8, -78 + wq * 34, -14); ctx.stroke();
      }
      ctx.restore();
      hullPath(ctx); ctx.lineWidth = 4.5; ctx.strokeStyle = '#1d2a1c'; ctx.stroke();
      // broken mast and the rag of a sail
      ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-17, -112);
      ctx.lineWidth = 10; ctx.strokeStyle = '#6b7a64'; ctx.stroke();
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(28,38,26,0.55)'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-15, -106); ctx.quadraticCurveTo(52, -78, 8, -34); ctx.closePath();
      ctx.fillStyle = 'rgba(132,144,118,0.7)'; ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#1d2a1c'; ctx.stroke();
      ctx.restore();
    }
    if (prop === 'sand') {
      for (var w = 0; w < 7; w++) {
        ART.drawAt(ctx, ART.spr.weed[w % 2], 60 + w * 100, bedY - 18, 84, 186);
      }
    }
    if (prop === 'glow') {
      for (var gl = 0; gl < 6; gl++) {
        var gx = 70 + gl * 120, gy = bedY + 20 + Math.sin(G.t * 0.8 + gl) * 8;
        var gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 42);
        gg.addColorStop(0, 'rgba(120,255,220,0.55)');
        gg.addColorStop(1, 'rgba(120,255,220,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(gx, gy, 42, 0, 6.28); ctx.fill();
      }
    }

    // bubbles
    for (var i = 0; i < SC.bubbles.length; i++) {
      var b = SC.bubbles[i];
      b.y -= b.v * 0.016;
      b.x += Math.sin(G.t * 1.6 + b.ph) * 0.5;
      if (b.y < WATER_Y + 10) { b.y = H - 40; b.x = Math.random() * W; }
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.28); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fill();
    }

    // surface line + waves
    var wob = Math.sin(G.t * 1.2) * 3;
    wavePath(ctx, WATER_Y + 6, 5, 190, G.t * 0.9);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var wx = -20; wx <= W + 20; wx += 8) {
      var wy = WATER_Y + 4 + Math.sin(wx / 190 + G.t * 0.9) * 5 + Math.sin(wx / 70 + G.t * 1.7) * 2;
      if (wx === -20) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    // sparkles
    for (var sp = 0; sp < 9; sp++) {
      var sxp = ((sp * 97 + G.t * 22) % (W + 80)) - 40;
      var sy = WATER_Y + 10 + Math.sin(sp + G.t) * 3;
      ctx.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(G.t * 2 + sp));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sxp, sy - 4); ctx.lineTo(sxp + 3, sy); ctx.lineTo(sxp, sy + 4); ctx.lineTo(sxp - 3, sy);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    return wob;
  };

  SC.drawDepthMarks = function (ctx) {
    var meters = G.maxMeters();
    ctx.save();
    for (var m = 2; m <= meters; m += 2) {
      var y = WATER_Y + m * G.METER_PX;
      if (y > 1000) break;
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(W - 10, y); ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#eaf7ff';
      ctx.font = 'bold 20px "Noto Sans Arabic", system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(m + (G.lang === 'ar' ? 'م' : 'm'), 14, y - 14);
    }
    ctx.restore();
  };

  // draw a sprite so that the design point (ax, ay) inside it lands exactly on (ox, oy)
  function drawOrigin(ctx, spr, ox, oy, ax, ay, scale) {
    var w = spr.w * scale, h = spr.h * scale;
    ctx.drawImage(spr.c, ox - ax * scale, oy - ay * scale, w, h);
  }

  SC.drawBoat = function (ctx) {
    var bob = Math.sin(G.t * 1.5) * 3.5;
    var tilt = Math.sin(G.t * 1.1) * 0.012;
    var bx = W / 2, by = WATER_Y - 52 + bob;
    var K = 1.031;

    // reflection
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.translate(bx, WATER_Y + 10);
    ctx.scale(1, -0.5);
    ART.drawAt(ctx, ART.spr.boat, 0, bob, 330, 216, tilt);
    ctx.restore();

    ART.drawAt(ctx, ART.spr.boat, bx, by, 330, 216, tilt);

    // ---- crew ----
    var heroX = bx - 10, heroY = by - 44;
    var hook = G.hook;
    var lookX = G.clamp((hook.x - heroX) / 240, -1, 1);
    var lookY = G.clamp((hook.y - WATER_Y) / 320, 0, 1);
    var breath = 1 + 0.02 * Math.sin(G.t * 1.7);
    var blink = (G.t % 3.7) < 0.13;

    ctx.save();
    ctx.translate(heroX, heroY);
    ctx.rotate(tilt);
    ctx.scale(1, breath);
    drawOrigin(ctx, ART.spr.heroBody, 0, 0, 60, 62, K);
    ctx.restore();

    // head follows the hook: a few pixels of turn, and a nod down when it sinks
    var headX = heroX + lookX * 4.5;
    var headY = heroY - 13 + lookY * 3.5 + Math.sin(G.t * 2.1) * 0.8;
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(tilt + lookX * 0.05);
    drawOrigin(ctx, blink ? ART.spr.heroHeadBlink : ART.spr.heroHead, 0, 0, 45, 45, K);
    ctx.restore();

    // ---- pelican ----
    var pelX = bx + 87, pelY = by - 22;
    var pelBob = Math.sin(G.t * 1.8 + 1.1) * 2.2;
    var pelLook = G.clamp((hook.x - pelX) / 320, -1, 1);
    var pelTurn = pelLook * 0.12 + Math.sin(G.t * 0.7) * 0.02;

    // flap when the hook comes up full
    var flapping = (G.round === 'pull' && G.caught.length >= G.capacity()) ? 1 : 0;
    var flapT = Math.sin(G.t * 16);

    ctx.save();
    ctx.translate(pelX, pelY + pelBob);
    ctx.rotate(tilt);
    if (flapping) {
      // wings, drawn behind the body
      ctx.save();
      ctx.translate(-6, -2);
      for (var wg = 0; wg < 2; wg++) {
        ctx.save();
        ctx.rotate((wg ? -1 : 1) * (0.5 + flapT * 0.45));
        ctx.scale(wg ? 1 : -1, 1);
        ART.drawAt(ctx, ART.spr.wing, wg ? -20 : 20, -4, 74, 48);
        ctx.restore();
      }
      ctx.restore();
    }
    drawOrigin(ctx, ART.spr.pelBody, 0, 0, 55, 46, K);
    ctx.save();
    ctx.translate(-12, -4);
    ctx.rotate(pelTurn);
    drawOrigin(ctx, ART.spr.pelHead, 0, 0, 42, 74, K);
    ctx.restore();
    ctx.restore();

    return bob;
  };

  SC.drawLine = function (ctx, bob) {
    var hook = G.hook;
    var anchorX = W / 2 + 149, anchorY = WATER_Y - 100 + bob;
    var midX = (anchorX + hook.x) / 2 + Math.sin(G.t * 2.2) * 4;
    var midY = (anchorY + hook.y) / 2;
    // rope
    ctx.strokeStyle = 'rgba(20,35,50,0.35)';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(anchorX, anchorY); ctx.quadraticCurveTo(midX + 2, midY, hook.x + 2, hook.y - 22); ctx.stroke();
    ctx.strokeStyle = '#f4ead2';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(anchorX, anchorY); ctx.quadraticCurveTo(midX, midY, hook.x, hook.y - 22); ctx.stroke();
    // bobber where the line actually crosses the surface, not at the hook's x -
    // at the hook's x it landed on the boat's hull and read as a stray dot
    if (hook.y > WATER_Y + 4) {
      var tb = (WATER_Y - anchorY) / Math.max(1, hook.y - anchorY);
      tb = Math.max(0.06, Math.min(1, tb));
      var bx = anchorX + (hook.x - anchorX) * tb;
      ctx.fillStyle = '#e04b3c';
      ctx.beginPath(); ctx.ellipse(bx, WATER_Y + 2, 8, 6, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    }
    // hook
    ctx.save();
    ctx.translate(hook.x, hook.y);
    ctx.rotate(hook.stun > 0 ? Math.sin(G.t * 40) * 0.25 : Math.sin(G.t * 2) * 0.06);
    ART.drawAt(ctx, ART.spr.hook, 0, 0, 48, 56);
    ctx.restore();
    if (hook.stun > 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ff8a6b'; ctx.lineWidth = 3;
      for (var i = 0; i < 5; i++) {
        var a = G.t * 6 + i * 1.26;
        ctx.beginPath(); ctx.arc(hook.x, hook.y, 26 + i * 3, a, a + 0.6); ctx.stroke();
      }
      ctx.restore();
    }
  };

  SC.drawItems = function (ctx) {
    if (!G.items) return;
    for (var i = 0; i < G.items.length; i++) {
      var o = G.items[i];
      if (o.taken && !o.caught) continue;
      var spr = o.type === 'pearl' ? ART.spr.pearl : o.type === 'puffer' ? ART.spr.puffer : o.type === 'drum' ? ART.spr.drum : o.type === 'bigfish' ? ART.spr.fish[2] : ART.spr.items[o.k];
      // shadow
      if (!o.caught) {
        // soft shadow, offset away from the light
        ctx.save();
        ctx.translate(o.x + 7, o.y + o.size * 0.44);
        ctx.scale(1, 0.36);
        var sg = ctx.createRadialGradient(0, 0, 1, 0, 0, o.size * 0.44);
        sg.addColorStop(0, 'rgba(0,14,24,0.34)');
        sg.addColorStop(0.55, 'rgba(0,14,24,0.16)');
        sg.addColorStop(1, 'rgba(0,14,24,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(0, 0, o.size * 0.44, 0, 6.28); ctx.fill();
        ctx.restore();
      }
      var wob = o.caught ? 0 : Math.sin(G.t * 1.8 + o.phase) * 0.12;
      var dpt = G.clamp((o.y - WATER_Y) / Math.max(60, G.maxHookY() - WATER_Y), 0, 1);
      var sc = 1 - 0.3 * dpt;
      var al = 1 - 0.22 * dpt;
      if (o.type === 'pearl') {
        var gg = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, 40);
        gg.addColorStop(0, 'rgba(180,255,255,0.35)');
        gg.addColorStop(1, 'rgba(180,255,255,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(o.x, o.y, 40, 0, 6.28); ctx.fill();
      }
      if (o.type === 'bigfish') {
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.scale(o.drift < 0 ? -1 : 1, 1);
        ART.drawAt(ctx, spr, 0, 0, o.size * sc, o.size * 0.66 * sc, 0, al);
        ctx.restore();
        // danger: only when the hook is diving at it faster than the line can take
        if (G.round === 'cast' && !o.taken) {
          var near = Math.hypot(o.x - G.hook.x, o.y - G.hook.y);
          if (near < 190 && Math.abs(G.hook.vy) > G.safeSpeed()) {
            ctx.strokeStyle = 'rgba(255,96,72,' + (0.5 + 0.4 * Math.sin(G.t * 16)) + ')';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(o.x, o.y, o.size * 0.58, 0, 6.28); ctx.stroke();
          }
        }
        continue;
      }
      ART.drawAt(ctx, spr, o.x, o.y, o.size * sc, o.size * sc, o.rot + wob, al);
    }
  };

  SC.drawFx = function (ctx) {
    for (var i = 0; i < G.fx.length; i++) {
      var f = G.fx[i], p = f.t / f.dur;
      if (f.kind === 'splash') {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * (1 - p)) + ')';
        for (var k = 0; k < f.parts.length; k++) {
          var pt = f.parts[k];
          var x = f.x + pt.vx * f.t, y = f.y + pt.vy * f.t + 520 * f.t * f.t;
          ctx.beginPath(); ctx.arc(x, y, pt.r * (1 - p * 0.5), 0, 6.28); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - p)) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(f.x, f.y + 4, 20 + p * 90, 6 + p * 16, 0, 0, 6.28); ctx.stroke();
      } else if (f.kind === 'snap') {
        ctx.strokeStyle = 'rgba(255,120,96,' + (0.95 * (1 - p)) + ')';
        ctx.lineWidth = 5 * (1 - p) + 1;
        ctx.beginPath(); ctx.moveTo(f.x - 20 - 70 * p, f.y - 10 - 26 * p); ctx.lineTo(f.x - 6, f.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f.x + 6, f.y); ctx.lineTo(f.x + 20 + 70 * p, f.y + 16 + 26 * p); ctx.stroke();
        ctx.beginPath(); ctx.arc(f.x, f.y, 10 + 46 * p, 0, 6.28);
        ctx.strokeStyle = 'rgba(255,180,150,' + (0.5 * (1 - p)) + ')'; ctx.lineWidth = 3; ctx.stroke();
      } else if (f.kind === 'ring') {
        ctx.strokeStyle = 'rgba(255,180,120,' + (0.8 * (1 - p)) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(f.x, f.y, 16 + p * 50, 0, 6.28); ctx.stroke();
      } else if (f.kind === 'toxic') {
        for (var q = 0; q < 8; q++) {
          var a = q * 0.8 + f.t * 2;
          ctx.globalAlpha = 0.5 * (1 - p);
          ctx.fillStyle = '#a8e04a';
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(a) * (10 + p * 60), f.y + Math.sin(a) * (10 + p * 60) - p * 40, 10 * (1 - p) + 3, 0, 6.28);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (f.kind === 'sparkle') {
        for (var s = 0; s < 6; s++) {
          var ang = s * 1.05 + f.t * 3;
          ctx.globalAlpha = 1 - p;
          ctx.fillStyle = '#ffe08a';
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(ang) * (20 + p * 60), f.y + Math.sin(ang) * (20 + p * 50), 5 * (1 - p) + 1.5, 0, 6.28);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    for (var fl = 0; fl < G.floats.length; fl++) {
      var t = G.floats[fl];
      ctx.globalAlpha = Math.max(0, 1 - t.t / 1.2);
      // the same shaping path the HUD uses: direction set, one shaped string drawn
      // whole. Without direction, the canvas shapes Arabic as a left-to-right run
      // and every letter comes out detached, in the wrong order.
      ctx.save();
      // a numeric float like +30 must not be reordered by the RTL run
      var hasAr = /[\u0600-\u06FF]/.test(t.text);
      ctx.direction = (G.lang === 'ar' && hasAr) ? 'rtl' : 'ltr';
      ctx.font = 'bold 30px ' + UI.FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(4,14,24,0.95)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
      ctx.fillStyle = t.color || '#fff';
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  };

  SC.drawWorld = function (ctx) {
    SC.drawSky(ctx);
    SC.drawSea(ctx);
    var bob = SC.drawBoat(ctx);
    SC.drawDepthMarks(ctx);
    if (G.round === 'cast' || G.round === 'pull') {
      SC.drawItems(ctx);
      SC.drawLine(ctx, bob);
    } else {
      SC.drawLine(ctx, bob);
    }
    SC.drawFx(ctx);
    // comic panel frame
    ctx.strokeStyle = '#0d2233';
    ctx.lineWidth = 14;
    ctx.strokeRect(-7, -7, W + 14, H + 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, W - 12, H - 12);
  };

  window.SCENE = SC;
})();
