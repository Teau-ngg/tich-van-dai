// Camera: khoá mục tiêu sau lưng nhân vật, rung, và các đoạn điện ảnh
import * as THREE from 'three';
import { clamp, damp, dampAng, lerp, smooth, angDiff, rand } from './util.js';
const V = () => new THREE.Vector3();
export class CameraRig {
  constructor(cam) { this.c = cam; this.pos = V().set(0, 3, 12); this.at = V().set(0, 1.4, 0); this.yaw = Math.PI; this.shake = 0; this.fov = 52; this.roll = 0; this.ox = 0; this.oy = 0; this.cine = null; this.t = 0; this.calm = 1; this.side = 1; this.punch = 0; }
  kick(a) { this.shake = Math.min(1.5, Math.max(this.shake, a)); }
  play(dur, fn, o = {}) { this.cine = { dur, fn, t: 0, ...o }; this.cut = o.cut !== false; }
  stop(cut) { this.cine = null; this.cut = !!cut; }
  update(dt, me, foe) {
    this.t += dt; let P = V(), A = V(), fov = 42, roll = 0, k = 9;
    if (this.cine) { const c = this.cine; c.t += dt; const o = { pos: P, at: A, fov: 50, roll: 0 }; c.fn(clamp(c.t / c.dur), o, c.t); fov = o.fov; roll = o.roll; k = c.k || 30; if (c.t >= c.dur) { this.cine = null; if (c.out !== false) this.ease = 1; } }
    else if (me && foe) {
      const dx = foe.pos.x - me.pos.x, dz = foe.pos.z - me.pos.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); const rate = d < 1.6 ? 1.1 : lerp(3.2, 6.5, smooth(1.6, 6, d)); this.yaw = dampAng(this.yaw, to, rate, dt); this.ox = damp(this.ox, 0, .5, dt); this.oy = damp(this.oy, 0, .8, dt); const y = this.yaw + this.ox, D = lerp(4.2, 6.1, smooth(2, 13, d)) * (this.zoom || 1), h = 1.62 + d * .07 + this.oy * 3, sd = lerp(1.6, 1.15, smooth(2, 12, d)); const fy = Math.max(0, me.pos.y) * .75;
      P.set(me.pos.x - Math.sin(y) * D - Math.cos(y) * sd, h + fy, me.pos.z - Math.cos(y) * D + Math.sin(y) * sd); const w = lerp(.5, .6, smooth(2, 10, d)); A.set(lerp(me.pos.x, foe.pos.x, w), 1.12 + lerp(me.pos.y, foe.pos.y, .5) * .75, lerp(me.pos.z, foe.pos.z, w)); fov = 40 + smooth(6, 16, d) * 4; k = this.ease > 0 ? 4.5 : 11; this.ease = Math.max(0, (this.ease || 0) - dt * 1.1); P.y = Math.max(P.y, .5);
    } else return;
    if (this.cut) { this.pos.copy(P); this.at.copy(A); this.fov = fov; this.roll = roll; this.cut = false; if (me && foe && !this.cine) this.yaw = Math.atan2(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z); } else { const e = 1 - Math.exp(-k * dt); this.pos.lerp(P, e); this.at.lerp(A, 1 - Math.exp(-k * 1.25 * dt)); this.fov = damp(this.fov, fov, 7, dt); this.roll = damp(this.roll, roll, 8, dt); }
    this.shake = damp(this.shake, 0, 6.5, dt); this.punch = damp(this.punch, 0, 9, dt); const s = this.shake * this.shake * .5 * this.calm + this.shake * .05 * this.calm, t = this.t * 34, n = (a) => Math.sin(t * 1.0 + a) * .5 + Math.sin(t * 2.3 + a * 2.7) * .35 + Math.sin(t * 4.1 + a * 5.1) * .15; const c = this.c;
    c.position.copy(this.pos); c.position.x += n(1) * s; c.position.y += n(4) * s; c.position.z += n(9) * s; if (c.position.y < .25) c.position.y = .25; c.lookAt(this.at); c.rotateZ(this.roll + n(2) * s * .09); let f = this.fov - this.punch * 9; const asp = c.aspect; if (asp < 1.35) f = Math.min(84, 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(1.35 / asp, 1.9)) * 180 / Math.PI); c.fov = f; c.updateProjectionMatrix();
  }
}
