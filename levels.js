(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Levels = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DX = 10;
  var X0 = -600;

  var STAGE_NAMES = [
    'Campos Quebrados', 'Estrada do Rio', 'Serra do Eco', 'Vale Cinza', 'Ponte Quebrada',
    'Floresta Morta', 'Deserto de Ferro', 'Pântano Negro', 'Desfiladeiro', 'Cidade Fantasma',
    'Mina Abandonada', 'Cordilheira', 'Porto Seco', 'Cratera', 'Nevasca',
    'Última Fronteira', 'Apocalipse'
  ];
  var THEMES = ['day', 'day', 'dusk', 'dusk', 'dusk', 'night', 'day', 'night', 'dawn', 'night',
    'dawn', 'storm', 'day', 'storm', 'dusk', 'night', 'storm'];

  var ROUTE_DEFS = [
    {
      key: 'a', tag: 'Estrada', label: 'Estrada aberta', starsBase: 1,
      desc: 'Estrada aberta, poucos abismos e zumbis espalhados.',
      lenBase: 11500, lenStep: 420, hillsBase: 0.80, hillsStep: 0.030, mount: 0.18,
      pitFactor: 0.84, pitBase: 2, multBase: 1.00, multStep: 0.030,
      bonusBase: 70, bonusStep: 24, mudBase: 1, barrelBase: 3, barrelStep: 0.5, zombieBase: 3, zombieStep: 1.2,
      cashRows: 2
    },
    {
      key: 'b', tag: 'Montanha', label: 'Serra alta', starsBase: 2,
      desc: 'Subidas e descidas enormes. Motor forte é obrigatório.',
      lenBase: 12500, lenStep: 460, hillsBase: 1.10, hillsStep: 0.045, mount: 0.95,
      pitFactor: 1.00, pitBase: 2, multBase: 1.10, multStep: 0.040,
      bonusBase: 90, bonusStep: 28, mudBase: 2, barrelBase: 4, barrelStep: 0.4, zombieBase: 5, zombieStep: 1.4,
      cashRows: 2
    },
    {
      key: 'c', tag: 'Atalho', label: 'Atalho da horda', starsBase: 3,
      desc: 'Atalho curto, mais abismos e uma horda no caminho.',
      lenBase: 10500, lenStep: 380, hillsBase: 1.00, hillsStep: 0.040, mount: 0.45,
      pitFactor: 1.12, pitBase: 3, multBase: 1.25, multStep: 0.060,
      bonusBase: 110, bonusStep: 34, mudBase: 2, barrelBase: 8, barrelStep: 0.6, zombieBase: 8, zombieStep: 2.0,
      cashRows: 3
    }
  ];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function buildStages() {
    var stages = [];
    for (var i = 0; i < STAGE_NAMES.length; i++) {
      var stage = {
        name: STAGE_NAMES[i],
        theme: THEMES[i],
        carIndex: i,
        index: i,
        routes: []
      };
      for (var d = 0; d < ROUTE_DEFS.length; d++) {
        var def = ROUTE_DEFS[d];
        var pitW = Math.min(430, Math.round((150 + 16 * i) * def.pitFactor));
        var pitCount = def.pitBase + (i >= 8 && def.key === 'a' ? 1 : 0) + (i >= 12 && def.key === 'b' ? 1 : 0) + (i >= 10 && def.key === 'c' ? 1 : 0);
        var pits = [];
        for (var p = 0; p < pitCount; p++) {
          var variation = 1 + ((p % 3) - 1) * 0.04;
          pits.push(Math.min(400, Math.round(pitW * variation)));
        }
        var stars = clamp(def.starsBase + Math.floor(i / 3), 1, 5);
        stage.routes.push({
          id: (i + 1) + def.key,
          key: def.key,
          name: stage.name + ' \u00b7 ' + def.label,
          tag: def.tag,
          stars: stars,
          desc: def.desc,
          length: Math.round(def.lenBase + i * def.lenStep),
          hills: def.hillsBase + i * def.hillsStep,
          mount: def.mount + i * 0.012,
          pits: pits,
          mud: def.mudBase + (i >= 10 ? 1 : 0),
          barrels: Math.round(def.barrelBase + i * def.barrelStep),
          zombies: Math.round(def.zombieBase + i * def.zombieStep),
          cashRows: def.cashRows,
          mult: def.multBase + i * def.multStep,
          bonus: def.bonusBase + i * def.bonusStep,
          seed: 1000 + i * 97 + d * 31 + 7,
          stageIndex: i,
          carIndex: i,
          stageName: stage.name,
          theme: stage.theme
        });
      }
      stages.push(stage);
    }
    return stages;
  }

  var STAGES = buildStages();

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function smooth(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function build(route) {
    var rng = mulberry32(route.seed);
    var len = route.length;
    var n = Math.ceil((len + 1400 - X0) / DX) + 1;
    var ys = new Float64Array(n);
    var i, x;

    var marginStart = 2700;
    var marginEnd = 2000;
    var span = len - marginStart - marginEnd;
    var pitCount = route.pits.length;
    var pits = [];
    for (i = 0; i < pitCount; i++) {
      var center = marginStart + span * ((i + 0.55) / pitCount) + (rng() - 0.5) * 300;
      var w = route.pits[i];
      var a = center - w / 2;
      var b = center + w / 2;
      if (a < marginStart - 400 || b > len - marginEnd) continue;
      pits.push({ a: a, b: b });
    }

    var step = 360;
    var ctrl = [];
    var hillScale = 70 * (0.9 + Math.min(0.24, route.stageIndex * 0.015));
    for (var k = 0; k <= Math.ceil((len + 2000 - X0) / step) + 1; k++) {
      ctrl.push((rng() * 2 - 1) * hillScale * (route.hills || 1));
    }
    var mountAmp = 78 * (route.mount || 0);
    var mountPhase = route.seed * 0.013;

    function rawHeight(px) {
      var f = (px - X0) / step;
      var j = Math.floor(f);
      var t = f - j;
      var a0 = ctrl[j] || 0;
      var b0 = ctrl[j + 1] || 0;
      var s = t * t * (3 - 2 * t);
      var base = a0 + (b0 - a0) * s;
      var mx = px - X0;
      var mountain = mountAmp === 0 ? 0 :
        (Math.sin(mx / 1150 + mountPhase) * 0.62 + Math.sin(mx / 620 + 1.7 + mountPhase) * 0.38) * mountAmp;
      return base + mountain;
    }

    for (i = 0; i < n; i++) {
      x = X0 + i * DX;
      var h = rawHeight(x);
      var flat = smooth((x - 120) / 800) * smooth((len - 500 - x) / 900);
      ys[i] = h * flat;
    }

    var DESC_H = 170, DESC_LEN = 1500, DESC_HOLD = 320, DESC_BACK = 1700;
    for (i = 0; i < n; i++) {
      x = X0 + i * DX;
      var dIn = smooth((x - 170) / DESC_LEN);
      var dOut = smooth((x - (170 + DESC_LEN + DESC_HOLD)) / DESC_BACK);
      ys[i] += DESC_H * (dIn - dOut);
    }

    function idxAt(px) { return Math.round((px - X0) / DX); }
    function hAt(px) {
      var f = (px - X0) / DX;
      if (f <= 0) return ys[0];
      if (f >= n - 1) return ys[n - 1];
      var aa = Math.floor(f), tt = f - aa;
      tt = tt * tt * (3 - 2 * tt);
      return ys[aa] + (ys[aa + 1] - ys[aa]) * tt;
    }

    for (i = 0; i < pits.length; i++) {
      var fp = pits[i];
      var fsx = fp.a - 1250;
      var ftarget = hAt(fsx);
      for (x = fsx; x <= fp.a; x += DX) {
        var b1 = smooth((x - fsx) / 260);
        ys[idxAt(x)] = ys[idxAt(x)] * (1 - b1) + ftarget * b1;
      }
      var fex = fp.b + 1250;
      var landingX = [];
      var landingY = [];
      for (x = fp.b; x <= fex; x += DX) {
        landingX.push(x);
        landingY.push(ys[idxAt(x)]);
      }
      for (var li = 0; li < landingX.length; li++) {
        var k2 = smooth((landingX[li] - fp.b) / 1250);
        ys[idxAt(landingX[li])] = ftarget * (1 - k2) + landingY[li] * k2;
      }
    }

    var RAMP = 74;
    var RAMP_LEN = 285;
    for (i = 0; i < pits.length; i++) {
      var pit = pits[i];
      var riseFrom = pit.a - RAMP_LEN;
      var topH = hAt(riseFrom);
      for (x = riseFrom; x <= pit.a; x += DX) {
        var rampT = Math.max(0, Math.min(1, (x - riseFrom) / RAMP_LEN));
        ys[idxAt(x)] = topH - RAMP * Math.pow(rampT, 1.55);
      }
      for (x = pit.a; x <= pit.b; x += DX) {
        ys[idxAt(x)] = 780;
      }
    }

    var ramps = [];
    var extraRamps = 3;
    for (var r = 0; r < extraRamps; r++) {
      var rx = 2800 + rng() * (len - 5600);
      var ok = true;
      for (i = 0; i < pits.length; i++) {
        if (rx > pits[i].a - 1400 && rx < pits[i].b + 1400) ok = false;
      }
      if (!ok) continue;
      var rh = 42 + rng() * 26;
      for (x = rx - 150; x <= rx + 150; x += DX) {
        var dd = (x - rx) / 150;
        ys[idxAt(x)] -= Math.exp(-dd * dd * 3.2) * rh;
      }
      ramps.push({ x: rx, h: rh });
    }

    var climbs = [];
    var climbCount = 1 + (route.key === "b" ? 1 : 0) + (route.stageIndex >= 10 ? 1 : 0);
    var climbTries = 0;
    while (climbs.length < climbCount && climbTries < 300) {
      climbTries++;
      var clx = 2300 + rng() * Math.max(1, len - 4600);
      var cOk = true;
      for (i = 0; i < pits.length; i++) {
        if (clx > pits[i].a - 1500 && clx < pits[i].b + 1500) cOk = false;
      }
      for (i = 0; i < climbs.length; i++) {
        if (Math.abs(clx - climbs[i].x) < 2200) cOk = false;
      }
      if (!cOk) continue;
      var cAmp = 115 + rng() * 45 + Math.min(18, route.stageIndex * 1.4);
      var cHalf = 460 + rng() * 100;
      for (x = clx - cHalf; x <= clx + cHalf; x += DX) {
        var dc = (x - clx) / cHalf;
        ys[idxAt(x)] -= Math.exp(-dc * dc * 1.9) * cAmp;
      }
      climbs.push({ x: clx, amp: cAmp });
    }

    function freeSpot(minX, maxX, need) {
      var best = minX + rng() * (maxX - minX);
      for (var attempt = 0; attempt < 60; attempt++) {
        var px = minX + rng() * (maxX - minX);
        var okay = true;
        for (var q = 0; q < pits.length; q++) {
          if (px > pits[q].a - need && px < pits[q].b + need) okay = false;
        }
        if (okay) return px;
        best = px;
      }
      return best;
    }

    var mud = [];
    var mudCount = route.mud || 0;
    var tries = 0;
    while (mud.length < mudCount && tries < 160) {
      tries++;
      var mw = 240 + rng() * 240;
      var ma = 2400 + rng() * (len - 5000);
      var mb = ma + mw;
      var bad = false;
      for (i = 0; i < pits.length; i++) {
        if (mb > pits[i].a - 1400 && ma < pits[i].b + 1400) bad = true;
      }
      for (i = 0; i < mud.length; i++) {
        if (mb > mud[i].a - 260 && ma < mud[i].b + 260) bad = true;
      }
      for (i = 0; i < ramps.length; i++) {
        if (mb > ramps[i].x - 220 && ma < ramps[i].x + 220) bad = true;
      }
      if (bad) continue;
      mud.push({ a: ma, b: mb });
    }

    var barrels = [];
    var barrelGroups = route.barrels || 0;
    for (i = 0; i < barrelGroups; i++) {
      var bx = freeSpot(2100, len - 1600, 300);
      var count = 1 + Math.floor(rng() * 3);
      for (var bi = 0; bi < count; bi++) {
        var px2 = bx + bi * 46;
        var inPit = false;
        for (var pj = 0; pj < pits.length; pj++) {
          if (px2 > pits[pj].a - 40 && px2 < pits[pj].b + 40) inPit = true;
        }
        if (inPit) continue;
        barrels.push({ x: px2, y: hAt(px2) - 21, taken: false });
      }
    }

    var cash = [];
    for (i = 0; i < pits.length; i++) {
      var p = pits[i];
      var topY = hAt(p.a - 30);
      for (var c = 0; c < 5; c++) {
        var tt = (c + 0.5) / 5;
        cash.push({
          x: p.a + (p.b - p.a) * tt,
          y: topY - 120 - Math.sin(Math.PI * tt) * 55,
          taken: false
        });
      }
    }
    for (i = 0; i < (route.cashRows || 0); i++) {
      var cx = freeSpot(2200, len - 1800, 280);
      var cy = hAt(cx) - 60;
      for (var cc = 0; cc < 4; cc++) {
        cash.push({ x: cx + cc * 46, y: cy, taken: false });
      }
    }

    var repairs = [];

    var zombies = [];
    var zLeft = route.zombies || 0;
    var zGuard = 0;
    while (zLeft > 0 && zGuard < 400) {
      zGuard++;
      var gx = freeSpot(2700, len - 1900, 260);
      var group = Math.min(zLeft, 1 + Math.floor(rng() * 4));
      for (var z = 0; z < group; z++) {
        var zx = gx + z * (26 + rng() * 18);
        if (zx > len - 1700) break;
        var roll = rng();
        var type = 'walk';
        if (route.stageIndex >= 11 && roll < 0.16) type = 'brute';
        else if (route.stageIndex >= 5 && roll < 0.42) type = 'runner';
        var hp = type === 'brute' ? 3 + Math.floor(route.stageIndex / 6) : 1;
        zombies.push({
          x: zx,
          homeX: zx,
          y: hAt(zx) - 26,
          hp: hp,
          maxHp: hp,
          type: type,
          alive: true,
          phase: rng() * 6.28,
          wobble: 0.6 + rng() * 0.8,
          hitFlash: 0
        });
      }
      zLeft -= group;
    }

    return {
      id: route.id,
      name: route.name,
      tag: route.tag,
      stars: route.stars,
      desc: route.desc,
      theme: route.theme || 'day',
      stageName: route.stageName || '',
      stageIndex: route.stageIndex,
      carIndex: route.carIndex,
      length: len,
      x0: X0,
      dx: DX,
      ys: ys,
      pits: pits,
      mud: mud,
      barrels: barrels,
      cash: cash,
      repairs: repairs,
      zombies: zombies,
      ramps: ramps,
      climbs: climbs,
      finishX: len - 260,
      startX: 120,
      mult: route.mult,
      bonus: route.bonus,
      spec: route
    };
  }

  return { STAGES: STAGES, build: build, DX: DX, X0: X0 };
});
