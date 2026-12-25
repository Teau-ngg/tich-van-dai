// Trường khoảng cách của thân áo, quần, ủng và trọng số xương. Dùng chung cho công cụ nặn và lúc may y phục khi tải game
import { J, MIR } from './bones.js';
import { noise3, clamp, lerp, smooth } from './util.js';
const { sqrt, abs, min, max, sin, cos, atan2 } = Math; export const len3 = (x, y, z) => sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; }, smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = len3(a, b, c), k1 = len3(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
export const cap = (x, y, z, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return len3(px - bx * h, py - by * h, pz - bz * h) - lerp(ra, rb, h); };
const g45 = Math.SQRT1_2;
// Thân áo và tay áo trong; cổ, đai, giáp là khối riêng đặt lên trên
export const upper = (x, y, z, plain) => {
  const X = abs(x); let d = smin(ell(x, y, z, 0, 1.335, -.004, .152, .15, .106), ell(x, y, z, 0, 1.13, .002, .121, .15, .092), .09); d = smin(d, ell(x, y, z, 0, .985, -.004, .142, .11, .112), .07);
  d = smin(d, ell(X, y, z, .062, 1.375, .05, .07, .06, .05), .05); d = smin(d, cap(X, y, z, [.045, 1.475, -.018], [.172, 1.447, -.012], .046, .055), .055); d = smin(d, ell(x, y, z, 0, 1.475, -.022, .085, .05, .062), .04);
  const A = J.armL, F = J.foreL, H = J.handL; let a = smin(cap(X, y, z, A, F, .0555, .0465), cap(X, y, z, F, H, .0445, .0335), .02);
  if (plain) return smin(d, a, .03);
  const t = ((X - A[0]) * g45 - (y - A[1]) * g45), an = atan2(z + .012, (X - A[0]) * g45 + (y - A[1]) * g45), fold = (sin(t * 104 + an * 1.4 + noise3(X * 9, y * 9, z * 14) * 5) * .6 + sin(t * 191 - an * 2 + noise3(X * 15, y * 15, z * 15) * 4) * .4) * .0030 * smooth(.04, .15, t) * (1 - smooth(.36, .46, t)); a -= fold; d = smin(d, a, .03);
  // nếp vải: xoè từ đai, chéo theo vạt ngực, gom ở nách
  const ph = atan2(x, z), w = smooth(1.34, 1.15, y) * smooth(.98, 1.08, y); d -= (sin(ph * 15 + noise3(x * 8, y * 5, z * 8) * 5) * .6 + sin(ph * 27 + y * 9) * .4) * .0030 * w;
  const ch = smooth(1.12, 1.24, y) * (1 - smooth(1.40, 1.47, y)) * smooth(-.02, .05, z); d -= sin((x * .9 + y * .75) * 105 + noise3(x * 7, y * 7, 3) * 4) * .0017 * ch; const ax = smooth(.10, .15, X) * (1 - smooth(.20, .25, X)) * smooth(1.26, 1.36, y) * (1 - smooth(1.42, 1.47, y)); d -= sin((y * .8 + X * .5) * 150 + z * 40) * .0026 * ax;
  d = smax(d, y - 1.528 + z * .35, .008); return d;
};
export const lower = (x, y, z, plain) => {
  const X = abs(x), T = J.thighL, S = J.shinL, F = J.footL; let d = smin(cap(X, y, z, T, S, .079, .057), cap(X, y, z, S, F, .056, .043), .02); d = smin(d, ell(x, y, z, 0, .975, -.004, .138, .09, .108), .03); if (!plain) d -= sin(y * 70 + noise3(X * 12, y * 8, z * 12) * 5) * .0026 * smooth(.9, .7, y) * smooth(.38, .5, y);
  let b = cap(X, y, z, [.1, .37, .006], [.1, .1, -.012], .058, .05); b = smin(b, cap(X, y, z, [.1, .052, -.03], [.1, .047, .125], .043, .034), .035); b = smin(b, ell(X, y, z, .1, .062, .158, .02, .018, .03), .02); b = smax(b, .004 - y, .012); b = smax(b, y - .385, .01);
  if (!plain) { b -= .003 * smooth(.35, .36, y) + .003 * (1 - smooth(.022, .026, y)); b -= sin(y * 96 + z * 20 + noise3(X * 20, y * 9, z * 20) * 3) * .0016 * smooth(.10, .16, y) * (1 - smooth(.28, .34, y)); } return min(d, b);
};
const E = .0025;
export const grad = (f, p) => { const [x, y, z] = p, a = f(x + E, y, z, 1) - f(x - E, y, z, 1), b = f(x, y + E, z, 1) - f(x, y - E, z, 1), c = f(x, y, z + E, 1) - f(x, y, z - E, 1), l = len3(a, b, c) || 1; return [a / l, b / l, c / l]; };
export const project = (f, p, off = 0, n = 4) => { p = [...p]; let g = [0, 0, 1]; for (let i = 0; i < n; i++) { g = grad(f, p); const d = f(p[0], p[1], p[2], 1) - off; p = p.map((v, k) => v - g[k] * d); } return [p, g]; };
// ---- trọng số xương theo khoảng cách ----
export const SEG = { hips: ['hips', 'spine', .13], spine: ['spine', 'chest', .12], chest: ['chest', 'neck', .13], clavL: ['clavL', 'armL', .062], armL: ['armL', 'foreL', .052], foreL: ['foreL', 'handL', .042], thighL: ['thighL', 'shinL', .072], shinL: ['shinL', 'footL', .052], footL: ['footL', 'toeL', .045], toeL: ['toeL', 'tipL', .036] };
for (const k of Object.keys(SEG)) if (k.endsWith('L')) SEG[k.slice(0, -1) + 'R'] = SEG[k].map(v => typeof v === 'string' ? MIR(v) : v);
export const segD = (p, a, b) => cap(p[0], p[1], p[2], a, b, 0, 0);
export const bodyW = set => p => { const o = {}; for (const k of set) { const [a, b, r] = SEG[k]; if ((k.endsWith('L') && p[0] < -.02) || (k.endsWith('R') && p[0] > .02)) continue; o[k] = (segD(p, J[a], J[b]) / r + .05) ** -7; } const t = Math.max(...Object.values(o)); for (const k in o) o[k] /= t; return o; };
export const UP = ['hips', 'spine', 'chest', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR'], LO = ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR'];

// Viền mắt (mm, gốc ở cằm): đường cong mi trên rồi mi dưới. a mắt phượng dài, b mắt sâu hơi cụp
export const EYE = {
  a: { up: [[16.2, 107.0], [21.4, 114.4], [36, 118.9], [49.2, 114.6]], lo: [[49.2, 114.6], [42.6, 107.0], [28, 104.5], [16.2, 107.0]] },
  b: { up: [[16.4, 107.4], [22, 114.0], [37, 117.4], [48.6, 112.2]], lo: [[48.6, 112.2], [42, 105.9], [28, 104.3], [16.4, 107.4]] },
};
export const bez = (p, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); };
