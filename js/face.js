// Vẽ nét mặt (mắt, mày, môi…) lên canvas, chiếu thẳng từ phía trước. Đơn vị: mm, gốc ở cằm.
import * as THREE from 'three';
import { rng } from './util.js';
import { EYE, bez } from './sdf.js';
const BASE = 6;
export function faceTexture(o) {
  const mk = shut => {
    const S = shut ? 4 : 9, W = Math.round(1024 / 6 * S), H = Math.round(1224 / 6 * S);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = rng(9); g.translate(W / 2, H - 4 * S); g.scale(S, -S); g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = o.skin; g.fillRect(-W, -60, W * 2, H);
    const soft = (x, y, rx, ry, col, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const k = g.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, col.replace('A', a)); k.addColorStop(.55, col.replace('A', a * .5)); k.addColorStop(1, col.replace('A', 0)); g.fillStyle = k; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    for (const s of [-1, 1]) { soft(s * 31, 111, 24, 15, 'rgba(120,62,58,A)', .30); soft(s * 45, 116, 12, 7, 'rgba(96,40,44,A)', .34); soft(s * 30, 99, 16, 6, 'rgba(176,96,84,A)', .16); soft(s * 38, 88, 20, 14, 'rgba(206,112,98,A)', .10); soft(s * 9, 92, 5, 22, 'rgba(150,92,78,A)', .10); soft(s * 5.2, 75.2, 3.2, 2.0, 'rgba(70,28,26,A)', .55); if (o.rough) soft(s * 40, 40, 26, 30, 'rgba(60,48,50,A)', .32); }
    soft(0, 41, 13, 4, 'rgba(130,74,64,A)', .16); if (o.rough) { soft(0, 24, 30, 20, 'rgba(60,48,48,A)', .30); soft(0, 63, 19, 6, 'rgba(60,48,48,A)', .26); }
    // môi
    g.fillStyle = o.lip; g.globalAlpha = o.rough ? .40 : .34; g.beginPath(); g.moveTo(-19, 52); g.bezierCurveTo(-12, 55, -5, 57.6, -2, 56.6); g.quadraticCurveTo(0, 55.8, 2, 56.6); g.bezierCurveTo(5, 57.6, 12, 55, 20, 52); g.bezierCurveTo(12, 45, 6, 43.6, 0, 43.6); g.bezierCurveTo(-6, 43.6, -12, 45, -20, 52); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(74,24,28,.70)'; g.lineWidth = .72; g.beginPath(); g.moveTo(-20.5, 52.4); g.bezierCurveTo(-9, 51, -4, 52.4, 0, 51.4); g.bezierCurveTo(4, 52.4, 9, 51, 20.5, 52.4); g.stroke(); soft(0, 46.5, 9, 2.4, 'rgba(255,220,212,A)', .5);
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      const E = EYE[o.rough ? 'b' : 'a'], up = E.up, lo = E.lo, eye = () => { g.beginPath(); g.moveTo(...up[0]); g.bezierCurveTo(...up[1], ...up[2], ...up[3]); g.bezierCurveTo(...lo[1], ...lo[2], ...lo[3]); g.closePath(); };
      const off = (P, f, n = 40) => { const q = []; for (let i = 0; i <= n; i++) { const t = i / n, a = bez(P, Math.max(0, t - .01)), b = bez(P, Math.min(1, t + .01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, p = bez(P, t), h = f(t); q.push([p[0] - (b[1] - a[1]) / l * h, p[1] + (b[0] - a[0]) / l * h]); } return q; }, line = q => { g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); };
      if (!shut) {
        g.fillStyle = '#8a6a64'; eye(); g.fill(); const th = t => .35 + (o.rough ? .85 : 1.15) * Math.sin(Math.min(1, t * 1.15) * 2.2) ** 1.2 * (.45 + .55 * t), top = off(up, th), bot = off(up, () => -.25).reverse(); g.fillStyle = 'rgba(20,13,17,.92)'; line([...top, ...bot]); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(20,13,17,.8)'; for (let i = 0; i < 15; i++) { const t = .30 + i * .048, p = bez(up, Math.min(1, t)), l = 1.2 + 1.7 * t; g.lineWidth = .34; g.beginPath(); g.moveTo(p[0], p[1] + th(t) * .6); g.quadraticCurveTo(p[0] + l * .35, p[1] + l * .75, p[0] + l * (.55 + t * .5), p[1] + l * (1.05 - t * .35)); g.stroke(); }
        g.strokeStyle = 'rgba(92,48,46,.55)'; g.lineWidth = .5; line(off(lo, () => .15)); g.stroke();
      } else { g.fillStyle = o.lid; eye(); g.fill(); g.strokeStyle = '#1a1014'; g.lineWidth = 1.3; line(off(lo, () => .5)); g.stroke(); }
      for (const [w, al] of [[1.7, .14], [.8, .30]]) { g.strokeStyle = `rgba(92,46,44,${al})`; g.lineWidth = w; line(off(up, t => 2.0 + 1.5 * Math.sin(t * 2.6)).slice(3)); g.stroke(); }
      // mày kiếm
      { const sc = o.scowl, bz = (p, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); }, LB = [[12.6, 122.6 - sc], [24, 125.6], [40, 131.4], [60.5, 129.8]], UB = [[13.4, 127.8 - sc], [24, 132.8], [42, 137.4], [60.5, 130.2]];
        { const h = parseInt(o.brow.slice(1), 16), c = `${h >> 16},${h >> 8 & 255},${h & 255}`, gd = g.createLinearGradient(12, 0, 25, 0); gd.addColorStop(0, `rgba(${c},0)`); gd.addColorStop(1, `rgba(${c},1)`); g.fillStyle = gd; } for (const [al, gr] of [[.22, .5], [.42, -.4]]) { g.globalAlpha = al; g.beginPath(); g.moveTo(LB[0][0] - gr, LB[0][1] - gr); g.bezierCurveTo(...LB[1].map((v, i) => i ? v - gr : v), ...LB[2].map((v, i) => i ? v - gr : v), ...LB[3]); g.bezierCurveTo(UB[2][0], UB[2][1] + gr, UB[1][0], UB[1][1] + gr, UB[0][0] - gr, UB[0][1] + gr); g.closePath(); g.fill(); }
        g.strokeStyle = o.brow; for (let i = 0; i < 210; i++) { const t = r() ** .9, e = r(), A = bz(LB, t), B = bz(UB, t), x = A[0] + (B[0] - A[0]) * e, y = A[1] + (B[1] - A[1]) * e, an = 1.25 * Math.exp(-t * 7) + .30 - .10 * t + (.5 - e) * .55 * (1 - t * .5), l = (3.4 + r() * 2.8) * (1 - t * .25); g.globalAlpha = .45 + r() * .5; g.lineWidth = .28 + r() * .26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(an) * l * .55, y + Math.sin(an) * l * .6, x + Math.cos(an - .18) * l, y + Math.sin(an - .18) * l * .92); g.stroke(); } g.globalAlpha = 1; }
      g.restore();
    }
    if (o.rough) { g.strokeStyle = 'rgba(34,26,26,.42)'; g.lineWidth = .28; for (let i = 0; i < 1300; i++) { const a = r() * 6.28, d = Math.sqrt(r()), x = Math.cos(a) * d * 46, y = 26 + Math.sin(a) * d * 40; if (Math.abs(x) < 21 && y > 42 && y < 60) continue; if (y > 66 || (y > 34 && Math.abs(x) < 22 && y < 40)) continue; if (Math.abs(x) > 26 && r() < .35) continue; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 1.4, y - 1.4 - r() * 1.4); g.stroke(); } g.strokeStyle = 'rgba(150,84,78,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-46, 141); g.lineTo(-41, 128); g.moveTo(-39.5, 100); g.lineTo(-37, 88); g.stroke(); }
    g.strokeStyle = o.brow; for (let i = 0; i < 520; i++) { const x = (r() - .5) * 150, X = Math.abs(x), y0 = X < 52 ? 181 - (X / 66) ** 2 * 12 : 173 - (X - 52) * 1.55, len = 9 + r() * 9; g.globalAlpha = .16 + r() * .3; g.lineWidth = .35 + r() * .35; g.beginPath(); g.moveTo(x, y0 - 5 + r() * 5); g.quadraticCurveTo(x * .98, y0 + len * .5, x * .93, y0 + len); g.stroke(); } g.globalAlpha = 1;
    if (o.mark) { g.fillStyle = o.mark; g.beginPath(); g.moveTo(0, 158); g.quadraticCurveTo(1.1, 151, 3.4, 149.5); g.quadraticCurveTo(1.1, 148, 0, 139); g.quadraticCurveTo(-1.1, 148, -3.4, 149.5); g.quadraticCurveTo(-1.1, 151, 0, 158); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 6.6, 149.5, .95, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  return { open: mk(false), shut: mk(true), sx: BASE * 1000 / 1024, sy: BASE * 1000 / 1224, oy: 24 / 1224 };
}

// Bản đồ khe mắt cho shader (vùng 40×20 mm quanh tâm mắt): R trong/ngoài, G vị trí dọc (0 mi dưới, 1 mi trên), B khoảng cách tới mi trên, A khoảng cách tới khoé trong
export function eyeMap(id) {
  const W = 256, H = 128, d = new Uint8Array(W * H * 4), B = bez, U = EYE[id].up, L = [...EYE[id].lo].reverse(), N = 160, u = [], l = []; for (let i = 0; i <= N; i++) { u.push(B(U, i / N)); l.push(B(L, i / N)); }
  const at = (P, x) => { for (let i = 0; i < N; i++) if (x >= P[i][0] && x <= P[i + 1][0]) { const t = (x - P[i][0]) / (P[i + 1][0] - P[i][0] || 1); return P[i][1] + (P[i + 1][1] - P[i][1]) * t; } return null; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = 32.5 + ((i + .5) / W - .5) * 40, y = 111.6 + ((j + .5) / H - .5) * 20, yu = at(u, x), yl = at(l, x), k = (j * W + i) * 4; if (yu === null) { d[k] = 0; d[k + 1] = 128; continue; } const ins = Math.min(yu - y, y - yl), c = v => Math.max(0, Math.min(255, Math.round(v * 255))); d[k] = c(ins / .30 + .5); d[k + 1] = c((y - yl) / Math.max(yu - yl, .4)); d[k + 2] = c((yu - y) / 9); d[k + 3] = c((x - 16.2) / 14); }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
