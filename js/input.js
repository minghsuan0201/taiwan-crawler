/* 操控輸入：鍵盤、手把、觸控 → 同一組數值。動作（一次性）經由 on(name) 送出 */
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const KEYS = [
  ['W / ↑', '油門'], ['S / ↓', '煞車，停住後倒車'], ['A D / ← →', '方向盤'], ['Shift', '按住＝輕踩（慢慢磨）'], ['空白鍵', '手煞車'], ['X', '蠕行定速（W S 調速度）'],
  ['T', '切換 2H／4H／4L'], ['1 / 2', '前／後差速鎖'], ['3', '分離前防傾桿'], ['4', '循跡輔助'], ['- / =', '放胎壓／打胎壓'], ['N', '切換自排／手排'], ['Q / E', '降檔／升檔（手排時）'], ['Z / C', '後輪轉向（管架車）'],
  ['F', '絞盤：點你要拉的地方（樹、石頭、地面、朋友的車）。再按一次自動選，掛著時按是收起'], ['G / H', '收線／放線'], ['R', '回正車輛'], ['K', '找附近的石頭爬'], ['J', '帶路：地上出現箭頭，再按一次關掉'], ['I', '開關畫面上的操作手冊'], ['V', '切換視角'], ['滑鼠拖曳／滾輪', '環視／遠近'], ['L', '車燈：關／近燈／遠燈'], ['， / 。', '左／右方向燈（平常會自動跟著方向盤亮）'], ['O', '雙閃'], ['B', '喇叭'], ['[ / ]', '音量小聲／大聲'], ['U', '靜音開關'], ['M', '地形圖'], ['P', '拍照模式'], ['Esc', '暫停'],
];
const ACT = { KeyT: 'range', Digit1: 'front', Digit2: 'rear', Digit3: 'sway', Digit4: 'esc', Minus: 'psi-', Equal: 'psi+', KeyQ: 'down', KeyE: 'up', KeyF: 'winch', KeyR: 'recover', KeyV: 'view', KeyL: 'light', KeyM: 'map', KeyP: 'photo', Escape: 'pause', KeyX: 'creep', KeyN: 'gearbox', KeyK: 'rocks', KeyJ: 'lead', KeyI: 'guide', BracketLeft: 'vol-', BracketRight: 'vol+', KeyU: 'mute', Comma: 'left', Period: 'right', KeyO: 'hazard' };
/** 可以自訂的按鍵：[預設鍵, 名稱] */
export const BIND = [['KeyW', '油門'], ['KeyS', '煞車'], ['KeyA', '左轉'], ['KeyD', '右轉'], ['Space', '手煞車'], ['ShiftLeft', '輕踩'], ['KeyE', '升檔'], ['KeyQ', '降檔'], ['KeyN', '自排／手排'], ['KeyT', '四驅'], ['Digit1', '前鎖'], ['Digit2', '後鎖'], ['KeyX', '定速'], ['KeyF', '絞盤'], ['KeyG', '收線'], ['KeyR', '回正'], ['KeyV', '視角'], ['KeyL', '車燈'], ['Comma', '左方向燈'], ['Period', '右方向燈'], ['KeyO', '雙閃'], ['KeyB', '喇叭'], ['KeyM', '地形圖'], ['KeyK', '找石頭'], ['KeyJ', '帶路'], ['KeyI', '操作手冊'], ['BracketLeft', '小聲'], ['BracketRight', '大聲'], ['KeyU', '靜音']];
export const keyName = c => ({ Space: '空白鍵', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', Enter: 'Enter', Tab: 'Tab', Backspace: '←刪除', Comma: '，', Period: '。', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' }[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', '數字鍵 '));
//  手把：0A 1B 2X 3Y 4LB 5RB 8選單 9開始 10左搖桿 11右搖桿 12上 13下 14左 15右
const PAD = { 1: 'recover', 2: 'winch', 3: 'view', 8: 'map', 9: 'pause', 10: 'light', 11: 'creep', 12: 'range', 13: 'sway', 14: 'front', 15: 'rear' };
/* 按住 LB 再按：十字鍵上下＝打氣放氣、左右＝方向燈、A 喇叭、B 雙閃、X 找石頭（絞盤選點時是取消）、Y 帶路、選單鍵＝自排手排、開始鍵＝操作手冊；右搖桿左右＝後輪轉向、上下＝鏡頭遠近 */
const COMBO = { 0: 'horn', 1: 'hazard', 2: 'rocks', 3: 'lead', 8: 'gearbox', 9: 'guide', 12: 'psi+', 13: 'psi-', 14: 'left', 15: 'right' };
export class Input {
  constructor(el, on) {
    this.k = {}; this.on = on; this.active = false; this.v = { steer: 0, thr: 0, brk: 0, hand: 0, rsteer: 0, winch: 0, horn: 0, rev: 0 }; this.t = { on: false, steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, rsteer: 0, horn: 0, rev: false }; this.look = { x: 0, y: 0, z: 0, idle: 9 }; this.sens = 1; this.kind = 'key'; this.pp = []; this.hold = []; this.auto = true; /* 自排：手把 LB RB 直接放氣、打氣 */ this.map = {}; this.tv = null;
    addEventListener('keydown', e => { if (!this.active || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'checkbox') return; const c = this.map[e.code] || e.code; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); this.kind = 'key'; if (!this.k[c] && ACT[c]) on(ACT[c]); this.k[c] = 1; });
    addEventListener('keyup', e => { this.k[this.map[e.code] || e.code] = 0; }); addEventListener('blur', () => { this.k = {}; this.t.thr = this.t.brk = 0; });
    let d = new Map(), pin = 0, tp = null; el.addEventListener('pointerdown', e => { if (!this.active) return; d.set(e.pointerId, [e.clientX, e.clientY]); tp = d.size === 1 ? [e.clientX, e.clientY, performance.now()] : null; try { el.setPointerCapture(e.pointerId); } catch { } });
    el.addEventListener('pointermove', e => { const p = d.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (d.size === 2) { const [a, b] = [...d.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) this.look.z += (pin - q) * .01; pin = q; return; } pin = 0; this.look.x += dx * .005; this.look.y += dy * .004; this.look.idle = 0; });
    const up = e => { d.delete(e.pointerId); pin = 0; }; el.addEventListener('pointerup', e => { up(e); if (tp && this.active && performance.now() - tp[2] < 600 && Math.hypot(e.clientX - tp[0], e.clientY - tp[1]) < 12) this.tap?.(e.clientX, e.clientY); tp = null; }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && this.active) this.hover?.(e.clientX, e.clientY, e.target !== el); }); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { if (!this.active) return; e.preventDefault(); this.look.z += Math.sign(e.deltaY) * .5; }, { passive: false });
  }
  clear() { this.k = {}; Object.assign(this.v, { steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, rsteer: 0, horn: 0 }); Object.assign(this.t, { steer: 0, thr: 0, brk: 0, hand: 0, winch: 0, horn: 0 }); if (this.t.dig != null) this.t.dig = 0; }
  /** 傾斜轉向：回傳是否真的讀得到感測器（iPhone 要先問過使用者，必須由點擊觸發） */
  async tilt(on) {
    if (this._do) removeEventListener('deviceorientation', this._do); this.tv = null; if (!on) return true;
    try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() === 'denied') return false; } catch { return false; }
    this._do ||= e => { if (e.beta == null || e.gamma == null) return; const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r, a = (screen.orientation?.angle ?? window.orientation ?? 0) * r, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), s = -(x * Math.cos(a) - y * Math.sin(a)); // 重力在螢幕左右方向的分量
      this.ta = Math.asin(cl(s, -1, 1)); const q = this.ta - (this.t0 || 0), d = Math.sign(q) * Math.max(0, Math.abs(q) - .035); this.tv = cl(d / .44, -1, 1); };
    addEventListener('deviceorientation', this._do); for (let i = 0; i < 15 && this.tv == null; i++) await new Promise(r => setTimeout(r, 100)); return this.tv != null; }
  /** 目前用的手把：只認標準排列；接兩支以上時用最後按過的那支 */
  gp() { let g = null, n = null; try { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.mapping === 'standard') { if (p.index === this.gi) g = p; else if (!n || p.buttons.some(q => q.pressed)) n = p; } } catch { } if (n && (!g || n.buttons.some(q => q.pressed) && !g.buttons.some(q => q.pressed))) { g = n; this.gi = n.index; } return g; }
  /** 進遊戲時：還按著的鍵不算剛按下。hold 是選單用掉的鍵，放開之前不當成油門或手煞車 */
  arm() { const g = this.gp(); this.pp = g ? g.buttons.map(q => q.pressed) : []; this.lb = this.hn = 0; }
  /** 手把：按住 LB 再按別的鍵是另一組功能（COMBO），所以單按 LB 等放開才算，按太久或用過組合鍵就不算。單按：自排是 LB 放胎壓、RB 打胎壓，手排是降檔、升檔。絞盤掛著時 LB 放線、RB 收線，組合鍵先停用 */
  pad() {
    const g = this.gp(), H = this.hold, P = this.pp, w = this.winched, now = performance.now(); if (!g) return null; const b = i => H[i] ? 0 : g.buttons[i]?.value || 0, L = g.buttons[4]?.pressed && !H[4] && !w; if (L && !P[4]) { this.lb = 1; this.lbT = now; }
    g.buttons.forEach((q, i) => { if (H[i] && !q.pressed) H[i] = 0; if (q.pressed && !P[i]) { this.kind = 'pad'; const c = L && this.lb && COMBO[i]; if (c) { this.lb = 2; if (c === 'horn') this.hn = 1; else this.on(c); this.rpT = now + 420; } else if (PAD[i]) this.on(PAD[i]); else if (i === 5 && !w) { this.on(this.auto ? 'psi+' : 'up'); if (this.auto && this.lb) this.lb = 2; } } P[i] = q.pressed; });
    if (!g.buttons[4]?.pressed && this.lb) { if (this.lb === 1 && now - this.lbT < 600 && !w) this.on(this.auto ? 'psi-' : 'down'); this.lb = 0; } if (!g.buttons[0]?.pressed) this.hn = 0; if (this.lb === 2 && L && now > this.rpT) for (const i of [12, 13]) if (g.buttons[i]?.pressed) { this.rpT = now + 160; this.on(COMBO[i]); } // 胎壓可以按住連續調
    const dz = v => Math.abs(v) < .12 ? 0 : (v - Math.sign(v) * .12) / .88, s = dz(g.axes[0]), lx = dz(g.axes[2] || 0), ly = dz(g.axes[3] || 0), k = this.kind === 'pad' ? 0 : .25; /* 正在用鍵盤或觸控時，搖桿要推得夠多才換過來，稍微飄移不算 */ if (Math.abs(s) > k || b(6) > .05 + k || b(7) > .05 + k) this.kind = 'pad';
    let rs = 0; if (this.active && (lx || ly)) { if (L && this.lb) { this.lb = 2; rs = lx; this.look.z += ly * .05; } else { this.look.x += lx * .04; this.look.y += ly * .025; } this.look.idle = 0; }
    return { steer: Math.sign(s) * Math.abs(s) ** 1.6, thr: b(7) ** 1.4, brk: b(6) ** 1.3, hand: this.hn ? 0 : b(0), horn: this.hn ? 1 : 0, rs, wIn: w ? b(5) : 0, wOut: w ? b(4) : 0, g };
  }
  /** 手機震動（Android）；手把走 rumble */
  buzz(k) { this.rumble(.25 + k * .6, 110); if (this.kind !== 'touch') return; const n = performance.now(); if (n - (this.bz || 0) < 140) return; this.bz = n; try { navigator.vibrate?.(Math.round(8 + 30 * Math.min(1, k))); } catch { } }
  rumble(a, ms = 90) { if (this.kind !== 'pad') return; try { this.g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, a * .6) })?.catch?.(() => { }); } catch { } }
  /** 每影格：回傳平滑後的 v（brk 仍是「煞車／倒車」合併，由 drive 判斷） */
  read(dt, speed) {
    const k = this.k, v = this.v, t = this.t, p = this.pad(); this.g = p?.g; const on = (a, b) => (k[a] || k[b]) ? 1 : 0, soft = k.ShiftLeft || k.ShiftRight, cap = soft ? .32 : 1;
    const kt = on('KeyW', 'ArrowUp') * cap, kb = on('KeyS', 'ArrowDown') * (soft ? .4 : 1), ks = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), ramp = (a, b, u, d) => a + cl(b - a, -d * dt, u * dt);
    if (this.kind === 'pad' && p) { v.steer = ramp(v.steer, p.steer * this.sens, 6, 6); v.thr = p.thr; v.brk = p.brk; } else if (t.on && this.kind === 'touch') { if (t.dig != null) { const r = t.dig ? (t.dig * v.steer < 0 ? 5 : 2.2 * this.sens * cl(1.25 - Math.abs(speed) / 26, .45, 1)) : 4; v.steer = ramp(v.steer, t.dig, r, r); } else v.steer = ramp(v.steer, t.steer * this.sens, 7, 7); v.thr = ramp(v.thr, t.thr, 3, 8); v.brk = ramp(v.brk, t.brk, 5, 9); }
    else { const fast = cl(1.25 - Math.abs(speed) / 26, .45, 1); v.steer = ramp(v.steer, ks * cl(this.sens, .4, 1.4), ks ? 2.1 * fast * this.sens : 3.6, ks ? 2.1 * fast * this.sens : 3.6); v.thr = ramp(v.thr, kt, kt > v.thr ? 1.15 : 4, 5); v.brk = ramp(v.brk, kb, 2.6, 7); }
    v.steer = cl(v.steer, -1, 1); v.hand = Math.max(k.Space || 0, p?.hand || 0, t.hand); v.rsteer = cl((k.KeyC || 0) - (k.KeyZ || 0) + t.rsteer + (p?.rs || 0), -1, 1); v.winch = cl((k.KeyG || 0) - (k.KeyH || 0) + (p ? p.wIn - p.wOut : 0) + t.winch, -1, 1); v.horn = k.KeyB || t.horn || p?.horn ? 1 : 0; v.rev = t.rev; this.look.idle += dt; return v;
  }
}
