(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cars = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var WEAPONS = {
    metralhadora: {
      key: 'metralhadora', name: 'Metralhadora', dmg: 20, rate: 0.12, speed: 980,
      spread: 0.025, pellets: 1, mag: 30, reload: 1.4, color: '#ffd257', size: 2.6,
      splash: 0, range: 1100, mount: 'roof'
    },
    escopeta: {
      key: 'escopeta', name: 'Escopeta', dmg: 11, rate: 0.62, speed: 840,
      spread: 0.30, pellets: 6, mag: 8, reload: 1.7, color: '#ffb347', size: 2.2,
      splash: 0, range: 540, mount: 'front'
    },
    canhao: {
      key: 'canhao', name: 'Canhão', dmg: 55, rate: 0.92, speed: 740,
      spread: 0.02, pellets: 1, mag: 5, reload: 2.1, color: '#ff7a3d', size: 4.6,
      splash: 100, range: 1200, mount: 'roof'
    },
    laser: {
      key: 'laser', name: 'Laser', dmg: 26, rate: 0.14, speed: 1500,
      spread: 0.0, pellets: 1, mag: 40, reload: 1.2, color: '#67e8ff', size: 2.2,
      splash: 0, range: 1400, mount: 'roof'
    },
    chamas: {
      key: 'chamas', name: 'Lança-chamas', dmg: 7, rate: 0.045, speed: 540,
      spread: 0.15, pellets: 1, mag: 120, reload: 2.2, color: '#ff9a3d', size: 3.0,
      splash: 0, range: 360, mount: 'front'
    },
    gemea: {
      key: 'gemea', name: 'Metralha Gêmea', dmg: 15, rate: 0.09, speed: 1000,
      spread: 0.05, pellets: 2, mag: 50, reload: 1.8, color: '#ffd257', size: 2.3,
      splash: 0, range: 1100, mount: 'roof'
    },
    plasma: {
      key: 'plasma', name: 'Plasma', dmg: 38, rate: 0.22, speed: 1200,
      spread: 0.01, pellets: 1, mag: 24, reload: 1.5, color: '#b48cff', size: 3.2,
      splash: 42, range: 1300, mount: 'roof'
    }
  };

  function baseAt(i) {
    return {
      power: 1.0 + 0.06 * i,
      grip: 1.0 + 0.035 * i,
      top: 1.0 + 0.012 * i,
      spring: 1.0 + 0.02 * i
    };
  }

  var RAW = [
    { name: 'Moto', shape: 'moto', weapon: 'metralhadora', body: ['#b8483a', '#6f241c'], trim: '#ffd9c9', p: 0.80, g: 0.90, t: 1.06, s: 0.90, hb: -10, blurb: 'Uma moto remendada. Rápida e frágil, feita para escapar da horda.' },
    { name: 'Calhambeque', shape: 'classic', weapon: 'escopeta', body: ['#7a8a4f', '#3f4a24'], trim: '#f0f6d0', p: 0.92, g: 0.96, t: 0.96, s: 1.00, hb: 0, blurb: 'Carro antigo de fazenda. Motor teimoso e escopeta no banco.' },
    { name: 'Sedan Urbano', shape: 'modern', weapon: 'metralhadora', body: ['#4a6a8a', '#22384d'], trim: '#d8ecff', p: 1.00, g: 1.00, t: 1.03, s: 1.00, hb: 10, blurb: 'Carro moderno adaptado. Confortável até o primeiro zumbi.' },
    { name: 'Mini Van', shape: 'minivan', weapon: 'gemea', body: ['#b0783a', '#6a4418'], trim: '#ffe7c4', p: 0.96, g: 1.02, t: 0.98, s: 1.08, hb: 20, blurb: 'Mini van familiar com duas metralhadoras e muito espaço para munição.' },
    { name: 'Van de Carga', shape: 'van', weapon: 'escopeta', body: ['#8a8f96', '#474c54'], trim: '#e3e8ee', p: 0.94, g: 1.06, t: 0.94, s: 1.12, hb: 40, blurb: 'Van de carga reforçada. Aguenta estrada ruim e leva a horda junto.' },
    { name: 'Corredor', shape: 'racer', weapon: 'laser', body: ['#c23a4a', '#661420'], trim: '#ffd0d6', p: 1.22, g: 1.12, t: 1.28, s: 0.92, hb: 0, blurb: 'Carro de corrida com laser. Baixo, rápido e sem paciência.' },
    { name: 'Ônibus', shape: 'bus', weapon: 'chamas', body: ['#d9a02a', '#8a5e12'], trim: '#fff0bf', p: 0.88, g: 1.10, t: 0.86, s: 1.18, hb: 90, blurb: 'Ônibus escolar blindado com lança-chamas no teto.' },
    { name: 'Caminhonete', shape: 'truck', weapon: 'metralhadora', body: ['#3f7a4f', '#1f4229'], trim: '#d1f0d9', p: 1.00, g: 1.06, t: 0.96, s: 1.08, hb: 60, blurb: 'Caminhão pequeno de carga. Ágil para o tamanho e cheio de caixas.' },
    { name: 'Caminhão', shape: 'truck', weapon: 'canhao', body: ['#8a5a33', '#4a2f19'], trim: '#ffd9a8', p: 0.95, g: 1.12, t: 0.92, s: 1.16, hb: 100, blurb: 'Caminhão de carga com canhão. Nada fica no caminho por muito tempo.' },
    { name: 'Caminhão do Exército', shape: 'army', weapon: 'plasma', body: ['#55603f', '#2c3421'], trim: '#c9d6a8', p: 0.98, g: 1.20, t: 0.98, s: 1.22, hb: 140, blurb: 'O blindado do exército. Plasma, placas e o fim da estrada.' }
  ];

  var CARS = RAW.map(function (r, i) {
    var b = baseAt(i);
    return {
      id: 'car' + i,
      name: r.name,
      shape: r.shape,
      weapon: r.weapon,
      body: r.body,
      trim: r.trim,
      blurb: r.blurb,
      base: {
        power: b.power * r.p,
        grip: b.grip * r.g,
        top: b.top * r.t,
        spring: b.spring * r.s
      },
      baseHealth: 80 + 14 * i + r.hb,
      maxSpeedName: Math.round(120 + i * 5)
    };
  });

  function weaponOf(car) { return WEAPONS[car.weapon] || WEAPONS.metralhadora; }

  return { CARS: CARS, WEAPONS: WEAPONS, weaponOf: weaponOf };
});
