/* 選單音樂：16 小節的木吉他小曲，程式即時合成成一段可循環的聲音，不用下載任何檔案 */
const BPM = 92, BARS = 16, SR = 22050, hz = m => 440 * 2 ** ((m - 69) / 12);
/* 每小節和弦：低音、分解和弦用的四個音 */
const C = { C: [48, 55, 60, 64, 67], G: [43, 55, 59, 62, 67], Am: [45, 57, 60, 64, 69], F: [41, 57, 60, 65, 69], Em: [40, 55, 59, 64, 67], Dm: [50, 57, 62, 65, 69] }, SEQ = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'F', 'G', 'G'], PICK = [1, 3, 2, 4, 1, 3, 4, 2];
/* 旋律：每小節八格，0＝不彈 */
const MEL = [
  [76, 0, 79, 0, 81, 0, 79, 76], [74, 0, 0, 76, 74, 0, 71, 0], [72, 0, 76, 0, 81, 0, 79, 0], [77, 0, 76, 0, 72, 0, 0, 0],
  [76, 0, 79, 0, 84, 0, 81, 79], [79, 0, 0, 76, 74, 0, 0, 0], [72, 0, 74, 0, 77, 0, 76, 72], [74, 0, 0, 0, 0, 0, 0, 0],
  [81, 0, 0, 79, 76, 0, 72, 0], [79, 0, 0, 76, 71, 0, 0, 0], [77, 0, 76, 0, 72, 0, 69, 0], [72, 0, 0, 76, 79, 0, 0, 0],
  [77, 0, 74, 0, 81, 0, 77, 0], [81, 0, 79, 0, 77, 0, 72, 0], [74, 0, 79, 0, 83, 0, 79, 0], [74, 0, 0, 0, 71, 0, 74, 0]];
let R = 12345; const rnd = () => (R = (R * 16807) % 2147483647) / 1073741823.5 - 1;
/** 撥弦（Karplus–Strong）：寫進環狀緩衝，尾音會接回開頭 */
function pluck(o, at, f, len, amp, soft) {
  const L = o.length, P = SR / f, n = Math.floor(P + .5), fr = P + .5 - n, d = new Float32Array(n), N = Math.floor(len * SR), g = Math.pow(.001, 1 / (f * len * 1.5)); let lp = 0, dc = 0, y1 = 0, x1 = 0; for (let i = 0; i < n; i++) { lp += (rnd() - lp) * soft; d[i] = lp; dc += lp; } dc /= n; for (let i = 0; i < n; i++) d[i] -= dc;
  const ap = (1 - fr) / (1 + fr); let k = 0; for (let i = 0; i < N; i++) { const a = d[k], b = d[(k + 1) % n], x = (a + b) * .5 * g, y = ap * x + x1 - ap * y1; x1 = x; y1 = y; d[k] = y; k = (k + 1) % n; const e = Math.min(1, i / 40, (N - i) / 900); o[(at + i) % L] += a * amp * e; }
}
export async function render() {
  const s8 = 60 / BPM / 2, L = Math.round(BARS * 8 * s8 * SR), l = new Float32Array(L), r = new Float32Array(L), G = new Float32Array(L), M = new Float32Array(L), at = q => Math.floor(q * s8 * SR) % L; R = 12345;
  for (let b = 0; b < BARS; b++) {
    const c = C[SEQ[b]]; for (let k = 0; k < 8; k++) { const h = (k & 1 ? .012 : 0) * SR | 0; pluck(G, at(b * 8 + k) + h, hz(c[PICK[k]]), 1.5, k === 0 ? .42 : .30, .32); const m = MEL[b][k]; if (m) pluck(M, at(b * 8 + k) + h, hz(m), 1.7, .50, .44); }
    for (const [k, v] of [[0, .30], [4, .20]]) { const p = at(b * 8 + k), f = hz(c[0]), N = SR * .9; for (let i = 0; i < N; i++) { const t = i / SR, e = Math.min(1, i / 180) * Math.exp(-t * 3.2) * Math.min(1, (N - i) / 600), w = 6.28318 * f * t; const q = (p + i) % L, y = (Math.sin(w) + .35 * Math.sin(2 * w)) * e * v; l[q] += y; r[q] += y; } }
    for (let k = 0; k < 8; k++) { const p = at(b * 8 + k), N = SR * .06, v = k % 4 === 2 ? .045 : .018; let z = 0; for (let i = 0; i < N; i++) { const n = rnd(), y = (n - z) * v * Math.min(1, i / 60) * Math.exp(-i / SR * 60); z = n; const q = (p + i) % L; l[q] += y * .8; r[q] += y; } }
    if (b % 4 === 3) await new Promise(q => setTimeout(q));
  }
  /* 左右擺開，加一點回音 */ const D = Math.floor(s8 * 1.5 * SR), D2 = Math.floor(s8 * 3 * SR); let pk = 0; for (let i = 0; i < L; i++) { const e1 = M[(i - D + L) % L] * .22 + G[(i - D + L) % L] * .08, e2 = M[(i - D2 + L) % L] * .12; l[i] += G[i] * .75 + M[i] * .55 + e1 + e2 * .4; r[i] += G[(i - 190 + L) % L] * .50 + M[i] * .75 + e1 * .5 + e2; pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); }
  for (let i = 0; i < L; i++) { l[i] *= .8 / pk; r[i] *= .8 / pk; } return { l, r, L, sr: SR };
}
export class Music {
  constructor(au) { this.au = au; au.music = () => !!(this.s || this.busy); this.on = true; this.want = false; }
  /** want：現在該不該放（選單、載入中）；on：玩家有沒有開 */
  async set(want = this.want) {
    this.want = want; const go = want && this.on && !document.hidden, c = this.au.c; if (!c) return; if (!go) { if (this.s) { const s = this.s, g = this.g, t = c.currentTime; this.s = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .35); s.stop(t + 2.2); this.au.quiet(); } return; } if (this.s || this.busy) return;
    if (!this.buf) { this.busy = true; try { const d = await render(), b = c.createBuffer(2, d.L, d.sr); b.copyToChannel(d.l, 0); b.copyToChannel(d.r, 1); this.buf = b; } finally { this.busy = false; } return this.set(); }
    if (c.state === 'suspended') this.au.ctx(); /* 暫停久了聲音整個停下來過，叫醒它 */ const s = this.s = c.createBufferSource(), g = this.g = c.createGain(); s.buffer = this.buf; s.loop = true; g.gain.setValueAtTime(0, c.currentTime); g.gain.setTargetAtTime(.42, c.currentTime, .5); s.connect(g).connect(this.au.mus); s.start();
  }
}
