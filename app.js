'use strict';
(function () {
  'use strict';

  var SAVE_KEY = 'rota-selvagem-v3';
  var STEP = 1 / 240;
  var MAXLVL = 6;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var previewCanvas = document.getElementById('car-preview');
  var pctx = previewCanvas ? previewCanvas.getContext('2d') : null;
  var DPR = 1, VW = 0, VH = 0, VZ = 0.7;

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function money(n) { return '$ ' + fmt(n); }
  function show(id) { var e = $(id); if (e) e.classList.remove('hidden'); }
  function hide(id) { var e = $(id); if (e) e.classList.add('hidden'); }

  var UPGRADES = [
    { key: 'engine', name: 'Motor', ico: 'M', hint: 'Mais potência e velocidade final.', costs: [0, 250, 600, 1100, 1900, 3000, 4600] },
    { key: 'tires', name: 'Pneus', ico: 'P', hint: 'Mais aderência na terra, lama e subidas.', costs: [0, 220, 550, 1000, 1800, 2900, 4400] },
    { key: 'susp', name: 'Suspensão', ico: 'S', hint: 'Pousos mais macios e menos dano de queda.', costs: [0, 220, 550, 1000, 1800, 2900, 4400] },
    { key: 'armor', name: 'Blindagem', ico: 'B', hint: 'Mais vida e menos dano de tudo.', costs: [0, 260, 650, 1200, 2100, 3300, 5000] },
    { key: 'fuel', name: 'Tanque', ico: 'F', hint: 'Mais combustível para chegar mais longe.', costs: [0, 300, 700, 1250, 2200, 3400, 5200] },
    { key: 'weapon', name: 'Arma', ico: 'A', hint: 'Mais dano por tiro da sua arma.', costs: [0, 240, 600, 1150, 2000, 3100, 4700] },
    { key: 'rate', name: 'Cadência', ico: 'R', hint: 'Atira mais rápido e recarrega antes.', costs: [0, 260, 650, 1200, 2100, 3200, 4800] },
    { key: 'ammo', name: 'Munição', ico: 'U', hint: 'Pente maior antes de recarregar.', costs: [0, 200, 500, 950, 1700, 2700, 4200] },
    { key: 'nitro', name: 'Nitro', ico: 'N', hint: 'Turbo mais forte e por mais tempo.', costs: [0, 240, 600, 1150, 2000, 3100, 4700] }
  ];

  var THEMES = {
    day: {
      sky: ['#8ecae6', '#cfe8f5', '#f3d7a8'], far: '#7fa7b8', mid: '#5f8a74',
      ground: '#6b5a3e', ground2: '#40361f', line: '#9c8552', sun: '#fff3c4', stars: false, rain: false
    },
    dusk: {
      sky: ['#2b2d5e', '#7b3f6b', '#ff9a5a'], far: '#3c2f55', mid: '#271f3a',
      ground: '#3a2a33', ground2: '#1e161d', line: '#7a5560', sun: '#ffd27a', stars: true, rain: false
    },
    night: {
      sky: ['#050a18', '#0b1630', '#152a44'], far: '#10203a', mid: '#0a1626',
      ground: '#1a2233', ground2: '#0a1018', line: '#33445f', sun: '#cfe3ff', stars: true, rain: false
    },
    dawn: {
      sky: ['#3a5a8c', '#e79a63', '#ffd9a0'], far: '#5b6f8a', mid: '#5c4a42',
      ground: '#6a5540', ground2: '#392b1d', line: '#b08a5a', sun: '#ffe6b0', stars: false, rain: false
    },
    storm: {
      sky: ['#141a26', '#232c3a', '#38424f'], far: '#2a3342', mid: '#1b2230',
      ground: '#33363d', ground2: '#15171b', line: '#5a6470', sun: '#9fb4d8', stars: false, rain: true
    }
  };

  var STARS = [];
  for (var st = 0; st < 80; st++) {
    STARS.push({ x: Math.random(), y: Math.random() * 0.55, s: Math.random() * 1.5 + 0.4, tw: Math.random() * 6.28 });
  }
  var RAIN = [];
  for (var rn = 0; rn < 90; rn++) {
    RAIN.push({ x: Math.random(), y: Math.random(), len: 10 + Math.random() * 18, sp: 0.6 + Math.random() * 0.8 });
  }

  function defaultSave() {
    var picks = [];
    for (var i = 0; i < Levels.STAGES.length; i++) picks.push(0);
    return {
      v: 3, money: 0,
      upgrades: { engine: 0, tires: 0, susp: 0, armor: 0, fuel: 0, weapon: 0, rate: 0, ammo: 0, nitro: 0 },
      stage: 0, picks: picks, wins: {}, muted: false
    };
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      var d = JSON.parse(raw), base = defaultSave();
      if (d.v !== 3) return base;
      if (typeof d.money === 'number') base.money = d.money;
      if (d.upgrades) {
        for (var k in base.upgrades) {
          if (typeof d.upgrades[k] === 'number') base.upgrades[k] = clamp(d.upgrades[k] | 0, 0, MAXLVL);
        }
      }
      if (typeof d.stage === 'number') base.stage = clamp(d.stage | 0, 0, Levels.STAGES.length - 1);
      if (Array.isArray(d.picks)) {
        for (var p = 0; p < base.picks.length; p++) base.picks[p] = clamp(d.picks[p] | 0, 0, 2);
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
    lv: null, track: null, car: null, carDef: null,
    cam: { x: 0, y: 0 },
    running: false, paused: false, phase: 'idle',
    acc: 0, time: 0,
    health: 100, maxHealth: 100,
    cashCollected: 0, killCash: 0,
    maxSpeed: 0, hits: 0, kills: 0, airTime: 0, invuln: 0,
    shake: 0, hintT: 0, fireFlash: 0,
    nitro: 0, nitroMax: 1, fuel: 0, fuelMax: 1, coastT: 0,
    ammo: 0, magMax: 0, reloading: false, reloadT: 0, fireT: 0, hasWeapon: false,
    weapon: null,
    zombies: [], shots: [],
    particles: [], floaters: [],
    input: { gas: 0, brake: 0, fire: 0, nitro: 0 },
    result: null,
    victoryShown: false,
    previewSpin: 0
  };

  function statsFor(carDef, u) {
    return {
      power: carDef.base.power * (1 + 0.09 * u.engine),
      grip: carDef.base.grip * (1 + 0.13 * u.tires),
      spring: carDef.base.spring * (1 + 0.11 * u.susp),
      top: Math.min(1.35, carDef.base.top * (1 + 0.012 * u.engine)),
      damage: Math.max(0.35, 1 - 0.06 * u.armor)
    };
  }
  function maxHealthFor(carDef) { return Math.round(carDef.baseHealth + 22 * save.upgrades.armor); }
  function weaponStats(carDef, u) {
    var w = Cars.weaponOf(carDef);
    return {
      def: w,
      name: w.name,
      dmg: w.dmg * (1 + 0.16 * u.weapon),
      rate: Math.max(0.035, w.rate * Math.pow(0.92, u.rate)),
      reload: Math.max(0.6, w.reload * Math.pow(0.9, u.rate)),
      mag: Math.max(1, Math.round(w.mag * (1 + 0.22 * u.ammo))),
      pellets: w.pellets,
      spread: w.spread,
      speed: w.speed,
      splash: w.splash * (1 + 0.1 * u.weapon),
      range: w.range,
      color: w.color,
      size: w.size,
      mount: w.mount
    };
  }
  function nitroStats(u) {
    return { max: 1.1 + 0.28 * u.nitro, power: 1.6 + 0.10 * u.nitro };
  }
  function fuelStats(u, stageIndex) {
    return { max: 12.8 + 2.3 * u.fuel + 0.15 * stageIndex };
  }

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
    for (var k = 0; k < rs.length; k++) { if (!save.wins[rs[k].id]) return false; }
    return true;
  }
  function stageDone(i) {
    var rs = Levels.STAGES[i].routes, n = 0;
    for (var k = 0; k < rs.length; k++) { if (save.wins[rs[k].id]) n++; }
    return n;
  }
  function routeDone(id) { return !!save.wins[id]; }
  function allCleared() {
    for (var i = 0; i < Levels.STAGES.length; i++) { if (!stageCleared(i)) return false; }
    return true;
  }
  function currentRoute() {
    var st = Levels.STAGES[save.stage];
    return st.routes[save.picks[save.stage]] || st.routes[0];
  }
  function carForStage(i) { return Cars.CARS[clamp(i, 0, Cars.CARS.length - 1)]; }
  function runEarn() {
    if (!S.lv || !S.car) return 0;
    var dist = Math.max(0, clamp(S.car.x, S.lv.startX, S.lv.finishX) - S.lv.startX);
    return Math.floor(dist * 0.075 * S.lv.mult) + S.cashCollected + S.killCash;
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
  function addSparks(x, y, n, color) {
    for (var i = 0; i < n; i++) {
      S.particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.6) * 220,
        g: 420, r: 1.5 + Math.random() * 2.5,
        c: color || (Math.random() < 0.5 ? 'rgba(255,180,70,0.95)' : 'rgba(255,90,60,0.9)'),
        life: 0.25 + Math.random() * 0.3, max: 0.55
      });
    }
  }
  function addBlood(x, y, n) {
    for (var i = 0; i < n; i++) {
      S.particles.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.8) * 190,
        g: 700, r: 1.8 + Math.random() * 2.8,
        c: Math.random() < 0.5 ? 'rgba(180,30,40,0.9)' : 'rgba(90,120,50,0.9)',
        life: 0.3 + Math.random() * 0.35, max: 0.65
      });
    }
  }

  function zHeight(z) { return z.type === 'brute' ? 52 : (z.type === 'runner' ? 34 : 40); }
  function zSpeed(z) {
    var st = S.lv ? S.lv.stageIndex : 0;
    if (z.type === 'runner') return Math.min(130, 48 + st * 2.2);
    if (z.type === 'brute') return 14 + st * 0.4;
    return Math.min(58, 17 + st * 1.3);
  }

  function applyDamage(dmg, kind) {
    if (S.phase !== 'drive') return;
    if (S.invuln > 0 && kind !== 'capotou') return;
    dmg = Math.max(0, dmg);
    if (dmg <= 0) return;
    S.health -= dmg;
    S.hits += 1;
    if (kind !== 'capotou') S.invuln = 0.85;
    addFloat(S.car.x, S.car.y - 46, '-' + Math.round(dmg), '#ff6b6b');
    S.shake = Math.max(S.shake, Math.min(14, 5 + dmg * 0.3));
    Audio.blip(kind === 'barril' ? 120 : 90, 0.16, 'sawtooth', 0.07);
    if (S.health <= 0) {
      S.health = 0;
      failRun(kind === 'pouso' ? 'Pouso destruiu o carro' : (kind === 'zumbi' ? 'A horda te pegou' : 'Carro destruído'));
    }
  }

  function killZombie(z, byGun) {
    if (!z.alive) return;
    z.alive = false;
    S.kills += 1;
    S.killCash += byGun ? 12 : 8;
    addBlood(z.x, z.y - zHeight(z) * 0.6, byGun ? 12 : 8);
    if (byGun) addFloat(z.x, z.y - zHeight(z) - 6, '+$12', '#ffc857');
    Audio.blip(150 + Math.random() * 40, 0.07, 'sawtooth', 0.035);
  }
  function hitZombie(z, dmg) {
    if (!z.alive) return;
    z.hp -= dmg;
    z.hitFlash = 0.12;
    if (z.hp <= 0) killZombie(z, true);
    else { addBlood(z.x, z.y - zHeight(z) * 0.6, 3); Audio.blip(220, 0.04, 'square', 0.02); }
  }
  function splashDamage(x, y, radius, dmg) {
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (!z.alive) continue;
      if (Math.hypot(z.x - x, z.y - y) < radius) hitZombie(z, dmg);
    }
    addSparks(x, y, 14, 'rgba(255,140,60,0.95)');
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
        c.taken = true; S.cashCollected += 30;
        addFloat(c.x, c.y - 26, '+$30', '#ffc857');
        Audio.blip(880, 0.1, 'sine', 0.05);
      }
    }
  }

  function startReload() {
    if (S.reloading || !S.weapon) return;
    S.reloading = true;
    S.reloadT = S.weapon.reload;
  }
  function shoot() {
    var car = S.car, w = S.weapon;
    if (!S.hasWeapon || !car || !w || S.reloading || S.fireT > 0) {
      if (w && S.ammo <= 0) startReload();
      return;
    }
    if (S.ammo <= 0) { startReload(); return; }
    S.ammo -= 1;
    S.fireT = w.rate;
    S.fireFlash = 0.07;
    var aim = car.angle;
    var ca = Math.cos(aim), sa = Math.sin(aim);
    var mx = car.x + ca * 60 - sa * -8;
    var my = car.y + sa * 60 + ca * -8;
    var baseVx = car.vx * 0.45, baseVy = car.vy * 0.45;
    for (var p = 0; p < w.pellets; p++) {
      var ang = aim + (Math.random() - 0.5) * w.spread * 2;
      var sp = w.speed * (0.92 + Math.random() * 0.16);
      S.shots.push({
        x: mx, y: my,
        vx: Math.cos(ang) * sp + baseVx,
        vy: Math.sin(ang) * sp + baseVy,
        life: w.range / w.speed,
        dmg: w.dmg, splash: w.splash, color: w.color, size: w.size
      });
    }
    Audio.blip(w.key === 'canhao' ? 90 : 200, 0.05, 'square', 0.03);
    if (S.ammo <= 0) startReload();
  }

  function updateZombies(dt) {
    var car = S.car, track = S.track, lv = S.lv;
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (!z.alive) continue;
      var g = track.heightAt(z.x);
      z.y = g;
      var dx = car.x - z.x;
      if (Math.abs(dx) < 820 && car.x > z.x - 140) {
        var dir = dx > 0 ? 1 : -1;
        var nx = z.x + dir * zSpeed(z) * dt;
        if (track.heightAt(nx) < 300) z.x = nx;
      }
      var h = zHeight(z);
      if (Math.abs(z.x - car.x) < 38 && Math.abs((z.y - h * 0.5) - car.y) < 66) {
        if (car.speed > 230) {
          killZombie(z, false);
          addBlood(z.x, z.y - h * 0.5, 10);
          car.vx *= 0.94;
        } else {
          applyDamage(2 + lv.stageIndex * 0.12, 'zumbi');
          car.vx -= (dx > 0 ? 1 : -1) * 24;
          if (S.phase !== 'drive') return;
        }
      }
    }
  }

  function updateShots(dt) {
    var track = S.track;
    for (var i = S.shots.length - 1; i >= 0; i--) {
      var p = S.shots[i];
      p.life -= dt;
      p.vy += 650 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      var dead = false;
      if (p.life <= 0 || p.y >= track.heightAt(p.x) - 1) {
        dead = true;
        addSparks(p.x, p.y, 4, p.color);
        if (p.splash > 0) splashDamage(p.x, p.y, p.splash, p.dmg * 0.8);
      } else {
        for (var zi = 0; zi < S.zombies.length; zi++) {
          var z = S.zombies[zi];
          if (!z.alive) continue;
          if (Math.abs(p.x - z.x) < 18 && Math.abs(p.y - (z.y - zHeight(z) * 0.58)) < 30) {
            hitZombie(z, p.dmg);
            if (p.splash > 0) splashDamage(p.x, p.y, p.splash, p.dmg * 0.7);
            addSparks(p.x, p.y, 3, p.color);
            dead = true;
            break;
          }
        }
        if (!dead) {
          for (var bi = 0; bi < S.lv.barrels.length; bi++) {
            var b = S.lv.barrels[bi];
            if (b.taken) continue;
            if (Math.abs(p.x - b.x) < 20 && Math.abs(p.y - b.y) < 24) {
              b.taken = true; dead = true;
              addSparks(b.x, b.y, 10);
              break;
            }
          }
        }
      }
      if (dead) S.shots.splice(i, 1);
    }
  }

  function update(dt) {
    if (S.phase !== 'drive' || !S.car) return;
    var car = S.car, track = S.track, lv = S.lv;
    var st = car.stats;

    var noFuel = S.fuel <= 0;
    var boost = S.input.nitro > 0 && S.nitro > 0 && !car.airborne && !noFuel;
    var savedP = st.power, savedT = st.top;
    if (boost) {
      st.power = savedP * S.nitroPower;
      st.top = savedT * 1.22;
      S.nitro = Math.max(0, S.nitro - dt);
    } else {
      S.nitro = Math.min(S.nitroMax, S.nitro + dt * 0.30);
    }
    if (!noFuel) {
      var burn = dt * (boost ? 1.3 : (S.input.gas ? 1.0 : 0.75));
      S.fuel = Math.max(0, S.fuel - burn);
    }
    if (S.fuel <= 0) {
      noFuel = true;
      S.coastT += dt;
    } else {
      S.coastT = 0;
    }

    var wasAir = car.airborne;
    Physics.step(car, dt, { gas: noFuel ? 0 : (boost ? 1 : S.input.gas), brake: S.input.brake }, track);
    if (boost) { st.power = savedP; st.top = savedT; }

    if (noFuel && (car.speed < 45 && S.coastT > 1 || S.coastT > 7)) {
      failRun('Acabou o combust\u00edvel');
      return;
    }

    var stressed = noFuel || S.health / S.maxHealth < 0.45;
    if (S.health / S.maxHealth < 0.25 && car.speed > 10 && Math.random() < 0.34) {
      var cf = Math.cos(car.angle), sf = Math.sin(car.angle);
      S.particles.push({
        x: car.x + cf * 26 - sf * 8,
        y: car.y + sf * 26 + cf * 8,
        vx: (Math.random() - 0.5) * 26 - cf * 20,
        vy: -45 - Math.random() * 55,
        g: -70, r: 4 + Math.random() * 6,
        c: Math.random() < 0.5 ? 'rgba(255,150,40,0.9)' : 'rgba(255,80,30,0.85)',
        life: 0.35 + Math.random() * 0.35, max: 0.7
      });
    }
    if (stressed && car.speed > 25 && Math.random() < 0.22) {
      var ca2 = Math.cos(car.angle), sa2 = Math.sin(car.angle);
      S.particles.push({
        x: car.x - ca2 * 52 + sa2 * 4,
        y: car.y - sa2 * 52 - ca2 * 4,
        vx: (Math.random() - 0.5) * 30 - ca2 * 40,
        vy: -30 - Math.random() * 40,
        g: -20, r: 4 + Math.random() * 5,
        c: noFuel ? 'rgba(60,60,66,0.55)' : 'rgba(45,45,50,0.5)',
        life: 0.8 + Math.random() * 0.6, max: 1.3
      });
    }

    S.time += dt;
    if (car.speed > S.maxSpeed) S.maxSpeed = car.speed;
    if (S.invuln > 0) S.invuln -= dt;
    if (S.fireFlash > 0) S.fireFlash -= dt;
    if (S.fireT > 0) S.fireT -= dt;
    if (S.reloading) {
      S.reloadT -= dt;
      if (S.reloadT <= 0) { S.reloading = false; S.ammo = S.magMax; }
    } else if (S.hasWeapon && S.input.fire && S.fireT <= 0 && S.ammo > 0) {
      shoot();
    }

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

    updateZombies(dt);
    if (S.phase !== 'drive') return;
    updateShots(dt);
    collectPickups();
    if (S.phase !== 'drive') return;

    if (!car.airborne && car.speed > 220 && Math.random() < 0.4) {
      addDust(car.x - 50, track.heightAt(car.x - 50), 1);
    }

    if (car.y > 620) { failRun('Caiu no abismo'); return; }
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
    S.previewSpin += dt;
  }

  function settleRun(success, reason) {
    if (S.phase !== 'drive' || !S.lv) return;
    S.phase = 'done'; S.running = false;
    Audio.stopEngine();
    var lv = S.lv, car = S.car;
    var dist = Math.max(0, clamp(car.x, lv.startX, lv.finishX) - lv.startX);
    var distMoney = Math.floor(dist * 0.075 * lv.mult);
    var earn = distMoney + S.cashCollected + S.killCash + (success ? lv.bonus : 0);
    save.money += earn;
    var clearedStage = false, unlockedNext = false;
    if (success) {
      save.wins[lv.id] = Math.max(save.wins[lv.id] || 0, lv.stars || 1);
      if (stageCleared(lv.stageIndex)) {
        clearedStage = true;
        if (lv.stageIndex < Levels.STAGES.length - 1 && save.stage <= lv.stageIndex) {
          save.stage = lv.stageIndex + 1;
          unlockedNext = true;
        }
      }
    }
    persist();
    S.result = {
      success: success, reason: reason, routeId: lv.id, routeName: lv.name,
      stageName: lv.stageName, distPx: dist, earn: earn, distMoney: distMoney,
      bonus: success ? lv.bonus : 0, cash: S.cashCollected,
      killCash: S.killCash, kills: S.kills, maxSpeed: S.maxSpeed, hits: S.hits,
      clearedStage: clearedStage, unlockedNext: unlockedNext, carName: S.carDef.name
    };
    showResult();
  }
  function failRun(reason) { if (S.phase !== 'drive') return; settleRun(false, reason); }
  function winRun() { if (S.phase !== 'drive') return; settleRun(true, 'Chegou ao fim'); }

  function startDrive(routeId) {
    var route = findRoute(routeId) || currentRoute();
    Audio.init(); Audio.resume();
    if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
      try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {}
    }
    S.lv = Levels.build(route);
    S.track = Physics.makeTrack(S.lv.ys, S.lv.x0, S.lv.dx, S.lv.mud);
    S.carDef = carForStage(S.lv.carIndex);
    S.hasWeapon = save.upgrades.weapon > 0;
    S.weapon = weaponStats(S.carDef, save.upgrades);
    var ns = nitroStats(save.upgrades);
    S.nitroMax = ns.max; S.nitroPower = ns.power; S.nitro = ns.max;
    var fs = fuelStats(save.upgrades, S.lv.stageIndex);
    S.fuelMax = fs.max; S.fuel = fs.max; S.coastT = 0;
    S.maxHealth = maxHealthFor(S.carDef);
    S.health = S.maxHealth;
    S.magMax = S.hasWeapon ? S.weapon.mag : 0; S.ammo = S.magMax;
    S.reloading = false; S.reloadT = 0; S.fireT = 0; S.fireFlash = 0;
    var sy = S.track.heightAt(S.lv.startX);
    S.car = Physics.createCar({ x: S.lv.startX, y: sy - 42, angle: 0, stats: statsFor(S.carDef, save.upgrades) });
    S.cam.x = S.car.x + 110; S.cam.y = S.car.y;
    S.acc = 0; S.time = 0; S.maxSpeed = 0;
    S.cashCollected = 0; S.killCash = 0;
    S.hits = 0; S.kills = 0; S.airTime = 0; S.invuln = 0.6; S.shake = 0; S.hintT = 7;
    S.particles.length = 0; S.floaters.length = 0;
    S.shots.length = 0;
    S.zombies = S.lv.zombies || [];
    S.input.gas = 0; S.input.brake = 0; S.input.fire = 0; S.input.nitro = 0;
    S.paused = false; S.phase = 'drive'; S.running = true; S.result = null; S.scene = 'drive';
    hide('screen-title'); hide('screen-hub');
    hide('overlay-result'); hide('overlay-pause'); hide('overlay-victory');
    show('hud'); show('controls'); show('hint');
    var h = $('hint');
    if (h) h.textContent = S.hasWeapon ? 'Atire nos zumbis · NITRO nos saltos · segure acelerar no ar' : 'Desvie dos zumbis · compre uma arma na garagem · NITRO nos saltos';
    var fireBtn = $('btn-fire');
    if (fireBtn) fireBtn.classList.toggle('hidden', !S.hasWeapon);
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
    if (allCleared() && !S.victoryShown) {
      S.victoryShown = true;
      var vt = $('victory-text');
      if (vt) vt.textContent = 'Você venceu as ' + Levels.STAGES.length + ' fases e chegou ao fim da estrada. Volte ao mapa para escolher outros caminhos e bater recordes.';
      show('overlay-victory');
    }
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
    if ((key === 'rate' || key === 'ammo') && save.upgrades.weapon === 0) return;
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
    var stageIdx = clamp(save.stage, 0, Levels.STAGES.length - 1);
    var stage = Levels.STAGES[stageIdx];
    var carDef = carForStage(stageIdx);

    var tabs = $('stage-tabs');
    tabs.innerHTML = '';
    for (var i = 0; i < Levels.STAGES.length; i++) {
      var unlocked = i === 0 || stageCleared(i - 1);
      var btn = document.createElement('button');
      var doneN = stageDone(i);
      btn.className = 'stage-tab' + (i === stageIdx ? ' active' : '') +
        (unlocked ? '' : ' locked') + (stageCleared(i) ? ' done' : '');
      btn.innerHTML = '<b>' + (i + 1) + '</b><span>' + doneN + '/3</span>';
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

    $('stage-name').textContent = 'Fase ' + (stageIdx + 1) + ' \u00b7 ' + stage.name;
    $('stage-progress').textContent = stageDone(stageIdx) + ' / 3 mapas';
    $('hub-money').textContent = money(save.money);

    var cn = $('car-name'), cw = $('car-weapon'), cb = $('car-blurb');
    if (cn) cn.textContent = carDef.name;
    if (cw) cw.textContent = save.upgrades.weapon > 0 ? 'Arma: ' + Cars.weaponOf(carDef).name : 'Arma: não instalada';
    if (cb) cb.textContent = carDef.blurb;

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
        '<span class="chip">' + route.zombies + ' zumbis</span>' +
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
    var weaponOwned = save.upgrades.weapon > 0;
    up.innerHTML = '';
    UPGRADES.forEach(function (u) {
      var lvl = save.upgrades[u.key];
      var nextCost = lvl < MAXLVL ? u.costs[lvl + 1] : null;
      var locked = (u.key === 'rate' || u.key === 'ammo') && !weaponOwned;
      var affordable = nextCost !== null && !locked && save.money >= nextCost;
      var row = document.createElement('div');
      row.className = 'up-row' + (locked ? ' locked' : '');
      var pips = '';
      for (var p = 1; p <= MAXLVL; p++) pips += '<i class="' + (p <= lvl ? 'on' : '') + '"></i>';
      row.innerHTML =
        '<div class="up-ico">' + u.ico + '</div>' +
        '<div class="up-main">' +
        '<div class="up-name">' + u.name + (lvl > 0 ? ' <em>NVL ' + lvl + '</em>' : '') + '</div>' +
        '<div class="up-hint">' + (locked ? 'Compre a arma primeiro. ' : '') + u.hint + '</div>' +
        '<div class="pips">' + pips + '</div>' +
        '</div>';
      var b = document.createElement('button');
      b.className = 'buy' + (affordable ? '' : ' poor');
      if (locked) { b.textContent = 'COMPRE ARMA'; b.disabled = true; }
      else if (nextCost === null) { b.textContent = 'M\u00c1X'; b.disabled = true; }
      else { b.textContent = (lvl === 0 ? 'COMPRAR ' : '') + money(nextCost); b.disabled = !affordable; }
      b.onclick = function () { buyUpgrade(u.key); };
      row.appendChild(b);
      up.appendChild(row);
    });

    var route = currentRoute();
    $('drive-note').textContent = carDef.name + ' \u00b7 ' + (weaponOwned ? Cars.weaponOf(carDef).name : 'sem arma') + ' \u00b7 ' +
      (route.length / 1000).toFixed(1).replace('.', ',') + ' km \u00b7 b\u00f4nus ' + money(route.bonus);
    $('btn-sound').textContent = 'SOM: ' + (save.muted ? 'DESLIGADO' : 'LIGADO');
  }

  function showResult() {
    var r = S.result;
    if (!r) return;
    hide('hud'); hide('controls'); hide('hint');
    hide('overlay-pause');
    var wonAll = allCleared();
    $('res-kicker').textContent = r.success ? (r.clearedStage ? 'Fase conclu\u00edda' : 'Mapa conclu\u00eddo') : 'Rota encerrada';
    $('res-title').textContent = r.success
      ? (wonAll ? 'Voc\u00ea venceu!' : (r.clearedStage ? 'Fase conclu\u00edda!' : 'Chegou ao fim!'))
      : (r.reason || 'N\u00e3o foi dessa vez');
    $('res-sub').textContent = r.success
      ? (r.clearedStage
        ? (r.unlockedNext ? 'Os 3 mapas da fase foram vencidos. A pr\u00f3xima fase foi desbloqueada!' : 'Os 3 mapas da fase foram vencidos!')
        : 'Mapa conclu\u00eddo. Ven\u00e7a os outros 2 mapas para liberar a pr\u00f3xima fase.')
      : 'O carro parou antes do fim. O que voc\u00ea percorreu vira caixa \u2014 invista e tente de novo.';
    $('res-dist').textContent = Math.round(r.distPx / 10) + ' m';
    $('res-speed').textContent = Math.round(r.maxSpeed * 0.09) + ' km/h';
    $('res-money').textContent = money(r.earn);
    $('res-total').textContent = money(save.money);
    $('res-hits').textContent = r.hits;
    if ($('res-kills')) $('res-kills').textContent = r.kills;
    if ($('res-route')) $('res-route').textContent = r.stageName + ' \u00b7 ' + r.carName;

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
    function off() { S.input[key] = 0; el.classList.remove('active'); }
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
        save = defaultSave(); persist(); S.victoryShown = false; renderHub();
      }
    };
    $('victory-close').onclick = function () { hide('overlay-victory'); goHub(); };
    $('btn-drive').onclick = function () { startDrive(currentRoute().id); };
    bindPedal($('pedal-gas'), 'gas');
    bindPedal($('pedal-brake'), 'brake');
    bindPedal($('btn-fire'), 'fire');
    bindPedal($('btn-nitro'), 'nitro');

    window.addEventListener('keydown', function (e) {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') {
        if (e.code === 'Space') e.preventDefault();
        S.input.gas = 1;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') S.input.brake = 1;
      if (e.code === 'KeyF' || e.code === 'KeyJ') S.input.fire = 1;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyN') S.input.nitro = 1;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (S.scene === 'drive' && S.phase === 'drive') { if (S.paused) resumeGame(); else pauseGame(); }
      }
    });
    window.addEventListener('keyup', function (e) {
      if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Space') S.input.gas = 0;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') S.input.brake = 0;
      if (e.code === 'KeyF' || e.code === 'KeyJ') S.input.fire = 0;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyN') S.input.nitro = 0;
    });
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    VW = canvas.clientWidth || window.innerWidth;
    VH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(VW * DPR);
    canvas.height = Math.round(VH * DPR);
    if (window.innerWidth > window.innerHeight && S.scene === 'drive' && S.phase === 'drive' && !S.paused) {
      pauseGame();
    }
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
      Audio.setEngine(S.car ? S.car.speed : 0, S.input.gas || (S.input.nitro ? 1 : 0));
    }
    updateVisuals(dt);
    render();
    if (S.scene === 'hub') renderPreview();
  }

  function activeTheme() {
    if (S.lv && S.lv.theme) return THEMES[S.lv.theme] || THEMES.day;
    var st = Levels.STAGES[clamp(save.stage, 0, Levels.STAGES.length - 1)];
    return THEMES[st.theme] || THEMES.day;
  }

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawSky(g, th, time) {
    var grad = g.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, th.sky[0]);
    grad.addColorStop(0.55, th.sky[1]);
    grad.addColorStop(1, th.sky[2]);
    g.fillStyle = grad;
    g.fillRect(0, 0, VW, VH);
    if (th.stars) {
      for (var i = 0; i < STARS.length; i++) {
        var s = STARS[i];
        var a = 0.35 + 0.55 * Math.abs(Math.sin(time * 1.3 + s.tw));
        g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        g.fillRect(s.x * VW, s.y * VH, s.s, s.s);
      }
    }
    var sx = VW * 0.74, sy = VH * 0.20;
    var rad = g.createRadialGradient(sx, sy, 4, sx, sy, 120);
    rad.addColorStop(0, th.sun);
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = th.stars ? 0.55 : 0.85;
    g.fillStyle = rad;
    g.beginPath(); g.arc(sx, sy, 120, 0, 6.2832); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = th.sun;
    g.beginPath(); g.arc(sx, sy, th.stars ? 22 : 30, 0, 6.2832); g.fill();
  }

  function drawRain(g, time) {
    g.strokeStyle = 'rgba(180,205,235,0.32)';
    g.lineWidth = 1.4;
    g.beginPath();
    for (var i = 0; i < RAIN.length; i++) {
      var r = RAIN[i];
      var x = (r.x * VW + time * 40) % VW;
      var y = (r.y * VH + time * 760 * r.sp) % VH;
      g.moveTo(x, y);
      g.lineTo(x - 4, y + r.len);
    }
    g.stroke();
  }

  function drawMountains(g, th, camx, baseY, amp, freq, phase, color, alpha) {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-10, VH);
    for (var x = -10; x <= VW + 20; x += 14) {
      var wx = x + camx;
      var y = baseY - (Math.sin(wx * freq + phase) * amp +
        Math.sin(wx * freq * 2.4 + phase * 1.7) * amp * 0.42 +
        Math.sin(wx * freq * 0.6 + phase * 0.5) * amp * 0.55);
      g.lineTo(x, y);
    }
    g.lineTo(VW + 20, VH);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }

  function menuScene(time) {
    var th = activeTheme();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    drawSky(ctx, th, time);
    var drift = time * 26;
    drawMountains(ctx, th, drift * 0.35, VH * 0.62, VH * 0.075, 0.0032, 1.2, th.far, 0.85);
    drawMountains(ctx, th, drift * 0.6, VH * 0.70, VH * 0.06, 0.0051, 3.4, th.mid, 0.95);
    var grad = ctx.createLinearGradient(0, VH * 0.66, 0, VH);
    grad.addColorStop(0, th.ground);
    grad.addColorStop(1, th.ground2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, VH * 0.74);
    for (var x = 0; x <= VW; x += 22) {
      ctx.lineTo(x, VH * 0.74 + Math.sin((x + drift) * 0.006) * 10 + Math.sin((x + drift) * 0.017) * 5);
    }
    ctx.lineTo(VW, VH); ctx.lineTo(0, VH); ctx.closePath(); ctx.fill();
    if (th.rain) drawRain(ctx, time);
  }

  function drawTerrain(g, th) {
    var camx = S.cam.x, camy = S.cam.y;
    function sy(wx) { return (S.track.heightAt(wx) - camy) * VZ + VH * 0.60 + S.oy; }
    function sxOf(wx) { return (wx - camx) * VZ + VW * 0.30 + S.ox; }
    var startW = camx + (0 - VW * 0.30 - S.ox) / VZ - 40;
    var endW = camx + (VW - VW * 0.30 - S.ox) / VZ + 40;
    var grad = g.createLinearGradient(0, VH * 0.4, 0, VH);
    grad.addColorStop(0, th.ground);
    grad.addColorStop(1, th.ground2);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(sxOf(startW), VH + 40);
    for (var wx = startW; wx <= endW; wx += 12) g.lineTo(sxOf(wx), sy(wx));
    g.lineTo(sxOf(endW), VH + 40);
    g.closePath();
    g.fill();

    g.strokeStyle = th.line;
    g.lineWidth = Math.max(2, 3 * VZ);
    g.beginPath();
    for (var wx2 = startW; wx2 <= endW; wx2 += 10) {
      var yy = sy(wx2);
      if (wx2 === startW) g.moveTo(sxOf(wx2), yy); else g.lineTo(sxOf(wx2), yy);
    }
    g.stroke();

    for (var m = 0; m < S.lv.mud.length; m++) {
      var mu = S.lv.mud[m];
      if (mu.b < startW || mu.a > endW) continue;
      g.strokeStyle = 'rgba(30,22,14,0.55)';
      g.lineWidth = 13 * VZ;
      g.beginPath();
      for (var mx = Math.max(mu.a, startW); mx <= Math.min(mu.b, endW); mx += 10) {
        var my = sy(mx);
        if (mx <= Math.max(mu.a, startW)) g.moveTo(sxOf(mx), my); else g.lineTo(sxOf(mx), my);
      }
      g.stroke();
    }
  }

  function drawFlags(g) {
    var lv = S.lv;
    var sx = (lv.startX - S.cam.x) * VZ + VW * 0.30 + S.ox;
    var sy = (S.track.heightAt(lv.startX) - S.cam.y) * VZ + VH * 0.60 + S.oy;
    g.fillStyle = '#e8e2d2';
    g.fillRect(sx - 2, sy - 74, 4, 74);
    g.fillStyle = '#59d68b';
    g.fillRect(sx - 2, sy - 74, 26, 14);

    var fx = (lv.finishX - S.cam.x) * VZ + VW * 0.30 + S.ox;
    var fy = (S.track.heightAt(lv.finishX) - S.cam.y) * VZ + VH * 0.60 + S.oy;
    g.fillStyle = '#e8e2d2';
    g.fillRect(fx - 3, fy - 96, 5, 96);
    var n = 6, cw = 8;
    for (var r = 0; r < 2; r++) {
      for (var c = 0; c < n; c++) {
        g.fillStyle = (r + c) % 2 ? '#15181d' : '#f4f1e8';
        g.fillRect(fx + c * cw, fy - 96 + r * cw, cw, cw);
      }
    }
  }

  function drawPickups(g) {
    var lv = S.lv;
    function sx(wx) { return (wx - S.cam.x) * VZ + VW * 0.30 + S.ox; }
    function sy(wy) { return (wy - S.cam.y) * VZ + VH * 0.60 + S.oy; }
    var i, s = VZ;
    for (i = 0; i < lv.barrels.length; i++) {
      var b = lv.barrels[i];
      if (b.taken) continue;
      var bx = sx(b.x), by = sy(b.y);
      if (bx < -40 || bx > VW + 40) continue;
      g.fillStyle = '#8a3a1e';
      rr(g, bx - 12 * s, by - 18 * s, 24 * s, 36 * s, 4 * s); g.fill();
      g.fillStyle = '#d9a02a';
      g.fillRect(bx - 12 * s, by - 6 * s, 24 * s, 5 * s);
      g.fillRect(bx - 12 * s, by + 8 * s, 24 * s, 5 * s);
      g.strokeStyle = '#3a1c0e'; g.lineWidth = 2 * s;
      rr(g, bx - 12 * s, by - 18 * s, 24 * s, 36 * s, 4 * s); g.stroke();
    }
    for (i = 0; i < lv.cash.length; i++) {
      var c = lv.cash[i];
      if (c.taken) continue;
      var cx = sx(c.x), cy = sy(c.y);
      if (cx < -30 || cx > VW + 30) continue;
      g.fillStyle = 'rgba(255,200,60,0.22)';
      g.beginPath(); g.arc(cx, cy, 16 * s, 0, 6.2832); g.fill();
      g.fillStyle = '#ffc857';
      g.beginPath(); g.arc(cx, cy, 9 * s, 0, 6.2832); g.fill();
      g.fillStyle = '#8a5e12';
      g.font = 'bold ' + Math.round(11 * s) + 'px system-ui,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('$', cx, cy + 0.5);
    }
  }

  function drawZombies(g, time) {
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (!z.alive) continue;
      var sx = (z.x - S.cam.x) * VZ + VW * 0.30 + S.ox;
      if (sx < -60 || sx > VW + 60) continue;
      var gy = (z.y - S.cam.y) * VZ + VH * 0.60 + S.oy;
      var h = zHeight(z) * VZ;
      var w = h * 0.42;
      var skin = z.type === 'brute' ? '#7a3a34' : (z.type === 'runner' ? '#9aa03e' : '#5f8a4a');
      var cloth = z.type === 'brute' ? '#2a1a1c' : (z.type === 'runner' ? '#3c3a24' : '#26332a');
      var leg = Math.sin(time * 9 + z.phase) * 0.5 * w;
      g.save();
      g.translate(sx, gy);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath(); g.ellipse(0, 0, w * 1.1, h * 0.12, 0, 0, 6.2832); g.fill();
      g.strokeStyle = cloth;
      g.lineWidth = Math.max(2, w * 0.24);
      g.beginPath();
      g.moveTo(-w * 0.2, -h * 0.34); g.lineTo(-w * 0.2 + leg, -2);
      g.moveTo(w * 0.2, -h * 0.34); g.lineTo(w * 0.2 - leg, -2);
      g.stroke();
      g.strokeStyle = skin;
      g.lineWidth = Math.max(3, w * 0.34);
      g.beginPath();
      g.moveTo(0, -h * 0.36); g.lineTo(0, -h * 0.75);
      g.moveTo(0, -h * 0.66); g.lineTo(w * 0.9, -h * 0.62);
      g.moveTo(0, -h * 0.66); g.lineTo(w * 0.7, -h * 0.5);
      g.stroke();
      g.fillStyle = z.hitFlash > 0 ? '#ffffff' : skin;
      g.beginPath(); g.arc(0, -h * 0.84, w * 0.44, 0, 6.2832); g.fill();
      g.fillStyle = '#c81e2a';
      g.fillRect(w * 0.05, -h * 0.9, w * 0.16, w * 0.1);
      g.restore();
      if (z.type === 'brute' && z.hp > 0) {
        var bw = 34 * VZ;
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(sx - bw / 2, gy - h - 10 * VZ, bw, 4 * VZ);
        g.fillStyle = '#ff6b6b';
        g.fillRect(sx - bw / 2, gy - h - 10 * VZ, bw * (z.hp / z.maxHp), 4 * VZ);
      }
    }
  }

  function drawShots(g) {
    for (var i = 0; i < S.shots.length; i++) {
      var p = S.shots[i];
      var sx = (p.x - S.cam.x) * VZ + VW * 0.30 + S.ox;
      var sy = (p.y - S.cam.y) * VZ + VH * 0.60 + S.oy;
      var vx = (p.vx) * 0.006, vy = (p.vy) * 0.006;
      g.strokeStyle = p.color;
      g.lineWidth = Math.max(1.5, p.size * VZ);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx - vx, sy - vy);
      g.stroke();
      g.fillStyle = p.color;
      g.globalAlpha = 0.5;
      g.beginPath(); g.arc(sx, sy, p.size * VZ * 1.6, 0, 6.2832); g.fill();
      g.globalAlpha = 1;
    }
    g.lineCap = 'butt';
  }

  var SHAPES = {
    buggy: { main: [[-56, 10], [-58, -6], [-44, -11], [-28, -13], [-28, -24], [-6, -30], [14, -30], [18, -13], [46, -12], [58, -6], [58, 10], [38, 14], [-38, 14]], cab: [[-26, -25], [-6, -30], [12, -29], [16, -13], [-26, -13]] },
    pickup: { main: [[-58, 10], [-58, -12], [-30, -14], [-26, -30], [4, -32], [10, -14], [58, -10], [58, 12], [42, 15], [-42, 15]], cab: [[-22, -29], [2, -31], [8, -14], [-24, -14]] },
    muscle: { main: [[-58, 10], [-60, -4], [-40, -12], [-18, -14], [-10, -26], [18, -26], [24, -12], [52, -10], [60, -4], [60, 10], [38, 14], [-40, 14]], cab: [[-12, -25], [16, -25], [22, -13], [-10, -13]] },
    truck: { main: [[-60, 10], [-60, -18], [-34, -22], [-30, -40], [10, -42], [14, -22], [60, -20], [60, 12], [44, 16], [-44, 16]], cab: [[-26, -38], [8, -40], [12, -22], [-28, -22]] },
    racer: { main: [[-60, 10], [-62, -2], [-46, -14], [-24, -18], [-6, -24], [20, -22], [40, -12], [62, -6], [62, 10], [40, 14], [-42, 14]], cab: [[-4, -23], [18, -21], [30, -12], [-6, -14]] },
    apc: { main: [[-60, 12], [-60, -16], [-46, -20], [-42, -32], [30, -34], [34, -20], [60, -16], [60, 12], [42, 16], [-42, 16]], cab: [[-36, -30], [26, -32], [28, -18], [-38, -18]] },
    van: { main: [[-60, 10], [-60, -14], [-48, -18], [-44, -38], [28, -40], [32, -18], [60, -14], [60, 10], [42, 14], [-42, 14]], cab: [[-42, -36], [24, -38], [28, -18], [-44, -18]] },
    monster: { main: [[-58, 6], [-60, -10], [-40, -16], [-32, -30], [6, -34], [14, -16], [52, -14], [60, -8], [60, 6], [40, 12], [-40, 12]], cab: [[-28, -29], [2, -33], [10, -15], [-30, -15]] },
    moto: { main: [[-52, 8], [-46, -2], [-22, -7], [2, -9], [24, -5], [48, 6], [40, 11], [-38, 11]], cab: [[2, -10], [14, -12], [18, -25], [8, -27]] },
    classic: { main: [[-58, 10], [-60, -6], [-44, -12], [-30, -14], [-26, -31], [-8, -35], [16, -33], [22, -14], [50, -12], [60, -6], [60, 10], [40, 14], [-40, 14]], cab: [[-24, -32], [-8, -34], [14, -32], [18, -14], [-26, -14]] },
    modern: { main: [[-58, 10], [-60, -4], [-46, -12], [-24, -14], [-12, -28], [18, -28], [28, -13], [52, -11], [60, -4], [60, 10], [40, 14], [-40, 14]], cab: [[-10, -26], [16, -26], [24, -13], [-12, -13]] },
    minivan: { main: [[-58, 10], [-60, -12], [-48, -16], [-42, -34], [20, -36], [30, -14], [58, -11], [60, 10], [40, 14], [-40, 14]], cab: [[-40, -32], [18, -34], [26, -14], [-42, -14]] },
    bus: { main: [[-62, 12], [-62, -30], [-52, -42], [38, -44], [46, -30], [62, -16], [62, 12], [44, 16], [-44, 16]], cab: [[38, -40], [46, -30], [58, -16], [38, -16]] },
    army: { main: [[-60, 12], [-62, -18], [-48, -24], [-44, -38], [20, -40], [26, -22], [58, -18], [62, 10], [44, 16], [-44, 16]], cab: [[-40, -36], [-36, -44], [8, -46], [14, -36]] }
  };

  function carPoly(g, pts) {
    g.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) g.moveTo(pts[i][0], pts[i][1]); else g.lineTo(pts[i][0], pts[i][1]);
    }
    g.closePath();
  }

  function drawWheel(g, x, y, spin, lvl, monster) {
    var r = monster ? 22 : 17;
    r += (lvl || 0) * 0.5;
    g.save();
    g.translate(x, y);
    g.fillStyle = '#101216';
    g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fill();
    g.fillStyle = '#1d2126';
    g.beginPath(); g.arc(0, 0, r * 0.82, 0, 6.2832); g.fill();
    g.strokeStyle = '#0a0b0d';
    g.lineWidth = 2;
    for (var i = 0; i < 8; i++) {
      var a = spin + i * Math.PI / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      g.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
      g.stroke();
    }
    if (lvl >= 3) {
      g.strokeStyle = '#2b3038';
      g.lineWidth = 3;
      for (var k = 0; k < 10; k++) {
        var b = spin * 0.5 + k * Math.PI / 5;
        g.beginPath();
        g.moveTo(Math.cos(b) * r, Math.sin(b) * r);
        g.lineTo(Math.cos(b) * (r + 3.5), Math.sin(b) * (r + 3.5));
        g.stroke();
      }
    }
    g.fillStyle = '#9aa4ad';
    g.beginPath(); g.arc(0, 0, r * 0.34, 0, 6.2832); g.fill();
    g.fillStyle = '#5f6a73';
    for (var s = 0; s < 5; s++) {
      var sa = spin + s * Math.PI * 2 / 5;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(sa) * r * 0.5, Math.sin(sa) * r * 0.5);
      g.lineTo(Math.cos(sa + 0.3) * r * 0.3, Math.sin(sa + 0.3) * r * 0.3);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#c7ced4';
    g.beginPath(); g.arc(0, 0, r * 0.12, 0, 6.2832); g.fill();
    g.restore();
  }

  function drawWeapon(g, def, lvl, flash) {
    var roof = def.mount === 'roof';
    g.save();
    if (roof) g.translate(4, -30); else g.translate(40, -6);
    g.fillStyle = '#22262c';
    rr(g, -6, -5, 16, 10, 2); g.fill();
    var len = 26 + (lvl || 0) * 2;
    g.fillStyle = '#2f353d';
    if (def.key === 'gemea') {
      g.fillRect(6, -7, len, 4);
      g.fillRect(6, 3, len, 4);
    } else if (def.key === 'canhao') {
      g.fillRect(6, -6, len + 6, 12);
      g.fillStyle = '#11151a';
      g.fillRect(len + 4, -7, 6, 14);
    } else if (def.key === 'chamas') {
      g.fillRect(6, -4, len * 0.7, 8);
      g.fillStyle = '#b0471e';
      g.beginPath(); g.arc(6 + len * 0.7, 0, 6, 0, 6.2832); g.fill();
    } else if (def.key === 'laser' || def.key === 'plasma') {
      g.fillRect(6, -3, len, 6);
      g.fillStyle = def.color;
      g.globalAlpha = 0.8;
      g.fillRect(6 + len * 0.4, -5, len * 0.6, 10);
      g.globalAlpha = 1;
    } else {
      g.fillRect(6, -3, len, 6);
    }
    if (flash > 0) {
      g.fillStyle = 'rgba(255,220,120,0.95)';
      g.beginPath();
      g.arc(6 + len, 0, 8 + Math.random() * 4, 0, 6.2832);
      g.fill();
    }
    g.restore();
  }

  function drawCarBody(g, def, u, defWeapon, flash, spin) {
    var shape = SHAPES[def.shape] || SHAPES.buggy;
    var monster = def.shape === 'monster';
    var tireLvl = u.tires || 0;
    var wheelY = monster ? 18 : 14;
    var sp = spin === undefined ? S.previewSpin * 2 : spin;
    drawWheel(g, -52, wheelY, sp, tireLvl, monster);
    drawWheel(g, 52, wheelY, sp + 1.7, tireLvl, monster);

    g.save();
    if (monster) g.translate(0, -6);
    var by = def.body[0], by2 = def.body[1];
    var grad = g.createLinearGradient(0, -40, 0, 16);
    grad.addColorStop(0, by);
    grad.addColorStop(1, by2);
    carPoly(g, shape.main);
    g.fillStyle = grad; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2.5; g.stroke();

    carPoly(g, shape.cab);
    g.fillStyle = '#141c26'; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.6; g.stroke();
    g.globalAlpha = 0.35; g.fillStyle = '#9fd8ff';
    var cx = shape.cab;
    g.beginPath();
    g.moveTo(cx[0][0] + 3, cx[0][1] + 2);
    g.lineTo(cx[1][0] - 2, cx[1][1] + 2);
    g.lineTo(cx[1][0] - 2, cx[1][1] + (cx[2][1] - cx[1][1]) * 0.4);
    g.lineTo(cx[0][0] + 3, cx[0][1] + (cx[3][1] - cx[0][1]) * 0.4);
    g.closePath(); g.fill();
    g.globalAlpha = 1;

    g.fillStyle = def.trim;
    g.fillRect(-48, -4, 92, 3);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(-50, 8, 100, 4);

    if (def.shape === 'pickup' || def.shape === 'truck' || def.shape === 'apc' || def.shape === 'van') {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(-54, -20, 26, 8);
    }
    if (def.shape === 'racer') {
      g.fillStyle = '#15181d';
      g.fillRect(-62, -18, 12, 5);
      g.fillRect(-52, -14, 4, 8);
    }
    if (def.shape === 'bus') {
      g.fillStyle = 'rgba(150,205,235,0.32)';
      for (var bwin = 0; bwin < 6; bwin++) {
        g.fillRect(-48 + bwin * 13, -36, 10, 13);
      }
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(-50, -38, 92, 3);
      g.fillRect(-14, -30, 2, 28);
    }
    if (def.shape === 'moto') {
      g.fillStyle = '#1a1e24';
      g.fillRect(-24, -12, 30, 6);
      g.beginPath();
      g.moveTo(-12, -10); g.lineTo(-6, -30); g.lineTo(2, -30); g.lineTo(4, -10);
      g.closePath(); g.fill();
      g.beginPath(); g.arc(-4, -34, 7, 0, 6.2832); g.fill();
      g.strokeStyle = '#1a1e24'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -30); g.lineTo(16, -22); g.stroke();
      g.strokeStyle = '#9aa4ad'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(12, -26); g.lineTo(24, -20); g.stroke();
    }
    if (def.shape === 'army') {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(-44, -20, 60, 5);
      g.fillStyle = '#2c3421';
      g.fillRect(-56, -22, 10, 12);
      g.fillRect(46, -20, 10, 12);
    }

    var armor = Math.min(6, u.armor || 0);
    if (armor > 0) {
      g.strokeStyle = 'rgba(28,32,38,0.85)';
      g.lineWidth = 1.2;
      var plate = function (x, y, w, h, r) {
        g.fillStyle = 'rgba(176,188,200,0.68)';
        rr(g, x, y, w, h, r || 2); g.fill(); g.stroke();
        g.fillStyle = 'rgba(60,68,78,0.9)';
        g.beginPath(); g.arc(x + 3, y + 3, 1.3, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(x + w - 3, y + 3, 1.3, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(x + 3, y + h - 3, 1.3, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(x + w - 3, y + h - 3, 1.3, 0, 6.2832); g.fill();
      };
      if (armor >= 1) plate(40, -12, 20, 15, 3);
      if (armor >= 2) plate(-60, -8, 14, 16, 3);
      if (armor >= 3) plate(-26, -38, 42, 7, 2);
      if (armor >= 4) plate(-52, 8, 102, 6, 2);
      if (armor >= 5) {
        g.fillStyle = 'rgba(176,188,200,0.68)';
        for (var ab = 0; ab < 5; ab++) g.fillRect(-10 + ab * 7, -27, 4, 14);
      }
      if (armor >= 6) {
        g.fillStyle = '#9aa6b2';
        for (var sc = 0; sc < 4; sc++) {
          var sxx = 34 + sc * 7;
          g.beginPath();
          g.moveTo(sxx, -10); g.lineTo(sxx + 4, -18); g.lineTo(sxx + 8, -10);
          g.closePath(); g.fill();
        }
        g.fillStyle = 'rgba(60,68,78,0.6)';
        g.fillRect(-4, -42, 16, 5);
      }
    }
    if (u.susp > 0) {
      g.strokeStyle = '#c9cfd6'; g.lineWidth = 1.6;
      for (var sp = 0; sp < Math.min(3, u.susp); sp++) {
        var sxp = -52 + sp * 52;
        g.beginPath();
        g.moveTo(sxp - 5, 6); g.lineTo(sxp + 5, 10);
        g.lineTo(sxp - 5, 14); g.lineTo(sxp + 5, 18);
        g.stroke();
      }
    }
    if (u.engine > 0) {
      g.fillStyle = '#3a4048';
      g.fillRect(-60, -8, 6, 6);
      g.fillStyle = '#22262c';
      g.beginPath(); g.arc(-60, -5, 3, 0, 6.2832); g.fill();
    }

    g.fillStyle = '#ffd257';
    g.fillRect(54, -6, 4, 6);
    g.fillStyle = '#d63b3b';
    g.fillRect(-58, -6, 3, 6);

    var totalUp = (u.engine || 0) + (u.tires || 0) + (u.susp || 0) + (u.armor || 0) +
      (u.fuel || 0) + (u.weapon || 0) + (u.rate || 0) + (u.ammo || 0) + (u.nitro || 0);
    var wreck = clamp(1 - totalUp / 20, 0, 1);
    var hurt = (S.scene === 'drive' && S.car && S.maxHealth > 0) ? clamp(1 - S.health / S.maxHealth, 0, 1) : 0;
    if (wreck > 0.12) {
      var rust = [[-42, 2, 11, 6], [-14, 8, 9, 5], [20, -5, 10, 4], [40, 3, 8, 5], [-4, -2, 7, 3]];
      g.fillStyle = 'rgba(112,58,26,' + (0.55 * wreck).toFixed(3) + ')';
      for (var rz = 0; rz < rust.length; rz++) {
        var rq = rust[rz];
        g.beginPath();
        g.ellipse(rq[0], rq[1], rq[2] * (0.7 + wreck * 0.6), rq[3], 0.4, 0, 6.2832);
        g.fill();
      }
      g.strokeStyle = 'rgba(40,26,16,' + (0.6 * wreck).toFixed(3) + ')';
      g.lineWidth = 1.1;
      for (var rd = 0; rd < 4; rd++) {
        var rx0 = -40 + rd * 26;
        g.beginPath(); g.moveTo(rx0, 0); g.lineTo(rx0 + 9, 3); g.stroke();
      }
      if (wreck > 0.55) {
        g.strokeStyle = 'rgba(228,220,196,0.65)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-30, -22); g.lineTo(6, -13);
        g.moveTo(-24, -14); g.lineTo(2, -24);
        g.stroke();
      }
    }
    if (hurt > 0.25) {
      g.strokeStyle = 'rgba(20,22,26,' + (0.6 * hurt).toFixed(3) + ')';
      g.lineWidth = 2;
      for (var dn = 0; dn < Math.round(hurt * 4); dn++) {
        var dxp = -34 + dn * 18;
        g.beginPath();
        g.arc(dxp, -2 - (dn % 2) * 3, 7, 0.2, 2.4);
        g.stroke();
      }
    }

    if (u.weapon > 0 && defWeapon) drawWeapon(g, defWeapon, u.weapon, flash);
    g.restore();
  }

  function drawCar(g) {
    var car = S.car;
    var sx = (car.x - S.cam.x) * VZ + VW * 0.30 + S.ox;
    var sy = (car.y - S.cam.y) * VZ + VH * 0.60 + S.oy;
    g.save();
    g.translate(sx, sy);
    g.rotate(car.angle);
    g.scale(VZ, VZ);
    if (S.invuln > 0 && Math.floor(S.invuln * 12) % 2 === 0) g.globalAlpha = 0.6;
    drawCarBody(g, S.carDef, save.upgrades, S.weapon.def, S.fireFlash, car.wheels[0].spin);
    g.restore();
  }

  function drawParticles(g) {
    for (var i = 0; i < S.particles.length; i++) {
      var p = S.particles[i];
      var sx = (p.x - S.cam.x) * VZ + VW * 0.30 + S.ox;
      var sy = (p.y - S.cam.y) * VZ + VH * 0.60 + S.oy;
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.c;
      g.beginPath(); g.arc(sx, sy, p.r * VZ, 0, 6.2832); g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawFloaters(g) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 13px system-ui,sans-serif';
    for (var i = 0; i < S.floaters.length; i++) {
      var f = S.floaters[i];
      var sx = (f.x - S.cam.x) * VZ + VW * 0.30 + S.ox;
      var sy = (f.y - S.cam.y) * VZ + VH * 0.60 + S.oy;
      g.globalAlpha = Math.min(1, f.life / f.max * 1.5);
      g.strokeStyle = 'rgba(0,0,0,0.65)';
      g.lineWidth = 3;
      g.strokeText(f.text, sx, sy);
      g.fillStyle = f.c;
      g.fillText(f.text, sx, sy);
    }
    g.globalAlpha = 1;
  }

  function drawHUD(g) {
    var car = S.car, lv = S.lv, w = S.weapon;
    g.textAlign = 'left';
    g.textBaseline = 'middle';

    var panelW = Math.min(420, VW - 28);
    var barX = 26, barW = panelW - 52;
    g.fillStyle = 'rgba(10,14,20,0.58)';
    rr(g, 14, 10, panelW, 78, 10); g.fill();

    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = 'bold 12px system-ui,sans-serif';
    g.fillText(S.carDef.name.toUpperCase(), 26, 24);
    g.textAlign = 'right';
    g.fillStyle = '#ffc857';
    g.font = 'bold 13px system-ui,sans-serif';
    g.fillText(money(S.cashCollected + S.killCash), 14 + panelW - 12, 24);

    var hp = clamp(S.health / S.maxHealth, 0, 1);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    rr(g, barX, 32, barW, 12, 6); g.fill();
    var hg = g.createLinearGradient(barX, 0, barX + barW, 0);
    hg.addColorStop(0, '#d63b3b');
    hg.addColorStop(0.5, '#e8c34a');
    hg.addColorStop(1, '#59d68b');
    g.fillStyle = hg;
    if (hp > 0) { rr(g, barX, 32, Math.max(4, barW * hp), 12, 6); g.fill(); }
    g.fillStyle = '#fff';
    g.font = 'bold 9px system-ui,sans-serif';
    g.textAlign = 'center';
    g.fillText(Math.ceil(S.health) + ' / ' + S.maxHealth, barX + barW / 2, 38.5);

    var fp = S.fuelMax > 0 ? clamp(S.fuel / S.fuelMax, 0, 1) : 0;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    rr(g, barX, 48, barW, 9, 4); g.fill();
    g.fillStyle = fp <= 0.15 ? '#ff6b4a' : '#ffc04a';
    if (fp > 0) { rr(g, barX, 48, Math.max(3, barW * fp), 9, 4); g.fill(); }
    g.fillStyle = 'rgba(10,14,20,0.85)';
    g.font = 'bold 8px system-ui,sans-serif';
    g.textAlign = 'left';
    g.fillText(fp <= 0 ? 'SEM COMBUST\u00cdVEL' : 'COMBUST\u00cdVEL', barX + 5, 53);

    g.textAlign = 'left';
    var np = S.nitroMax > 0 ? clamp(S.nitro / S.nitroMax, 0, 1) : 0;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    rr(g, barX, 61, barW, 7, 4); g.fill();
    g.fillStyle = '#67c8ff';
    if (np > 0) { rr(g, barX, 61, Math.max(3, barW * np), 7, 4); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.font = 'bold 8px system-ui,sans-serif';
    g.fillText('NITRO', barX + 2, 78);
    g.textAlign = 'right';
    g.fillText('ABATES ' + S.kills + (S.input.nitro ? '  \u00b7  NITRO ATIVO' : ''), 14 + panelW - 12, 78);

    var prog = clamp((car.x - lv.startX) / Math.max(1, lv.finishX - lv.startX), 0, 1);
    var bw = Math.min(320, VW - 44), bx = VW / 2 - bw / 2, py = VH - 192;
    g.fillStyle = 'rgba(10,14,20,0.55)';
    rr(g, bx - 10, py, bw + 20, 56, 10); g.fill();
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.font = 'bold 11px system-ui,sans-serif';
    g.fillText(lv.stageName + ' \u00b7 ' + lv.name, VW / 2, py + 14);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    rr(g, bx, py + 24, bw, 10, 5); g.fill();
    g.fillStyle = '#59d68b';
    if (prog > 0) { rr(g, bx, py + 24, Math.max(4, bw * prog), 10, 5); g.fill(); }
    g.fillStyle = '#8d99a5';
    g.fillRect(bx + bw - 2, py + 20, 3, 18);
    g.fillStyle = '#fff';
    g.font = 'bold 12px system-ui,sans-serif';
    g.fillText(Math.round(car.speed * 0.09) + ' km/h', VW / 2, py + 48);

    if (!S.hasWeapon) {
      g.fillStyle = 'rgba(10,14,20,0.6)';
      rr(g, 14, 94, 150, 34, 8); g.fill();
      g.fillStyle = '#8d99a5';
      g.font = 'bold 11px system-ui,sans-serif';
      g.textAlign = 'left';
      g.fillText('SEM ARMA', 26, 106);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.font = 'bold 10px system-ui,sans-serif';
      g.fillText('compre na garagem', 26, 119);
    } else if (S.reloading) {
      var rp = 1 - clamp(S.reloadT / w.reload, 0, 1);
      g.fillStyle = 'rgba(10,14,20,0.6)';
      rr(g, 14, 94, 150, 34, 8); g.fill();
      g.fillStyle = '#e7edf3';
      g.font = 'bold 11px system-ui,sans-serif';
      g.textAlign = 'left';
      g.fillText('RECARREGANDO', 26, 106);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      rr(g, 26, 114, 126, 6, 3); g.fill();
      g.fillStyle = '#ffd257';
      rr(g, 26, 114, Math.max(2, 126 * rp), 6, 3); g.fill();
    } else {
      g.fillStyle = 'rgba(10,14,20,0.6)';
      rr(g, 14, 94, 150, 34, 8); g.fill();
      g.fillStyle = '#e7edf3';
      g.font = 'bold 11px system-ui,sans-serif';
      g.textAlign = 'left';
      g.fillText(w.name.toUpperCase(), 26, 106);
      g.fillStyle = S.ammo <= Math.ceil(S.magMax * 0.25) ? '#ff6b6b' : '#ffd257';
      g.font = 'bold 14px system-ui,sans-serif';
      g.fillText(S.ammo + ' / ' + S.magMax, 26, 120);
    }

    var left = 0;
    for (var i = 0; i < S.zombies.length; i++) if (S.zombies[i].alive) left++;
    if (left > 0) {
      g.textAlign = 'right';
      g.fillStyle = 'rgba(10,14,20,0.5)';
      rr(g, VW - 118, 158, 104, 26, 8); g.fill();
      g.fillStyle = '#ff8a8a';
      g.font = 'bold 12px system-ui,sans-serif';
      g.fillText('ZUMBIS ' + left, VW - 26, 172);
    }
  }

  function renderDrive() {
    var th = activeTheme();
    var time = performance.now() / 1000;
    S.ox = 0; S.oy = 0;
    if (S.shake > 0) {
      S.ox = (Math.random() - 0.5) * S.shake;
      S.oy = (Math.random() - 0.5) * S.shake;
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    drawSky(ctx, th, time);
    drawMountains(ctx, th, S.cam.x * VZ * 0.14 + time * 4, VH * 0.56, 52, 0.0026, 1.1, th.far, 0.9);
    drawMountains(ctx, th, S.cam.x * VZ * 0.30 + time * 7, VH * 0.66, 40, 0.0042, 3.2, th.mid, 0.96);
    drawTerrain(ctx, th);
    drawFlags(ctx);
    drawPickups(ctx);
    drawZombies(ctx, time);
    drawShots(ctx);
    if (S.car) drawCar(ctx);
    drawParticles(ctx);
    drawFloaters(ctx);
    if (th.rain) drawRain(ctx, time);
    drawHUD(ctx);
  }

  function renderPreview() {
    if (!pctx || !previewCanvas) return;
    var cw = previewCanvas.clientWidth || 260;
    var ch = previewCanvas.clientHeight || 150;
    if (previewCanvas.width !== Math.round(cw * DPR) || previewCanvas.height !== Math.round(ch * DPR)) {
      previewCanvas.width = Math.round(cw * DPR);
      previewCanvas.height = Math.round(ch * DPR);
    }
    pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    pctx.clearRect(0, 0, cw, ch);
    var th = activeTheme();
    var grad = pctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, th.sky[0]);
    grad.addColorStop(1, th.sky[2]);
    pctx.globalAlpha = 0.5;
    pctx.fillStyle = grad;
    rr(pctx, 0, 0, cw, ch, 10); pctx.fill();
    pctx.globalAlpha = 1;
    var def = carForStage(save.stage);
    var scale = Math.min(cw / 175, ch / 105);
    pctx.save();
    pctx.translate(cw / 2, ch * 0.56);
    pctx.scale(scale, scale);
    pctx.rotate(Math.sin(S.previewSpin * 0.9) * 0.02 - 0.03);
    drawCarBody(pctx, def, save.upgrades, Cars.weaponOf(def), 0);
    pctx.restore();
    pctx.fillStyle = 'rgba(255,255,255,0.7)';
    pctx.font = 'bold 11px system-ui,sans-serif';
    pctx.textAlign = 'left';
    pctx.fillText(def.shape.toUpperCase(), 12, ch - 12);
  }

  function render() {
    if (S.scene === 'drive' && S.lv && S.car) { renderDrive(); return; }
    menuScene(performance.now() / 1000);
  }

  function boot() {
    bindUI();
    resize();
    window.addEventListener('resize', resize);
    goTitle();
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
