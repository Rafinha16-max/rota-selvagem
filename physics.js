(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Physics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = {
    gravity: 1650,
    mass: 1,
    inertia: 1250,
    wheelRadius: 17,
    wheelBase: 104,
    axleY: 14,
    springK: 520,
    springC: 60,
    power: 2100,
    grip: 1.35,
    maxSpeed: 1250,
    dragX: 0.0016,
    dragY: 0.0005,
    roll: 26,
    airTorque: 2.4,
    angularDamp: 900
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function makeTrack(ys, x0, dx, mud) {
    var n = ys.length;
    var track = {
      ys: ys, x0: x0, dx: dx, mud: mud || [],
      length: x0 + (n - 1) * dx,
      heightAt: function (x) {
        var f = (x - x0) / dx;
        if (!(f > 0)) return ys[0];
        if (f >= n - 1) return ys[n - 1];
        var i = f | 0;
        var t = f - i;
        var tt = t * t * (3 - 2 * t);
        return ys[i] + (ys[i + 1] - ys[i]) * tt;
      },
      slopeAt: function (x) {
        return (this.heightAt(x + 7) - this.heightAt(x - 7)) / 14;
      },
      gripAt: function (x) {
        for (var i = 0; i < this.mud.length; i++) {
          if (x >= this.mud[i].a && x <= this.mud[i].b) return 0.4;
        }
        return 1;
      }
    };
    return track;
  }

  function createCar(opts) {
    opts = opts || {};
    var s = opts.stats || {};
    var car = {
      x: opts.x || 0,
      y: opts.y || 0,
      vx: 0, vy: 0, angle: opts.angle || 0, av: 0,
      wheels: [
        { lx: -P.wheelBase / 2, ly: P.axleY, spin: 0, contact: false, force: 0, wx: 0, wy: 0, nx: 0, ny: -1, pathX: 0, pathY: 0 },
        { lx: P.wheelBase / 2, ly: P.axleY, spin: 0, contact: false, force: 0, wx: 0, wy: 0, nx: 0, ny: -1, pathX: 0, pathY: 0 }
      ],
      onGround: false,
      airborne: true,
      impact: 0,
      slip: 0,
      speed: 0,
      stats: {
        power: s.power || 1,
        grip: s.grip || 1,
        spring: s.spring || 1,
        top: s.top || 1,
        damage: s.damage || 1
      }
    };
    return car;
  }

  function step(car, dt, input, track) {
    var gas = clamp(input.gas || 0, 0, 1);
    var brake = clamp(input.brake || 0, 0, 1);
    var S = car.stats;

    var fx = 0, fy = 0, torque = 0;
    fy += P.mass * P.gravity;

    var cos = Math.cos(car.angle), sin = Math.sin(car.angle);
    var grounded = 0, totalN = 0;
    var sumTx = 0, sumTy = 0, sumWx = 0, sumWy = 0;
    var gripFactor = 1;
    var inMud = false;
    var impact = 0;

    for (var i = 0; i < 2; i++) {
      var w = car.wheels[i];
      var wx = car.x + w.lx * cos - w.ly * sin;
      var wy = car.y + w.lx * sin + w.ly * cos;
      w.wx = wx; w.wy = wy;
      var gy = track.heightAt(wx);
      var pen = (wy + P.wheelRadius) - gy;
      w.oldContact = w.contact;
      w.contact = pen > 0;
      w.force = 0;
      if (!w.contact) {
        w.nx = 0; w.ny = -1;
        w.spin += (car.vx / P.wheelRadius) * dt * 0.4;
        continue;
      }

      var slope = clamp(track.slopeAt(wx), -2.4, 2.4);
      var nl = Math.hypot(slope, 1);
      var nx = slope / nl, ny = -1 / nl;
      w.nx = nx; w.ny = ny;

      var rx = wx - car.x, ry = wy - car.y;
      var vpx = car.vx - car.av * ry;
      var vpy = car.vy + car.av * rx;
      var vn = vpx * nx + vpy * ny;
      if (vn < -180) impact = Math.max(impact, -vn);

      if (!w.oldContact && vn < -220) {
        var e = 0.06;
        var rn = rx * ny - ry * nx;
        var denom = 1 + (rn * rn) / P.inertia;
        var J = -(1 + e) * vn / denom;
        car.vx += J * nx; car.vy += J * ny;
        car.av += (rx * J * ny - ry * J * nx) / P.inertia;
        vpx = car.vx - car.av * ry;
        vpy = car.vy + car.av * rx;
        vn = vpx * nx + vpy * ny;
      }

      var k = P.springK * S.spring;
      var c = P.springC * Math.sqrt(S.spring);
      var Fn = k * pen - c * vn;
      if (Fn < 0) Fn = 0;
      if (Fn > 34000) Fn = 34000;

      w.force = Fn;
      fx += Fn * nx; fy += Fn * ny;
      torque += rx * (Fn * ny) - ry * (Fn * nx);

      var tx = -ny, ty = nx;
      var vt = vpx * tx + vpy * ty;
      w.spin += (vt / P.wheelRadius) * dt;

      grounded++;
      totalN += Fn;
      sumTx += tx; sumTy += ty;
      sumWx += wx; sumWy += wy;
      gripFactor = Math.min(gripFactor, track.gripAt(wx));
      inMud = inMud || track.gripAt(wx) < 1;
    }

    car.onGround = grounded > 0;
    car.airborne = grounded === 0;
    car.impact = impact;

    if (grounded > 0) {
      var tlen = Math.hypot(sumTx, sumTy) || 1;
      var tx2 = sumTx / tlen, ty2 = sumTy / tlen;
      var vForward = car.vx * tx2 + car.vy * ty2;
      var maxSpeed = P.maxSpeed * S.top;
      var throttle = gas - brake;
      var power = P.power * S.power;
      var F;

      if (throttle >= 0) {
        var lim = clamp(1 - Math.pow(clamp(vForward, 0, maxSpeed) / maxSpeed, 5), 0, 1);
        F = throttle * power * lim;
      } else {
        var limR = clamp(1 - Math.pow(clamp(-vForward, 0, maxSpeed * 0.4) / (maxSpeed * 0.4), 4), 0, 1);
        F = throttle * power * 0.7 * limR;
      }

      var gripMax = P.grip * S.grip * totalN * 1.5 * gripFactor;
      var absF = Math.abs(F);
      if (absF > gripMax) {
        car.slip = Math.min(1, (absF - gripMax) / (gripMax + 1) + 0.25);
        F = (F < 0 ? -1 : 1) * gripMax;
      } else {
        car.slip = Math.max(0, car.slip - dt * 4);
      }

      var ex = tx2 * F, ey = ty2 * F;
      fx += ex; fy += ey;
      var arx = sumWx / grounded - car.x;
      var ary = sumWy / grounded - car.y;
      torque += arx * ey - ary * ex;

      var vmag = Math.hypot(car.vx, car.vy);
      if (vmag > 1) {
        var rr = Math.min(vmag * 0.5, P.roll);
        fx -= (car.vx / vmag) * rr;
        fy -= (car.vy / vmag) * rr;
        if (inMud) {
          fx -= car.vx * 1.25;
          fy -= car.vy * 0.45;
        }
      }
    } else {
      car.slip = Math.max(0, car.slip - dt * 6);
      var air = brake - gas;
      if (air !== 0) {
        torque += air * P.airTorque * P.inertia * 0.8;
      }
      torque += -car.angle * P.inertia * 1.7;
    }

    var chassisPts = [[-54, 9], [54, 9], [0, -24]];
    for (var cpt = 0; cpt < chassisPts.length; cpt++) {
      var lx = chassisPts[cpt][0], ly = chassisPts[cpt][1];
      var px = car.x + lx * cos - ly * sin;
      var py = car.y + lx * sin + ly * cos;
      var pg = track.heightAt(px);
      var ppen = py - pg;
      if (ppen > 0 && ppen < 80) {
        var prx = px - car.x, pry = py - car.y;
        var pvx = car.vx - car.av * pry;
        var pvy = car.vy + car.av * prx;
        if (pvy < -220) impact = Math.max(impact, -pvy * 0.55);
        if (pvy < -260) {
          var e2 = 0.05;
          var rn2 = prx * 1 - pry * 0;
          var denom2 = 1 + (rn2 * rn2) / P.inertia;
          var J2 = -(1 + e2) * pvy / denom2;
          car.vx += J2 * 0;
          car.vy += J2 * -1;
          car.av += (prx * J2 * -1) / P.inertia;
          pvy = car.vy + car.av * prx;
        }
        var pf = 3200 * ppen - 110 * pvy;
        if (pf < 0) pf = 0;
        if (pf > 26000) pf = 26000;
        fx += 0; fy -= pf;
        torque += prx * (-pf);
      }
    }

    var sp = Math.hypot(car.vx, car.vy);
    fx -= car.vx * P.dragX * sp;
    fy -= car.vy * P.dragY * sp;
    torque -= car.av * P.angularDamp;

    car.vx += (fx / P.mass) * dt;
    car.vy += (fy / P.mass) * dt;
    car.av += (torque / P.inertia) * dt;
    car.av = clamp(car.av, -13, 13);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.angle += car.av * dt;
    if (car.angle > Math.PI) car.angle -= Math.PI * 2;
    else if (car.angle < -Math.PI) car.angle += Math.PI * 2;
    car.speed = Math.hypot(car.vx, car.vy);

    return car;
  }

  function uprightCar(car, track, angle) {
    var gy = track.heightAt(car.x);
    car.y = gy - P.wheelRadius - P.axleY - 8;
    car.x = car.x;
    car.angle = angle || 0;
    car.vx = 0; car.vy = 0; car.av = 0;
    car.wheels[0].contact = false;
    car.wheels[1].contact = false;
  }

  return {
    P: P,
    clamp: clamp,
    makeTrack: makeTrack,
    createCar: createCar,
    step: step,
    uprightCar: uprightCar
  };
});
