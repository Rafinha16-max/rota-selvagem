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
    { name: 'Ferrugem', shape: 'buggy', weapon: 'metralhadora', body: ['#c9713a', '#7a3f1e'], trim: '#ffe0b0', blurb: 'Um buggy remendado. Simples, teimoso e pronto para o caos.' },
    { name: 'Javali', shape: 'pickup', weapon: 'escopeta', body: ['#8a9a4f', '#4d5a29'], trim: '#e9f2c0', blurb: 'Picape de fazenda com escopeta no bagageiro. Curta distância, dano alto.' },
    { name: 'Corcel', shape: 'muscle', weapon: 'metralhadora', body: ['#d64a3f', '#7c1f18'], trim: '#ffd9c9', blurb: 'Muscle car barulhento. Motor forte e metralhadora no teto.' },
    { name: 'Trator Bravo', shape: 'truck', weapon: 'canhao', body: ['#e0a52e', '#8a5e12'], trim: '#fff0bf', blurb: 'Caminhão de carga com um canhão soldado na cabine.' },
    { name: 'Viúva Negra', shape: 'racer', weapon: 'laser', body: ['#20242e', '#0c0e14'], trim: '#67e8ff', blurb: 'Máquina preta e silenciosa. Laser de precisão e muita velocidade.' },
    { name: 'Brutus', shape: 'apc', weapon: 'escopeta', body: ['#6f7a82', '#3b4349'], trim: '#d7e0e6', blurb: 'Blindado pesado. Aguenta pancada e espalha chumbo grosso.' },
    { name: 'Fúria', shape: 'muscle', weapon: 'gemea', body: ['#8a48c4', '#4a2470'], trim: '#eed6ff', blurb: 'Duas metralhadoras e um ronco que espanta a horda.' },
    { name: 'Crocodilo', shape: 'pickup', weapon: 'canhao', body: ['#3f7a4f', '#1f4229'], trim: '#d1f0d9', blurb: 'Picape anfíbia com canhão. Lama não é problema.' },
    { name: 'Fantasma', shape: 'van', weapon: 'laser', body: ['#dfe6ee', '#8f9aa8'], trim: '#67e8ff', blurb: 'Van blindada que some na neblina e corta zumbis com laser.' },
    { name: 'Mastodonte', shape: 'truck', weapon: 'chamas', body: ['#8a5a33', '#4a2f19'], trim: '#ffd9a8', blurb: 'Caminhão-tanque com lança-chamas. Deixa um rastro de fogo.' },
    { name: 'Relâmpago', shape: 'racer', weapon: 'laser', body: ['#f2c230', '#8a6a0c'], trim: '#fff6c8', blurb: 'Baixo, rápido e elétrico. Um raio em forma de carro.' },
    { name: 'Cérbero', shape: 'apc', weapon: 'gemea', body: ['#7a2230', '#3d0f17'], trim: '#ffb0bb', blurb: 'Blindado de três cabeças: duas metralhadoras e uma muralha de aço.' },
    { name: 'Titã', shape: 'monster', weapon: 'canhao', body: ['#2f6d9e', '#163b59'], trim: '#cfe7ff', blurb: 'Monstro de rodas gigantes com um canhão que abre crateras.' },
    { name: 'Predador', shape: 'buggy', weapon: 'plasma', body: ['#1f6e6a', '#0d3a37'], trim: '#9ff5ee', blurb: 'Buggy furtivo com plasma. Ágil, letal e imprevisível.' },
    { name: 'Vingador', shape: 'pickup', weapon: 'gemea', body: ['#d9772a', '#8a3f10'], trim: '#ffe0b8', blurb: 'Picape de guerra com metralha gêmea e motor estourado.' },
    { name: 'Leviatã', shape: 'truck', weapon: 'plasma', body: ['#294a7a', '#12233d'], trim: '#bcd6ff', blurb: 'Colosso azul que dispara plasma e não tem freio.' },
    { name: 'Apocalipse', shape: 'apc', weapon: 'canhao', body: ['#2a2226', '#100c0e'], trim: '#ff5a5a', blurb: 'O último blindado. Canhão, placas e um fim de mundo no retrovisor.' }
  ];

  var CARS = RAW.map(function (r, i) {
    return {
      id: 'car' + i,
      name: r.name,
      shape: r.shape,
      weapon: r.weapon,
      body: r.body,
      trim: r.trim,
      blurb: r.blurb,
      base: baseAt(i),
      baseHealth: 100 + 9 * i,
      maxSpeedName: Math.round(120 + i * 5)
    };
  });

  function weaponOf(car) { return WEAPONS[car.weapon] || WEAPONS.metralhadora; }

  return { CARS: CARS, WEAPONS: WEAPONS, weaponOf: weaponOf };
});
