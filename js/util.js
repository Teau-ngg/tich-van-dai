// Toán học và tiện ích dùng chung
export const TAU = Math.PI * 2, D2R = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const turn = (a, b, max) => a + clamp(angDiff(a, b), -max, max);
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const ease = {
  lin: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t), io: t => t * t * (3 - 2 * t),
  in3: t => t * t * t, out3: t => 1 - (1 - t) ** 3, out5: t => 1 - (1 - t) ** 5,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Nhiễu gradient 3D trên CPU (dùng khi nặn địa hình)
const P = new Uint8Array(512); { const r = rng(7), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
const fd = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const u = fd(x), v = fd(y), w = fd(z), xi = X & 255, yi = Y & 255, zi = Z & 255;
  const A = P[xi] + yi, AA = P[A & 255] + zi, AB = P[(A + 1) & 255] + zi, B = P[(xi + 1) & 255] + yi, BA = P[B & 255] + zi, BB = P[(B + 1) & 255] + zi;
  return lerp(lerp(lerp(gr(P[AA & 255], x, y, z), gr(P[BA & 255], x - 1, y, z), u), lerp(gr(P[AB & 255], x, y - 1, z), gr(P[BB & 255], x - 1, y - 1, z), u), v),
    lerp(lerp(gr(P[(AA + 1) & 255], x, y, z - 1), gr(P[(BA + 1) & 255], x - 1, y, z - 1), u), lerp(gr(P[(AB + 1) & 255], x, y - 1, z - 1), gr(P[(BB + 1) & 255], x - 1, y - 1, z - 1), u), v), w);
}
export const fbm3 = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
export const ridge3 = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(noise3(x, y, z)) * 2); x *= 2.1; y *= 2.1; z *= 2.1; a *= .5; } return s; };
