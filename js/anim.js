// Hoạt ảnh: khung khoá → nội suy mượt (Hermite), chuyển động tác bằng quán tính, chạy/bước dựng theo thủ tục
import { CH, NCH } from './rig.js';
import { pose, put, NEUTRAL, STANCE } from './pose.js';
import { clamp, lerp, smooth, damp, TAU } from './util.js';

// Trễ theo nhóm kênh: hông đi trước, tay theo sau cho có lực
const LAG = new Float32Array(NCH); for (const k in CH) { const [o, n] = CH[k]; const v = k[0] === 'H' || k === 'SP' ? .018 : k === 'S' ? .006 : k === 'N' ? -.02 : /^[LR]H$/.test(k) || /^[LR]T$/.test(k) ? -.010 : 0; for (let i = 0; i < n; i++) LAG[o + i] = v; }

export class Clip {
  // keys: [[thời điểm, {thay đổi}, 'stop'?]] — mỗi khung kế thừa khung trước
  constructor(base, dur, keys, opt = {}) { this.dur = dur; this.loop = !!opt.loop; this.opt = opt; let p = base; this.t = []; this.p = []; this.s = []; for (const [t, d, f] of keys) { p = pose(d === null ? base : p, d || {}); this.t.push(t); this.p.push(p); this.s.push(f === 'stop' ? 0 : f === 'whip' ? 1.5 : 1); } }
  sample(t, out) {
    const T = this.t, P = this.p, n = T.length; const at = (tt) => { let i = 0; while (i < n - 2 && tt >= T[i + 1]) i++; return i; };
    let li = -1, lt = -1, h = null; for (let c = 0; c < NCH; c++) {
      const tt = clamp(t + LAG[c], T[0], T[n - 1]); if (tt !== lt) { lt = tt; const i = n > 1 ? at(tt) : 0; li = i; if (n > 1) { const d = T[i + 1] - T[i] || 1e-5, u = clamp((tt - T[i]) / d), u2 = u * u, u3 = u2 * u; h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2, d]; } }
      if (n < 2) { out[c] = P[0][c]; continue; } const i = li, a = P[i][c], b = P[i + 1][c]; if (a === b) { out[c] = a; continue; }
      const d = h[4], sl = (b - a) / d; let ma = 0, mb = 0; if (i > 0) { const s0 = (a - P[i - 1][c]) / (T[i] - T[i - 1]); if (s0 * sl > 0) ma = 2 * s0 * sl / (s0 + sl) * this.s[i]; } if (i < n - 2) { const s2 = (P[i + 2][c] - b) / (T[i + 2] - T[i + 1]); if (s2 * sl > 0) mb = 2 * s2 * sl / (s2 + sl) * this.s[i + 1]; }
      out[c] = h[0] * a + h[1] * d * ma + h[2] * b + h[3] * d * mb;
    } return out;
  }
}

const A = CH, rad = Math.PI / 180;
export class Animator {
  constructor(id) { this.id = id; this.base = STANCE[id]; this.out = new Float32Array(this.base); this.cur = new Float32Array(this.base); this.off = new Float32Array(NCH); this.vel = new Float32Array(NCH); this.k = 0; this.clip = null; this.t = 0; this.ph = 0; this.mv = { x: 0, z: 0, s: 0 }; this.air = 0; this.br = 0; this.lean = [0, 0]; this.guard = 0; this.tmp = new Float32Array(NCH); this.blendT = .14; }
  // Chuyển sang động tác mới: giữ độ lệch rồi triệt tiêu dần để không giật
  play(clip, { blend = .1, at = 0, speed = 1 } = {}) { if (clip === this.clip && clip?.loop) return; this.clip = clip; this.t = at; this.speed = speed; this.snap(blend); }
  snap(blend) { this.pend = blend; }
  get done() { return !this.clip || (!this.clip.loop && this.t >= this.clip.dur); }
  update(dt, move) { // move: {x,z,speed} theo hệ của nhân vật, air, vy, guard, run
    this.br += dt; const o = this.tmp; if (this.clip) { this.t += dt * this.speed; if (this.clip.loop) this.t %= this.clip.dur; this.clip.sample(Math.min(this.t, this.clip.dur), o); if (!this.clip.loop && this.t >= this.clip.dur && !this.clip.opt.hold) { this.clip = null; this.snap(.16); } } if (!this.clip) this.loco(dt, move, o); else this.breathe(o, .35);
    if (this.pend !== undefined) { for (let i = 0; i < NCH; i++) this.off[i] = this.out[i] - o[i]; { const y = A.SP[0]; this.off[y] = ((this.off[y] + 180) % 360 + 360) % 360 - 180; } this.k = 1; this.bt = this.pend; this.pend = undefined; }
    if (this.k > 0) { this.k = Math.max(0, this.k - dt / Math.max(this.bt, .001)); const e = this.k * this.k * (3 - 2 * this.k); for (let i = 0; i < NCH; i++) this.out[i] = o[i] + this.off[i] * e; } else this.out.set(o); return this.out;
  }
  breathe(o, k = 1) { const b = Math.sin(this.br * 1.9), c = Math.sin(this.br * .83); o[A.H[0] + 1] += b * .0055 * k; o[A.S[0]] += b * 1.1 * k; o[A.LH[0] + 1] += b * .006 * k; o[A.RH[0] + 1] += b * .005 * k; o[A.S[0] + 1] += c * 1.4 * k; o[A.H[0]] += c * .008 * k; }
  loco(dt, m, o) {
    const base = m.guard ? this.guardPose || this.base : this.base; o.set(base); this.breathe(o, 1); const sp = m.speed || 0, w = clamp(sp / 1.6), run = smooth(2.8, 5.6, sp); this.lean[0] = damp(this.lean[0], m.x * clamp(sp / 7), 9, dt); this.lean[1] = damp(this.lean[1], m.z * clamp(sp / 7), 9, dt);
    if (m.air) { const up = clamp(m.vy / 7, -1, 1), k = this.air = damp(this.air, 1, 14, dt); const J = up > 0 ? JUMP_UP[this.id] : JUMP_DN[this.id], f = Math.abs(up) * .7 + .3; for (let i = 0; i < NCH; i++) o[i] = lerp(o[i], lerp(JUMP_MID[this.id][i], J[i], f), k); o[A.HR[0] + 1] += this.lean[1] * 14; o[A.HR[0] + 2] -= this.lean[0] * 10; return; } this.air = damp(this.air, 0, 12, dt);
    if (w > .01) {
      const L = lerp(.62, 1.55, run), fr = sp / (L * 2.05); this.ph = (this.ph + dt * fr * TAU) % TAU; const dx = m.x, dz = m.z, st = L * .5 * w, dy = Math.atan2(dx, Math.abs(dz) + .001) * (dz < -.05 ? -1 : 1) / rad; const ty = clamp(dy, -62, 62) * w;
      for (const [s, ph, sg] of [['L', 0, 1], ['R', Math.PI, -1]]) { const p = this.ph + ph, c = Math.cos(p), sw = Math.max(0, -Math.sin(p)), F = A[s + 'F'][0], R = A[s + 'FR'][0]; const q = c * st; o[F] = lerp(o[F], sg * lerp(.09, .05, run) + dx * q, w); o[F + 2] = lerp(o[F + 2], dz * q - run * .05, w); o[F + 1] = sw * lerp(.10, .30, run) * w; o[R] = lerp(o[R], ty * .85 + sg * 4, w); o[R + 1] = (sw * lerp(26, 62, run) + Math.max(0, -c) * lerp(16, 34, run) * (Math.sin(p) > -.2 ? 1 : .6) - Math.max(0, c) * sw * 40) * w; }
      const bob = Math.cos(this.ph * 2); o[A.H[0] + 1] += (-.02 - run * .05 + bob * lerp(.012, .035, run)) * w; o[A.HR[0]] = lerp(o[A.HR[0]], ty * .5 + Math.sin(this.ph) * -lerp(5, 9, run), w); o[A.S[0] + 1] = lerp(o[A.S[0] + 1], -ty * .45 + Math.sin(this.ph) * lerp(6, 13, run), w); o[A.HR[0] + 1] += this.lean[1] * lerp(5, 15, run); o[A.HR[0] + 2] -= this.lean[0] * lerp(4, 11, run); o[A.S[0]] += run * 7 * Math.max(dz, 0);
      if (run > .01) { const a = Math.sin(this.ph), R0 = RUN[this.id]; for (const k of ['LH', 'RH', 'LT', 'RT', 'LX', 'LTW', 'LXW', 'LG', 'RS', 'LS']) { const [q, n] = A[k]; for (let i = 0; i < n; i++) o[q + i] = lerp(o[q + i], R0[q + i], run); } o[A.LH[0] + 2] += a * -.10 * run; o[A.RH[0] + 2] += a * .05 * run; }
    }
  }
}
const mk = (id, d) => pose(STANCE[id], d);
export const RUN = { a: mk('a', { LH: [.27, -.16, -.16], LX: [.2, -.3, -.9], LT: [.1, .9, -.2], LG: 'seal', RH: [-.32, -.22, -.18], RT: [-.12, -.22, -.95], RS: 10 }), b: mk('b', { LH: [.28, -.20, .10], LT: [-.3, .6, .7], LX: [.1, -.5, .8], LG: 'relax', RH: [-.31, -.20, .10], RT: [-.10, .42, .90] }) };
const airBase = { LK: 1 };
export const JUMP_UP = { a: mk('a', { H: [0, .02, 0], HR: [-14, 4, 0], S: [-4, -4, 0], LF: [.09, .34, .14], LFR: [4, 46], RF: [-.09, .02, -.16], RFR: [-14, 62], LH: [.34, .10, .12], LX: [.7, .6, .2], LG: 'seal', RH: [-.34, -.20, -.12], RT: [-.3, -.5, -.8] }), b: mk('b', { H: [0, .02, 0], S: [2, 0, 0], LF: [.11, .30, .16], LFR: [4, 40], RF: [-.11, .02, -.14], RFR: [-14, 60], LH: [.38, .12, .10], LG: 'palm', LX: [.8, .3, .3], RH: [-.32, .02, .16], RT: [-.1, .92, .3] }) };
export const JUMP_MID = { a: mk('a', { HR: [-10, 6, 0], LF: [.10, .30, .16], LFR: [4, 30], RF: [-.10, .12, -.20], RFR: [-14, 56], LH: [.40, .06, .10], LX: [.9, .2, .1], LG: 'palm', RH: [-.38, -.08, -.02], RT: [-.5, -.45, -.7] }), b: mk('b', { LF: [.12, .26, .16], LFR: [4, 30], RF: [-.12, .10, -.18], RFR: [-14, 56], LH: [.42, .08, .08], LG: 'palm', RH: [-.33, .0, .18], RT: [-.1, .85, .5] }) };
export const JUMP_DN = { a: mk('a', { HR: [-10, 2, 0], S: [8, 0, 0], LF: [.11, .10, .16], LFR: [4, 22], RF: [-.12, .02, -.14], RFR: [-20, 40], LH: [.42, .20, .06], LX: [.8, .5, 0], LG: 'palm', RH: [-.42, .10, -.02], RT: [-.7, .1, -.6] }), b: mk('b', { S: [10, 0, 0], LF: [.13, .10, .16], LFR: [4, 22], RF: [-.14, .02, -.14], RFR: [-20, 40], LH: [.44, .22, .06], LG: 'palm', RH: [-.34, .12, .18], RT: [-.15, .9, .3] }) };
