// Điều khiển: bàn phím (đổi được), chuột, tay cầm, cảm ứng
import { clamp } from './util.js';

// Mũi tên di chuyển, W S A D R F E là bảy pháp thuật, Space nhảy
export const DEFAULTS = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space',
  s0: 'KeyW', s1: 'KeyS', s2: 'KeyA', s3: 'KeyD', s4: 'KeyR', s5: 'KeyF', s6: 'KeyE', ult: 'KeyQ',
  light: 'KeyZ', heavy: 'KeyX', guard: 'KeyC', dodge: 'ShiftLeft',
};
export const NAMES = { up: 'Tiến', down: 'Lùi', left: 'Sang trái', right: 'Sang phải', jump: 'Nhảy', light: 'Đánh thường', heavy: 'Đòn nặng', guard: 'Đỡ', dodge: 'Né', s0: 'Chiêu 1', s1: 'Chiêu 2', s2: 'Chiêu 3', s3: 'Chiêu 4', s4: 'Chiêu 5', s5: 'Chiêu 6', s6: 'Chiêu 7', ult: 'Tuyệt kỹ' };
const ALSO = { KeyJ: 'light', KeyK: 'heavy', KeyL: 'guard', ShiftRight: 'dodge' }; // phím phụ, dùng khi chưa bị gán việc khác
const MOVE = ['up', 'down', 'left', 'right'];

export function label(code) {
  if (!code) return '–'; const m = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift phải', Enter: 'Enter', Tab: 'Tab', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backslash: '\\', Backquote: '`', CapsLock: 'Caps' };
  return Object.hasOwn(m, code) ? m[code] : String(code).replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/[^A-Za-z0-9 ]/g, ''); // tên phím được chèn thẳng vào trang nên chỉ giữ chữ và số
}
// Bộ gõ Telex có thể nuốt phím rồi trả về chữ có dấu: suy ngược lại phím đã bấm
const TONE = { '\u0301': 'KeyS', '\u0300': 'KeyF', '\u0309': 'KeyR', '\u0303': 'KeyX', '\u0323': 'KeyJ', '\u031b': 'KeyW', '\u0306': 'KeyW' };
export function codeOf(e) {
  const k = e.key; if (k && k.length <= 2 && k.charCodeAt(0) > 127) { if (k === 'đ' || k === 'Đ') return 'KeyD'; const d = k.normalize('NFD').toLowerCase(); for (let i = d.length - 1; i > 0; i--) if (TONE[d[i]]) return TONE[d[i]]; if (d.includes('\u0302')) return 'Key' + d[0].toUpperCase(); }
  return e.code;
}

export class Input {
  constructor(el, map) {
    this.k = new Set(); this.q = []; this.hold = new Set(); this.st = { x: 0, y: 0 }; this.on = false; this.pad = {}; this.tap = {}; this.el = el; this.bind(map);
    addEventListener('keydown', e => {
      if (this.capture) { e.preventDefault(); e.stopPropagation(); const c = codeOf(e); const f = this.capture; this.capture = null; f(c === 'Escape' ? null : c); return; }
      if (e.target.closest?.('input,select,textarea')) return; if (e.code === 'Escape') { this.esc?.(); return; } if (!this.on || e.metaKey || e.ctrlKey || e.altKey) return;
      const c = codeOf(e), a = this.by[c]; if (a || c === 'Tab' || c.startsWith('Arrow') || c === 'Space') e.preventDefault(); if (e.repeat || !a) return; this.k.add(a);
      if (MOVE.includes(a)) { const t = performance.now(); if (t - (this.tap[a] || 0) < 250) { this.down('dodge'); this.tap[a] = 0; } else this.tap[a] = t; } else this.down(a); // nhấp đúp mũi tên để lướt
    });
    addEventListener('keyup', e => { const a = this.by[codeOf(e)] || this.by[e.code]; if (!a) return; this.k.delete(a); if (a === 'guard') this.hold.delete('guard'); }); addEventListener('blur', () => { this.k.clear(); this.hold.clear(); });
    el.addEventListener('mousedown', e => { if (!this.on) return; e.preventDefault(); window.focus(); if (e.button === 0) this.down('light'); else if (e.button === 2) this.down('heavy'); else if (e.button === 1) this.down('guard'); }); addEventListener('mouseup', e => { if (e.button === 1) this.hold.delete('guard'); }); el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bind(map) { this.map = { ...DEFAULTS, ...(map || {}) }; this.by = {}; for (const a in this.map) if (this.map[a]) this.by[this.map[a]] = a; for (const c in ALSO) if (!this.by[c]) this.by[c] = ALSO[c]; }
  // Gán phím mới; nếu phím đang dùng cho việc khác thì đổi chỗ hai bên
  assign(a, c) { const o = Object.keys(this.map).find(x => this.map[x] === c); if (o && o !== a) this.map[o] = this.map[a]; this.map[a] = c; this.bind(this.map); }
  down(a) { if (a === 'guard') this.hold.add('guard'); this.q.push(a); if (this.q.length > 4) this.q.shift(); }
  clear() { this.q = []; this.k.clear(); this.hold.clear(); this.st.x = this.st.y = 0; }
  poll() { if (this.noPad) return; let g; try { g = [...(navigator.getGamepads?.() || [])].find(Boolean); } catch { this.noPad = true; this.gx = this.gy = 0; return; } if (!g) { this.gx = this.gy = 0; return; } const M = { 2: 'light', 3: 'heavy', 0: 'jump', 1: 'dodge', 4: 'guard', 12: 's0', 15: 's1', 13: 's2', 14: 's3', 6: 's4', 7: 's5', 10: 's6', 5: 'ult' }; for (const i in M) { const p = g.buttons[i]?.pressed; if (p && !this.pad[i] && this.on) this.down(M[i]); if (!p && this.pad[i] && M[i] === 'guard') this.hold.delete('guard'); this.pad[i] = p; } if (g.buttons[9]?.pressed && !this.pad.s) this.esc?.(); this.pad.s = g.buttons[9]?.pressed; const dz = v => Math.abs(v) < .18 ? 0 : v; this.gx = dz(g.axes[0] || 0); this.gy = -dz(g.axes[1] || 0); if (this.cam && Math.abs(g.axes[2] || 0) > .2) this.cam.ox = clamp(this.cam.ox - g.axes[2] * .03, -1.1, 1.1); }
  drive(f, G) { const k = this.k; let x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + this.st.x + (this.gx || 0), y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0) + this.st.y + (this.gy || 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const e = G.c3.matrixWorld.elements; let fx = -e[8], fz = -e[10]; const m = Math.hypot(fx, fz) || 1; fx /= m; fz /= m; f.cmd.x = fx * y - fz * x; f.cmd.z = fz * y + fx * x; f.cmd.guard = this.hold.has('guard'); for (const a of this.q) f.press(a); this.q = []; }
}
