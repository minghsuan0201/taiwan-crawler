/* 引擎聲：把真實錄音切成一次一次的點火，照轉速和汽缸順序重新排列。音色來自錄音，不會因為轉速變高就變尖 */
export const RPM = [800, 1350, 2200, 3500, 5400], SRC = { bronco: 'six', raptor: 'light', defender: 'six', patrol: 'truck', d90: 'diesel', gladiator: 'six', crawler: 'v8', willys: 'v8', h1: 'truck', delica: 'four', s3: 'four', tj: 'six', pajero: 'six', niva: 'four', hilux89: 'four', uaz469: 'four', uaz452: 'four', gaz69: 'four', bronco70: 'v8', bj40: 'diesel', wpickup: 'six', comanche: 'six', h2: 'v8', thar: 'light', k5: 'truck', ramch: 'v8', pinz: 'truck', haflinger: 'four', patriot: 'four', rrover: 'v8' };
const TAU = Math.PI * 2;
/** x 錄音、m 點火位置、e 汽缸設定、rpm；load 重油門。回傳 [Float32Array]，整數個循環，首尾相接 */
export function bank(x, m, e, rpm, load, sr) {
  const cyc = Math.max(6, Math.round(rpm / 120 * .95)), per = sr * 120 / rpm, L = Math.round(per * cyc), o = new Float32Array(L), n = e.a.length, P = (m[m.length - 1] - m[0]) / (m.length - 1), T = L / cyc / n; let s = 7 + n; const r = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1;
  /* 一次點火取多長：低轉要接得滿，高轉只留衝擊的前段，才不會糊成一片 */ const A = Math.min(P * .45, T * .8, sr * .010), B = Math.min(P * 1.05, Math.max(T * 1.35, sr * .0105)), N = m.length - 2; let g = 1;
  /* 所有點火的平均波形：節奏的骨幹；再疊上每一次的差異 */ const a0 = Math.ceil(A), M = new Float32Array(a0 + Math.ceil(B) + 1); for (let i = 1; i <= N; i++) for (let k = 0; k < M.length; k++) M[k] += (x[m[i] + k - a0] || 0) / N;
  for (let c = 0; c < cyc; c++) for (let i = 0; i < n; i++) {
    const at = (c + e.a[i] / 720) * L / cyc + r() * T * .012 * (1 + e.gr), w = (e.w?.[i] || 1) * (1 + r() * .05 * (1 + e.gr)), q = m[g]; g = g + 1 > N ? 1 : g + 1;
    for (let k = -Math.floor(A); k < B; k++) { const u = k < 0 ? .5 + .5 * Math.cos(Math.PI * k / A) : .5 + .5 * Math.cos(Math.PI * k / B), j = q + k; if (j >= 0 && j < x.length) o[((Math.round(at) + k) % L + L) % L] += (x[j] * .55 + M[k + a0] * 1.1) * u * w; } }
  if (load) { let q = 0; for (const v of o) q += v * v; const k = .9 / Math.sqrt(q / L + 1e-12); for (let i = 0; i < L; i++) o[i] = Math.tanh(o[i] * k + .18) - .18; }
  { /* 亮度：錄音遠近不同，補到差不多；油門越重、轉速越高越亮 */ const f = 1 - Math.exp(-TAU * 420 / sr), H = new Float32Array(L); let z = 0, z2 = 0, a = 0, b = 0, d = 0; for (let k = 0; k < L * 2; k++) { const i = k % L; z += (o[i] - z) * f; const h = o[i] - z; z2 += (h - z2) * (1 - Math.exp(-TAU * 5200 / sr)); if (k >= L) H[i] = z2; } for (let i = 0; i < L; i++) { const l = o[i] - H[i]; a += l * l; b += H[i] * H[i]; d += l * H[i]; } const want = (load ? .34 : .20) + .16 * Math.min(1, rpm / 5400), k = Math.min(9, Math.max(.35, Math.sqrt(want / (1 - want) * a / (b + 1e-12)))); for (let i = 0; i < L; i++) o[i] += (k - 1) * H[i]; }
  let dc = 0, p = 0; for (const v of o) dc += v; dc /= L; for (let i = 0; i < L; i++) { o[i] -= dc; p += o[i] * o[i]; } const k = .20 / Math.sqrt(p / L + 1e-12); for (let i = 0; i < L; i++) o[i] = Math.tanh(o[i] * k); return o;
}
let marks; const raw = {};
/** 下載某台車的錄音；失敗回 null，由合成聲接手 */
export async function source(id, root = './data/snd/') {
  const k = SRC[id]; if (!k) return null; return raw[k] ||= (async () => { try { marks ||= fetch(root + 'marks.json').then(r => r.json()); const [M, b] = await Promise.all([marks, fetch(root + k + '.wav').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })]); const v = new DataView(b), d = new Float32Array((b.byteLength - 44) >> 1); for (let i = 0; i < d.length; i++) d[i] = v.getInt16(44 + i * 2, true) / 32768; return { x: d, m: M[k], sr: v.getUint32(24, true) }; } catch { marks = null; delete raw[k]; return null; } })();
}
