'use strict';
(function () {
  'use strict';

  var SAVE_KEY = 'rota-selvagem-v1';
  var STEP = 1 / 240;
  var MAXLVL = 4;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var DPR = 1, VW = 0, VH = 0, VZ = 0.7;

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function money(n) { return '$ ' + fmt(n); }
  function show(id) { var e = $(id); if (e) e.classList.remove('hidden'); }
  function hide(id) { var e = $(id); if (e) e.classList.add('hidden'); }

  var UPGRADES = [
    { key: 'engine', name: 'Motor', ico: 'M', hint: 'Mais potência e velocidade final.', costs: [0, 350, 750, 1400, 2300] },
    { key: 'tires', name: 'Pneus', ico: 'P', hint: 'Mais aderência na terra e na lama.', costs: [0, 300, 650, 1200, 2000] },
    { key: 'susp', name: 'Suspensão', ico: 'S', hint: 'Pousos mais macios e seguros.', costs: [0, 300, 650, 1200, 2000] },
    { key: 'armor', name: 'Blindagem', ico: 'B', hint: 'Mais vida e menos dano.', costs: [0, 400, 800, 1500, 2400] }
  ];

  var THEMES = {
    day: {
      sky: ['#8ecae6', '#cfe8f5', '#f3d7a8'], far: '#7fa7b8', mid: '#5f8a74',
      ground: '#6b5a3e', ground2: '#40361f', line: '#9c8552', sun: '#fff3c4', stars: false
    },
    dusk: {
      sky: ['#2b2d5e', '#7b3f6b', '#ff9a5a'], far: '#3c2f55', mid: '#271f3a',
      ground: '#3a2a33', ground2: '#1e161d', line: '#7a5560', sun: '#ffd27a', stars: true
    },
    night: {
      sky: ['#050a18', '#0b1630', '#152a44'], far: '#10203a', mid: '#0a1626',
      ground: '#1a2233', ground2: '#0a1018', line: '#33445f', sun: '#cfe3ff', stars: true
    }
  };

  var STARS = [];
  for (var st = 0; st < 80; st++) {
    STARS.push({ x: Math.random(), y: Math.random() * 0.55, s: Math.random() * 1.5 + 0.4, tw: Math.random() * 6.28 });
  }

  function defaultSave() {
    return {
      v: 1, money: 500,
      upgrades: { engine: 0, tires: 0, susp: 0, armor: 0 },
      stage: 0, picks: [0, 0, 0], wins: {}, muted: false
    };
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      var d = JSON.parse(raw), base = defaultSave();
      if (typeof d.money === 'number') base.money = d.money;
      if (d.upgrades) {
        for (var k in base.upgrades) {
          if (typeof d.upgrades[k] === 'number') base.upgrades[k] = clamp(d.upgrades[k] | 0, 0, MAXLVL);
        }
      }
      if (typeof d.stage === 'number') base.stage = clamp(d.stage | 0, 0, 2);
      if (Array.isArray(d.picks)) {
        base.picks = [0, 1, 2].map(function (i) { return clamp(d.picks[i] | 0, 0, 1); });
      }
      if (d.wins && typeof d.wins === 'object') base.wins = d.wins;
      base.muted = !!d.muted;
      return base;
    } catch (e) { return defaultSave(); }
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { }
  }
  var save = loadSave();

  var Audio = {
    ctx: null, master: null, osc: null, gain: null,
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    },
    resume: function () {
      if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { } }
    },
    startEngine: function () {
      if (!this.ctx || save.muted) return;
      this.stopEngine();
      var o = this.ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = 60;
      var g = this.ctx.createGain(); g.gain.value = 0.0001;
      var f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      o.connect(f); f.connect(g); g.connect(this.master); o.start();
      this.osc = o; this.gain = g;
    },
    setEngine: function (speed, throttle) {
      if (!this.osc || !this.ctx) return;
      var t = this.ctx.currentTime;
      var base = 52 + Math.min(120, speed * 0.11);
      this.osc.frequency.setTargetAtTime(base + throttle * 20, t, 0.08);
      this.gain.gain.setTargetAtTime(0.025 + throttle * 0.045, t, 0.1);
    },
    stopEngine: function () {
      if (this.osc) { try { this.osc.stop(); } catch (e) { } try { this.osc.disconnect(); } catch (e) { } try { this.gain.disconnect(); } catch (e) { } }
      this.osc = null; this.gain = null;
    },
    blip: function (freq, dur, type, vol) {
      if (!this.ctx || save.muted) return;
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'square'; o.frequency.value = freq || 220;
      g.gain.value = vol || 0.05;
      o.connect(g); g.connect(this.master); o.start();
      var t = this.ctx.currentTime;
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.12));
      o.stop(t + (dur || 0.12) + 0.03);
    }
  };

  var S = {
    scene: 'title',
    lv: null, track: null, car: null,
    cam: { x: 0, y: 0 },
    running: false, paused: false, phase: 'idle',
    acc: 0, time: 0,
    health: 100, maxHealth: 100,
    cashCollected: 0, repairCash: 0,
    maxSpeed: 0, hits: 0, airTime: 0, invuln: 0,
    shake: 0, hintT: 0,
    particles: [], floaters: [],
    input: { gas: 0, brake: 0 },
    result: null,
    victoryShown: false
  };

  function statsFor() {
    var u = save.upgrades;
    return {
      power: 1 + 0.20 * u.engine,
      grip: 1 + 0.18 * u.tires,
      spring: 1 + 0.15 * u.susp,
      top: 1 + 0.06 * u.engine,
      damage: Math.max(0.5, 1 - 0.05 * u.armor)
    };
  }
  function maxHealthFor() { return 100 + 30 * save.upgrades.armor; }

  function findRoute(id) {
    for (var s = 0; s < Levels.STAGES.length; s++) {
      var rs = Levels.STAGES[s].routes;
      for (var i = 0; i < rs.length; i++) { if (rs[i].id === id) return rs[i]; }
    }
    return null;
  }
  function stageCleared(i) {
    if (i < 0) return true;
    var rs = Levels.STAGES[i].routes;
    for (var k = 0; k < rs.length; k++) { if (save.wins[rs[k].id]) return true; }
    return false;
  }
  function routeDone(id) { return !!save.wins[id]; }
  function allCleared() { for (var i = 0; i < Levels.STAGES.length; i++) { if (!stageCleared(i)) return false; } return true; }
  function currentRoute() {
    var st = Levels.STAGES[save.stage];
    return st.routes[save.picks[save.stage]] || st.routes[0];
  }
  function runEarn() {
    if (!S.lv || !S.car) return 0;
    var dist = Math.max(0, clamp(S.car.x, S.lv.startX, S.lv.finishX) - S.lv.startX);
    return Math.floor(dist * 0.09 * S.lv.mult) + S.cashCollected + S.repairCash;
  }

  function addFloat(x, y, text, color) {
    S.floaters.push({ x: x, y: y, text: text, c: color || '#fff', life: 1.1, max: 1.1 });
  }
  function addDust(x, y, n) {
    for (var i = 0; i < n; i++) {
      S.particles.push({
        x: x + (Math.random() - 0.5) * 30, y: y - 4,
        vx: (Math.random() - 0.5) * 90 - 20, vy: -Math.random() * 70,
        g: 260, r: 2 + Math.random() * 3, c: 'rgba(150,135,105,0.75)',
        life: 0.4 + Math.random() * 0.4, max: 0.8
      });
    }
  }
  function addSparks(x, y, n) {
    for (var i = 0; i < n; i++) {
      S.particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.6) * 220,
        g: 420, r: 1.5 + Math.random() * 2.5, c: Math.random() < 0.5 ? 'rgba(255,180,70,0.95)' : 'rgba(255,90,60,0.9)',
        life: 0.25 + Math.random() * 0.3, max: 0.55
      });
    }
  }

  function applyDamage(dmg, kind) {
    if (S.phase !== 'drive') return;
    if (S.invuln > 0 && kind !== 'capotou') return;
    dmg = Math.max(0, dmg);
    if (dmg <= 0) return;
    S.health -= dmg;
    S.hits += 1;
    if (kind !== 'capotou') S.invuln = 0.9;
    addFloat(S.car.x, S.car.y - 44, '-' + Math.round(dmg), '#ff6b6b');
    S.shake = Math.max(S.shake, Math.min(14, 5 + dmg * 0.3));
    Audio.blip(kind === 'barril' ? 120 : 90, 0.16, 'sawtooth', 0.07);
    if (S.health <= 0) { S.health = 0; failRun(kind === 'pouso' ? 'Pouso destruiu o carro' : 'Carro destruído'); }
  }

  function collectPickups() {
    var car = S.car, lv = S.lv, i;
    for (i = 0; i < lv.barrels.length; i++) {
      var b = lv.barrels[i];
      if (b.taken) continue;
      if (Math.abs(b.x - car.x) < 46 && Math.abs(b.y - (car.y + 6)) < 50) {
        b.taken = true;
        applyDamage((8 + Math.min(14, car.speed * 0.012)) * car.stats.damage, 'barril');
        if (car.speed > 60) { car.vx *= 0.55; car.vy -= 30; }
        addSparks(b.x, b.y, 12);
        S.shake = Math.max(S.shake, 8);
      }
    }
    for (i = 0; i < lv.cash.length; i++) {
      var c = lv.cash[i];
      if (c.taken) continue;
      if (Math.abs(c.x - car.x) < 34 && Math.abs(c.y - (car.y + 2)) < 46) {
        c.taken = true; S.cashCollected += 60;
        addFloat(c.x, c.y - 26, '+$60', '#ffc857');
        Audio.blip(880, 0.1, 'sine', 0.05);
      }
    }
    var reps = lv.repairs || [];
    for (i = 0; i < reps.length; i++) {
      var rp = reps[i];
      if (rp.taken) continue;
      if (Math.abs(rp.x - car.x) < 34 && Math.abs(rp.y - (car.y + 2)) < 46) {
        rp.taken = true;
        if (S.health < S.maxHealth) {
          S.health = Math.min(S.maxHealth, S.health + 35);
          addFloat(rp.x, rp.y - 26, '+35 VIDA', '#59d68b');
        } else {
          S.repairCash += 30;
          addFloat(rp.x, rp.y - 26, '+$30', '#ffc857');
        }
        Audio.blip(520, 0.14, 'sine', 0.06);
      }
    }
  }

  function update(dt) {
    if (S.phase !== 'drive' || !S.car) return;
    var car = S.car, track = S.track, lv = S.lv;
    var wasAir = car.airborne;
    Physics.step(car, dt, S.input, track);
    S.time += dt;
    if (car.speed > S.maxSpeed) S.maxSpeed = car.speed;
    if (S.invuln > 0) S.invuln -= dt;

    if (wasAir && !car.airborne) {
      var imp = car.impact;
      if (imp > 640) {
        applyDamage((imp - 640) * 0.025 * (1 - 0.1 * save.upgrades.susp), 'pouso');
        if (imp > 950) { addDust(car.x, track.heightAt(car.x), 12); S.shake = Math.max(S.shake, Math.min(16, imp * 0.006)); }
        if (S.phase !== 'drive') return;
      }
    }

    var up = Math.cos(car.angle);
    if (up < 0.30) S.airTime += dt; else S.airTime = 0;
    if (S.airTime > 1.25) {
      Physics.uprightCar(car, track, 0);
      S.airTime = 0; S.invuln = 1;
      applyDamage(5, 'capotou');
      addDust(car.x, track.heightAt(car.x), 8);
      if (S.phase !== 'drive') return;
    }

    collectPickups();
    if (S.phase !== 'drive') return;

    if (!car.airborne && car.speed > 220 && Math.random() < 0.4) {
      addDust(car.x - 50, track.heightAt(car.x - 50), 1);
    }

    if (car.y > 430) { failRun('Caiu no abismo'); return; }
    if (car.x >= lv.finishX) { winRun(); return; }

    var lead = 110 + car.vx * 0.10;
    S.cam.x += (car.x + lead - S.cam.x) * (1 - Math.exp(-7 * dt));
    S.cam.y += (car.y - S.cam.y) * (1 - Math.exp(-3.5 * dt));
  }

  function updateVisuals(dt) {
    var i;
    for (i = S.particles.length - 1; i >= 0; i--) {
      var p = S.particles[i];
      p.life -= dt;
      if (p.life <= 0) { S.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.98;
    }
    for (i = S.floaters.length - 1; i >= 0; i--) {
      var f = S.floaters[i];
      f.life -= dt; f.y -= 32 * dt;
      if (f.life <= 0) S.floaters.splice(i, 1);
    }
    if (S.shake > 0) { S.shake *= Math.pow(0.03, dt); if (S.shake < 0.2) S.shake = 0; }
  }

  function settleRun(success, reason) {
    if (S.phase !== 'drive' || !S.lv) return;
    S.phase = 'done'; S.running = false;
    Audio.stopEngine();
    var lv = S.lv, car = S.car;
    var dist = Math.max(0, clamp(car.x, lv.startX, lv.finishX) - lv.startX);
    var distMoney = Math.floor(dist * 0.09 * lv.mult);
    var earn = distMoney + S.cashCollected + S.repairCash + (success ? lv.bonus : 0);
    save.money += earn;
    var unlockedNext = false;
    if (success) {
      save.wins[lv.id] = Math.max(save.wins[lv.id] || 0, lv.stars || 1);
      if (save.stage < 2 && stageCleared(save.stage)) { save.stage += 1; unlockedNext = true; }
    }
    persist();
    S.result = {
      success: success, reason: reason, routeId: lv.id, routeName: lv.name,
      distPx: dist, earn: earn, distMoney: distMoney,
      bonus: success ? lv.bonus : 0, cash: S.cashCollected, repair: S.repairCash,
      maxSpeed: S.maxSpeed, hits: S.hits, unlockedNext: unlockedNext
    };
    showResult();
  }
  function failRun(reason) { if (S.phase !== 'drive') return; settleRun(false, reason); }
  function winRun() { if (S.phase !== 'drive') return; settleRun(true, 'Chegou ao fim'); }

  function startDrive(routeId) {
    var route = findRoute(routeId) || currentRoute();
    Audio.init(); Audio.resume();
    S.lv = Levels.build(route);
    S.track = Physics.makeTrack(S.lv.ys, S.lv.x0, S.lv.dx, S.lv.mud);
    S.maxHealth = maxHealthFor();
    S.health = S.maxHealth;
    var sy = S.track.heightAt(S.lv.startX);
    S.car = Physics.createCar({ x: S.lv.startX, y: sy - 42, angle: 0, stats: statsFor() });
    S.cam.x = S.car.x + 110; S.cam.y = S.car.y;
    S.acc = 0; S.time = 0; S.maxSpeed = 0;
    S.cashCollected = 0; S.repairCash = 0; S.hits = 0;
    S.airTime = 0; S.invuln = 0.5; S.shake = 0; S.hintT = 7;
    S.particles.length = 0; S.floaters.length = 0;
    S.input.gas = 0; S.input.brake = 0;
    S.paused = false; S.phase = 'drive'; S.running = true; S.result = null; S.scene = 'drive';
    hide('screen-title'); hide('screen-hub');
    hide('overlay-result'); hide('overlay-pause'); hide('overlay-victory');
    show('hud'); show('controls');
    showHint();
    Audio.startEngine();
  }

  var hintTimer = null;
  function showHint() {
    var h = $('hint'); if (!h) return;
    h.classList.add('show');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { h.classList.remove('show'); }, 6500);
  }

  function goHub() {
    S.scene = 'hub'; S.running = false; S.paused = false;
    S.phase = 'idle'; S.lv = null; S.car = null; S.result = null;
    Audio.stopEngine();
    hide('hud'); hide('controls'); hide('hint');
    hide('overlay-result'); hide('overlay-pause'); hide('overlay-victory'); hide('overlay-help');
    hide('screen-title'); show('screen-hub');
    renderHub();
    if (allCleared() && !S.victoryShown) { S.victoryShown = true; show('overlay-victory'); }
  }
  function goTitle() {
    S.scene = 'title'; S.running = false;
    hide('screen-hub'); hide('hud'); hide('controls');
    hide('overlay-result'); hide('overlay-pause'); hide('overlay-victory'); hide('overlay-help');
    show('screen-title');
    var hasProgress = Object.keys(save.wins).length > 0;
    $('btn-continue').classList.toggle('hidden', !hasProgress);
  }

  function pauseGame() {
    if (S.scene !== 'drive' || S.phase !== 'drive' || S.paused) return;
    S.paused = true;
    Audio.stopEngine();
    $('pause-sound').textContent = 'Som: ' + (save.muted ? 'desligado' : 'ligado');
    show('overlay-pause');
  }
  function resumeGame() {
    if (!S.paused) return;
    S.paused = false;
    hide('overlay-pause');
    Audio.startEngine();
  }

  function toggleSound() {
    save.muted = !save.muted; persist();
    $('btn-sound').textContent = 'SOM: ' + (save.muted ? 'DESLIGADO' : 'LIGADO');
    $('pause-sound').textContent = 'Som: ' + (save.muted ? 'desligado' : 'ligado');
    if (save.muted) Audio.stopEngine();
    else if (S.scene === 'drive' && S.running) Audio.startEngine();
  }

  function buyUpgrade(key) {
    var u = null;
    for (var i = 0; i < UPGRADES.length; i++) { if (UPGRADES[i].key === key) u = UPGRADES[i]; }
    if (!u) return;
    var lvl = save.upgrades[key];
    if (lvl >= MAXLVL) return;
    var cost = u.costs[lvl + 1];
    if (save.money < cost) return;
    save.money -= cost;
    save.upgrades[key] = lvl + 1;
    persist();
    Audio.init(); Audio.resume();
    Audio.blip(720, 0.1, 'square', 0.05);
    renderHub();
  }

  function starStr(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '\u2605';
    return s;
  }

  function renderHub() {
    var stageIdx = clamp(save.stage, 0, 2);
    var stage = Levels.STAGES[stageIdx];

    var tabs = $('stage-tabs');
    tabs.innerHTML = '';
    for (var i = 0; i < Levels.STAGES.length; i++) {
      var stg = Levels.STAGES[i];
      var unlocked = i === 0 || stageCleared(i - 1);
      var btn = document.createElement('button');
      btn.className = 'stage-tab' + (i === stageIdx ? ' active' : '') +
        (unlocked ? '' : ' locked') + (stageCleared(i) ? ' done' : '');
      btn.innerHTML = '<b>' + (i + 1) + '</b><span>' + stg.name + '</span>';
      btn.disabled = !unlocked;
      (function (idx, ok) {
        btn.onclick = function () {
          if (!ok) return;
          save.stage = idx; persist(); renderHub();
          Audio.blip(480, 0.06, 'sine', 0.035);
        };
      })(i, unlocked);
      tabs.appendChild(btn);
    }

    $('stage-name').textContent = stage.name;
    var doneCount = 0;
    for (var d = 0; d < stage.routes.length; d++) { if (routeDone(stage.routes[d].id)) doneCount++; }
    $('stage-progress').textContent = doneCount + ' / ' + stage.routes.length;
    $('hub-money').textContent = money(save.money);

    var list = $('route-list');
    list.innerHTML = '';
    stage.routes.forEach(function (route, idx) {
      var card = document.createElement('button');
      card.className = 'route-card' + (save.picks[stageIdx] === idx ? ' selected' : '');
      card.innerHTML =
        '<div class="rc-head"><span>' + route.tag + '</span><span class="rc-stars">' + starStr(route.stars) + '</span></div>' +
        '<div class="rc-name">' + route.name + '</div>' +
        '<div class="rc-desc">' + route.desc + '</div>' +
        '<div class="rc-meta">' +
        '<span class="chip">' + (route.length / 1000).toFixed(1).replace('.', ',') + ' km</span>' +
        '<span class="chip">' + route.pits.length + ' abismos</span>' +
        '<span class="chip hot">paga x' + route.mult.toFixed(2).replace('.', ',') + '</span>' +
        (routeDone(route.id) ? '<span class="chip" style="color:#59d68b">conclu\u00eddo \u2713</span>' : '') +
        '</div>';
      card.onclick = function () {
        save.picks[stageIdx] = idx; persist(); renderHub();
        Audio.blip(520, 0.06, 'sine', 0.035);
      };
      list.appendChild(card);
    });

    var up = $('upgrades');
    up.innerHTML = '';
    UPGRADES.forEach(function (u) {
      var lvl = save.upgrades[u.key];
      var nextCost = lvl < MAXLVL ? u.costs[lvl + 1] : null;
      var affordable = nextCost !== null && save.money >= nextCost;
      var row = document.createElement('div');
      row.className = 'up-row';
      var pips = '';
      for (var p = 1; p <= MAXLVL; p++) pips += '<i class="' + (p <= lvl ? 'on' : '') + '"></i>';
      row.innerHTML =
        '<div class="up-ico">' + u.ico + '</div>' +
        '<div class="up-main">' +
        '<div class="up-name">' + u.name + (lvl > 0 ? ' <em>NVL ' + lvl + '</em>' : '') + '</div>' +
        '<div class="up-hint">' + u.hint + '</div>' +
        '<div class="pips">' + pips + '</div>' +
        '</div>';
      var b = document.createElement('button');
      b.className = 'buy' + (affordable ? '' : ' poor');
      if (nextCost === null) { b.textContent = 'M\u00c1X'; b.disabled = true; }
      else { b.textContent = money(nextCost); b.disabled = !affordable; }
      b.onclick = function () { buyUpgrade(u.key); };
      row.appendChild(b);
      up.appendChild(row);
    });

    var route = currentRoute();
    $('drive-note').textContent = 'Escolhido: ' + route.name + ' \u00b7 ' +
      (route.length / 1000).toFixed(1).replace('.', ',') + ' km \u00b7 b\u00f4nus ' + money(route.bonus);
    $('btn-sound').textContent = 'SOM: ' + (save.muted ? 'DESLIGADO' : 'LIGADO');
  }

  function showResult() {
    var r = S.result;
    if (!r) return;
    hide('hud'); hide('controls'); hide('hint');
    hide('overlay-pause');
    $('res-kicker').textContent = r.success ? 'Rota conclu\u00edda' : 'Rota encerrada';
    $('res-title').textContent = r.success ? 'Chegou ao fim!' : (r.reason || 'N\u00e3o foi dessa vez');
    $('res-sub').textContent = r.success
      ? 'Boa! Voc\u00ea completou a rota e garantiu o b\u00f4nus de chegada.' +
        (r.unlockedNext ? ' Uma nova etapa foi desbloqueada.' : '')
      : 'O carro parou antes do fim. O que voc\u00ea percorreu vira caixa \u2014 invista e tente de novo.';
    $('res-dist').textContent = Math.round(r.distPx / 10) + ' m';
    $('res-speed').textContent = Math.round(r.maxSpeed * 0.09) + ' km/h';
    $('res-money').textContent = money(r.earn);
    $('res-total').textContent = money(save.money);
    $('res-hits').textContent = r.hits;

    var prim = $('res-primary'), sec = $('res-secondary');
    if (r.success) {
      prim.textContent = 'Voltar ao mapa';
      prim.onclick = function () { goHub(); };
      sec.textContent = 'Dirigir de novo';
      sec.onclick = function () { startDrive(r.routeId); };
    } else {
      prim.textContent = 'Tentar de novo';
      prim.onclick = function () { startDrive(r.routeId); };
      sec.textContent = 'Garagem';
      sec.onclick = function () { goHub(); };
    }
    show('overlay-result');
    Audio.blip(r.success ? 760 : 180, 0.2, r.success ? 'sine' : 'sawtooth', 0.06);
  }

  function bindPedal(el, key) {
    if (!el) return;
    function on(e) {
      e.preventDefault();
      S.input[key] = 1;
      el.classList.add('active');
      Audio.init(); Audio.resume();
    }
    function off(e) { S.input[key] = 0; el.classList.remove('active'); }
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function bindUI() {
    $('btn-play').onclick = function () { Audio.init(); Audio.resume(); goHub(); };
    $('btn-continue').onclick = function () { Audio.init(); Audio.resume(); goHub(); };
    $('btn-howto').onclick = function () { show('overlay-help'); };
    $('help-close').onclick = function () { hide('overlay-help'); };
    $('btn-pause').onclick = pauseGame;
    $('pause-continue').onclick = resumeGame;
    $('pause-abandon').onclick = function () {
      hide('overlay-pause');
      S.paused = false;
      settleRun(false, 'Abandonou a rota');
    };
    $('pause-sound').onclick = toggleSound;
    $('btn-sound').onclick = toggleSound;
    $('btn-reset').onclick = function () {
      if (confirm('Apagar todo o progresso e voltar ao come\u00e7o?')) {
        save = defaultSave(); persist(); renderHub();
      }
    };
    $('victory-close').onclick = function () { hide('overlay-victory'); goHub(); };
    $('btn-drive').onclick = function () { startDrive(currentRoute().id); };
    bindPedal($('pedal-gas'), 'gas');
    bindPedal($('pedal-brake'), 'brake');

    window.addEventListener('keydown', function (e) {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') {
        if (e.code === 'Space') e.preventDefault();
        S.input.gas = 1;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') S.input.brake = 1;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (S.scene === 'drive' && S.phase === 'drive') { if (S.paused) resumeGame(); else pauseGame(); }
      }
    });
    window.addEventListener('keyup', function (e) {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') S.input.gas = 0;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') S.input.brake = 0;
    });
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    VW = canvas.clientWidth || window.innerWidth;
    VH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(VW * DPR);
    canvas.height = Math.round(VH * DPR);
  }

  var LAST = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!LAST) LAST = now;
    var dt = (now - LAST) / 1000;
    LAST = now;
    if (dt > 0.1) dt = 0.1;

    if (S.scene === 'drive' && S.running && !S.paused && S.phase === 'drive') {
      S.acc += dt;
      var guard = 0;
      while (S.acc >= STEP && guard < 16) { update(STEP); S.acc -= STEP; guard++; if (S.phase !== 'drive') break; }
      if (guard >= 16) S.acc = 0;
      Audio.setEngine(S.car ? S.car.speed : 0, S.input.gas);
    }
    updateVisuals(dt);
    render();
  }

  var CAM = { x: 0, y: 0, z: 1, cx: 0, cy: 0 };
  function px(x) { return (x - CAM.x) * CAM.z + CAM.cx; }
  function py(y) { return (y - CAM.y) * CAM.z + CAM.cy; }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(p, now, camX) {
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, p.sky[0]); g.addColorStop(0.6, p.sky[1]); g.addColorStop(1, p.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    if (p.stars) {
      for (var i = 0; i < STARS.length; i++) {
        var s = STARS[i];
        var tw = 0.5 + 0.5 * Math.sin(now * 2 + s.tw);
        ctx.globalAlpha = 0.35 + tw * 0.6;
        ctx.fillStyle = '#eaf2ff';
        var sx0 = (((s.x * VW - camX * 0.02) % VW) + VW) % VW;
        ctx.fillRect(sx0, s.y * VH, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }
    var sunX = VW * 0.74 - ((camX * 0.02) % (VW * 1.5));
    var sunY = VH * 0.24, rad = VH * 0.072;
    var rg = ctx.createRadialGradient(sunX, sunY, rad * 0.2, sunX, sunY, rad * 3);
    rg.addColorStop(0, p.sun); rg.addColorStop(0.28, p.sun); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.72; ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(sunX, sunY, rad * 3, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, rad, 0, 7); ctx.fill();
  }

  function drawHills(p, camX, camY) {
    var vshift = clamp(-(camY || 0) * 0.25, -50, 50);
    var layers = [
      { sp: 0.06, base: 0.46, amp: 0.10, col: p.far, f: 0.0011 },
      { sp: 0.14, base: 0.58, amp: 0.085, col: p.mid, f: 0.0019 }
    ];
    for (var l = 0; l < 2; l++) {
      var L = layers[l];
      ctx.fillStyle = L.col;
      ctx.beginPath();
      ctx.moveTo(0, VH + 2);
      for (var x = 0; x <= VW + 12; x += 12) {
        var wx = (x - VW * 0.5) / VZ + camX * L.sp * 3;
        var yy = VH * L.base + vshift + Math.sin(wx * L.f) * VH * L.amp + Math.sin(wx * L.f * 2.7 + 1.5) * VH * L.amp * 0.5;
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(VW + 12, VH + 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGround(track, p) {
    var x0 = track.x0, dx = track.dx, n = track.ys.length, ys = track.ys;
    var leftW = CAM.x + (0 - CAM.cx) / CAM.z - 20;
    var rightW = CAM.x + (VW - CAM.cx) / CAM.z + 20;
    var i0 = clamp(Math.floor((leftW - x0) / dx), 0, n - 1);
    var i1 = clamp(Math.ceil((rightW - x0) / dx), 0, n - 1);
    var i;
    var g = ctx.createLinearGradient(0, VH * 0.28, 0, VH);
    g.addColorStop(0, p.ground);
    g.addColorStop(1, p.ground2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(px(x0 + i0 * dx), py(ys[i0]));
    for (i = i0 + 1; i <= i1; i++) ctx.lineTo(px(x0 + i * dx), py(ys[i]));
    ctx.lineTo(px(x0 + i1 * dx), VH + 80);
    ctx.lineTo(px(x0 + i0 * dx), VH + 80);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px(x0 + i0 * dx), py(ys[i0]));
    for (i = i0 + 1; i <= i1; i++) ctx.lineTo(px(x0 + i * dx), py(ys[i]));
    ctx.strokeStyle = p.line;
    ctx.lineWidth = Math.max(1.5, 2.2 * CAM.z);
    ctx.stroke();
  }

  function drawMud(track) {
    var mud = track.mud || [];
    for (var i = 0; i < mud.length; i++) {
      var m = mud[i], x, started = false;
      ctx.beginPath();
      for (x = m.a; x <= m.b; x += 14) {
        var yy = track.heightAt(x);
        if (!started) { ctx.moveTo(px(x), py(yy)); started = true; }
        else ctx.lineTo(px(x), py(yy));
      }
      for (x = m.b; x >= m.a; x -= 14) ctx.lineTo(px(x), py(track.heightAt(x) + 13));
      ctx.closePath();
      ctx.fillStyle = 'rgba(58,40,26,.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(28,18,10,.5)';
      ctx.lineWidth = Math.max(1, 1.8 * CAM.z);
      ctx.stroke();
    }
  }

  function drawBarrels(lv) {
    for (var i = 0; i < lv.barrels.length; i++) {
      var b = lv.barrels[i];
      if (b.taken) continue;
      var X = px(b.x), Y = py(b.y);
      if (X < -60 || X > VW + 60) continue;
      var s = CAM.z;
      ctx.save();
      ctx.translate(X, Y); ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(0, 18, 16, 5, 0, 0, 7); ctx.fill();
      var g = ctx.createLinearGradient(-12, 0, 12, 0);
      g.addColorStop(0, '#7a2c1c'); g.addColorStop(0.45, '#d25434'); g.addColorStop(1, '#8a3320');
      ctx.fillStyle = g;
      ctx.fillRect(-11, -17, 22, 34);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fillRect(-11, -9, 22, 3); ctx.fillRect(-11, 6, 22, 3);
      ctx.fillStyle = '#3a140c';
      ctx.fillRect(-11, -18, 22, 3); ctx.fillRect(-11, 15, 22, 3);
      ctx.restore();
    }
  }

  function drawCash(lv, now) {
    for (var i = 0; i < lv.cash.length; i++) {
      var c = lv.cash[i];
      if (c.taken) continue;
      var bob = Math.sin(now * 3 + c.x * 0.02) * 3;
      var X = px(c.x), Y = py(c.y + bob);
      if (X < -40 || X > VW + 40) continue;
      var s = CAM.z * 0.9;
      var rg = ctx.createRadialGradient(X, Y, 1, X, Y, 18 * s);
      rg.addColorStop(0, 'rgba(255,210,90,.55)'); rg.addColorStop(1, 'rgba(255,210,90,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y, 18 * s, 0, 7); ctx.fill();
      ctx.save();
      ctx.translate(X, Y); ctx.scale(s, s);
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#a9741a'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#6b4a0f';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.5);
      ctx.restore();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }

  function drawRepairs(lv, now) {
    var reps = lv.repairs || [];
    for (var i = 0; i < reps.length; i++) {
      var r = reps[i];
      if (r.taken) continue;
      var bob = Math.sin(now * 2.4 + r.x * 0.02) * 2.5;
      var X = px(r.x), Y = py(r.y + bob);
      if (X < -40 || X > VW + 40) continue;
      var s = CAM.z * 0.9;
      var rg = ctx.createRadialGradient(X, Y, 1, X, Y, 18 * s);
      rg.addColorStop(0, 'rgba(90,220,140,.5)'); rg.addColorStop(1, 'rgba(90,220,140,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(X, Y, 18 * s, 0, 7); ctx.fill();
      ctx.save();
      ctx.translate(X, Y); ctx.scale(s, s);
      ctx.fillStyle = '#12381f'; rr(-11, -11, 22, 22, 6); ctx.fill();
      ctx.fillStyle = '#59d68b';
      ctx.fillRect(-2, -8, 4, 16); ctx.fillRect(-8, -2, 16, 4);
      ctx.restore();
    }
  }

  function drawFinish(track, lv) {
    var x = lv.finishX;
    var gy = track.heightAt(x);
    var X = px(x), Y = py(gy);
    if (X < -100 || X > VW + 100) return;
    var s = CAM.z;
    ctx.save();
    ctx.translate(X, Y); ctx.scale(s, s);
    ctx.fillStyle = '#e8e8ee';
    ctx.fillRect(-30, -120, 5, 122);
    ctx.fillRect(45, -120, 5, 122);
    var w = 75, h = 34, cols = 6, rows = 3, cw = w / cols, chh = h / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        ctx.fillStyle = ((r + c) % 2 === 0) ? '#f4f4f4' : '#15151a';
        ctx.fillRect(-30 + c * cw, -120 + r * chh, cw, chh);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIM', 7, -128);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function drawWheel(x, y, r, spin) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#12151d';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a4152'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 7); ctx.stroke();
    ctx.rotate(spin);
    ctx.strokeStyle = '#7b8494'; ctx.lineWidth = 3;
    for (var k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r - 5); ctx.stroke();
    }
    ctx.fillStyle = '#c9d2e0';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawCar(car, track, p) {
    var gy = track.heightAt(car.x);
    ctx.fillStyle = 'rgba(0,0,0,.26)';
    ctx.beginPath();
    ctx.ellipse(px(car.x), py(gy) + 3, 60 * CAM.z, 9 * CAM.z, 0, 0, 7);
    ctx.fill();

    var X = px(car.x), Y = py(car.y);
    ctx.save();
    ctx.translate(X, Y);
    ctx.rotate(car.angle);
    ctx.scale(CAM.z, CAM.z);

    var i, w;
    for (i = 0; i < 2; i++) {
      w = car.wheels[i];
      ctx.strokeStyle = '#2a3140'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w.lx * 0.62, -2); ctx.lineTo(w.lx, w.ly - 3); ctx.stroke();
    }
    for (i = 0; i < 2; i++) drawWheel(car.wheels[i].lx, car.wheels[i].ly, 17, car.wheels[i].spin);

    var bg = ctx.createLinearGradient(0, -34, 0, 20);
    bg.addColorStop(0, '#ffc07a');
    bg.addColorStop(0.5, '#ff7a3d');
    bg.addColorStop(1, '#c44a1c');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(-62, 10);
    ctx.lineTo(-58, -6);
    ctx.lineTo(-30, -10);
    ctx.lineTo(-16, -34);
    ctx.lineTo(22, -34);
    ctx.lineTo(38, -10);
    ctx.lineTo(60, -6);
    ctx.lineTo(64, 10);
    ctx.lineTo(56, 20);
    ctx.lineTo(-56, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = 'rgba(18,28,48,.9)';
    ctx.beginPath();
    ctx.moveTo(-11, -30); ctx.lineTo(17, -30); ctx.lineTo(27, -12); ctx.lineTo(-20, -12);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(-12, -2, 26, 4);

    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(60, -1, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.arc(-60, -1, 3, 0, 7); ctx.fill();

    if (p === THEMES.night) {
      ctx.globalAlpha = 0.25;
      var beam = ctx.createLinearGradient(60, 0, 175, 0);
      beam.addColorStop(0, 'rgba(255,246,200,.9)');
      beam.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(60, -3); ctx.lineTo(175, -26); ctx.lineTo(175, 22); ctx.lineTo(60, 4);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawParticles() {
    for (var i = 0; i < S.particles.length; i++) {
      var p = S.particles[i];
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), p.r * CAM.z, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters() {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (var i = 0; i < S.floaters.length; i++) {
      var f = S.floaters[i];
      ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.fillStyle = f.c;
      ctx.fillText(f.text, px(f.x), py(f.y));
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function renderDrive(now) {
    var lv = S.lv, p = THEMES[lv.theme] || THEMES.day;
    var z = clamp(VW / 900, 0.46, 1.2);
    CAM.x = S.cam.x; CAM.y = S.cam.y; CAM.z = z;
    CAM.cx = VW * 0.42; CAM.cy = VH * 0.60;
    var shx = 0, shy = 0;
    if (S.shake > 0) {
      shx = (Math.random() - 0.5) * S.shake;
      shy = (Math.random() - 0.5) * S.shake;
    }
    ctx.save();
    ctx.translate(shx, shy);
    drawSky(p, now, CAM.x);
    drawHills(p, CAM.x, CAM.y);
    drawGround(S.track, p);
    drawMud(S.track);
    drawFinish(S.track, lv);
    drawCash(lv, now);
    drawRepairs(lv, now);
    drawBarrels(lv);
    drawCar(S.car, S.track, p);
    drawParticles();
    drawFloaters();
    ctx.restore();
  }

  function renderIdle(now) {
    var stage = Levels.STAGES[clamp(save.stage, 0, 2)];
    var p = THEMES[stage.theme] || THEMES.day;
    var camX = now * 40;
    drawSky(p, now, camX);
    drawHills(p, camX, 0);
    var gy = VH * 0.84;
    var gg = ctx.createLinearGradient(0, gy - 10, 0, VH);
    gg.addColorStop(0, p.ground);
    gg.addColorStop(1, p.ground2);
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(0, VH + 2);
    for (var x = 0; x <= VW + 18; x += 18) {
      var yy = gy + Math.sin((x + camX * 0.4) * 0.006) * 10;
      ctx.lineTo(x, yy);
    }
    ctx.lineTo(VW + 18, VH + 2);
    ctx.closePath();
    ctx.fill();
  }

  function updateHUD() {
    if (!S.lv || !S.car) return;
    $('hud-earn').textContent = money(runEarn());
    $('hud-route').textContent = S.lv.name.toUpperCase();
    var frac = clamp(S.health / S.maxHealth, 0, 1);
    $('hp-fill').style.width = (frac * 100).toFixed(1) + '%';
    $('hp-bar').className = 'bar hp' + (frac < 0.25 ? ' crit' : (frac < 0.5 ? ' low' : ''));
    var prog = clamp((S.car.x - S.lv.startX) / (S.lv.finishX - S.lv.startX), 0, 1);
    $('prog-fill').style.width = (prog * 100).toFixed(1) + '%';
    $('speed').textContent = Math.round(S.car.speed * 0.09);
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    var now = performance.now() / 1000;
    VZ = clamp(VW / 900, 0.46, 1.2);
    if (S.scene === 'drive' && S.lv && S.car) { renderDrive(now); updateHUD(); }
    else renderIdle(now);
  }

  function boot() {
    resize();
    bindUI();
    goTitle();
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
