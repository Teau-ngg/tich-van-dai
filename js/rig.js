// Bộ giải tư thế: chân tay dùng IK, thân và đầu dùng góc. Mỗi tư thế là một dãy số phẳng nên nội suy rất dễ.
import * as THREE from 'three';
import { J, PARENT } from './bones.js';
import { BONES } from './data/body.js';
import { D2R, clamp, lerp, angDiff } from './util.js';

const L = {}; let N = 0; const def = (k, n) => { L[k] = [N, n]; N += n; };
// H: vị trí hông, HR: xoay hông (yaw,pitch,roll), S: cột sống (pitch,yaw,roll), N: đầu, SP: xoay cả người
def('H', 3); def('HR', 3); def('S', 3); def('N', 3); def('SP', 1); def('LK', 1);
for (const s of ['L', 'R']) { def(s + 'F', 3); def(s + 'FR', 2); def(s + 'KN', 1); }              // bàn chân: vị trí, (yaw,pitch), hướng gối
for (const s of ['L', 'R']) { def(s + 'H', 3); def(s + 'S', 1); def(s + 'T', 3); def(s + 'TW', 1); def(s + 'X', 3); def(s + 'XW', 1); def(s + 'G', 6); } // tay: vị trí so với ngực, xoay khuỷu, hướng ngón cái/lưỡi kiếm, hướng ngón, nắm
export const CH = L, NCH = N;
export const GRIP = { open: [.1, .06, .05, .07, .12, .1], relax: [.3, .22, .28, .34, .4, .02], fist: [.85, 1, 1, 1, 1, 0], hold: [.75, .8, .84, .88, .9, 0], seal: [.95, .0, .0, .95, 1, 0], claw: [.35, .45, .42, .42, .48, .6], pinch: [.55, .5, .2, .25, .3, .25], palm: [.12, .0, .0, .0, .02, .05] };

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), m4 = new THREE.Matrix4(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), q1 = Q(), q2 = Q(), q3 = Q(), eu = new THREE.Euler();
const vj = k => new THREE.Vector3(...J[k]);
function basis(d, a, out) { t4.copy(a).addScaledVector(d, -a.dot(d)).normalize(); t5.crossVectors(d, t4); m4.makeBasis(d, t4, t5); return out.setFromRotationMatrix(m4); }
const eul = (p, y, r, out) => out.setFromEuler(eu.set(p, y, r, 'YXZ'));

export class Rig {
  constructor(scale = 1) {
    this.s = scale; this.root = new THREE.Group(); this.root.scale.setScalar(scale); this.bones = BONES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }); this.b = {}; this.wp = {}; this.wq = {}; this.off = {};
    BONES.forEach((n, i) => { const p = PARENT(n), b = this.b[n] = this.bones[i]; b.position.set(...J[n]); if (p) b.position.sub(vj(p)); this.off[n] = b.position.clone(); this.wp[n] = V(); this.wq[n] = Q(); });
    BONES.forEach(n => { const p = PARENT(n); (p ? this.b[p] : this.root).add(this.b[n]); }); this.root.updateMatrixWorld(true);
    { const keep = this.root.scale.x; this.root.scale.setScalar(1); this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.bones); this.root.scale.setScalar(keep); }
    const R = this.rest = {}; for (const s of ['L', 'R']) {
      const d = vj('foreL').sub(vj('armL')).normalize(); if (s === 'R') d.x *= -1; const h = V().crossVectors(d, t1.set(0, 0, 1)); if (s === 'R') h.negate(); const hinge = h.clone(); if (s === 'R') hinge.set(-Math.SQRT1_2, Math.SQRT1_2, 0);
      const pal = s === 'L' ? new THREE.Vector3(-Math.SQRT1_2, -Math.SQRT1_2, 0) : new THREE.Vector3(Math.SQRT1_2, -Math.SQRT1_2, 0);
      R['arm' + s] = { d, a: hinge, qi: basis(d, hinge, Q()).invert(), l1: vj('foreL').distanceTo(vj('armL')), l2: vj('handL').distanceTo(vj('foreL')), pal };
      R['hand' + s] = { qi: basis(new THREE.Vector3(0, 0, 1), d, Q()).invert(), d }; const td = vj('shinL').sub(vj('thighL')).normalize(), sd = vj('footL').sub(vj('shinL')).normalize(); if (s === 'R') { td.x *= -1; sd.x *= -1; } const X = new THREE.Vector3(1, 0, 0);
      R['leg' + s] = { q1: basis(td, X, Q()).invert(), q2: basis(sd, X, Q()).invert(), l1: vj('shinL').distanceTo(vj('thighL')), l2: vj('footL').distanceTo(vj('shinL')) };
      const g = Math.SQRT1_2, c = (x, y, z) => new THREE.Vector3(x * g + y * g, -x * g + y * g, z), td0 = c(.70, -.20, .68).normalize(), ax = V().crossVectors(td0, c(.35, -.75, -.55)).normalize(); if (s === 'R') ax.set(ax.x, -ax.y, -ax.z); R['thumb' + s] = ax; R['flex' + s] = new THREE.Vector3(0, 0, s === 'L' ? -1 : 1); R['spread' + s] = pal.clone().multiplyScalar(s === 'L' ? 1 : -1);
    }
    this.pos = V(); this.yaw = 0; this.look = null; this.lookW = 0; this.ly = 0; this.lp = 0;
  }
  mesh(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.root.add(m); return m; }
  set(n, q) { this.wq[n].copy(q); const p = PARENT(n); if (p) this.b[n].quaternion.copy(q2.copy(this.wq[p]).invert().multiply(q)); else this.b[n].quaternion.copy(q2.copy(this.rq).invert().multiply(q)); }
  place(n) { const p = PARENT(n); this.wp[n].copy(this.off[n]).multiplyScalar(this.s).applyQuaternion(this.wq[p]).add(this.wp[p]); return this.wp[n]; }
  solve(P, dt = 1 / 60) {
    const g = (k, i = 0) => P[L[k][0] + i], s = this.s, wq = this.wq, wp = this.wp, root = this.root, yaw = this.yaw + g('SP') * D2R;
    root.position.copy(this.pos); this.rq = q1.setFromAxisAngle(t1.set(0, 1, 0), yaw).clone(); root.quaternion.copy(this.rq); const rq = this.rq;
    // hông và cột sống
    this.b.hips.position.set(J.hips[0] + g('H'), J.hips[1] + g('H', 1), J.hips[2] + g('H', 2)); wp.hips.copy(this.b.hips.position).multiplyScalar(s).applyQuaternion(rq).add(this.pos);
    const hq = eul(g('HR', 1) * D2R, g('HR') * D2R, g('HR', 2) * D2R, Q()).premultiply(rq); this.set('hips', hq); this.place('spine');
    this.set('spine', q3.copy(hq).multiply(eul(g('S') * .42 * D2R, g('S', 1) * .42 * D2R, g('S', 2) * .42 * D2R, q1))); this.place('chest'); this.set('chest', q3.copy(wq.spine).multiply(eul(g('S') * .58 * D2R, g('S', 1) * .58 * D2R, g('S', 2) * .58 * D2R, q1)));
    // đầu, có nhìn theo đối thủ
    this.place('neck'); let ny = g('N', 1) * D2R, np = g('N') * D2R; const w = g('LK') * this.lookW; let wy = 0, wpit = 0; if (this.look && w > .01) { t1.copy(this.look).sub(t2.copy(wp.neck)).applyQuaternion(q2.copy(wq.chest).invert()); wy = clamp(Math.atan2(t1.x, t1.z), -1.15, 1.15) * w; wpit = clamp(-Math.atan2(t1.y - .1, Math.hypot(t1.x, t1.z)), -.6, .6) * w; } const k = 1 - Math.exp(-12 * dt); this.ly += (wy - this.ly) * k; this.lp += (wpit - this.lp) * k; ny += this.ly; np += this.lp;
    this.set('neck', q3.copy(wq.chest).multiply(eul(np * .4, ny * .42, g('N', 2) * .4 * D2R, q1))); this.place('head'); this.set('head', q3.copy(wq.neck).multiply(eul(np * .6, ny * .58, g('N', 2) * .6 * D2R, q1)));
    for (const S of ['L', 'R']) { this.leg(S, P, g, rq, s); this.arm(S, g, s); }
    root.updateMatrixWorld(true);
  }
  leg(S, P, g, rq, s) {
    const wp = this.wp, R = this.rest['leg' + S], sg = S === 'L' ? 1 : -1; const h = this.place('thigh' + S); const fy = g(S + 'FR') * D2R, fp = g(S + 'FR', 1) * D2R; const fq = Q().copy(rq).multiply(eul(fp, fy, 0, q1));
    const T = V().set(g(S + 'F'), g(S + 'F', 1), g(S + 'F', 2)).add(t1.set(0, 0, .127).applyAxisAngle(t2.set(0, 1, 0), fy)).multiplyScalar(s).applyQuaternion(rq).add(this.pos).add(t1.set(0, .085, -.127).multiplyScalar(s).applyQuaternion(fq));
    const pole = t3.set(Math.sin(fy * .7 + sg * (g(S + 'KN') * D2R + .12)), 0, Math.cos(fy * .7 + sg * (g(S + 'KN') * D2R + .12))).applyQuaternion(rq).clone(); this.ik(h, T, pole, R.l1 * s, R.l2 * s, 0, Q(), Q(), (a, b, hinge) => { this.set('thigh' + S, basis(a, hinge, Q()).multiply(R.q1)); this.place('shin' + S); this.set('shin' + S, basis(b, hinge, Q()).multiply(R.q2)); });
    this.place('foot' + S); this.set('foot' + S, fq); this.place('toe' + S); this.set('toe' + S, q3.copy(fq).multiply(eul(-Math.max(fp, 0) * .75, 0, 0, q1)));
  }
  arm(S, g, s) {
    const wp = this.wp, wq = this.wq, R = this.rest['arm' + S], sg = S === 'L' ? 1 : -1, hx = g(S + 'H'), hy = g(S + 'H', 1), hz = g(S + 'H', 2); this.place('clav' + S);
    const up = clamp((hy - .12) * .75, -.12, .55), fw = clamp((hz - .12) * .55 - (hx * sg < 0 ? hx * sg * .7 : 0), -.35, .5); this.set('clav' + S, q3.copy(wq.chest).multiply(eul(0, -sg * fw, sg * up, q1)));
    const sh = this.place('arm' + S), T = V().set(hx, hy, hz).multiplyScalar(s).applyQuaternion(wq.chest).add(wp.chest), pole = V().set(sg * .42, -.78, -.46).applyQuaternion(wq.chest);
    this.ik(sh, T, pole, R.l1 * s, R.l2 * s, sg * g(S + 'S') * D2R, 0, 0, (a, b, hinge) => { this.set('arm' + S, basis(a, hinge, Q()).multiply(R.qi)); this.place('fore' + S); this.set('fore' + S, basis(b, hinge, Q()).multiply(R.qi)); this.fd = b.clone(); });
    this.place('hand' + S); const fq = wq['fore' + S], H = this.rest['hand' + S], tw = g(S + 'TW'), xw = g(S + 'XW');
    if (tw > .01) { const T0 = V().set(0, 0, 1).applyQuaternion(fq), Tt = V().set(g(S + 'T'), g(S + 'T', 1), g(S + 'T', 2)).normalize().applyQuaternion(wq.chest); T0.lerp(Tt, tw).normalize(); const F = this.fd; if (xw > .01) F.lerp(t1.set(g(S + 'X'), g(S + 'X', 1), g(S + 'X', 2)).normalize().applyQuaternion(wq.chest), xw).normalize(); if (Math.abs(F.dot(T0)) > .985) F.addScaledVector(t1.set(0, 1, 0), .3); this.set('hand' + S, basis(T0, F, Q()).multiply(H.qi)); } else this.set('hand' + S, q3.copy(fq));
    const G = L[S + 'G'][0], P = this.P; for (let f = 0; f < 5; f++) { const c = P[G + f], ax = f ? this.rest['flex' + S] : this.rest['thumb' + S], A = f ? [1.3, 1.62, 1.1] : [.5, .75, .95]; for (let k = 0; k < 3; k++) { const b = this.b[`f${f}${k}${S}`]; b.quaternion.setFromAxisAngle(ax, c * A[k] + (f ? .05 : 0)); if (f && !k) b.quaternion.premultiply(q1.setFromAxisAngle(this.rest['spread' + S], (2.4 - f) * -.13 * P[G + 5])); } }
  }
  ik(S0, T, pole, l1, l2, sw, _a, _b, done) {
    const u = V().subVectors(T, S0); let D = u.length(); u.multiplyScalar(1 / Math.max(D, 1e-5)); D = clamp(D, Math.abs(l1 - l2) + .02, (l1 + l2) * .9985); const e = V().copy(pole).addScaledVector(u, -pole.dot(u)); if (e.lengthSq() < 1e-6) e.set(0, 0, 1).addScaledVector(u, -u.z); e.normalize(); if (sw) e.applyAxisAngle(u, sw);
    const ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), d1 = V().copy(u).multiplyScalar(ca).addScaledVector(e, sa), E = V().copy(d1).multiplyScalar(l1), d2 = V().copy(u).multiplyScalar(D).sub(E).normalize(), hinge = V().crossVectors(e, u).normalize(); done(d1, d2, hinge);
  }
}
Rig.prototype.apply = function (P, dt) { this.P = P; this.solve(P, dt); };
