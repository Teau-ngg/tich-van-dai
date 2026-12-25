// Bộ dựng hình khối: gộp lưới, hộp vát cạnh, ống theo đường cong, mái cong…
import * as THREE from 'three';
import { lerp, TAU } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function xf(g, { p = [0, 0, 0], r = [0, 0, 0], s = 1, c } = {}) {
  const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s)); g.applyMatrix4(m); if (c) paint(g, c); return g;
}
export function paint(g, c) { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export function merge(list) {
  let nv = 0, ni = 0; list = list.flat(9).filter(Boolean); for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const col = list.some(g => g.attributes.color), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = col ? new Float32Array(nv * 3).fill(1) : null, I = new Uint32Array(ni); let v = 0, k = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals(); P.set(g.attributes.position.array.subarray(0, g.attributes.position.count * 3), v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) T.set(g.attributes.uv.array, v * 2); if (g.attributes.color) C.set(g.attributes.color.array, v * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < g.attributes.position.count; i++) I[k++] = i + v; v += g.attributes.position.count;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(T, 2)); if (C) o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
}
export function cbox(w, h, d, b = .03) { // hộp vát cạnh
  const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * .9, Y * .9, Z * .9); const pos = [];
  const v = (sx, sy, sz, k) => k === 0 ? [sx * X, sy * (Y - b), sz * (Z - b)] : k === 1 ? [sx * (X - b), sy * Y, sz * (Z - b)] : [sx * (X - b), sy * (Y - b), sz * Z];
  const tri = (a, b2, c) => { const e = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const m = [(a[0] + b2[0] + c[0]), (a[1] + b2[1] + c[1]), (a[2] + b2[2] + c[2])]; if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) pos.push(...a, ...c, ...b2); else pos.push(...a, ...b2, ...c); };
  const quad = (a, b2, c, d2) => { tri(a, b2, c); tri(a, c, d2); };
  for (const s of [-1, 1]) { quad(v(s, -1, -1, 0), v(s, 1, -1, 0), v(s, 1, 1, 0), v(s, -1, 1, 0)); quad(v(-1, s, -1, 1), v(1, s, -1, 1), v(1, s, 1, 1), v(-1, s, 1, 1)); quad(v(-1, -1, s, 2), v(1, -1, s, 2), v(1, 1, s, 2), v(-1, 1, s, 2)); }
  for (const a of [-1, 1]) for (const c of [-1, 1]) { quad(v(a, c, -1, 0), v(a, c, 1, 0), v(a, c, 1, 1), v(a, c, -1, 1)); quad(v(a, -1, c, 0), v(a, 1, c, 0), v(a, 1, c, 2), v(a, -1, c, 2)); quad(v(-1, a, c, 1), v(1, a, c, 1), v(1, a, c, 2), v(-1, a, c, 2)); for (const e of [-1, 1]) tri(v(a, c, e, 0), v(a, c, e, 1), v(a, c, e, 2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g;
}
export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export function grid(nu, nv, f, closeU = false) { // f(u,v) -> [x,y,z]
  const P = [], T = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); T.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2)); g.setIndex(I); g.computeVertexNormals();
  if (closeU) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } } return g;
}
export function tube(pts, radii, seg = 8, len = 24, flat = 1) { // ống theo đường cong, bán kính thay đổi
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), fr = c.computeFrenetFrames(len, false);
  const R = t => { const x = t * (radii.length - 1), i = Math.min(Math.floor(x), radii.length - 2); return lerp(radii[i], radii[i + 1], x - i); }; const P = Array.from({ length: len + 1 }, (_, i) => c.getPointAt(i / len));
  return grid(seg, len, (u, v) => { const i = Math.round(v * len), a = -u * TAU, r = R(v), N = fr.normals[i], B = fr.binormals[i], x = Math.cos(a) * r, y = Math.sin(a) * r * flat, p = P[i]; return [p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y]; }, true);
}
// Mái cong góc vểnh: n cạnh, bán kính r, cao h
export function roof(n, r, h, lift = .35, seg = 10, top = .06) {
  const k = seg * n; return grid(k, 10, (u, v) => {
    const a = u * TAU + Math.PI / n, s = ((u * n) % 1) - .5, ap = Math.cos(Math.PI / n) / Math.cos(s * TAU / n); const e = Math.abs(s) * 2, t = lerp(top, 1, v); const R = r * t * (ap + (1 - ap) * 0) * (1 + .06 * e ** 6 * v);
    return [Math.sin(a) * R, h * (1 - t) ** 1.55 + lift * e ** 5 * t ** 4, Math.cos(a) * R];
  });
}
export const V3 = V;
