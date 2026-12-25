// Ngôn ngữ mô tả tư thế ngắn gọn → dãy số cho bộ giải xương
import { CH, NCH, GRIP } from './rig.js';
const V3 = ['H', 'HR', 'S', 'N', 'LF', 'RF', 'LH', 'RH'], V2 = ['LFR', 'RFR'], V1 = ['SP', 'LK', 'LKN', 'RKN', 'LS', 'RS'];
export function put(p, d) {
  for (const k in d) {
    const v = d[k]; if (V1.includes(k)) p[CH[k][0]] = v; else if (V3.includes(k) || V2.includes(k)) for (let i = 0; i < v.length; i++) p[CH[k][0] + i] = v[i];
    else if (k === 'LT' || k === 'RT' || k === 'LX' || k === 'RX') { const w = CH[k + 'W'][0]; if (!v) p[w] = 0; else { p[w] = 1; for (let i = 0; i < 3; i++) p[CH[k][0] + i] = v[i]; } }
    else if (k === 'LG' || k === 'RG') { const g = typeof v === 'string' ? GRIP[v] : v; for (let i = 0; i < 6; i++) p[CH[k][0] + i] = g[i]; }
  } return p;
}
export const pose = (base, d) => put(base ? new Float32Array(base) : new Float32Array(NCH), d);
export const NEUTRAL = pose(null, { LK: 1, LF: [.11, 0, .03], RF: [-.11, 0, -.03], LFR: [12, 0], RFR: [-12, 0], LH: [.27, -.38, .05], RH: [-.27, -.38, .05], LG: 'relax', RG: 'relax' });
export const STANCE = {
  a: pose(NEUTRAL, { H: [0, -.03, -.01], HR: [-24, 1, 0], S: [2, -6, 0], LF: [.09, 0, .17], LFR: [6, 0], RF: [-.12, 0, -.18], RFR: [-52, 0], LH: [.15, -.03, .36], LX: [-.25, .85, .45], LT: [.1, .35, -.9], LG: 'seal', RH: [-.31, -.36, .04], RT: [-.22, -.66, .7], RG: 'hold', RS: 12 }),
  b: pose(NEUTRAL, { H: [0, -.05, 0], HR: [-14, 2, 0], S: [7, -4, 0], LF: [.13, 0, .14], LFR: [12, 0], RF: [-.16, 0, -.15], RFR: [-48, 0], LH: [.24, -.22, .24], LT: [-.3, .2, .8], LX: [.1, -.5, .8], LG: 'claw', RH: [-.30, -.13, .27], RT: [-.05, .97, .12], RG: 'hold', RS: 6 }),
};
