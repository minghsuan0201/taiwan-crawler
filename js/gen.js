/* 生成器：地形網格、岩石（含物理 SDF）、河面、日照遮蔽、起點搜尋。主執行緒與 worker 共用 */
(function (G) {
'use strict';
const T = G.TC, { clamp, sst, lerp, noise, rng, hash } = T;
const N = 64, V = N + 1, NV = V * V + 4 * V, C0 = .25;

/* ---------- 共用拓樸：65² 格點 + 四邊裙襬 ---------- */
function topology(st = 1) { // st=2：同一組頂點，只取偶數格（低畫質遠處用）
  const pos = new Float32Array(NV * 3), idx = []; let k = 0;
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { pos[k++] = i / N; pos[k++] = 0; pos[k++] = j / N; }
  const q = (a, b, c, d, f) => f ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b);
  for (let j = 0; j < N; j += st) for (let i = 0; i < N; i += st) { const a = j * V + i, b = V * st; q(a, a + st, a + b, a + b + st, ((i + j) / st) & 1); }
  const edge = [i => i, i => N * V + i, i => i * V, i => i * V + N];
  edge.forEach((f, e) => { const o = V * V + e * V; for (let i = 0; i < V; i++) { const s = f(i) * 3; pos[k++] = pos[s]; pos[k++] = 1; pos[k++] = pos[s + 2]; } for (let i = 0; i < N; i += st) { const a = f(i), b = f(i + st), c = o + i, d = c + st; e === 0 || e === 3 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } });
  return { pos, idx: new Uint16Array(idx) };
}
/** 一塊地形。回傳 h=[高, 父層高]、n=法線、w0/w1=材質權重、aux=[濕, 樹冠, 岩, 路] */
function chunk(L, ix, iz) {
  const cell = C0 * (1 << L), size = cell * N, x0 = ix * size, z0 = iz * size, M = V + 2, H = chunk.b || (chunk.b = new Float32Array(M * M));
  const h = new Float32Array(NV * 2), n = new Int16Array(NV * 4), w0 = new Uint8Array(NV * 4), w1 = new Uint8Array(NV * 4), aux = new Uint8Array(NV * 4); let mn = 1e9, mx = -1e9;
  for (let j = -1; j <= V; j++) for (let i = -1; i <= V; i++) {
    const o = T.sample(x0 + i * cell, z0 + j * cell, cell), y = H[(j + 1) * M + i + 1] = o.h; if (i < 0 || j < 0 || i >= V || j >= V) continue;
    const k = j * V + i, q = k * 4, w = o.w; h[k * 2] = y; if (y < mn) mn = y; if (y > mx) mx = y;
    for (let c = 0; c < 4; c++) { w0[q + c] = w[c] * 255 + .5; w1[q + c] = w[c + 4] * 255 + .5; } aux[q] = o.wet * 255; aux[q + 1] = o.tree * 255; aux[q + 2] = o.rough * 255; aux[q + 3] = o.road * 255;
  }
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const k = j * V + i, c = (j + 1) * M + i + 1, nx = H[c - 1] - H[c + 1], nz = H[c - M] - H[c + M], l = 1 / Math.hypot(nx, 2 * cell, nz); n[k * 4] = nx * l * 32767; n[k * 4 + 1] = nz * l * 32767; }
  // 父層高度：供幾何漸變
  const P = V >> 1, pw = P + 1, pm = P + 3, ph = chunk.p || (chunk.p = new Float32Array(pw * pw)), pb = chunk.q || (chunk.q = new Float32Array(pm * pm)), pn = chunk.r || (chunk.r = new Float32Array(pw * pw * 2)); for (let j = -1; j <= P + 1; j++) for (let i = -1; i <= P + 1; i++) { const y = pb[(j + 1) * pm + i + 1] = (i < 0 && (j < 0 || j > P)) || (i > P && (j < 0 || j > P)) ? 0 : T.sample(x0 + i * 2 * cell, z0 + j * 2 * cell, cell * 2).h; if (i >= 0 && j >= 0 && i <= P && j <= P) ph[j * pw + i] = y; }
  for (let j = 0; j <= P; j++) for (let i = 0; i <= P; i++) { const c = (j + 1) * pm + i + 1, nx = pb[c - 1] - pb[c + 1], nz = pb[c - pm] - pb[c + pm], l = 32767 / Math.hypot(nx, 4 * cell, nz), k = (j * pw + i) * 2; pn[k] = nx * l; pn[k + 1] = nz * l; }
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const a = i >> 1, b = j >> 1, u = i & 1, v = j & 1, k = b * pw + a; h[(j * V + i) * 2 + 1] = u && v ? ((((a + b) & 1) ? ph[k + 1] + ph[k + pw] : ph[k] + ph[k + pw + 1]) / 2) : u ? (ph[k] + ph[k + 1]) / 2 : v ? (ph[k] + ph[k + pw]) / 2 : ph[k]; const g = ((a + b) & 1) ? [k + 1, k + pw] : [k, k + pw + 1], q0 = u && v ? g[0] : k, q1 = u && v ? g[1] : u ? k + 1 : v ? k + pw : k, m = (j * V + i) * 4; n[m + 2] = (pn[q0 * 2] + pn[q1 * 2]) / 2; n[m + 3] = (pn[q0 * 2 + 1] + pn[q1 * 2 + 1]) / 2; }
  const edge = [i => i, i => N * V + i, i => i * V, i => i * V + N]; edge.forEach((f, e) => { for (let i = 0; i < V; i++) { const s = f(i), d = V * V + e * V + i; h[d * 2] = h[s * 2]; h[d * 2 + 1] = h[s * 2 + 1]; for (let c = 0; c < 4; c++) { n[d * 4 + c] = n[s * 4 + c]; w0[d * 4 + c] = w0[s * 4 + c]; w1[d * 4 + c] = w1[s * 4 + c]; aux[d * 4 + c] = aux[s * 4 + c]; } } });
  return { h, n, w0, w1, aux, mn, mx };
}

/* ---------- 岩石形狀：星形體 r(方向)，八面體貼圖；渲染與碰撞用同一張表 ---------- */
const OS = 40, NSH = 9, SH = [];
function dirOf(u, v) { let x = u * 2 - 1, y = v * 2 - 1, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); } const l = Math.hypot(x, y, z); return [x / l, z / l, y / l]; }
function n3(x, y, z) { return (noise(x + z * .71, y - z * .53) + noise(y + x * .37 + 11, z - x * .61) + noise(z + y * .43 + 23, x + 5)) * .577; }
for (let s = 0; s < NSH; s++) { // 0-3 圓滾河石、4-6 稜角崩石、7-8 板岩片
  const r = rng(s, 77, 5), round = s < 4, slab = s > 6, pl = [], np = round ? 10 : 15 + (r() * 6 | 0);
  for (let i = 0; i < np; i++) { const a = r() * 6.283, y = r() * 2 - 1, q = Math.sqrt(1 - y * y); pl.push([Math.cos(a) * q, y, Math.sin(a) * q, (round ? .8 : .62) + r() * .3]); }
  const sx = 1, sy = slab ? .36 + r() * .1 : (round ? .62 : .72) + r() * .22, sz = .68 + r() * .28, pw = round ? 9 : 30, tab = new Float32Array(OS * OS * 4);
  const rad = d => { const a = d[0] / sx, b = d[1] / sy, c = d[2] / sz, L = Math.hypot(a, b, c), x = a / L, y = b / L, z = c / L; let q = 0; for (const p of pl) { const t = (x * p[0] + y * p[1] + z * p[2]) / p[3]; if (t > 0) q += Math.pow(t, pw); } q = Math.pow(q + Math.pow(round ? 1.02 : .82, pw), -1 / pw);
    const k = s * 13.7; q *= 1 + n3(x * 1.7 + k, y * 1.7, z * 1.7) * (round ? .06 : .09) + n3(x * 4.3 + k, y * 4.3, z * 4.3) * (round ? .022 : .05) + (round ? 0 : n3(x * 9 + k, y * 9, z * 9) * .022); return q / L; };
  let mx = 0; for (let j = 0; j < OS; j++) for (let i = 0; i < OS; i++) { const v = rad(dirOf(i / (OS - 1), j / (OS - 1))); tab[(j * OS + i) * 4] = v; mx = Math.max(mx, v); } for (let i = 0; i < OS * OS; i++) tab[i * 4] /= mx;
  SH.push(tab); }
const _r = new Float64Array(4);
function look(tab, x, y, z, o) { const s = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z)); let u = x * s, v = z * s; if (y < 0) { const a = u; u = (1 - Math.abs(v)) * (a < 0 ? -1 : 1); v = (1 - Math.abs(a)) * (v < 0 ? -1 : 1); }
  u = (u * .5 + .5) * (OS - 1); v = (v * .5 + .5) * (OS - 1); const i = Math.min(u | 0, OS - 2), j = Math.min(v | 0, OS - 2), a = u - i, b = v - j, k = (j * OS + i) * 4, k2 = k + OS * 4, f0 = (1 - a) * (1 - b), f1 = a * (1 - b), f2 = (1 - a) * b, f3 = a * b;
  for (let c = 0; c < 4; c++) o[c] = tab[k + c] * f0 + tab[k + 4 + c] * f1 + tab[k2 + c] * f2 + tab[k2 + 4 + c] * f3; return o; }
for (const tab of SH) { // 法線
  const o = new Float64Array(4), e = .06, R = (x, y, z) => { const l = Math.hypot(x, y, z); return look(tab, x / l, y / l, z / l, o)[0]; }, nn = new Float32Array(OS * OS * 3);
  for (let j = 0; j < OS; j++) for (let i = 0; i < OS; i++) { const d = dirOf(i / (OS - 1), j / (OS - 1)), a = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let t = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; const l = Math.hypot(...t); t = t.map(v => v / l); const b = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]], r0 = R(...d);
      const gt = (R(d[0] + t[0] * e, d[1] + t[1] * e, d[2] + t[2] * e) - R(d[0] - t[0] * e, d[1] - t[1] * e, d[2] - t[2] * e)) / (2 * e) / r0, gb = (R(d[0] + b[0] * e, d[1] + b[1] * e, d[2] + b[2] * e) - R(d[0] - b[0] * e, d[1] - b[1] * e, d[2] - b[2] * e)) / (2 * e) / r0;
      const v = [0, 1, 2].map(c => d[c] - t[c] * gt - b[c] * gb), m = Math.hypot(...v); nn.set(v.map(c => c / m), (j * OS + i) * 3); }
  for (let i = 0; i < OS * OS; i++) for (let c = 0; c < 3; c++) tab[i * 4 + 1 + c] = nn[i * 3 + c]; }
function icos(det) { const t = (1 + Math.sqrt(5)) / 2; let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(a => { const l = Math.hypot(...a); return a.map(c => c / l); }), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < det; d++) { const m = new Map(), g = [], mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!m.has(k)) { const p = v[a].map((c, i) => c + v[b][i]), l = Math.hypot(...p); m.set(k, v.push(p.map(c => c / l)) - 1); } return m.get(k); }; for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); g.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); } f = g; } return { v, f }; }
function rockGeo(s, det) { const { v, f } = icos(det), p = new Float32Array(v.length * 3), n = new Float32Array(v.length * 3); v.forEach((d, i) => { const o = look(SH[s], d[0], d[1], d[2], _r); for (let c = 0; c < 3; c++) p[i * 3 + c] = d[c] * o[0]; const l = Math.hypot(o[1], o[2], o[3]); n[i * 3] = o[1] / l; n[i * 3 + 1] = o[2] / l; n[i * 3 + 2] = o[3] / l; }); return { p, n, i: new Uint16Array(f.flat()) }; }
/** 穿入深度（>0 = 在岩石內），out=世界法線。c.m = 旋轉矩陣(列主序) */
function sdf(c, x, y, z, out) {
  const dx = x - c.x, dy = y - c.y, dz = z - c.z;
  if (c.tree) { if (dy > c.h) return -1; const l = Math.sqrt(dx * dx + dz * dz) + 1e-6; out[0] = dx / l; out[1] = 0; out[2] = dz / l; return c.r - l; }
  const m = c.m, a = m[0] * dx + m[3] * dy + m[6] * dz, b = m[1] * dx + m[4] * dy + m[7] * dz, e = m[2] * dx + m[5] * dy + m[8] * dz, l = Math.sqrt(a * a + b * b + e * e) + 1e-6; if (l > c.r) return -1;
  const o = look(SH[c.shape], a / l, b / l, e / l, _r), q = o[1], r = o[2], s = o[3], k = 1 / Math.sqrt(q * q + r * r + s * s); out[0] = (m[0] * q + m[1] * r + m[2] * s) * k; out[1] = (m[3] * q + m[4] * r + m[5] * s) * k; out[2] = (m[6] * q + m[7] * r + m[8] * s) * k;
  return (o[0] * c.r - l) * (a * q + b * r + e * s) * k / l;
}
/** 岩石散佈。tier 0: 64 m 格、0.7–3.6 m；tier 1: 16 m 格、0.16–0.7 m。每顆 10 個數：x,y,z,s,qx,qy,qz,qw,形狀,苔/濕 */
const RCELL = [64, 16];
function rocks(tier, cx, cz) {
  const S = RCELL[tier], r = rng(cx, cz, 91 + tier), out = [], n = tier ? 120 : 110; if (Math.max(Math.abs(cx * S), Math.abs(cz * S)) > T.HALF - 100) return new Float32Array(0);
  for (let i = 0; i < n; i++) { const x = (cx + r()) * S, z = (cz + r()) * S, a = r(), sz = r(), sh = r(), q0 = r(), q1 = r(), q2 = r(), o = T.sample(x, z, tier ? .25 : 1), lim = tier ? .5 : 1;
    const cl = clamp(noise(x / 34 + 7, z / 34) * 1.1 + noise(x / 9, z / 9) * .7 + .35, 0, 1.3), g = o.grad ? sst(.004, .055, o.grad) : sst(.01, .1, o.slope), young = T.W.cong || 0;
    let d = o.bed * (tier ? .42 + .6 * g : .10 + .7 * g) * cl; d += o.river * (1 - o.bed) * .3 * cl; d += o.rough * sst(1.6, .5, o.slope) * .55 * cl; d += o.tree * .05 * sst(.2, .8, o.slope) + (o.w[1] - o.rough > .1 ? (T.W.mag ? .06 : .25) * cl : 0); d += young * (1 - o.tree * .7) * .25 * cl;
    if (o.road > .3) d = tier && o.rk < 2 ? .035 : 0; if (o.sand > .3 || o.bad > .4 || o.built > .4) d *= .04; if (o.depth > 1.6) d *= .4;
    if (o.cob) d = Math.max(d, o.road > .3 ? 0 : o.cob * o.bed * (tier ? .85 : .22) * (.35 + cl)); if (a > d * lim * 1.15) continue;
    const mxs = tier ? .7 : o.cob ? 1.25 : 1.2 + 2.4 * Math.max(g, o.rough) + young * .3, mn = tier ? .16 : .7, s = Math.min(mxs, mn * Math.pow(1 - sz * .985, tier ? -.42 : -.36)); if (o.road > .05 && s > .3) continue;
    const rd = o.cob > .3 ? (sh * 4 | 0) : /* 大甲溪的石英岩卵石都磨圓了 */ o.bed > .5 || o.river > .5 ? (sh < .72 ? (sh * 5.5 | 0) % 4 : 4 + (sh * 31 | 0) % 5) : 4 + (sh * 37 | 0) % 5, t = q0 * 6.283, lean = rd > 6 ? .35 : .7, ax = (q1 - .5) * lean, az = (q2 - .5) * lean, cy = Math.cos(t / 2), sy = Math.sin(t / 2); let q = [ax * cy, sy, az * cy - ax * sy * .2, cy]; const l = Math.hypot(...q); q = q.map(v => v / l);
    const b = look(SH[rd], 0, -1, 0, _r)[0]; out.push(x, o.h + b * s * (.62 - .3 * sz - o.slope * .15) , z, s, ...q, rd, clamp(o.tree * 1.1 + (o.wl > o.h ? .4 : 0) - o.bed * .5, 0, 1)); }
  return new Float32Array(out);
}
function rockList(a) { const L = []; for (let i = 0; i < a.length; i += 10) { const [x, y, z, w] = [a[i + 4], a[i + 5], a[i + 6], a[i + 7]], m = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], c = { x: a[i], y: a[i + 1], z: a[i + 2], r: a[i + 3], m, shape: a[i + 8], moss: a[i + 9], mu: .95 }; // 頂點（供底盤檢測）
    const k = m[3], n = m[4], p = m[5], h = look(SH[c.shape], k, n, p, _r)[0] * c.r; c.top = [c.x, c.y + h, c.z]; L.push(c); } return L; }

/* ---------- 植被散佈 ----------
   樹種：0 闊葉 1 樟櫟 2 松 3 柳杉/鐵杉/冷杉 4 竹 5 檳榔 6 筆筒樹 7 灌叢 8 芒草 9 箭竹
   每株 8 個數：x,y,z,高,方位,樹種,色調,樹幹半徑 */
const TCELL = 160, GCELL = 8, TRK = [.014, .013, .012, .013, .035, .008, .022, 0, 0, 0];
function species(x, z, a, o, r) { const n = noise(x / 140, z / 140), p = noise(x / 95 + 40, z / 95), q = r();
  if (o.crop > .4 && a < 900) return n > .05 ? (q < .85 ? 5 : 0) : -1; if (a > 120 && a < 1600 && p > .36) return 4; if (a > 700 && a < 2300 && noise(x / 210 + 9, z / 210 - 4) > .3) return 3;
  if (a < 600) return q < .56 ? 0 : q < .80 ? 1 : q < .91 ? 6 : q < .94 && a < 350 ? 5 : 7; if (a < 1500) return q < .40 ? 0 : q < .76 ? 1 : q < .88 ? 6 : 7; if (a < 2400) return n > .12 ? (q < .7 ? 2 : 1) : q < .42 ? 1 : q < .82 ? 3 : q < .87 ? 6 : 7; if (a < 3100) return n > .1 ? (q < .75 ? 2 : 3) : q < .78 ? 3 : q < .88 ? 2 : 9; return q < .85 ? 3 : 9; }
const HT = [[8, 16], [7, 14], [11, 22], [14, 29], [8, 13], [9, 16], [3.2, 7.5], [.9, 2.4], [1.3, 2.5], [.6, 1.5]];
/** RC 場地的樹：周圍放大了，樹和間距也要一樣放大（W.mag 倍） */
function bigTrees(cx, cz) { const K = T.W.mag, n = 4, g = TCELL / n, r = rng(cx, cz, 401), out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (cx * n + i + r()) * g, z = (cz * n + j + r()) * g, a = r(), b = r(), h = r(), y = r(), t = r(), o = T.sample(x, z, 2); if (o.depth > -.25 || o.slope > 1.7 || o.road > .03) continue; const k = a < o.tree * .8 ? species(x / K, z / K, o.h / K, o, r) : b < (o.reed || 0) * 3 ? 8 : b < (o.w[3] + o.w[4]) * .5 * (1 - o.built) ? t < .6 ? 7 : 8 : -1; if (k < 0) continue; const [h0, h1] = HT[k], H = lerp(h0, h1, h * h * .6 + h * .3) * (k < 7 ? .62 : .8) * K; out.push(x, o.h - .04 - H * .004 - o.slope * H * TRK[k] * .8, z, H, y * 6.283, k, r(), H * TRK[k]); } return new Float32Array(out); }
function trees(cx, cz) { if (T.W.mag) return bigTrees(cx, cz); const r = rng(cx, cz, 401), out = [], g = 5, n = TCELL / g, x0 = cx * TCELL, z0 = cz * TCELL; if (Math.max(Math.abs(x0 + TCELL / 2), Math.abs(z0 + TCELL / 2)) > T.HALF - 60) return new Float32Array(0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + (i + r()) * g, z = z0 + (j + r()) * g, a = r(), b = r(), h = r(), y = r(), t = r(), o = T.sample(x, z, 1); if (o.depth > -.25 || o.slope > 1.7 || o.road > .03 && o.rd < 3) continue; const alt = o.h, und = o.tree, hw = o.rk >= 0 ? T.ROADW[o.rk] : 0, rd = o.rd - hw; let k = -1;
    if (a < o.tree * clamp(1.02 - o.slope * .25, 0, 1) && rd > 1.5 && alt < 3650) k = species(x, z, alt, o, r); else { const wild = Math.max(0, 1 - o.built - o.crop * .7 - o.sand * .9), mz = clamp(noise(x / 26 + 3, z / 26) * 1.6 + .55, 0, 1); let p8 = (o.w[3] * .75 + o.w[4] * .25 + o.bed * .05 + o.bad * .06) * wild * mz * (alt < 2500 ? 1 : 0); if (rd < 4) p8 = Math.max(p8, wild * .42 * (alt < 2500 ? 1 : 0)); const p7 = (o.shrub * .55 + o.w[3] * .20 * clamp(noise(x / 40, z / 40 + 7) * 1.5 + .6, 0, 1)) * wild; if (rd < .5) continue; if (b < p7) k = alt > 2300 ? 9 : 7; else if (b < p7 + p8) k = 8; else if (alt > 2500 && b < o.w[3] * .8) k = 9; if (o.reed && b < o.reed * 1.6) k = 8; /* 手工場地的芒草叢 */ }
    if (und > .3 && b < und * .55 && rd > 2.2 && alt < 3400) { const X = x + 2.3 * (h - .5) + 1.6, Z = z + 2.3 * (y - .5) - 1.6, e = T.sample(X, Z, 1); if (e.depth < -.2 && (e.rk < 0 || e.rd > T.ROADW[e.rk] + .7)) { const u = alt > 2300 ? 9 : t < .2 && alt < 1500 ? 6 : 7, H = u === 6 ? 2 + h * 3 : .8 + h * 1.5; out.push(X, e.h - .06, Z, H, t * 6.283, u, y, H * TRK[u]); } }
    if (k < 0) continue; const [h0, h1] = HT[k]; let H = lerp(h0, h1, h * h * .6 + h * .4) * (k < 4 && alt > 3300 ? .55 : 1); if (k < 7 && rd < 4) H *= .75; const c = k > 6 ? 1 + (t * (k === 8 ? 4 : 3) | 0) : 1;
    for (let q = 0; q < c; q++) { let X = x, Z = z, Y = o.h; if (q) { X += (r() - .5) * 3.4; Z += (r() - .5) * 3.4; const e = T.sample(X, Z, 1); if (e.depth > -.2 || e.rk >= 0 && e.rd < T.ROADW[e.rk] + .4) continue; Y = e.h; } out.push(X, Y - .04 - H * .004 - o.slope * H * TRK[k] * .8, Z, H * (q ? .7 + r() * .3 : 1), y * 6.283 + q * 2, k, r(), H * TRK[k]); } }
  return new Float32Array(out); }
/** 近處草葉：每 8 m 格最多 GN 叢，6 個數 x,y,z,高,方位,色調 */
const GN = 760; function grass(cx, cz, few) { if (T.W.mag) return new Float32Array(0); /* 1 公分高的草看不出來，真的草交給 bigTrees */ const r = rng(cx, cz, 733), out = []; for (let i = 0; i < (few ? 0 : GN); i++) { const x = (cx + r()) * GCELL, z = (cz + r()) * GCELL, a = r(), h = r(), y = r(), t = r(), o = T.sample(x, z, .5), cl = clamp(noise(x / 5.3, z / 5.3) * .9 + .62, .05, 1); if (o.depth > -.08 || a > (o.w[3] * 2.1 + o.w[4] * .22 + o.w[2] * .07 + o.bed * .012) * cl * (1 - o.sand * .9)) continue; const rut = o.rk === 0 && o.rd < 1.5 ? .45 : 1; out.push(x, o.h - .02, z, (.17 + h * h * .46) * rut * (.6 + cl * .6), y * 6.283, t); }
  /* 林下的蕨（色調 2 開頭）、小灌木（3）、高山箭竹（4）：成片長，路面上不長 */
  { const q = rng(cx, cz, 977), n = few ? 44 : 130; for (let i = 0; i < n; i++) { const x = (cx + q()) * GCELL, z = (cz + q()) * GCELL, a = q(), h = q(), y = q(), t = q() * .999, o = T.sample(x, z, .5); if (o.depth > -.10 || o.road > .10 || o.rk >= 0 && o.rd < 3.2) continue; const n1 = clamp(noise(x / 7.7 + 31, z / 7.7) * 1.6 + .5, 0, 1), n2 = clamp(noise(x / 17 + 7, z / 17 + 3) * 1.9 + .45, 0, 1), W = o.w, hi = clamp((o.h - 2300) / 500, 0, 1), k = few ? 1 : .72, f = (1 - hi) * o.tree * n1 * .95 * k, s = (1 - hi) * (o.tree * .30 + W[3] * .22 + (W[2] + W[4]) * .10) * (1 - n1 * .6) * k, b = hi * clamp(W[3] * 1.1 + W[4] * .5 + o.tree * .6, 0, 1) * n2 * k, m = (1 - o.sand) * (1 - Math.min(1, W[0] * 1.5)) * (1 - W[6]); if (a > (f + s + b) * m) continue; const u = a / m, ty = u < f ? 2 : u < f + s ? 3 : 4; out.push(x, o.h - .03, z, ty === 2 ? .34 + .5 * h * h + .1 * t : ty === 3 ? .30 + .42 * h : .42 + .45 * h, y * 6.283, ty + t); } }
  return new Float32Array(out); }

/* ---------- 河面帶狀網格 ---------- */
function river(id, k0, k1, step) {
  const K = T.W.mag || 1, L = T.W.rivers[id], P = K > 1 ? L.p.map(p => p.map(v => v * K)) : L.p, /* RC 場地放大過 */ nx = step < 3 ? 14 : step < 12 ? 6 : 2, pos = [], att = [], idx = [], S = []; let s = 0; for (let k = 0; k < P.length; k++) { if (k) s += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); S.push(s); }
  const a0 = S[k0], a1 = S[k1], m = Math.max(1, Math.ceil((a1 - a0) / step)); let k = k0, row = 0;
  const tan = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (let i = 0; i <= m; i++) { const t = lerp(a0, a1, i / m); while (k < k1 - 1 && S[k + 1] < t) k++; const f = clamp((t - S[k]) / (S[k + 1] - S[k] || 1), 0, 1), A = P[k], B = P[k + 1], ta = tan(k), tb = tan(k + 1), dx = lerp(ta[0], tb[0], f), dz = lerp(ta[1], tb[1], f), hw = lerp(A[3], B[3], f) / 2, w = hw + Math.min(5, 1.2 + hw * .35), g = Math.abs(A[2] - B[2]) / (S[k + 1] - S[k] || 1), x = lerp(A[0], B[0], f), z = lerp(A[1], B[1], f), y = lerp(A[2], B[2], f);
    for (let j = 0; j <= nx; j++) { const e = (j / nx * 2 - 1) * w, X = x - dz * e, Z = z + dx * e, d = y - T.sample(X, Z, Math.min(step, 4)).h; pos.push(X, y, Z); att.push(clamp(d, -1, 6), g, dx, dz); }
    if (i) for (let j = 0; j < nx; j++) { const c = row + j, d = c - nx - 1; idx.push(d, d + 1, c, d + 1, c + 1, c); } row += nx + 1; }
  return { pos: new Float32Array(pos), att: new Float32Array(att), idx: new Uint32Array(idx) };
}

/* ---------- 山體日照遮蔽（低角度陽光被稜線擋住） ---------- */
function sunmap(dx, dy, dz, n) { const o = new Uint8Array(n * n), H = T.HALF, st = 2 * H / n, hl = Math.hypot(dx, dz) || 1e-4, ux = dx / hl, uz = dz / hl, k = dy / hl; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * st - H, z = (j + .5) * st - H, y = T.base(x, z, 20) + 2; let s = 1; for (let t = 45; t < 14000; t *= 1.13) { const h = T.base(x + ux * t, z + uz * t, t < 1500 ? 20 : 120), c = (y + k * t - h) / t; if (c < s) s = c; if (s < -.012 || y + k * t > 4000) break; } o[j * n + i] = clamp((s + .012) / .024, 0, 1) * 255; } return o; }

/* ---------- 起點搜尋 ---------- */
function spawn(type, R = 2600) { // 0 河床 1 溪谷 2 林道 3 沙丘 4 惡地 5 高山
  const S = T.W.seg, cand = [], rc = new Map(), tryAt = (x, z, yaw, b) => { const d = Math.hypot(x, z); if (d > R) return; const o = T.sample(x, z, .5), h = o.h; let v = b - d / 900; if (o.depth > -.25) return; v += o.bed * (type < 2 ? 2 : -.5) + o.sand * (type === 3 ? 3 : 0) + o.bad * (type === 4 ? 1.5 : 0) + o.road * (type === 2 || type > 3 ? 2.2 : .3) - o.tree * 1.2; if (o.rk >= 2 && o.road > .5) v -= 1.2; let mx = 0; for (let a = 0; a < 8; a++) mx = Math.max(mx, Math.abs(T.sample(x + Math.cos(a * .785) * 2.6, z + Math.sin(a * .785) * 2.6, .5).h - h)); if (mx > 1) v -= (mx - 1) * 4; if (v > -50) cand.push({ v, x, z, y: h, yaw }); };
  const len = new Map(); for (let i = 0; i < S.length; i += 12) len.set(S[i + 9], Math.max(len.get(S[i + 9]) || 0, S[i + 10] + S[i + 11]));
  for (let i = 0; i < S.length; i += 12) { const k = S[i + 8], mxx = (S[i] + S[i + 3]) / 2, mz = (S[i + 1] + S[i + 4]) / 2; if (Math.hypot(mxx, mz) > R) continue; const up = S[i + 5] > S[i + 2] ? 1 : -1, dx = (S[i + 3] - S[i]) / S[i + 11] * up, dz = (S[i + 4] - S[i + 1]) / S[i + 11] * up, yaw = Math.atan2(-dx, -dz);
    if (k === 10 && type < 2) { const g = Math.min(.08, Math.abs(S[i + 5] - S[i + 2]) / S[i + 11]); for (const e of [-1, 1]) for (const f of [4, 9, 18]) tryAt(mxx - dz * e * (S[i + 6] + f), mz + dx * e * (S[i + 6] + f), yaw, g * (type ? 18 : 9)); } else if (k < 2 && type !== 3) { const rest = len.get(S[i + 9]) - S[i + 10], fwd = rest > S[i + 10] ? 1 : -1, far = Math.max(rest, S[i + 10]); tryAt(mxx, mz, Math.atan2(-(S[i + 3] - S[i]) * fwd, -(S[i + 4] - S[i + 1]) * fwd), (k === 0 ? 1 : .6) + Math.min(1.5, far / 400)); } }
  if (type === 3 || !cand.some(c => c.v > 0)) for (let a = 0; a < 900; a++) { const r = Math.sqrt(a / 900) * R * .7, t = a * 2.39996; tryAt(Math.cos(t) * r, Math.sin(t) * r, 0, type === 3 ? 0 : -1); }
  // 由高分往下挑：四輪落點橫坡小、周圍沒有大石、不在水裡
  cand.sort((a, b) => b.v - a.v); const rk = (t, x, z) => { let b = 0; const S = RCELL[t]; for (let j = Math.floor((z - 5) / S); j <= Math.floor((z + 5) / S); j++) for (let i = Math.floor((x - 5) / S); i <= Math.floor((x + 5) / S); i++) { const k = t + ':' + i + ':' + j; let a = rc.get(k); if (!a) rc.set(k, a = rocks(t, i, j)); for (let q = 0; q < a.length; q += 10) if (a[q + 3] > .3 && Math.hypot(a[q] - x, a[q + 2] - z) < 2.9 + a[q + 3]) b += a[q + 3]; } return b; };
  let best = null, bs = -1e9; for (const c of cand.slice(0, 160)) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw), H = (a, b) => T.sample(c.x + a * q + b * s, c.z - a * s + b * q, .25), p = [H(-.8, -1.4), H(.8, -1.4), H(-.8, 1.5), H(.8, 1.5)], rl = Math.abs(p[0].h + p[2].h - p[1].h - p[3].h) / 3.2, pt = Math.abs(p[0].h + p[1].h - p[2].h - p[3].h) / 5.8, w = p.some(o => o.depth > 0) ? 5 : 0, v = c.v - Math.max(0, rl - .06) * 14 - Math.max(0, pt - .12) * 6 - (rk(0, c.x, c.z) + rk(1, c.x, c.z)) * 2 - w; if (v > bs) { bs = v; best = c; } }
  return best || { x: 0, z: 0, y: T.height(0, 0), yaw: 0 }; }

G.TG = { N, V, NV, C0, NSH, RCELL, TCELL, GCELL, GN, trees, grass, topology, chunk, rocks, rockGeo, rockList, sdf, river, sunmap, spawn };
})(typeof globalThis !== 'undefined' ? globalThis : self);
