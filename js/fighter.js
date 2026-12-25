// Đấu sĩ: máy trạng thái, đòn cơ bản, phản ứng khi trúng đòn
import * as THREE from 'three';
import { Character } from './character.js';
import { Animator } from './anim.js';
import { clip, dash } from './clips.js';
import { Trail, COL } from './vfx.js';
import { Wind } from './cloth.js';
import { R_ARENA } from './arena.js';
import { clamp, damp, dampAng, angDiff, lerp, rand, turn } from './util.js';
import { SKILLS } from './skills.js';

export const HP = 1400;
// t: lúc chạm, r: tầm, a: nửa góc quét, d: sát thương, p: tổn thế, k: đẩy lùi. step: [bắt đầu, kết thúc, tối đa]
export const MOVES = {
  a: {
    l1: { hits: [{ t: .15, r: 2.5, a: 1.3, d: 24, p: 6, k: 2.4 }], step: [.05, .19, 2.6], cancel: .27, dc: .20, next: 'l2', trail: [.09, .27], arc: [.10, { span: -2.8, roll: .42, r: 2.1 }], s: 'swing' },
    l2: { hits: [{ t: .14, r: 2.5, a: 1.3, d: 24, p: 6, k: 2.4 }], step: [.04, .18, 2.2], cancel: .26, dc: .20, next: 'l3', trail: [.08, .25], arc: [.09, { span: 2.8, roll: .3, r: 2.1 }], s: 'swing' },
    l3: { hits: [{ t: .17, r: 3.1, a: .5, d: 30, p: 8, k: 3.2 }], step: [.08, .21, 3.4], cancel: .32, dc: .26, next: 'l4', trail: [.11, .3], thrust: .15, s: 'thrust' },
    l4: { hits: [{ t: .21, r: 2.7, a: 3.2, d: 20, p: 6, k: 1.2 }, { t: .33, r: 2.7, a: 3.2, d: 22, p: 6, k: 2 }], step: [.08, .36, 2.4], cancel: .46, dc: .4, next: 'l5', trail: [.10, .46], arc: [.13, { span: -5.4, r: 2.3, w: .8, t: .34 }], s: 'swing2' },
    l5: { hits: [{ t: .35, r: 3, a: 1, d: 46, p: 16, k: 6, ty: 'heavy' }], step: [.10, .36, 3.2], cancel: .66, dc: .58, trail: [.2, .46], arc: [.28, { span: -3, roll: 1.5, r: 2.6, w: 1.1 }], slam: 1.7, s: 'heavy' },
    heavy: { hits: [{ t: .45, r: 3.2, a: 1.5, d: 58, p: 20, k: 7, ty: 'heavy' }], step: [.32, .47, 3.6], cancel: .72, dc: .62, trail: [.38, .6], arc: [.39, { span: -3.7, r: 2.9, w: 1.4, k: 4 }], charge: .32, s: 'heavy', wave: 1 },
    up: { hits: [{ t: .21, r: 2.7, a: 1.1, d: 34, p: 12, k: .6, ty: 'launch', lift: 8.4 }], step: [.06, .2, 2.4], cancel: .36, dc: .34, jc: .25, trail: [.13, .36], arc: [.14, { span: -3.1, roll: -1.45, r: 2.5, w: 1 }], s: 'heavy' },
    air1: { hits: [{ t: .13, r: 2.6, a: 1.4, d: 22, p: 5, k: .8, ty: 'air' }], step: [.02, .14, 2], cancel: .22, dc: .2, next: 'air2', trail: [.06, .26], arc: [.07, { span: -2.8, roll: .7 }], air: 1, s: 'swing' },
    air2: { hits: [{ t: .12, r: 2.6, a: 1.4, d: 22, p: 5, k: .8, ty: 'air' }], step: [.02, .13, 2], cancel: .22, dc: .2, next: 'air3', trail: [.06, .26], arc: [.07, { span: 2.8, roll: .5 }], air: 1, s: 'swing' },
    air3: { hits: [{ t: .27, r: 2.9, a: 1.3, d: 44, p: 14, k: 3, ty: 'slam' }], step: [.12, .27, 2], cancel: .5, dc: .5, trail: [.18, .4], arc: [.2, { span: -3, roll: 1.5, r: 2.6, w: 1.1 }], air: 1, dive: .26, s: 'heavy' },
  },
  b: {
    l1: { hits: [{ t: .20, r: 2.9, a: 1.4, d: 30, p: 9, k: 3 }], step: [.07, .23, 2.4], cancel: .33, dc: .28, next: 'l2', trail: [.12, .32], arc: [.13, { span: -3, roll: .18, r: 2.5 }], s: 'swing2' },
    l2: { hits: [{ t: .18, r: 2.9, a: 1.4, d: 30, p: 9, k: 3 }], step: [.06, .21, 2.2], cancel: .32, dc: .27, next: 'l3', trail: [.11, .3], arc: [.12, { span: 3, roll: .12, r: 2.5 }], s: 'swing2' },
    l3: { hits: [{ t: .27, r: 3, a: .8, d: 42, p: 15, k: 4, ty: 'heavy' }], step: [.12, .28, 2.6], cancel: .46, dc: .42, next: 'l4', trail: [.19, .38], arc: [.2, { span: -3, roll: 1.5, r: 2.6 }], slam: 1.2, s: 'heavy' },
    l4: { hits: [{ t: .28, r: 2.8, a: 3.2, d: 22, p: 7, k: 1.4 }, { t: .52, r: 3.2, a: 1.1, d: 50, p: 18, k: 7, ty: 'heavy' }], step: [.14, .54, 3], cancel: .76, dc: .68, trail: [.16, .62], arc: [.18, { span: -5.6, r: 2.5, w: .8, t: .36 }], slam: 1.6, s: 'heavy' },
    heavy: { hits: [{ t: .50, r: 3.4, a: 3.2, d: 60, p: 24, k: 6, ty: 'heavy' }], step: [.18, .5, 3.4], cancel: .84, dc: .76, trail: [.4, .62], arc: [.42, { span: -3, roll: 1.5, r: 3, w: 1.3 }], slam: 2.8, armor: [.2, .52], s: 'quake', spikes: 1 },
    up: { hits: [{ t: .24, r: 2.8, a: 1.1, d: 36, p: 12, k: .6, ty: 'launch', lift: 8.2 }], step: [.08, .23, 2.2], cancel: .42, dc: .4, jc: .3, trail: [.15, .4], arc: [.16, { span: -3.1, roll: -1.45, r: 2.7, w: 1 }], s: 'heavy' },
    air1: { hits: [{ t: .17, r: 2.8, a: 1.4, d: 25, p: 6, k: .8, ty: 'air' }], step: [.03, .18, 2], cancel: .27, dc: .25, next: 'air2', trail: [.09, .3], arc: [.1, { span: -2.8, roll: .5, r: 2.4 }], air: 1, s: 'swing2' },
    air2: { hits: [{ t: .17, r: 2.8, a: 1.4, d: 25, p: 6, k: .8, ty: 'air' }], step: [.03, .18, 2], cancel: .27, dc: .25, next: 'air3', trail: [.09, .3], arc: [.1, { span: 2.8, roll: .4, r: 2.4 }], air: 1, s: 'swing2' },
    air3: { hits: [{ t: .32, r: 3, a: 1.4, d: 48, p: 16, k: 3, ty: 'slam' }], step: [.14, .32, 2], cancel: .56, dc: .56, trail: [.22, .46], arc: [.24, { span: -3, roll: 1.5, r: 2.8, w: 1.1 }], air: 1, dive: .3, slam: 1.8, s: 'heavy' },
  },
};
const CA = { a: COL.star, b: COL.gold }, CB = { a: COL.star2, b: COL.fire2 };

export class Fighter {
  constructor(G, id) {
    this.G = G; this.id = id; this.ch = new Character(id, G.scene); this.an = new Animator(id); this.an.guardPose = clip(id, 'guard').p[0]; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.trail = new Trail(G.fxScene, CA[id], CB[id]); this.skills = SKILLS[id]; this.speed = id === 'a' ? 5.7 : 5.1; this.cmd = { x: 0, z: 0, guard: false }; this.mv = { x: 0, z: 0, speed: 0 }; this.after = 0; this.reset(0, 0, 0);
  }
  reset(x, z, yaw, keepUlt) { this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw; Object.assign(this, { hp: HP, hpv: HP, mp: 70, post: 0, st: 'free', t: 0, a: null, inv: 0, iframe: 0, air: false, jumps: 0, ad: 0, buf: null, cd: this.skills.map(() => 0), tf: 1, slowT: 0, froze: 0, combo: 0, comboT: 0, dodgeCd: 0, guardT: 9, shield: null, hold: false, dead: false, jug: 0, bonus: 0, noG: false, lastHit: 9, hid: 0, sheath: false }); this.ch.hold.visible = true; if (!keepUlt) this.ult = 0; const c = this.ch.cu; c.uGold.value = c.uDis.value = c.uHit.value = c.uAura.value = 0; this.ch.eyeG.value = 0; this.ch.wGlow.value = 0; this.ch.show(true); this.ch.reset(); this.an.clip = null; this.an.snap(.01); this.trail.h = []; this.trail.on = false; this.ch.shut = false; }
  get e() { return this.foe; }
  get chest() { return new THREE.Vector3(this.pos.x, this.pos.y + 1.15, this.pos.z); }
  dist() { return Math.hypot(this.foe.pos.x - this.pos.x, this.foe.pos.z - this.pos.z); }
  toFoe() { return Math.atan2(this.foe.pos.x - this.pos.x, this.foe.pos.z - this.pos.z); }
  fwd(d = 1, y = 0, s = 0) { const S = Math.sin(this.yaw), C = Math.cos(this.yaw); return new THREE.Vector3(this.pos.x + S * d + C * s, this.pos.y + y, this.pos.z + C * d - S * s); }
  press(k) { this.buf = { k, t: .3 }; if (k === 'guard') { this.guardT = 0; this.buf = null; } }
  go(st, t = 0) { this.st = st; this.t = 0; this.dur = t; }
  anim(n, o) { this.an.play(clip(this.id, n), o); }
  can(k) { // có được ra lệnh k lúc này không
    const s = this.st, a = this.a; if (s === 'free') return true; if (s === 'guard') return true; if (s === 'dodge') return this.t > (k === 'dodge' ? .30 : .20); if (s === 'air') return true;
    if (s === 'act' && a) { if (a.lock) return false; const m = a.m; if (k === 'dodge') return this.t > (m.dc ?? 9); if (k === 'jump') return this.t > (m.jc ?? m.cancel ?? 9) && !!a.ok | this.t > (m.cancel ?? 9); if (k === 'light' || k === 'heavy') return this.t > (m.cancel ?? 9); return this.t > (m.cancel ?? 9) || (a.ok && this.t > (m.dc ?? 9)); } return false;
  }
  tryBuf() {
    const b = this.buf; if (!b || !this.can(b.k)) return; const G = this.G, k = b.k; const cur = this.a?.m; this.guardUp = false;
    if (k === 'dodge') { if (this.dodgeCd > 0 || (this.air && this.ad > 0)) return; this.dodge(); }
    else if (k === 'jump') { if (this.jumps >= 2) return; this.jump(); }
    else if (k === 'light') { if (!this.air && this.foe.st === 'stun' && this.dist() < 3.2) { this.buf = null; return G.execute(this); } const n = this.air ? (cur?.air && this.st === 'act' && cur.next) || (this.st === 'act' && cur?.air ? null : 'air1') : (this.st === 'act' && !cur?.sk && cur?.next && this.t < (cur.dur || 9)) ? cur.next : 'l1'; if (!n) return; this.attack(n); }
    else if (k === 'heavy') { this.attack(this.air ? 'air3' : this.st === 'act' && this.a?.n === 'l2' ? 'up' : 'heavy'); }
    else if (k === 'ult') { if (this.ult < 100 || this.air) { if (this.ult < 100) G.ui?.deny(this, 'ult'); this.buf = null; return; } this.cast(7); }
    else if (k[0] === 's') { const i = +k[1]; const s = this.skills[i]; if (!s || this.cd[i] > 0 || this.mp < s.mp) { G.ui?.deny(this, i); this.buf = null; return; } this.cast(i); } this.buf = null;
  }
  face(k = 1) { this.yaw = this.yaw + angDiff(this.yaw, this.toFoe()) * k; }
  attack(n) {
    const m = MOVES[this.id][n], c = clip(this.id, n); m.dur = c.dur; if (this.dist() < 9) this.yaw = turn(this.yaw, this.toFoe(), 2.4); this.go('act'); const d = this.dist(), near = d < 6.5 && Math.abs(angDiff(this.yaw, this.toFoe())) < 1; const s = m.step ? (near ? clamp(d - 1.35, -.1, m.step[2]) : m.step[2] * .55) : 0; this.a = { m, n, hit: 0, tr: false, arc: false, snd: false, step: s, ok: false }; this.an.play(c, { blend: .07 }); this.trail.on = false; if (m.air) { this.vel.y = Math.max(this.vel.y * .3, 2.2); } this.G.note?.(this, m);
  }
  cast(i) {
    const s = this.skills[i]; if (i === 7) this.ult = 0; else { this.mp -= s.mp; this.cd[i] = s.cd * .75; } this.go('act'); this.yaw = this.toFoe(); this.a = { m: { sk: s, dur: s.dur || .8, cancel: s.cancel ?? s.dur ?? .8, dc: s.dc ?? s.cancel ?? .8, armor: s.armor }, n: s.id, sk: true, lock: s.lock }; if (this.air) { this.vel.y = Math.max(0, this.vel.y * .2); this.a.hover = true; } this.trail.on = false; this.G.ui?.skill(this, s); const task = this.G.run(s.cast(this.G, this, this.foe), this, true); this.a.task = task; this.G.note?.(this, this.a.m); this.G.stat?.(this, 'cast', s);
  }
  release() { if (this.a?.task) this.a.task.soft = false; }
  dodge() {
    let x = this.cmd.x, z = this.cmd.z; const L = Math.hypot(x, z); if (L < .2) { const b = this.toFoe() + Math.PI; x = Math.sin(b); z = Math.cos(b); } else { x /= L; z /= L; } const y = this.yaw = this.toFoe(), lx = x * Math.cos(y) - z * Math.sin(y), lz = x * Math.sin(y) + z * Math.cos(y); this.go('dodge'); this.a = null; this.dd = [x, z]; this.iframe = .27; this.dodged = false; this.dodgeCd = .12; if (this.air) { this.ad++; this.vel.y = Math.max(this.vel.y, 1.5); } this.an.play(dash(this.id, lx, lz), { blend: .05 }); this.trail.on = false; this.G.snd?.play('dash', { p: this.pos }); Wind.push(this.pos.x, 1, this.pos.z, 3, 9, .3, [x, .12, z]); this.G.ghost(this); if (!this.air) this.G.v.dust(this.pos, 3, { s: .25, s1: .9, a: .2 });
  }
  jump() { this.jumps++; this.air = true; this.go('air'); this.a = null; this.vel.y = this.jumps === 1 ? 8.6 : 8; const c = this.cmd; this.vel.x = c.x * this.speed; this.vel.z = c.z * this.speed; this.an.clip = null; this.an.snap(.1); this.trail.on = false; this.G.snd?.play('jump', { p: this.pos }); if (this.jumps === 2) { this.G.v.ring({ x: this.pos.x, z: this.pos.z }, 1.1, { c: CA[this.id], k: 1.6, y: this.pos.y + .1, t: .35 }); this.G.v.motes(this.pos, 8, { c: CA[this.id], up: -.5 }); } else this.G.v.dust(this.pos, 4, { s: .25, s1: .9, a: .22 }); }
  interrupt() { this.G.cancel(this); this.trail.on = false; this.a = null; this.noG = false; this.guardUp = false; this.ch.cu.uDis.value = 0; this.hid = 0; }
  react(ty, dir, k, o = {}) { // phản ứng trúng đòn
    this.interrupt(); const air = this.air || this.pos.y > .15 || this.st === 'launch'; this.vel.x = dir.x * k; this.vel.z = dir.z * k; if (this.froze > 0) { this.froze = 0; this.ch.cu.uGold.value = 0; } if (!o.noFace) this.yaw = Math.atan2(-dir.x, -dir.z);
    if (ty === 'launch') { this.vel.y = o.lift || 8; this.air = true; this.go('launch'); this.anim('launch', { blend: .05 }); this.jug++; } else if (ty === 'slam' && air) { this.vel.y = -17; this.go('launch'); this.slammed = true; this.anim('launch', { blend: .05 }); } else if (air) { this.jug++; this.vel.y = Math.max(this.vel.y, clamp(4.4 - this.jug * .55, 1.2, 4)); this.vel.x *= .5; this.vel.z *= .5; this.air = true; this.go('launch'); this.anim('launch', { blend: .05 }); } else if (ty === 'heavy' || ty === 'slam') { this.go('hurt', .66); this.anim('stagger', { blend: .05 }); } else { this.go('hurt', .34); this.alt = !this.alt; this.anim(this.alt ? 'hit1' : 'hit2', { blend: .04 }); }
  }
  freeze(t) { this.interrupt(); this.go('frozen', t); this.froze = t; this.vel.set(0, Math.min(this.vel.y, 0), 0); }
  breakPosture() { this.interrupt(); this.post = 0; this.go('stun', 2.7); this.anim('stun', { blend: .12 }); this.vel.set(0, 0, 0); this.broke = 1; }
  update(rdt) {
    const G = this.G; let dt = rdt; this.slowT -= rdt; this.tf = this.slowT > 0 ? .22 : 1; dt *= this.tf; const c = this.cmd, ch = this.ch; this.t += dt; this.iframe -= dt; this.inv -= dt; this.dodgeCd -= dt; this.guardT += dt; this.lastHit += dt; this.bonus -= dt; this.comboT -= dt; if (this.comboT < 0) this.combo = 0; if (this.buf && (this.buf.t -= dt) < 0) this.buf = null;
    if (!G.lock) { for (let i = 0; i < 7; i++) this.cd[i] = Math.max(0, this.cd[i] - dt); this.mp = Math.min(100, this.mp + dt * (G.free === this ? 60 : 9)); if (G.free === this) { this.ult = Math.min(100, this.ult + dt * 30); for (let i = 0; i < 7; i++) this.cd[i] = Math.max(0, this.cd[i] - dt * 2); } if (this.lastHit > 1.6 && this.st !== 'stun') this.post = Math.max(0, this.post - dt * (this.guardUp ? 7 : 13)); }
    this.hpv = this.lastHit > .7 ? damp(this.hpv, this.hp, 4, dt) : this.hpv; const gr = 21; let spd = 0, mx = 0, mz = 0; if (!this.dead && !G.lock) this.tryBuf();
    const s = this.st; if (s === 'free' || s === 'guard') {
      const g = c.guard && !this.air; if (g && s !== 'guard') { this.go('guard'); this.guardUp = true; } if (!g && s === 'guard') { this.go('free'); this.guardUp = false; } this.guardUp = g; let L = Math.hypot(c.x, c.z); spd = L * (g ? 2 : this.speed); if (L > .05) { mx = c.x / L; mz = c.z / L; } const far = this.dist() > 2.2; const run = !g && L > .6 && mx * Math.sin(this.toFoe()) + mz * Math.cos(this.toFoe()) < -.4 && this.dist() > 7; this.yaw = dampAng(this.yaw, run ? Math.atan2(mx, mz) : this.toFoe(), far ? 11 : 7, dt); this.vel.x = damp(this.vel.x, mx * spd, 14, dt); this.vel.z = damp(this.vel.z, mz * spd, 14, dt); if (this.air) this.go('air');
    } else if (s === 'air') { const L = Math.hypot(c.x, c.z); if (L > .1) { this.vel.x = damp(this.vel.x, c.x * this.speed * 1.05, 3.4, dt); this.vel.z = damp(this.vel.z, c.z * this.speed * 1.05, 3.4, dt); } this.yaw = dampAng(this.yaw, this.toFoe(), 7, dt); if (!this.air) this.go('free'); }
    else if (s === 'dodge') { const k = this.t < .2 ? 13.5 : 13.5 * Math.max(0, 1 - (this.t - .2) / .16); this.vel.x = this.dd[0] * k; this.vel.z = this.dd[1] * k; if (this.air) this.vel.y = Math.max(this.vel.y, 0); if (this.t > .36) { this.go(this.air ? 'air' : 'free'); this.an.snap(.12); if (!this.air) this.an.clip = null; } }
    else if (s === 'act') this.acting(dt);
    else if (s === 'hurt') { const k = Math.exp(-5.5 * dt); this.vel.x *= k; this.vel.z *= k; if (this.t > this.dur) this.go(this.air ? 'air' : 'free'); }
    else if (s === 'launch') { if (!this.air) { if (this.slammed) { this.slammed = false; G.v.boom({ x: this.pos.x, y: .2, z: this.pos.z }, 1.3, { c: COL.dust, c2: COL.white, k: 1.4, light: 12 }); G.cam.kick(.5); G.snd?.play('slam', { p: this.pos }); } this.go('down', this.hp <= 0 ? 99 : .5); this.anim('down', { blend: .08 }); G.v.dust(this.pos, 7, { s: .4, s1: 1.3 }); G.snd?.play('fall', { p: this.pos }); this.jug = 0; } }
    else if (s === 'down') { const k = Math.exp(-6 * dt); this.vel.x *= k; this.vel.z *= k; this.inv = .1; if (this.t > this.dur && !this.dead) { this.go('getup', .66); this.anim('getup', { blend: .1 }); this.inv = .95; } }
    else if (s === 'getup') { this.vel.x = this.vel.z = 0; if (this.t > .3 && this.buf?.k === 'dodge') { this.go('free'); } if (this.t > this.dur) this.go('free'); }
    else if (s === 'stun') { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); if (Math.random() < dt * 14) G.v.motes({ x: this.pos.x, y: this.pos.y + 1.5, z: this.pos.z }, 1, { r: .35, c: COL.gold, k: 3, s: .05, type: 4, up: .4 }); if (this.t > this.dur) { this.go('free'); this.an.clip = null; this.an.snap(.25); } }
    else if (s === 'frozen') { this.froze -= dt; this.vel.x = this.vel.z = 0; ch.cu.uGold.value = damp(ch.cu.uGold.value, .85, 14, dt); if (Math.random() < dt * 20) G.v.motes(this.pos, 1, { r: .7, c: COL.gold, k: 3, s: .04 }); if (this.froze <= 0) { this.go('free'); } }
    if (s !== 'frozen' && s !== 'cine') ch.cu.uGold.value = damp(ch.cu.uGold.value, 0, 9, dt);
    // vật lý
    if (!this.noG) { if (this.air || this.pos.y > 0) { const h = this.st === 'act' && (this.a?.hover || this.a?.m.air) && !this.a.dived; this.vel.y -= gr * dt * (h ? .28 : this.st === 'launch' ? .92 : 1); this.pos.y += this.vel.y * dt; this.air = true; if (this.pos.y <= 0 && this.vel.y <= 0) { this.pos.y = 0; this.vel.y = 0; this.air = false; this.jumps = 0; this.ad = 0; if (this.st === 'air') { this.go('free'); this.anim('land', { blend: .05 }); } G.v.dust(this.pos, 3, { s: .2, s1: .7, a: .2 }); } } }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; const R = Math.hypot(this.pos.x, this.pos.z); if (R > R_ARENA) { this.pos.x *= R_ARENA / R; this.pos.z *= R_ARENA / R; if (this.vel.x * this.pos.x + this.vel.z * this.pos.z > 8) G.arena.touch(this.pos); }
    // hoạt ảnh
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), vx = this.vel.x, vz = this.vel.z, sp = Math.hypot(vx, vz), m = this.mv; m.speed = s === 'free' || s === 'guard' ? sp : 0; if (sp > .1 && (s === 'free' || s === 'guard' || s === 'air')) { m.x = (vx * cy - vz * sy) / sp; m.z = (vx * sy + vz * cy) / sp; } m.air = this.st === 'air'; m.vy = this.vel.y; m.guard = this.guardUp; if (m.air) m.speed = sp; if (s === 'free' && this.an.clip && sp > 1 && !this.an.clip.opt.hold && this.an.clip === clip(this.id, 'land')) { this.an.clip = null; this.an.snap(.1); }
    if ((s === 'free' || s === 'guard') && this.an.clip && (this.an.clip.opt.hold || this.an.clip.loop) && !this.hold) { this.an.clip = null; this.an.snap(.18); }
    ch.hold.visible = !this.sheath; const adt = s === 'frozen' ? 0 : dt; const P = this.an.update(adt, m); ch.place(this.pos.x, this.pos.y, this.pos.z, this.yaw); ch.rig.look = G.eye || this.foe.ch.rig.wp.head; ch.rig.lookW = this.dead || s === 'stun' || s === 'launch' || s === 'down' ? 0 : 1; ch.ground = 0; ch.update(P, Math.max(adt, 1e-4), s === 'frozen' ? 0 : Math.min(dt, .033)); this.trail.update(dt, ch.base, ch.tip);
    const cu = ch.cu; cu.uHit.value = damp(cu.uHit.value, 0, 13, rdt); const glow = this.st === 'act' ? 1.5 : this.bonus > 0 ? 2 : .22 + (this.ult >= 100 ? .8 : 0); ch.wGlow.value = damp(ch.wGlow.value, glow, 8, rdt); cu.uAura.value = damp(cu.uAura.value, this.auraK ?? (this.ult >= 100 ? .35 : 0), 5, rdt); ch.eyeG.value = damp(ch.eyeG.value, this.eyeK || 0, 7, rdt); if (this.ult >= 100 && Math.random() < rdt * 9) G.v.motes(this.pos, 1, { r: .5, c: CA[this.id], s: .05, up: 1.4 });
  }
  acting(dt) {
    const a = this.a, m = a?.m, G = this.G, t = this.t; if (!a) return this.go(this.air ? 'air' : 'free'); if (a.sk) { if (!a.keepV) { this.vel.x = damp(this.vel.x, 0, 9, dt); this.vel.z = damp(this.vel.z, 0, 9, dt); } if (t > m.dur && !a.stay) { this.go(this.air ? 'air' : 'free'); this.a = null; } return; }
    if (t < (m.hits[0]?.t || .2)) this.yaw = turn(this.yaw, this.toFoe(), dt * 5); let v = 0; if (m.step && t >= m.step[0] && t < m.step[1]) v = a.step / (m.step[1] - m.step[0]); this.vel.x = Math.sin(this.yaw) * v; this.vel.z = Math.cos(this.yaw) * v; const C = CA[this.id], C2 = CB[this.id];
    this.trail.on = t >= m.trail[0] && t < m.trail[1]; if (m.charge && t < m.charge && Math.random() < dt * 60) G.v.motes(this.fwd(-.3, 1.2, -.5), 1, { r: .9, c: C, k: 4, s: .06, up: 0, at: { x: this.ch.tip.x, y: this.ch.tip.y, z: this.ch.tip.z, k: 26 }, life: .4 });
    if (!a.snd && t > m.hits[0].t - .06) { a.snd = true; G.snd?.play(m.s, { p: this.pos }); if (v > 3 || m.slam) Wind.push(this.pos.x, 1, this.pos.z, 3, 7, .25, [Math.sin(this.yaw), .1, Math.cos(this.yaw)]); }
    if (m.arc && !a.arc && t > m.arc[0]) { a.arc = true; G.v.arc(this.pos, this.yaw, { c: C, c2: C2, ...m.arc[1] }); } if (m.thrust && !a.arc && t > m.thrust) { a.arc = true; const p = this.fwd(1.4, 1.3); for (let i = 0; i < 10; i++) G.v.P.add({ x: p.x + rand(-.12, .12), y: p.y + rand(-.12, .12), z: p.z + rand(-.12, .12), vx: Math.sin(this.yaw) * rand(9, 20), vz: Math.cos(this.yaw) * rand(9, 20), life: .16, s0: .05, s1: .02, st: .05, type: 1, c: C2, k: 4, drag: 3 }); G.v.ring({ x: p.x, z: p.z }, .1, { t: .01 }); G.v.wave(p, 1, .25, .5); }
    if (m.dive && !a.dived && t > m.dive) { a.dived = true; this.vel.y = -19; } if (a.dived && !this.air && !a.landed) { a.landed = true; const p = this.fwd(.6, .1); G.v.boom(p, 1.5, { c: C, k: 2.6, light: 24 }); G.cam.kick(.45); G.snd?.play('slam', { p }); G.area(this, p, 2.3, { dmg: 24, pos: 8, kb: 4, type: 'heavy' }); this.t = Math.max(this.t, m.cancel - .1); }
    const h = m.hits[a.hit]; if (h && t >= h.t) { a.hit++; const r = G.melee(this, h, m); if (r === 'hit' || r === 'block') a.ok = true; if (m.slam && a.hit === m.hits.length && !this.air) { const p = this.fwd(m.hits.at(-1).r * .55, .08); G.v.boom(p, m.slam, { c: C, c2: C2, k: 2.4, light: 26, rocks: Math.round(m.slam * 4) }); G.cam.kick(.28 + m.slam * .12); } if (m.wave) G.run(G.crescentShot(this, { dmg: 34, v: 21, r: 1.6, roll: .12, pos: 8 }), this); if (m.spikes) { const n = 11; for (let i = 0; i < n; i++) { const A = i / n * 6.283; const q = this.fwd(1.4); G.v.spike(q.x + Math.sin(A) * 2.1, q.z + Math.cos(A) * 2.1, rand(.8, 1.5), { w: .5, tilt: .42, dir: A, life: .9, hot: COL.gold }); } } }
    if (m.air && !this.air && !m.dive) { this.go('free'); this.a = null; this.trail.on = false; return; } if (t > m.dur) { this.trail.on = false; this.a = null; this.go(this.air ? 'air' : 'free'); }
  }
}
