// Nặn nhân vật bằng trường khoảng cách rồi xuất lưới gọn: MESHOPT=<đường dẫn> node tools/sculpt.mjs
import fs from 'node:fs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import { pathToFileURL } from 'node:url'; import { J, MIR } from '../js/bones.js'; import { fbm3, noise3, clamp, lerp, smooth } from '../js/util.js'; import { ell, cap, smin, smax, upper, lower, segD, bodyW, UP, LO, EYE, bez } from '../js/sdf.js';
const { MeshoptSimplifier: MS } = await import(pathToFileURL(process.env.MESHOPT)); await MS.ready;
const { sqrt, abs, min, max, sin, cos, atan2, PI } = Math, L = (x, y, z) => sqrt(x * x + y * y + z * z);

// ---------- Đầu (gốc: cằm y=0) ----------
const FACE = {
  a: { jw: -.0078, jy: .0590, ck: -.0004, br: 0, ns: 0, chin: -.0026, cy: .0262, cz: .0622, w: -.0008, nk: -.0062 },
  b: { jw: .0002, jy: .0560, ck: .0020, br: .0022, ns: .0006, chin: .0024, cy: .0218, cz: .0628, w: .0014, nk: .0034 } };
// Viền mắt (m), khớp với nét vẽ trong js/face.js
const BZ = (p, t) => bez(p, t).map(v => v / 1000), EPOLY = {}; for (const k in EYE) EPOLY[k] = [...Array(15).keys()].map(i => BZ(EYE[k].up, i / 15)).concat([...Array(15).keys()].map(i => BZ(EYE[k].lo, i / 15)));
const eyeSD = (x, y, E) => { let d = 1e9, s = 1; for (let i = 0, j = E.length - 1; i < E.length; j = i++) { const a = E[i], b = E[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), qx = wx - ex * h, qy = wy - ey * h; d = min(d, qx * qx + qy * qy); const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); };
const ear = (X, y, z, w) => { // vành, gờ trong, hõm tai, bình tai, dái tai
  const yy = y - .1005, zz = z + .0145, u = yy * .976 - zz * .218, v = zz * .976 + yy * .218, x = X - .0700 - w; if (abs(u) > .040 || abs(v) > .030 || abs(x) > .022) return 1;
  const q1 = L(u / .0238, v / .0140, 0), r1 = lerp(.0034, .0009, smooth(.002, .011, v) * smooth(.012, -.006, u)), q2 = L((u + .0010) / .0158, (v + .0010) / .0084, 0);
  let d = ell(x, u, v, -.0022, 0, 0, .0036, .0250, .0148); d = smin(d, L((q1 - 1) * .0165, x - .0036 + v * .12, 0) - r1, .0018); d = smin(d, L((q2 - 1) * .0100, x - .0024, 0) - lerp(.0025, .0004, smooth(-.001, .006, v)), .0016);
  d = smax(d, -ell(x, u, v, .0052, -.0045, .0018, .0082, .0092, .0060), .0020); d = smin(d, ell(x, u, v, .0024, -.0045, .0112, .0030, .0042, .0032), .0030); d = smin(d, ell(x, u, v, .0012, -.0222, .0024, .0034, .0066, .0060), .0050); return d;
};
for (const k in FACE) FACE[k].eye = EPOLY[k];
function head(p, noEye) {
  return (x, y, z) => {
    const X = abs(x);
    let d = smin(ell(x, y, z, 0, .141, -.012, .0715, .0855, .0925), ell(x, y, z, 0, .1035, .012, .0600 + p.ck + p.w * .6, .0805, .0710), .03);
    d = smin(d, cap(X, y, z, [.0425 + p.jw, p.jy, .003], [.0108 + p.jw * .5, p.cy - .0008, .0570], .0190, .0136), .028);
    d = smin(d, ell(x, y, z, 0, .0600, .0555, .0238, .0225, .0252), .024);
    d = smin(d, ell(x, y, z, 0, p.cy, p.cz, .0148 + p.chin, .0126, .0148), .018);
    d = smin(d, ell(X, y, z, .0385, .0905, .0490, .0190 + p.ck, .0115, .0185), .022);
    d = smax(d, -ell(X, y, z, .0680, .0560, .0590, .0190, .0260, .0230), .03);
    d = smin(d, cap(X, y, z, [.0095, .1262, .0785], [.044, .1292, .0610], .0082 + p.br, .0068), .016);
    d = smax(d, -ell(X, y, z, .0305, .1105, .0915, .0175, .0088, .0125), .013);
    d = smin(d, ell(X, y, z, .0312, .1112, .0650, .0175, .0125, .0145), .006);
    // mũi: sống thon, đầu mũi tròn, cánh mũi nhỏ
    d = smin(d, cap(x, y, z, [0, .1258, .0768], [0, .0872, .0944], .0041 + p.ns, .0050 + p.ns), .011);
    d = smin(d, ell(x, y, z, 0, .0828, .0956, .0064 + p.ns, .0060, .0078), .006); d = smin(d, ell(X, y, z, .0069 + p.ns * .6, .0800, .0874, .0046 + p.ns * .6, .0046, .0068), .0065);
    d = smax(d, -ell(X, y, z, .0132 + p.ns, .0800, .0868, .0014, .0044, .0052), .0036);
    d = smax(d, -ell(X, y, z, .0043, .0751, .0918, .0021, .0021, .0042), .003);
    // nhân trung, môi, rãnh cằm
    d = smax(d, -cap(x, y, z, [0, .0712, .0888], [0, .0606, .0872], .0030, .0026), .0050);
    d = smin(d, cap(X, y, z, [.0032, .0549, .0806], [.0178, .0532, .0742], .0040, .0016), .0066); d = smin(d, ell(x, y, z, 0, .0538, .0800, .0056, .0030, .0068), .0040); d = smin(d, ell(X, y, z, .0042, .0469, .0780, .0114, .0046, .0076), .0060);
    d = smax(d, -cap(X, y, z, [0, .0515, .0890], [.0192, .0522, .0800], .0012, .0009), .0030); d = smax(d, -ell(X, y, z, .0222, .0520, .0790, .0024, .0034, .0044), .0080);
    d = smax(d, -ell(x, y, z, 0, .0382, .0858, .0125, .0036, .0080), .010);
    if (!noEye && z > .045 && y > .098 && y < .126 && X > .010 && X < .055) { const e = eyeSD(X, y, p.eye); if (e < .004) d = min(smax(d, -max(e, .05 - z), .0011), d + .0021); }
    d = smin(d, ear(X, y, z, p.w), .0045);
    // cổ: hai cơ ức đòn chũm, yết hầu
    let nk = cap(x, y, z, [0, .062, -.024], [0, -.115, -.044], .0475 + p.nk, .0435 + p.nk * .7); nk = smin(nk, cap(X, y, z, [.0430 + p.nk, .070, -.024], [.0120, -.105, .0040], .0078, .0070), .016); const ap = ell(x, y, z, 0, -.022, .0150, .0066, .0125, .0072); d = smin(d, smin(nk, ap, .024), .018);
    return d;
  };
}
// ---------- Tay trái (chữ T: ngón +X, ngón cái +Z, lòng bàn tay -Y) ----------
export const FING = [ // gốc, hướng, độ dài 3 đốt, bán kính
  [[.026, -.008, .030], [.70, -.20, .68], [.034, .029, .023], .0112], [[.090, .001, .0275], [1, 0, .06], [.034, .023, .019], .0088], [[.093, .002, .0085], [1, 0, .01], [.038, .026, .020], .0091], [[.090, .001, -.0105], [1, 0, -.04], [.035, .024, .019], .0086], [[.083, -.001, -.0275], [1, 0, -.09], [.027, .019, .016], .0076]];
const FP = FING.map(([o, d, l]) => { const n = L(...d), u = d.map(v => v / n), P = [o]; let s = 0; for (const k of l) { s += k; P.push(o.map((v, i) => v + u[i] * s)); } return P; });
const hand = (x, y, z) => {
  let d = ell(x, y, z, .052, .0005, 0, .052, .0145, .040); d = smin(d, ell(x, y, z, .034, -.006, .026, .032, .0135, .0155), .012); d = smin(d, cap(x, y, z, [-.055, 0, 0], [.02, 0, 0], .0265, .0235), .02); d = smin(d, ell(x, y, z, .078, .001, 0, .02, .0118, .0365), .01);
  for (let i = 0; i < 5; i++) { const P = FP[i], r = FING[i][3]; let f = 1; for (let k = 0; k < 3; k++) { f = smin(f, cap(x, y, z, P[k], P[k + 1], r * (1 - k * .09), r * (.92 - k * .1)), .003); f = smin(f, ell(x, y, z, ...P[k], r * 1.05, r * 1.10, r * 1.05), .004); } const q = P[3], v = P[2], ux = q[0] - v[0], uy = q[1] - v[1], uz = q[2] - v[2], ul = L(ux, uy, uz), m = [v[0] + ux * .74, v[1] + uy * .74 + r * .70, v[2] + uz * .74]; if (i) f = smax(f, -ell(x, y, z, m[0], m[1] + r * .30, m[2], r * .95, r * .34, r * .66), .0012); for (let k = 1; k < 3; k++) { const c = P[k], dx = ((x - c[0]) * ux + (y - c[1]) * uy + (z - c[2]) * uz) / ul; f += .00055 * Math.exp(-((dx / .0011) ** 2)) + .0004 * Math.exp(-(((dx - .0032) / .0010) ** 2)); } d = smin(d, f, i ? .0045 : .012); }
  return d;
};
const g45 = Math.SQRT1_2;
// ---------- Tóc chải về búi ----------
const hairY = (z, X) => { const K = [[-.1, .024], [-.058, .034], [-.036, .070], [-.020, .122], [-.006, .118], [.004, .097], [.013, .104], [.024, .136], [.036, .148], [.050, .164], [.066, .180], [.1, .186]]; let y = K[K.length - 1][1]; if (z <= K[0][0]) y = K[0][1]; else for (let i = 0; i < K.length - 1; i++) if (z >= K[i][0] && z < K[i + 1][0]) { const t = (z - K[i][0]) / (K[i + 1][0] - K[i][0]); y = lerp(K[i][1], K[i + 1][1], t * t * (3 - 2 * t)); break; } return y - .0065 - (z > .05 ? .003 * cos(X * 140) * smooth(.05, .07, z) : 0); };
export const BUN = [0, .246, -.046];
const hairCap = (top) => (x, y, z) => {
  const X = abs(x); let d = smin(ell(x, y, z, 0, .1430, -.0135, .0768, .0915, .0975), ell(x, y, z, 0, .088, -.045, .0615, .074, .0615), .03); d += .0074 * (1 - smooth(-.004, .026, y - hairY(z, X))); d = smax(d, (hairY(z, X) - .004 - y) * .8, .004);
  const ax = BUN[0], ay = BUN[1] - .13, az = BUN[2] + .01, al = L(ax, ay, az), q = [x, y - .13, z + .01], h = (q[1] * ay + q[2] * az) / al, vx = q[0], vy = q[1] - ay / al * h, vz = q[2] - az / al * h, ph = atan2(vx, vz * (ay / al) - vy * (az / al)); const st = sin(ph * 46 + noise3(x * 26, y * 26, z * 26) * 2.6) * .6 + sin(ph * 97 + 1.7) * .4; d -= (.0011 + .0009 * noise3(ph * 5, 1, 2)) * st;
  if (top) { let b = ell(x, y, z, BUN[0], BUN[1] + .012, BUN[2], .0285, .0275, .0285); b -= sin(atan2(x, z - BUN[2]) * 7 + (y - BUN[1]) * 210) * .0015; d = smin(d, b, .012); } return d;
};

// ---------- Lưới từ SDF (surface nets) ----------
function mesh(f, lo, hi, h, tris, { err = .02 } = {}) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[id(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const V = new Int32Array(nx * ny * nz).fill(-1), P = [], I = []; const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { const v = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v < 0) m |= 1 << q; } if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, w = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); sx += lerp(a & 1, b & 1, t); sy += lerp(a >> 1 & 1, b >> 1 & 1, t); sz += lerp(a >> 2, b >> 2, t); w++; } V[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / w) * h, lo[1] + (j + sy / w) * h, lo[2] + (k + sz / w) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[id(i, j, k)] < 0; const q = (v0, v1, v2, v3, s) => { if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return; if (s) I.push(v0, v1, v2, v0, v2, v3); else I.push(v0, v2, v1, v0, v3, v2); };
    if (a !== D[id(i + 1, j, k)] < 0) q(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], a); if (a !== D[id(i, j + 1, k)] < 0) q(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], a); if (a !== D[id(i, j, k + 1)] < 0) q(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], a); }
  const pos = new Float32Array(P), e = h * .4, gr = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = L(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 2; k++) { const g = gr(pos[i], pos[i + 1], pos[i + 2]), d = clamp(f(pos[i], pos[i + 1], pos[i + 2]), -h, h) * .8; pos[i] -= g[0] * d; pos[i + 1] -= g[1] * d; pos[i + 2] -= g[2] * d; }
  const idx = new Uint32Array(I), [out] = MS.simplify(idx, pos, 3, Math.min(tris * 3, idx.length), err, []); const mp = new Map(), oP = [], oI = [], oN = [], oA = [];
  for (const v of out) { let k = mp.get(v); if (k === undefined) { k = oP.length / 3; mp.set(v, k); const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], g = gr(x, y, z); let ao = 0, W = 0; for (const s of [.004, .009, .018, .032]) { const w = 1 / (1 + s * 40); ao += clamp(f(x + g[0] * s, y + g[1] * s, z + g[2] * s) / s) * w; W += w; } oP.push(x, y, z); oN.push(...g); oA.push(clamp(ao / W)); } oI.push(k); }
  return { p: oP, n: oN, a: oA, i: oI };
}
// ---------- Trọng số xương ----------
export const BONES = Object.keys(J).filter(k => !k.startsWith('tip'));
function weigh(m, fn) { const S = [], W = []; for (let i = 0; i < m.p.length; i += 3) { const w = Object.entries(fn([m.p[i], m.p[i + 1], m.p[i + 2]])).filter(e => e[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((s, e) => s + e[1], 0); for (let k = 0; k < 4; k++) { S.push(w[k] ? BONES.indexOf(w[k][0]) : 0); W.push(w[k] ? w[k][1] / t : 0); } if (S.some(v => v < 0)) throw new Error('bone ' + JSON.stringify(w)); } m.s = S; m.w = W; return m; }
const move = (m, f, flip) => { for (let i = 0; i < m.p.length; i += 3) { [m.p[i], m.p[i + 1], m.p[i + 2]] = f(m.p[i], m.p[i + 1], m.p[i + 2], 1); [m.n[i], m.n[i + 1], m.n[i + 2]] = f(m.n[i], m.n[i + 1], m.n[i + 2], 0); } if (flip) for (let i = 0; i < m.i.length; i += 3) [m.i[i], m.i[i + 1]] = [m.i[i + 1], m.i[i]]; return m; };
const join = ms => { const o = { p: [], n: [], a: [], i: [], s: [], w: [] }; for (const m of ms) { const b = o.p.length / 3; for (const k of ['p', 'n', 'a', 's', 'w']) for (const v of m[k]) o[k].push(v); for (const v of m.i) o.i.push(v + b); } return o; };
const clone = m => JSON.parse(JSON.stringify(m));

const JOBS = {
  hand: () => mesh(hand, [-.06, -.05, -.055], [.19, .03, .1], .00115, 6400, { err: .005 }),
  head_a: () => mesh(head(FACE.a), [-.09, -.1, -.115], [.09, .24, .12], .00125, 15500, { err: .0030 }),
  head_b: () => mesh(head(FACE.b), [-.09, -.1, -.115], [.09, .24, .12], .00125, 15500, { err: .0030 }),
  hair_a: () => mesh(hairCap(1), [-.095, .015, -.125], [.095, .3, .1], .0017, 9000, { err: .004 }),
  hair_b: () => mesh(hairCap(1), [-.095, .015, -.125], [.095, .3, .1], .0017, 9000, { err: .004 }),
  upper: () => mesh((x, y, z) => upper(x, y, z), [-.62, .93, -.16], [.62, 1.56, .16], .0046, 15000, { err: .005 }),
  lower: () => mesh((x, y, z) => lower(x, y, z), [-.22, -.02, -.15], [.22, 1.08, .22], .0050, 7000, { err: .006 }),
};
if (!isMainThread) { parentPort.postMessage(JOBS[workerData]()); process.exit(0); }
const DONE = {}; { const q = Object.keys(JOBS), one = () => { const k = q.shift(); if (!k) return Promise.resolve(); return new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: k }); w.on('message', m => { DONE[k] = m; }); w.on('error', no); w.on('exit', () => ok(one())); }); }; await Promise.all([one(), one(), one(), one()]); }
const HY = J.head[1] - .055, headW = p => { const y = p[1], t = smooth(-.015, .045, y - HY + 1.2 * max(p[2] - .006, 0)), c = smooth(HY - .035, HY - .1, y); return { head: t, neck: (1 - t) * (1 - c), chest: (1 - t) * c }; };
const out = {}; const T0 = Date.now(), log = (k, m) => console.log(k, 'v', m.p.length / 3, 't', m.i.length / 3, ((Date.now() - T0) / 1000).toFixed(1) + 's');
// tay
const hL = DONE.hand; const H = J.handL;
const cv = (x, y, z, w) => [x * g45 + y * g45 + (w ? H[0] : 0), -x * g45 + y * g45 + (w ? H[1] : 0), z + (w ? H[2] : 0)];
const handW = p => { const o = {}; let bi = -1, bd = 1e9; for (let f = 0; f < 5; f++) { const d = segD(p, FP[f][0], FP[f][3]) - FING[f][3]; if (d < bd) { bd = d; bi = f; } } const P = FP[bi], u = P[3].map((v, i) => v - P[0][i]), l = L(...u), s = p.reduce((a, v, i) => a + (v - P[0][i]) * u[i] / l, 0), l1 = L(...P[1].map((v, i) => v - P[0][i])), l2 = l1 + L(...P[2].map((v, i) => v - P[1][i])); const a = smooth(-.010, .007, s) * clamp(1 - bd / .012), b = smooth(l1 - .008, l1 + .008, s), c = smooth(l2 - .007, l2 + .007, s), n = 'f' + bi; const fo = smooth(.004, -.03, p[0]); o.handL = (1 - a) * (1 - fo); o.foreL = fo; o[n + '0L'] = a * (1 - b); o[n + '1L'] = a * b * (1 - c); o[n + '2L'] = a * b * c; return o; };
weigh(hL, handW); move(hL, cv); const hR = clone(hL); move(hR, (x, y, z) => [-x, y, z], true); { const names = BONES; hR.s = hR.s.map(v => names.indexOf(MIR(names[v]))); } log('hand', hL);
for (const k of ['a', 'b']) { const m = DONE['head_' + k]; move(m, (x, y, z, w) => [x, y + (w ? HY : 0), z]); weigh(m, headW); log('head ' + k, m); out['skin_' + k] = join([m, hL, hR]); }
for (const [k, t] of [['hair_a', 1], ['hair_b', 0]]) { const m = DONE[k]; move(m, (x, y, z, w) => [x, y + (w ? HY : 0), z]); weigh(m, () => ({ head: 1 })); log(k, m); out[k] = m; }
{ const U = weigh(DONE.upper, bodyW(UP)); log('upper', U); const Lo = weigh(DONE.lower, bodyW(LO)); log('lower', Lo); out.robe = join([U, Lo]); }
// ---------- Lông mi và các lọn tóc chải ngược bám theo da đầu ----------
const CURVE = {}; const front = (f, x, y) => { let z = .13; for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < .0002) break; z -= d * .8; } return z; };
for (const k of ['a', 'b']) { const f = head(FACE[k], true); CURVE['lash_' + k] = [...Array(13).keys()].map(i => { const q = BZ(EYE[k].up, .04 + i / 12 * .96); return [q[0], q[1] + HY, front(f, q[0], q[1])].map(v => +v.toFixed(5)); }); }
for (const k of ['a', 'b']) { const f = head(FACE[k], true), R = []; for (let j = 0; j <= 62; j++) for (let i = 0; i <= 23; i++) { const x = i * .003, y = j * .003; let z = .13, ok = false; for (let q = 0; q < 90 && z > -.02; q++) { const d = f(x, y, z); if (d < .0002) { ok = true; break; } z -= d * .8; } R.push(ok ? Math.round(z * 1e4) : 0); } CURVE['fz_' + k] = R; }
for (const [k, t] of [['hair_a', 1], ['hair_b', 1]]) {
  const f = hairCap(t), g = (x, y, z) => { const e = .0012, a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = L(a, b, c) || 1; return [a / l, b / l, c / l]; }, R = []; const N = 96;
  for (let i = 0; i < N; i++) { const a = i / N * PI * 2, sx = sin(a), cz = cos(a); let best = null; for (let el = -.9; el < 1.45; el += .02) { const dx = sx * cos(el), dy = sin(el), dz = cz * cos(el); let r = .16; for (let q = 0; q < 60; q++) { const d = f(dx * r, .125 + dy * r, -.012 + dz * r); if (d < .0004) break; r -= d * .7; if (r < .03) break; } const p = [dx * r, .125 + dy * r, -.012 + dz * r]; if (f(...p) < .002 && p[1] > hairY(p[2], abs(p[0])) - .0015) { best = p; break; } } if (!best) continue;
    const P = []; let p = best; const T = [BUN[0], BUN[1] - .004, BUN[2] + .002]; for (let q = 0; q < 40; q++) { const n = g(...p), o = p.map((v, j) => +(v + n[j] * .0012 + (j === 1 ? HY : 0)).toFixed(4)); P.push(o); let d = T.map((v, j) => v - p[j]); const l = L(...d); if (l < .018) break; const dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = d.map((v, j) => v - n[j] * dn); const m = L(...d) || 1; p = p.map((v, j) => v + d[j] / m * .009); for (let z = 0; z < 2; z++) { const n2 = g(...p), e = f(...p); p = p.map((v, j) => v - n2[j] * e); } } if (P.length > 5) { const M = 11; R.push([...Array(M).keys()].map(j => P[Math.round(j / (M - 1) * (P.length - 1))])); } }
  CURVE['comb_' + k.slice(-1)] = R; console.log('comb', k, R.length); }
// ---------- Nén ----------
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'); let js = '// Sinh tự động bởi tools/sculpt.mjs — lưới nhân vật đã lượng tử hoá\nexport const BONES=' + JSON.stringify(BONES) + ';\nexport const MESH={\n';
for (const k in out) { const m = out[k], lo = [0, 1, 2].map(c => { let v = 1e9; for (let i = c; i < m.p.length; i += 3) v = min(v, m.p[i]); return v; }), hi = [0, 1, 2].map(c => { let v = -1e9; for (let i = c; i < m.p.length; i += 3) v = max(v, m.p[i]); return v; }); const p = new Uint16Array(m.p.map((v, i) => Math.round((v - lo[i % 3]) / (hi[i % 3] - lo[i % 3]) * 65535))), n = new Int8Array(m.n.map(v => Math.round(v * 127))), a = new Uint8Array(m.a.map(v => Math.round(v * 255))), s = new Uint8Array(m.s), w = new Uint8Array(m.w.map(v => Math.round(v * 255))), i = new Uint16Array(m.i); js += `${k}:{lo:${JSON.stringify(lo)},hi:${JSON.stringify(hi)},p:"${b64(p)}",n:"${b64(n)}",a:"${b64(a)}",s:"${b64(s)}",w:"${b64(w)}",i:"${b64(i)}"},\n`; }
fs.writeFileSync(new URL('../js/data/body.js', import.meta.url), js + '};\nexport const CURVE=' + JSON.stringify(CURVE) + ';\n'); console.log('KB', Math.round(js.length / 1024));
