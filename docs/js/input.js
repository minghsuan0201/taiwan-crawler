/* 操控輸入：鍵盤、手把、觸控 → 同一組數值。動作（一次性）經由 on(name) 送出 */
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const KEYS = [
  ['W / ↑', '油門'], ['S / ↓', '煞車，停住後倒車'], ['A D / ← →', '方向盤'], ['Shift', '按住＝輕踩（慢慢磨）'], ['空白鍵', '手煞車'], ['X', '蠕行定速（W S 調速度）'],
  ['T', '切換 2H／4H／4L'], ['1 / 2', '前／後差速鎖'], ['3', '分離前防傾桿'], ['4', '循跡輔助'], ['- / =', '放胎壓／打胎壓'], ['N', '切換自排／手排'], ['Q / E', '降檔／升檔（手排時）'], ['Z / C', '後輪轉向（管架車）'],
  ['F', '掛上／收起絞盤'], ['G / H', '收線／放線'], ['R', '回正車輛'], ['K', '找附近的石頭爬'], ['J', '帶路：地上出現箭頭，再按一次關掉'], ['I', '開關畫面上的操作手冊'], ['V', '切換視角'], ['滑鼠拖曳／滾輪', '環視／遠近'], ['L', '車燈：關／近燈／遠燈'], ['， / 。', '左／右方向燈，轉完彎自動關'], ['O', '雙閃'], ['B', '喇叭'], ['[ / ]', '音量小聲／大聲'], ['U', '靜音開關'], ['M', '地形圖'], ['P', '拍照模式'], ['Esc', '暫停'],
];
const ACT = { KeyT: 'range', Digit1: 'front', Digit2: 'rear', Digit3: 'sway', Digit4: 'esc', Minus: 'psi-', Equal: 'psi+', KeyQ: 'down', KeyE: 'up', KeyF: 'winch', KeyR: 'recover', KeyV: 'view', KeyL: 'light', KeyM: 'map', KeyP: 'photo', Escape: 'pause', KeyX: 'creep', KeyN: 'gearbox', KeyK: 'rocks', KeyJ: 'lead', KeyI: 'guide', BracketLeft: 'vol-', BracketRight: 'vol+', KeyU: 'mute', Comma: 'left', Period: 'right', KeyO: 'hazard' };
/** 可以自訂的按鍵：[預設鍵, 名稱] */
export const BIND = [['KeyW', '油門'], ['KeyS', '煞車'], ['KeyA', '左轉'], ['KeyD', '右轉'], ['Space', '手煞車'], ['ShiftLeft', '輕踩'], ['KeyE', '升檔'], ['KeyQ', '降檔'], ['KeyN', '自排／手排'], ['KeyT', '四驅'], ['Digit1', '前鎖'], ['Digit2', '後鎖'], ['KeyX', '定速'], ['KeyF', '絞盤'], ['KeyG', '收線'], ['KeyR', '回正'], ['KeyV', '視角'], ['KeyL', '車燈'], ['Comma', '左方向燈'], ['Period', '右方向燈'], ['KeyO', '雙閃'], ['KeyB', '喇叭'], ['KeyM', '地形圖'], ['KeyK', '找石頭'], ['KeyJ', '帶路'], ['KeyI', '操作手冊'], ['BracketLeft', '小聲'], ['BracketRight', '大聲'], ['KeyU', '靜音']];
export const keyName = c => ({ Space: '空白鍵', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', Enter: 'Enter', Tab: 'Tab', Backspace: '←刪除', Comma: '，', Period: '。', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' }[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', '數字鍵 '));
//  手把：0A 1B 2X 3Y 4LB 5RB 8選單 9開始 10左搖桿 11右搖桿 12上 13下 14左 15右
const PAD = { 1: 'recover', 2: 'winch', 3: 'view', 8: 'map', 9: 'pause', 10: 'light', 11: 'creep', 12: 'range', 13: 'sway', 14: 'front', 15: 'rear' };
export class Input {
  constructor(el, on) {
    this.k = {}; this.on = on; this.active = false; this.v = { steer: 0, thr: 0, brk: 0, hand: 0, rsteer: 0, winch: 0, horn: 0, rev: 0 }; this.t = { on: false, steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, rsteer: 0, horn: 0, rev: false }; this.look = { x: 0, y: 0, z: 0, idle: 9 }; this.sens = 1; this.kind = 'key'; this.pp = []; this.map = {}; this.tv = null;
    addEventListener('keydown', e => { if (!this.active || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return; const c = this.map[e.code] || e.code; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); this.kind = 'key'; if (!this.k[c] && ACT[c]) on(ACT[c]); this.k[c] = 1; });
    addEventListener('keyup', e => { this.k[this.map[e.code] || e.code] = 0; }); addEventListener('blur', () => { this.k = {}; this.t.thr = this.t.brk = 0; });
    let d = new Map(), pin = 0; el.addEventListener('pointerdown', e => { if (!this.active) return; d.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointermove', e => { const p = d.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (d.size === 2) { const [a, b] = [...d.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) this.look.z += (pin - q) * .01; pin = q; return; } pin = 0; this.look.x += dx * .005; this.look.y += dy * .004; this.look.idle = 0; });
    const up = e => { d.delete(e.pointerId); pin = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { if (!this.active) return; e.preventDefault(); this.look.z += Math.sign(e.deltaY) * .5; }, { passive: false });
  }
  clear() { this.k = {}; Object.assign(this.v, { steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, rsteer: 0, horn: 0 }); Object.assign(this.t, { steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, horn: 0 }); if (this.t.dig != null) this.t.dig = 0; }
  /** 傾斜轉向：回傳是否真的讀得到感測器（iPhone 要先問過使用者，必須由點擊觸發） */
  async tilt(on) {
    if (this._do) removeEventListener('deviceorientation', this._do); this.tv = null; if (!on) return true;
    try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() === 'denied') return false; } catch { return false; }
    this._do ||= e => { if (e.beta == null || e.gamma == null) return; const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r, a = (screen.orientation?.angle ?? window.orientation ?? 0) * r, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), s = -(x * Math.cos(a) - y * Math.sin(a)); // 重力在螢幕左右方向的分量
      this.ta = Math.asin(cl(s, -1, 1)); const q = this.ta - (this.t0 || 0), d = Math.sign(q) * Math.max(0, Math.abs(q) - .035); this.tv = cl(d / .44, -1, 1); };
    addEventListener('deviceorientation', this._do); for (let i = 0; i < 15 && this.tv == null; i++) await new Promise(r => setTimeout(r, 100)); return this.tv != null; }
  pad() { let g = null; try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.mapping === 'standard') { g = p; break; } } catch { } if (!g) return null; const b = i => g.buttons[i]?.value || 0; g.buttons.forEach((q, i) => { if (q.pressed && !this.pp[i]) { this.kind = 'pad'; if (PAD[i]) this.on(PAD[i]); else if (i === 4) this.on('down'); else if (i === 5) this.on('up'); } this.pp[i] = q.pressed; }); const dz = v => Math.abs(v) < .12 ? 0 : (v - Math.sign(v) * .12) / .88; const s = dz(g.axes[0]), lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0); if (s || b(6) > .05 || b(7) > .05) this.kind = 'pad'; if (this.active && (lx || ly)) { this.look.x += lx * .04; this.look.y += ly * .025; this.look.idle = 0; } return { steer: Math.sign(s) * Math.abs(s) ** 1.6, thr: b(7) ** 1.4, brk: b(6) ** 1.3, hand: b(0), wIn: this.winched ? b(5) : 0, wOut: this.winched ? b(4) : 0, g }; }
  /** 手機震動（Android）；手把走 rumble */
  buzz(k) { this.rumble(.25 + k * .6, 110); if (this.kind !== 'touch') return; const n = performance.now(); if (n - (this.bz || 0) < 140) return; this.bz = n; try { navigator.vibrate?.(Math.round(8 + 30 * Math.min(1, k))); } catch { } }
  rumble(a, ms = 90) { if (this.kind !== 'pad') return; try { this.g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, a * .6) })?.catch?.(() => { }); } catch { } }
  /** 每影格：回傳平滑後的 v（brk 仍是「煞車／倒車」合併，由 drive 判斷） */
  read(dt, speed) {
    const k = this.k, v = this.v, t = this.t, p = this.pad(); this.g = p?.g; const on = (a, b) => (k[a] || k[b]) ? 1 : 0, soft = k.ShiftLeft || k.ShiftRight, cap = soft ? .32 : 1;
    const kt = on('KeyW', 'ArrowUp') * cap, kb = on('KeyS', 'ArrowDown') * (soft ? .4 : 1), ks = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), ramp = (a, b, u, d) => a + cl(b - a, -d * dt, u * dt);
    if (this.kind === 'pad' && p) { v.steer = ramp(v.steer, p.steer * this.sens, 6, 6); v.thr = p.thr; v.brk = p.brk; } else if (t.on && this.kind === 'touch') { if (t.dig != null) { const r = t.dig ? (t.dig * v.steer < 0 ? 5 : 2.2 * this.sens * cl(1.25 - Math.abs(speed) / 26, .45, 1)) : 4; v.steer = ramp(v.steer, t.dig, r, r); } else v.steer = ramp(v.steer, t.steer * this.sens, 7, 7); v.thr = ramp(v.thr, t.thr, 3, 8); v.brk = ramp(v.brk, t.brk, 5, 9); }
    else { const fast = cl(1.25 - Math.abs(speed) / 26, .45, 1); v.steer = ramp(v.steer, ks * cl(this.sens, .4, 1.4), ks ? 2.1 * fast * this.sens : 3.6, ks ? 2.1 * fast * this.sens : 3.6); v.thr = ramp(v.thr, kt, kt > v.thr ? 1.15 : 4, 5); v.brk = ramp(v.brk, kb, 2.6, 7); }
    v.steer = cl(v.steer, -1, 1); v.hand = Math.max(k.Space || 0, p?.hand || 0, t.hand); v.rsteer = cl((k.KeyC || 0) - (k.KeyZ || 0) + t.rsteer, -1, 1); v.winch = cl((k.KeyG || 0) - (k.KeyH || 0) + (p ? p.wIn - p.wOut : 0) + t.winch, -1, 1); v.horn = k.KeyB || t.horn ? 1 : 0; v.rev = t.rev; this.look.idle += dt; return v;
  }
}
