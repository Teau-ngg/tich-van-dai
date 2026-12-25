// Đối thủ máy: quan sát đòn đang tới, đỡ/né theo cấp độ, chọn chiêu theo khoảng cách
import { clamp, rand, angDiff, lerp } from './util.js';
const LV = [
  { re: .42, parry: .10, guard: .28, dodge: .16, gap: [.75, 1.5], skill: .42, chain: .45, err: .16, ult: .4 },
  { re: .30, parry: .28, guard: .42, dodge: .30, gap: [.45, 1.0], skill: .62, chain: .68, err: .11, ult: .7 },
  { re: .21, parry: .48, guard: .5, dodge: .44, gap: [.25, .65], skill: .8, chain: .85, err: .07, ult: .9 },
  { re: .14, parry: .68, guard: .55, dodge: .6, gap: [.1, .36], skill: .95, chain: .97, err: .04, ult: 1 }];
export class AI {
  constructor(f, G) { this.f = f; this.G = G; this.reset(1); }
  reset(l) { this.L = LV[l]; this.wait = rand(.5, 1.1); this.gT = 0; this.sT = 0; this.sd = 1; this.seen = null; this.plan = null; this.seenZ = new Set(); this.seenP = new Set(); }
  dir(a) { this.f.cmd.x = Math.sin(a); this.f.cmd.z = Math.cos(a); }
  think(dt) {
    const f = this.f, e = f.foe, G = this.G, L = this.L, c = f.cmd; if (!f || f.dead) return; this.wait -= dt; this.gT -= dt; this.sT -= dt; if (this.gT > 0) c.guard = true; if (G.lock) { if (G.lock.e === f) c.guard = L.guard > .4; return; } const d = f.dist(), to = f.toFoe(), can = f.can('light'), near = d < 3.4;
    // phản ứng với cận chiến
    const ea = e.st === 'act' ? e.a : null; if (ea && ea !== this.seen && !ea.sk) { this.seen = ea; if (d < 4.6 && f.st !== 'hurt') { const h = ea.m.hits[0].t - e.t, r = Math.random(); if (r < L.parry) this.plan = { k: 'parry', t: h - .09 + rand(-L.err, L.err) }; else if (r < L.parry + L.guard * .6) this.plan = { k: 'guard', t: Math.min(L.re, h) }; else if (r < L.parry + L.guard * .6 + L.dodge * .5) this.plan = { k: 'dodge', t: h - .12 + rand(-L.err, L.err) }; } }
    // đạn và vùng nổ
    for (const p of G.proj) if (p.owner !== f && !this.seenP.has(p)) { const x = f.pos.x - p.p.x, z = f.pos.z - p.p.z, q = Math.hypot(x, z), v = Math.hypot(p.v.x, p.v.z) || 20; if (q / v < .34) { this.seenP.add(p); const r = Math.random(); if (r < L.parry * .7) this.plan = { k: 'parry', t: Math.max(0, q / v - .1 + rand(-L.err, L.err)) }; else if (r < L.parry + L.guard) this.plan = { k: 'guard', t: 0 }; else if (r < L.parry + L.guard + L.dodge * .5) this.plan = { k: 'dodge', t: .05 }; } } if (this.seenP.size > 60) this.seenP.clear();
    for (const z of G.zones) if (z.owner !== f) { const x = f.pos.x - z.p.x, w = f.pos.z - z.p.z, q = Math.hypot(x, w); if (q < z.r + .6) { if (!this.seenZ.has(z)) { this.seenZ.add(z); z.ok = Math.random() < L.dodge + .32; } if (z.ok) { const a = q < .3 ? to + Math.PI / 2 : Math.atan2(x, w); this.dir(a); if (z.t < .42 && f.can('dodge') && Math.random() < dt * 9) { f.press('dodge'); } return; } } }
    if (this.plan) { this.plan.t -= dt; if (this.plan.t <= 0) { const k = this.plan.k; this.plan = null; if (f.can('light') || k !== 'parry') { if (k === 'parry') { if (f.st === 'free' || f.st === 'guard') { f.press('guard'); this.gT = .26; c.guard = true; } } else if (k === 'guard') { f.press('guard'); f.guardT = .3; this.gT = rand(.4, .8); } else if (f.can('dodge')) { const a = to + Math.PI + rand(-1.2, 1.2); this.dir(a); f.press('dodge'); this.wait = Math.min(this.wait, .22); } } } }
    if (c.guard) return; if (e.st === 'stun') { if (d < 2.6) { if (can) f.press('light'); } else this.dir(to); return; } if (!can && !(f.st === 'act' && f.a)) return;
    // nối chiêu
    if (f.st === 'act' && f.a && !f.a.sk) { const m = f.a.m; if (f.t > (m.cancel || 9) - .06 && !f.buf) { if (e.air && f.a.n === 'up') { if (Math.random() < L.chain) f.press('jump'); } else if (m.next && (f.a.ok || Math.random() < .3) && Math.random() < L.chain) { if (f.a.n === 'l2' && Math.random() < .28) f.press('heavy'); else f.press('light'); } else if (f.a.ok && Math.random() < L.skill * .5) this.skill(d, true); else this.wait = Math.max(this.wait, rand(...L.gap)); } return; }
    if (f.st === 'air') { if (Math.abs(e.pos.y - f.pos.y) < 1.8 && d < 3 && !f.buf) f.press(Math.random() < .75 ? 'light' : 'heavy'); else this.dir(to); return; }
    if (e.st === 'down' || e.st === 'getup') { if (d < 2.6) this.dir(to + Math.PI); else if (this.wait < 0 && Math.random() < L.skill * dt * 3) this.skill(d); return; }
    if (this.wait <= 0) {
      if (f.ult >= 100 && d < 14 && Math.random() < L.ult * .4) { f.press('ult'); this.wait = 1; return; } const w = f.id === 'a' ? .5 : .44;
      if (d < 2.9) { const r = Math.random(); if (r < w) f.press('light'); else if (r < w + .16) f.press('heavy'); else if (r < w + .16 + L.skill * .3) this.skill(d); else { this.wait = rand(.2, .5); this.sd = Math.random() < .5 ? 1 : -1; this.back = .4; return; } this.wait = rand(...L.gap); } else { if (Math.random() < L.skill * .62) { this.skill(d); this.wait = rand(...L.gap) + .3; } else { this.wait = rand(.25, .7); this.go = rand(.5, 1.1); } }
    }
    // di chuyển
    const want = f.id === 'a' ? 2.4 : 4.6; this.go = (this.go || 0) - dt; this.back = (this.back || 0) - dt; if (this.sT < 0) { this.sT = rand(.8, 2); this.sd = Math.random() < .5 ? 1 : -1; } if (this.back > 0) { this.dir(to + Math.PI + this.sd * .6); } else if (d > want + 2 || (this.go > 0 && d > 2.2)) { this.dir(to + this.sd * .22); if (d > 8 && Math.random() < dt * .7) f.press('dodge'); if (d > 6 && Math.random() < dt * .25) f.press('jump'); } else { const k = d < want - 1 ? 2.1 : 1.45; this.dir(to + this.sd * k); c.x *= .62; c.z *= .62; }
  }
  skill(d, combo) { const f = this.f, e = f.foe; let best = -1, bs = 0; f.skills.forEach((s, i) => { if (s.ult || f.cd[i] > 0 || f.mp < s.mp) return; let w = s.w * rand(.5, 1); if (d < s.rng[0]) w *= .25; if (d > s.rng[1]) w *= .15; if (s.tag === 'shield') w *= f.hp < 600 || this.G.proj.some(p => p.owner !== f) ? 1.2 : .35; if (s.tag === 'summon' && this.G.minions.length) w *= .1; if (s.tag === 'counter' && e.st === 'act') w *= 1.6; if (e.st === 'frozen' && s.mp > 25) w *= 1.8; if (this.G.sky && s.id === 'phongvu') w = 0; if (w > bs) { bs = w; best = i; } }); if (best >= 0 && bs > .22) f.press('s' + best); }
}
