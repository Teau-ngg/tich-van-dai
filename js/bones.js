// Bộ xương ở thế chữ A, quay mặt về +Z, bên trái là +X (mét)
const g = Math.SQRT1_2, arm = [.176, 1.448, -.012], fo = [arm[0] + .285 * g, arm[1] - .285 * g, -.012], ha = [fo[0] + .25 * g, fo[1] - .25 * g, -.008];
export const J = {
  hips: [0, 1, 0], spine: [0, 1.12, 0], chest: [0, 1.28, -.006], neck: [0, 1.5, -.016], head: [0, 1.585, -.004], tipH: [0, 1.76, 0],
  clavL: [.03, 1.455, -.01], armL: arm, foreL: fo, handL: ha, thighL: [.092, .965, 0], shinL: [.1, .525, .012], footL: [.1, .085, -.012], toeL: [.1, .03, .115], tipL: [.1, .03, .17],
};
// Ngón tay: suy ra từ bàn tay chữ T xoay 45°
const F = [[[.026, -.008, .030], [.70, -.20, .68], [.034, .029, .023]], [[.090, .001, .0275], [1, 0, .06], [.034, .023, .019]], [[.093, .002, .0085], [1, 0, .01], [.038, .026, .020]], [[.090, .001, -.0105], [1, 0, -.04], [.035, .024, .019]], [[.083, -.001, -.0275], [1, 0, -.09], [.027, .019, .016]]];
F.forEach(([o, d, l], f) => { const n = Math.hypot(...d); let s = 0; for (let k = 0; k < 3; k++) { const x = o[0] + d[0] / n * s, y = o[1] + d[1] / n * s, z = o[2] + d[2] / n * s; J[`f${f}${k}L`] = [x * g + y * g + ha[0], -x * g + y * g + ha[1], z + ha[2]]; s += l[k]; } });
export const MIR = n => n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n;
for (const k of Object.keys(J)) if (k.endsWith('L')) J[MIR(k)] = [-J[k][0], J[k][1], J[k][2]];
export const PARENT = n => { const s = n.slice(-1), b = n.slice(0, -1); if (n === 'hips') return null; if (n === 'spine') return 'hips'; if (n === 'chest') return 'spine'; if (n === 'neck') return 'chest'; if (n === 'head') return 'neck'; return ({ clav: 'chest', arm: 'clav' + s, fore: 'arm' + s, hand: 'fore' + s, thigh: 'hips', shin: 'thigh' + s, foot: 'shin' + s, toe: 'foot' + s })[b] || (b[0] === 'f' && b.length === 3 ? (b[2] === '0' ? 'hand' + s : `f${b[1]}${b[2] - 1}${s}`) : null); };
