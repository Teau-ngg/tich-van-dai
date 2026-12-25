// Vải, tóc, dải lụa: lưới hạt PBD, dựng mặt mịn bằng Catmull–Rom
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

export const Wind = { // gió toàn cục + các luồng xung kích
  base: [1.1, 0, .35], imp: [], t: 0,
  push(x, y, z, r, k, life = .35, dir = null) { this.imp.push({ x, y, z, r, k, life, t: life, dir }); if (this.imp.length > 24) this.imp.shift(); },
  update(dt) { this.t += dt; for (const i of this.imp) i.t -= dt; this.imp = this.imp.filter(i => i.t > 0); },
  at(x, y, z, o) {
    const t = this.t, g = .55 + .45 * Math.sin(t * .7 + x * .13) + .35 * Math.sin(t * 2.3 + z * .31 + y); o[0] = this.base[0] * g + Math.sin(t * 3.1 + y * 3.3 + z) * .35; o[1] = this.base[1] + Math.sin(t * 2.2 + x * 2.1) * .22; o[2] = this.base[2] * g + Math.cos(t * 2.7 + y * 2.9 + x) * .35;
    for (const i of this.imp) { const dx = x - i.x, dy = y - i.y, dz = z - i.z, d = Math.hypot(dx, dy, dz); if (d < i.r) { const k = i.k * (1 - d / i.r) * (i.t / i.life); if (i.dir) { o[0] += i.dir[0] * k; o[1] += i.dir[1] * k; o[2] += i.dir[2] * k; } else { const q = k / Math.max(d, .2); o[0] += dx * q; o[1] += dy * q + k * .25; o[2] += dz * q; } } }
  },
};
const W3 = [0, 0, 0];

export class Cloth {
  // nu cột × nv hàng; hàng 0 ghim vào xương. rest(i,j) -> vị trí trong hệ của xương gắn (đã trừ gốc)
  constructor({ nu, nv, closed = false, rest, hold = j => 0, drag = 2.2, grav = 9.8, wind = 1, link = true, bend = .25, radius = 0, stretch = 1, iters = 3 }) {
    Object.assign(this, { nu, nv, closed, drag, grav, wind, link, bend, radius, iters }); const n = this.n = nu * nv; this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.g = new Float32Array(n * 3); this.k = new Float32Array(n);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = rest(i, j), a = (j * nu + i) * 3; this.r[a] = p[0]; this.r[a + 1] = p[1]; this.r[a + 2] = p[2]; this.k[j * nu + i] = hold(j, i); }
    const C = []; const add = (a, b, s) => { const d = Math.hypot(this.r[a * 3] - this.r[b * 3], this.r[a * 3 + 1] - this.r[b * 3 + 1], this.r[a * 3 + 2] - this.r[b * 3 + 2]); C.push(a, b, d * stretch, s); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i; if (j + 1 < nv) add(a, a + nu, 1); if (j + 2 < nv && bend) add(a, a + 2 * nu, bend); if (link) { const i2 = i + 1 < nu ? i + 1 : closed ? 0 : -1; if (i2 >= 0) { add(a, j * nu + i2, .85); if (j + 1 < nv) { add(a, (j + 1) * nu + i2, .3); add(j * nu + i2, a + nu, .3); } } } }
    this.c = new Float32Array(C); this.fresh = true; this.on = true;
  }
  goal(pos, q, s) { // cập nhật vị trí đích theo xương
    const { r, g, n } = this, x = q.x, y = q.y, z = q.z, w = q.w; for (let i = 0; i < n * 3; i += 3) { const vx = r[i] * s, vy = r[i + 1] * s, vz = r[i + 2] * s, tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx); g[i] = vx + w * tx + y * tz - z * ty + pos.x; g[i + 1] = vy + w * ty + z * tx - x * tz + pos.y; g[i + 2] = vz + w * tz + x * ty - y * tx + pos.z; }
    if (this.fresh) { this.x.set(g); this.v.fill(0); this.fresh = false; } this.s = s;
  }
  shift(dx, dy, dz) { const x = this.x; for (let i = 0; i < x.length; i += 3) { x[i] += dx; x[i + 1] += dy; x[i + 2] += dz; } }
  step(dt, caps, ground = 0) {
    const { x, o, v, g, k, c, n, nu, s } = this, dr = Math.exp(-this.drag * dt), gy = -this.grav * dt, wd = this.wind * dt * 5.5; o.set(x);
    for (let i = 0; i < n; i++) { const a = i * 3; if (i < nu) { x[a] = g[a]; x[a + 1] = g[a + 1]; x[a + 2] = g[a + 2]; continue; } let vx = v[a] * dr, vy = v[a + 1] * dr + gy, vz = v[a + 2] * dr; if (this.wind) { Wind.at(x[a], x[a + 1], x[a + 2], W3); vx += (W3[0]) * wd; vy += (W3[1]) * wd; vz += (W3[2]) * wd; } const sp = vx * vx + vy * vy + vz * vz; if (sp > 400) { const f = 20 / Math.sqrt(sp); vx *= f; vy *= f; vz *= f; } x[a] += vx * dt; x[a + 1] += vy * dt; x[a + 2] += vz * dt; }
    const kk = dt * 60; for (let i = nu; i < n; i++) if (k[i] > 0) { const a = i * 3, h = 1 - Math.pow(1 - k[i], kk); x[a] += (g[a] - x[a]) * h; x[a + 1] += (g[a + 1] - x[a + 1]) * h; x[a + 2] += (g[a + 2] - x[a + 2]) * h; }
    for (let it = 0; it < this.iters; it++) {
      for (let q = 0; q < c.length; q += 4) { const i = c[q], j = c[q + 1], a = i * 3, b = j * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, L = c[q + 2] * s, st = c[q + 3]; if (st < .5 && d > L * .96 && d < L * 1.04) continue; let f = (d - L) / d * st; const wi = i < nu ? 0 : 1, wj = j < nu ? 0 : 1, W = wi + wj; if (!W) continue; f /= W; x[a] += dx * f * wi; x[a + 1] += dy * f * wi; x[a + 2] += dz * f * wi; x[b] -= dx * f * wj; x[b + 1] -= dy * f * wj; x[b + 2] -= dz * f * wj; }
      if (caps.length && (it === this.iters - 1 || it === 0)) for (let i = nu; i < n; i++) { const a = i * 3; for (const C of caps) { const ax = C[0], ay = C[1], az = C[2], bx = C[3] - ax, by = C[4] - ay, bz = C[5] - az, px = x[a] - ax, py = x[a + 1] - ay, pz = x[a + 2] - az; let t = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9); t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, R = C[6] + (C[7] - C[6]) * t + this.radius * s, d2 = qx * qx + qy * qy + qz * qz; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-5, f = R / d - 1; x[a] += qx * f; x[a + 1] += qy * f; x[a + 2] += qz * f; } } if (x[a + 1] < ground + .015) x[a + 1] = ground + .015; }
    }
    const inv = 1 / dt; for (let i = nu * 3; i < n * 3; i++) v[i] = (x[i] - o[i]) * inv;
  }
}
// Mặt vải mịn từ lưới điều khiển
const cr = t => [-.5 * t + t * t - .5 * t * t * t, 1 - 2.5 * t * t + 1.5 * t * t * t, .5 * t + 2 * t * t - 1.5 * t * t * t, -.5 * t * t + .5 * t * t * t];
export class Surface {
  constructor(cloth, U, Vv, mat, fold) {
    this.fold = fold; this.c = cloth; this.U = U; this.V = Vv; const n = (U + 1) * (Vv + 1), { nu, nv, closed } = cloth, uv = new Float32Array(n * 2); let q = 0;
    // trọng số Catmull–Rom tách theo từng trục
    this.WU = new Float32Array((U + 1) * 4); this.IU = new Uint16Array((U + 1) * 4); this.WV = new Float32Array((Vv + 1) * 4); this.IV = new Uint16Array((Vv + 1) * 4); this.T = new Float32Array((U + 1) * nv * 3);
    for (let i = 0; i <= U; i++) { const f = i / U * (closed ? nu : nu - 1), k = Math.min(Math.floor(f), closed ? nu : nu - 2), w = cr(f - k); for (let x = 0; x < 4; x++) { const c = k + x - 1; this.IU[i * 4 + x] = closed ? (c + nu * 2) % nu : clamp(c, 0, nu - 1); this.WU[i * 4 + x] = w[x]; } }
    for (let j = 0; j <= Vv; j++) { const f = j / Vv * (nv - 1), k = Math.min(Math.floor(f), nv - 2), w = cr(f - k); for (let y = 0; y < 4; y++) { this.IV[j * 4 + y] = clamp(k + y - 1, 0, nv - 1); this.WV[j * 4 + y] = w[y]; } }
    for (let j = 0; j <= Vv; j++) for (let i = 0; i <= U; i++, q++) { uv[q * 2] = i / U; uv[q * 2 + 1] = j / Vv; }
    const g = this.geo = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const ix = []; for (let j = 0; j < Vv; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; ix.push(a, c, b, b, c, d); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    if (fold) { const F = this.F = new Float32Array(n); q = 0; for (let j = 0; j <= Vv; j++) for (let i = 0; i <= U; i++, q++) { const u = i / U, v = j / Vv, k = u * Math.PI * 2, w = Math.sin(k * fold.n + Math.sin(k * 3 + v * 2) * .9) * .6 + Math.sin(k * (fold.n * 1.7 | 0) + 1.3 + v * 1.5) * .4; F[q] = w * fold.a * Math.min(1, v * 2.4) * (.45 + .55 * v); } }
  }
  normals() {
    const { P, N, U, V: Vv, c } = this; const S = U + 1; for (let j = 0; j <= Vv; j++) for (let i = 0; i <= U; i++) { const q = j * S + i, l = (i > 0 ? q - 1 : c.closed ? q + U - 1 : q) * 3, r = (i < U ? q + 1 : c.closed ? q - U + 1 : q) * 3, u = (j > 0 ? q - S : q) * 3, d = (j < Vv ? q + S : q) * 3, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[d] - P[u], by = P[d + 1] - P[u + 1], bz = P[d + 2] - P[u + 2]; let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax; const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); N[q * 3] = nx * m; N[q * 3 + 1] = ny * m; N[q * 3 + 2] = nz * m; }
  }
  update() {
    const { P, N, U, V: Vv, c, WU, IU, WV, IV, T } = this, x = c.x, n = P.length / 3, S = U + 1, nu = c.nu, nv = c.nv;
    for (let j = 0, t = 0; j < nv; j++) { const r = j * nu; for (let i = 0; i <= U; i++, t += 3) { const k = i * 4, a = (r + IU[k]) * 3, b = (r + IU[k + 1]) * 3, d = (r + IU[k + 2]) * 3, e = (r + IU[k + 3]) * 3, p = WU[k], q = WU[k + 1], u = WU[k + 2], v = WU[k + 3]; T[t] = x[a] * p + x[b] * q + x[d] * u + x[e] * v; T[t + 1] = x[a + 1] * p + x[b + 1] * q + x[d + 1] * u + x[e + 1] * v; T[t + 2] = x[a + 2] * p + x[b + 2] * q + x[d + 2] * u + x[e + 2] * v; } }
    for (let j = 0, o = 0; j <= Vv; j++) { const k = j * 4, a = IV[k] * S * 3, b = IV[k + 1] * S * 3, d = IV[k + 2] * S * 3, e = IV[k + 3] * S * 3, p = WV[k], q = WV[k + 1], u = WV[k + 2], v = WV[k + 3]; for (let i = 0; i < S * 3; i++, o++) P[o] = T[a + i] * p + T[b + i] * q + T[d + i] * u + T[e + i] * v; }
    this.normals(); if (this.F) { const F = this.F, k = c.s; for (let q = 0; q < n; q++) { const f = F[q] * k; P[q * 3] += N[q * 3] * f; P[q * 3 + 1] += N[q * 3 + 1] * f; P[q * 3 + 2] += N[q * 3 + 2] * f; } this.normals(); }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
// Lọn tóc / dải mềm bám theo các chuỗi hạt. locks: {u, off:[side,out], w, len, curl, c}
export class Locks {
  constructor(cloth, locks, seg, mat) {
    this.c = cloth; this.L = locks; this.seg = seg; const n = locks.length * (seg + 1) * 3, uv = new Float32Array(n * 2), id = new Float32Array(n), ix = []; this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.T = new Float32Array(n * 3); let q = 0;
    locks.forEach((l, li) => { const b = q; for (let j = 0; j <= seg; j++) for (let k = 0; k < 3; k++, q++) { uv[q * 2] = k / 2; uv[q * 2 + 1] = j / seg; id[q] = (l.c ?? (li * .618 % 1)) * .98 + Math.round(l.w / .0005); } for (let j = 0; j < seg; j++) for (let k = 0; k < 2; k++) { const a = b + j * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } });
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aT', new THREE.BufferAttribute(this.T, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aId', new THREE.BufferAttribute(id, 1)); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  update(cx, cy, cz, sx, sy, sz) { // tâm đầu, hướng ngang
    const { c, L, seg, P, N, T } = this, { nu, nv, x, s } = c; let q = 0; const A = [0, 0, 0];
    const at = (u, v, o) => { const fu = clamp(u, 0, nu - 1), iu = Math.min(Math.floor(fu), Math.max(nu - 2, 0)), tu = fu - iu, fv = v * (nv - 1), iv = Math.min(Math.floor(fv), nv - 2), w = cr(fv - iv); o[0] = o[1] = o[2] = 0; for (let y = 0; y < 4; y++) { const r = clamp(iv + y - 1, 0, nv - 1) * nu, a = (r + iu) * 3, b = (r + Math.min(iu + 1, nu - 1)) * 3; for (let k = 0; k < 3; k++) o[k] += w[y] * (x[a + k] + (x[b + k] - x[a + k]) * tu); } };
    for (const l of L) {
      const pts = this.pts || (this.pts = new Float32Array((seg + 1) * 3)); for (let j = 0; j <= seg; j++) { at(l.u, (l.s || 0) + j / seg * l.len, A); pts[j * 3] = A[0]; pts[j * 3 + 1] = A[1]; pts[j * 3 + 2] = A[2]; }
      for (let j = 0; j <= seg; j++) {
        const v = j / seg, a = Math.max(j - 1, 0) * 3, b = Math.min(j + 1, seg) * 3; let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2], m = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= m; ty *= m; tz *= m;
        let ox = pts[j * 3] - cx, oy = (pts[j * 3 + 1] - cy) * .25, oz = pts[j * 3 + 2] - cz; let d = ox * tx + oy * ty + oz * tz; ox -= tx * d; oy -= ty * d; oz -= tz * d; m = 1 / (Math.hypot(ox, oy, oz) || 1); ox *= m; oy *= m; oz *= m; let wx = ty * oz - tz * oy, wy = tz * ox - tx * oz, wz = tx * oy - ty * ox;
        const cu = l.curl ? Math.sin(v * l.curl * 6 + l.u * 9) * .016 * v * s : 0, fan = 1 + v * (l.fan || 0), sd = l.off[0] * s * fan + cu, ou = l.off[1] * s * fan, X = pts[j * 3] + wx * sd + ox * ou, Y = pts[j * 3 + 1] + wy * sd + oy * ou, Z = pts[j * 3 + 2] + wz * sd + oz * ou, hw = l.w * s * (.55 + .75 * Math.sin(Math.min(v * 1.5 + .25, 1.57)) - .3) * (1 - v ** (l.tp || 4)) * 1.05, up = hw * .24;
        for (let k = -1; k <= 1; k++, q++) { const i = q * 3, u = k ? 0 : up; P[i] = X + wx * hw * k + ox * u; P[i + 1] = Y + wy * hw * k + oy * u; P[i + 2] = Z + wz * hw * k + oz * u; const nx = ox + wx * k * .95, ny = oy + wy * k * .95, nz = oz + wz * k * .95, e = 1 / Math.hypot(nx, ny, nz); N[i] = nx * e; N[i + 1] = ny * e; N[i + 2] = nz * e; T[i] = tx; T[i + 1] = ty; T[i + 2] = tz; }
      }
    }
    for (const k of ['position', 'normal', 'aT']) this.geo.attributes[k].needsUpdate = true;
  }
}
