(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Levels = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DX = 10;
  var X0 = -600;

  var STAGES = [
    {
      name: 'Campos Quebrados',
      theme: 'day',
      routes: [
        {
          id: '1a', name: 'Estrada de Terra', tag: 'Caminho seguro', stars: 1,
          desc: 'Curvas suaves e dois abismos curtos. Boa para comecar.',
          length: 13000, hills: 0.85, pits: [165, 185], mud: 1, barrels: 5,
          cashRows: 2, mult: 1.0, bonus: 450, seed: 91101
        },
        {
          id: '1b', name: 'Atalho do Rio', tag: 'Caminho arriscado', stars: 2,
          desc: 'Mais curto, com lama e tres abismos.',
          length: 11200, hills: 1.1, pits: [210, 200, 220], mud: 2, barrels: 8,
          cashRows: 3, mult: 1.15, bonus: 650, seed: 91102
        }
      ]
    },
    {
      name: 'Serra do Eco',
      theme: 'dusk',
      routes: [
        {
          id: '2a', name: 'Serra do Eco', tag: 'Caminho seguro', stars: 2,
          desc: 'Subidas longas e rampas. Exige motor e sangue-frio.',
          length: 15500, hills: 1.3, pits: [240, 265, 250], mud: 2, barrels: 9,
          cashRows: 3, mult: 1.1, bonus: 700, seed: 92201
        },
        {
          id: '2b', name: 'Ponte Quebrada', tag: 'Caminho arriscado', stars: 3,
          desc: 'Abismos maiores e muito entulho no caminho.',
          length: 13800, hills: 1.5, pits: [295, 285, 310], mud: 1, barrels: 11,
          cashRows: 4, mult: 1.3, bonus: 950, seed: 92202
        }
      ]
    },
    {
      name: 'Ultima Fronteira',
      theme: 'night',
      routes: [
        {
          id: '3a', name: 'Desfiladeiro', tag: 'Caminho seguro', stars: 3,
          desc: 'Longo, com descidas traicoeiras e quatro abismos.',
          length: 18000, hills: 1.5, pits: [315, 340, 325, 335], mud: 3, barrels: 14,
          cashRows: 4, mult: 1.25, bonus: 1100, seed: 93301
        },
        {
          id: '3b', name: 'Rota Final', tag: 'Caminho arriscado', stars: 4,
          desc: 'O caminho mais curto e o mais perigoso de todos.',
          length: 16500, hills: 1.8, pits: [370, 390, 380], mud: 2, barrels: 16,
          cashRows: 5, mult: 1.5, bonus: 1400, seed: 93302
        }
      ]
    }
  ];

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

    var step = 300;
    var ctrl = [];
    for (var k = 0; k <= Math.ceil((len + 2000 - X0) / step) + 1; k++) {
      ctrl.push((rng() * 2 - 1) * 68 * (route.hills || 1));
    }

    function rawHeight(px) {
      var f = (px - X0) / step;
      var j = Math.floor(f);
      var t = f - j;
      var a = ctrl[j] || 0;
      var b = ctrl[j + 1] || 0;
      var s = t * t * (3 - 2 * t);
      return a + (b - a) * s;
    }

    for (i = 0; i < n; i++) {
      x = X0 + i * DX;
      var h = rawHeight(x);
      var flat = smooth((x - 120) / 800) * smooth((len - 500 - x) / 900);
      ys[i] = h * flat;
    }

    function idxAt(px) {
      return Math.round((px - X0) / DX);
    }
    function hAt(px) {
      var f = (px - X0) / DX;
      if (f <= 0) return ys[0];
      if (f >= n - 1) return ys[n - 1];
      var a = Math.floor(f), t = f - a;
      t = t * t * (3 - 2 * t);
      return ys[a] + (ys[a + 1] - ys[a]) * t;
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
      var rh = 42 + rng() * 24;
      for (x = rx - 150; x <= rx + 150; x += DX) {
        var dd = (x - rx) / 150;
        ys[idxAt(x)] -= Math.exp(-dd * dd * 3.2) * rh;
      }
      ramps.push({ x: rx, h: rh });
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
    var repairCount = 1 + (rng() < 0.6 ? 1 : 0);
    for (i = 0; i < repairCount; i++) {
      var repx = freeSpot(2600, len - 2000, 240);
      repairs.push({ x: repx, y: hAt(repx) - 55, taken: false });
    }

    return {
      id: route.id,
      name: route.name,
      tag: route.tag,
      stars: route.stars,
      desc: route.desc,
      theme: route.theme || 'day',
      stageName: route.stageName || '',
      length: len,
      x0: X0,
      dx: DX,
      ys: ys,
      pits: pits,
      mud: mud,
      barrels: barrels,
      cash: cash,
      repairs: repairs,
      ramps: ramps,
      finishX: len - 260,
      startX: 120,
      mult: route.mult,
      bonus: route.bonus,
      spec: route
    };
  }

  for (var s = 0; s < STAGES.length; s++) {
    for (var rr = 0; rr < STAGES[s].routes.length; rr++) {
      STAGES[s].routes[rr].stageName = STAGES[s].name;
      STAGES[s].routes[rr].theme = STAGES[s].theme;
    }
  }

  return { STAGES: STAGES, build: build };
});
