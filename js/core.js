/* 地形核心：主執行緒物理與 worker 網格共用同一個高度函式。
   座標：x=東、z=南（= -北）、y=海拔公尺，原點為所選地點的 TWD97 座標，比例 1:1。 */
(function (G) {
'use strict';
const TS = 20480, TN = 1024, OX = 143360, OY = 2416640, NX = 11, NY = 19;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- 雜訊與雜湊 ---------- */
const P = new Uint8Array(513), GX = new Float32Array(256), GY = new Float32Array(256);
{ let s = 1337; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 513; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * 6.28318; GX[i] = Math.cos(a) * 1.5; GY[i] = Math.sin(a) * 1.5; } }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = xi & 255, b = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const A = P[a] + b & 255, B = P[a + 1] + b & 255, q = P[A], r = P[B], s = P[A + 1], t = P[B + 1];
  const n0 = GX[q] * fx + GY[q] * fy, n1 = GX[r] * (fx - 1) + GY[r] * fy;
  const n2 = GX[s] * fx + GY[s] * (fy - 1), n3 = GX[t] * (fx - 1) + GY[t] * (fy - 1);
  const p0 = n0 + u * (n1 - n0), p1 = n2 + u * (n3 - n2);
  return p0 + v * (p1 - p0);
}
const ridge = (x, y) => 1 - Math.abs(noise(x, y)) * 1.6;
function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function rng(a, b, c) { let s = (hash(a, b, c) * 4294967295) >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 圖磚解碼（PNG 容器 → DEM / 覆蓋 / 向量） ---------- */
async function unpng(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf); let p = 8, w = 0, h = 0; const parts = [];
  while (p < u.length) { const n = d.getUint32(p), t = d.getUint32(p + 4);
    if (t === 0x49484452) { w = d.getUint32(p + 8); h = d.getUint32(p + 12); }
    else if (t === 0x49444154) parts.push(u.subarray(p + 8, p + 8 + n));
    else if (t === 0x49454E44) break; p += n + 12; }
  const s = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(s).arrayBuffer()), o = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) o.set(raw.subarray(j * (w + 1) + 1, (j + 1) * (w + 1)), j * w);
  return { w, h, d: o };
}
const CO = [252, 208, -161, 24, -34, -33];
function undem(src, W, H, h0, a = 3, b = .32) {
  const LV = new Int32Array(128); for (let k = 0; k < 128; k++) LV[k] = pyround(a * k + b * k * k);
  const r = new Int32Array(W * H), [c0, c1, c2, c3, c4, c5] = CO;
  for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) {
    let p;
    if (j === 0) p = i === 0 ? h0 : r[k - 1];
    else if (i === 0) p = r[k - W];
    else { const Wv = r[k - 1], N = r[k - W], NW = r[k - W - 1], NE = i < W - 1 ? r[k - W + 1] : 2 * N - NW, WW = i > 1 ? r[k - 2] : Wv, NN = j > 1 ? r[k - 2 * W] : N;
      p = (c0 * Wv + c1 * N + c2 * NW + c3 * NE + c4 * WW + c5 * NN + 128) >> 8; }
    const c = src[k]; r[k] = c & 1 ? p + LV[(c + 1) >> 1] : p - LV[c >> 1];
  }
  return r;
}
function pyround(v) { const f = Math.floor(v), d = v - f; return Math.abs(d - .5) < 1e-9 ? (f % 2 ? f + 1 : f) : Math.round(v); }
async function decodeTile(buf) {
  const { d } = await unpng(buf), dv = new DataView(d.buffer), h0 = dv.getInt32(8, true), vn = dv.getUint32(12, true);
  const h = undem(d.subarray(TN, TN + TN * TN), TN, TN, h0), dem = new Float32Array(TN * TN);
  for (let i = 0; i < dem.length; i++) dem[i] = h[i] * .1;
  const cover = new Uint8Array(TN * TN), nb = d.subarray(TN + TN * TN, TN + TN * TN + TN * TN / 2);
  for (let i = 0; i < nb.length; i++) { cover[i * 2] = nb[i] & 15; cover[i * 2 + 1] = nb[i] >> 4; }
  const o = TN + TN * TN + TN * TN / 2; return { dem, cover, vec: d.slice(o, o + vn) };
}
function decodeVec(u, i, j) {
  const out = []; let p = 0; const x0 = OX + i * TS, y0 = OY + j * TS;
  const vi = () => { let s = 0, r = 0, b; do { b = u[p++]; r += (b & 127) * 2 ** s; s += 7; } while (b & 128); return r % 2 ? -(r + 1) / 2 : r / 2; };
  while (p < u.length) { const kind = u[p++], sub = u[p++], n = u[p++]; let l = [0, 0, 0], z = 0, w = 0; const pt = [];
    if (kind === 11) z = vi() * .1;
    for (let k = 0; k < n; k++) { l[0] += vi(); l[1] += vi(); if (kind !== 11) l[2] += vi(); if (kind === 10) w += vi(); pt.push([x0 + l[0] * .5, y0 + l[1] * .5, kind === 11 ? z : l[2] * .1, w * .25]); }
    out.push({ kind, sub, pt }); }
  return out;
}

/* ---------- 世界資料 ---------- */
const HALF = 6000, N20 = 2 * HALF / 20 + 1, CELL = 32;
const ROADW = [1.75, 2.1, 2.4, 3.4, 5.5];
let W = null;
/** 由已解碼圖磚組成以 (cx,cy) 為原點的本地世界 */
function assemble(cx, cy, tiles) {
  cx = Math.round(cx / 20) * 20; cy = Math.round(cy / 20) * 20;
  const dem = new Float32Array(N20 * N20), cov = new Uint8Array(N20 * N20), gi = (cx - HALF - OX) / 20, gj = (cy - HALF - OY) / 20, lines = [];
  for (const t of tiles) { const a0 = t.i * TN - gi, b0 = t.j * TN - gj;
    for (let b = Math.max(0, b0); b < Math.min(N20, b0 + TN); b++) for (let a = Math.max(0, a0); a < Math.min(N20, a0 + TN); a++) { const s = (b - b0) * TN + a - a0; dem[b * N20 + a] = t.dem[s]; cov[b * N20 + a] = t.cover[s]; }
    for (const l of decodeVec(t.vec, t.i, t.j)) { let hit = false; const q = l.pt.map(p => { const x = p[0] - cx, z = -(p[1] - cy); if (Math.abs(x) < HALF + 200 && Math.abs(z) < HALF + 200) hit = true; return [x, z, p[2], p[3]]; }); if (hit) lines.push({ kind: l.kind, sub: l.sub, p: q }); } }
  stitch(lines); return { cx, cy, dem, cov, lines };
}
/** 路口縫合：各條路的高度是分開取樣的，交會處要對齊，差值沿線緩降 */
function stitch(lines) {
  const R = lines.filter(l => l.kind < 5 && l.p.length > 1), C = 40, G = new Map(), put = (i, k, a, b) => { for (let x = Math.floor((Math.min(a[0], b[0]) - 7) / C); x <= Math.floor((Math.max(a[0], b[0]) + 7) / C); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 7) / C); z <= Math.floor((Math.max(a[1], b[1]) + 7) / C); z++) { const q = x * 65536 + z; let g = G.get(q); if (!g) G.set(q, g = []); g.push(i, k); } };
  R.forEach((l, i) => { for (let k = 0; k + 1 < l.p.length; k++) put(i, k, l.p[k], l.p[k + 1]); });
  const shift = (l, k, d) => { const p = l.p, r = 6 + Math.abs(d) / .1; for (const e of [1, -1]) { let s = 0; for (let j = e > 0 ? k : k - 1; j >= 0 && j < p.length; j += e) { if (j !== k) s += Math.hypot(p[j][0] - p[j - e][0], p[j][1] - p[j - e][1]); if (s > r * 2.5) break; p[j][2] += d * Math.exp(-s * s / (r * r)); } } };
  // 中段交叉：在交點各補一個頂點
  const cut = new Map(); for (const g of G.values()) for (let a = 0; a < g.length; a += 2) for (let b = a + 2; b < g.length; b += 2) { const i = g[a], j = g[b]; if (i === j) continue; const p = R[i].p[g[a + 1]], q = R[i].p[g[a + 1] + 1], r = R[j].p[g[b + 1]], t = R[j].p[g[b + 1] + 1], ux = q[0] - p[0], uz = q[1] - p[1], vx = t[0] - r[0], vz = t[1] - r[1], D = ux * vz - uz * vx; if (Math.abs(D) < 1e-6) continue; const f = ((r[0] - p[0]) * vz - (r[1] - p[1]) * vx) / D, h = ((r[0] - p[0]) * uz - (r[1] - p[1]) * ux) / D; if (f < 0 || f > 1 || h < 0 || h > 1) continue; for (const [l, k, w] of [[i, g[a + 1], f], [j, g[b + 1], h]]) { let m = cut.get(l); if (!m) cut.set(l, m = new Set()); if (w > .001 && w < .999) m.add(k + w); } }
  for (const [i, m] of cut) { const p = R[i].p, o = [], c = [...m].sort((a, b) => a - b); let n = 0; for (let k = 0; k < p.length; k++) { o.push(p[k]); while (n < c.length && Math.floor(c[n]) === k) { const f = c[n++] - k, a = p[k], b = p[k + 1]; o.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), 0]); } } R[i].p = o; }
  G.clear(); R.forEach((l, i) => { for (let k = 0; k + 1 < l.p.length; k++) put(i, k, l.p[k], l.p[k + 1]); });
  for (let it = 0; it < 6; it++) R.forEach((l, i) => { const n = l.p.length, ks = [0, n - 1]; if (cut.has(i)) for (let k = 1; k < n - 1; k++) ks.push(k); for (const k of ks) { const a = l.p[k], g = G.get(Math.floor(a[0] / C) * 65536 + Math.floor(a[1] / C)); if (!g) continue; const lim = k === 0 || k === n - 1 ? 6 : .3; let bd = lim, by = 0, bi = -1, end = false; for (let q = 0; q < g.length; q += 2) { if (g[q] === i) continue; const P = R[g[q]].p, b = P[g[q + 1]], c = P[g[q + 1] + 1], dx = c[0] - b[0], dz = c[1] - b[1], L = dx * dx + dz * dz || 1, t = clamp(((a[0] - b[0]) * dx + (a[1] - b[1]) * dz) / L, 0, 1), d = Math.hypot(a[0] - b[0] - dx * t, a[1] - b[1] - dz * t); if (d < bd) { bd = d; by = b[2] + (c[2] - b[2]) * t; bi = g[q]; end = (g[q + 1] === 0 && t < .02) || (g[q + 1] === P.length - 2 && t > .98); } } if (bi < 0) continue; const d = by - a[2]; if (Math.abs(d) < .03 || Math.abs(d) > 9) continue; shift(l, k, d * (end || lim < 1 || it > 3 ? .5 : 1)); } });
}
/** 建立查詢結構；每個執行緒各做一次 */
function init(data) {
  W = Object.assign({}, data); O.reed = O.cob = 0; const S = [], lakes = []; W.rivers = []; W.bridges = [];
  data.lines.forEach((l, li) => {
    if (l.kind === 11) { lakes.push(l); return; }
    if (l.kind === 8) { W.bridges.push(l); return; }
    let s = 0; if (l.kind === 10) W.rivers.push(l);
    for (let k = 0; k + 1 < l.p.length; k++) { const a = l.p[k], b = l.p[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      S.push([a[0], a[1], a[2], b[0], b[1], b[2], l.kind === 10 ? a[3] / 2 : ROADW[l.kind], l.kind === 10 ? b[3] / 2 : ROADW[l.kind], l.kind, li, s, L]); s += L; }
  });
  const n = S.length, A = W.seg = new Float32Array(n * 12); S.forEach((s, i) => A.set(s, i * 12));
  const g = W.gn = Math.ceil(2 * (HALF + 200) / CELL), cnt = new Int32Array(g * g + 1), pairs = [];
  for (let i = 0; i < n; i++) { const s = S[i], m0 = Math.max(s[6], s[7]), r = s[8] === 10 ? m0 * 1.8 + 27 : m0 + 15;
    const L = s[11], m = Math.max(1, Math.ceil(L / 16)), seen = new Set();
    for (let k = 0; k <= m; k++) { const x = lerp(s[0], s[3], k / m) + HALF + 200, z = lerp(s[1], s[4], k / m) + HALF + 200;
      for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) { if (a < 0 || b < 0 || a >= g || b >= g) continue; const c = b * g + a; if (!seen.has(c)) { seen.add(c); pairs.push(c, i); cnt[c + 1]++; } } } }
  for (let i = 0; i < g * g; i++) cnt[i + 1] += cnt[i]; const fill = cnt.slice(), it = new Int32Array(pairs.length / 2);
  for (let i = 0; i < pairs.length; i += 2) it[fill[pairs[i]]++] = pairs[i + 1]; W.gs = cnt; W.gi = it;
  // 湖面遮罩
  W.lakes = lakes; const lk = W.lake = new Float32Array(N20 * N20).fill(-999);
  for (const l of lakes) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of l.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let j = Math.max(0, Math.floor((HALF - z1) / 20)); j <= Math.min(N20 - 1, (HALF - z0) / 20); j++) for (let i = Math.max(0, Math.floor((x0 + HALF) / 20)); i <= Math.min(N20 - 1, (x1 + HALF) / 20); i++) if (inside(l.p, i * 20 - HALF, HALF - j * 20)) lk[j * N20 + i] = l.p[0][2]; }
  // 離海距離（40 m 近似 BFS）與地質分區
  const cd = W.coast = new Float32Array(N20 * N20).fill(1e5), c1 = 20, c2 = 28.3; W.hasSea = false;
  for (let i = 0; i < cd.length; i++) if (data.dem[i] < -.3) { cd[i] = 0; W.hasSea = true; }
  if (W.hasSea) { for (let j = 0; j < N20; j++) for (let i = 0; i < N20; i++) { const k = j * N20 + i; if (i) cd[k] = Math.min(cd[k], cd[k - 1] + c1); if (j) { cd[k] = Math.min(cd[k], cd[k - N20] + c1); if (i) cd[k] = Math.min(cd[k], cd[k - N20 - 1] + c2); if (i < N20 - 1) cd[k] = Math.min(cd[k], cd[k - N20 + 1] + c2); } }
    for (let j = N20 - 1; j >= 0; j--) for (let i = N20 - 1; i >= 0; i--) { const k = j * N20 + i; if (i < N20 - 1) cd[k] = Math.min(cd[k], cd[k + 1] + c1); if (j < N20 - 1) { cd[k] = Math.min(cd[k], cd[k + N20] + c1); if (i) cd[k] = Math.min(cd[k], cd[k + N20 - 1] + c2); if (i < N20 - 1) cd[k] = Math.min(cd[k], cd[k + N20 + 1] + c2); } } }
  const zone = (x, y, rx, ry) => Math.max(0, 1 - Math.hypot((W.cx - x) / rx, (W.cy - y) / ry));
  W.mud = sst(0, .25, Math.max(zone(192000, 2537000, 17000, 30000), zone(264600, 2523800, 5200, 7000)));       // 西南泥岩、利吉
  W.cong = sst(0, .2, Math.max(zone(224000, 2697500, 6000, 6000), zone(226800, 2656800, 9000, 7000)));           // 火炎山、九九峰礫岩
  W.volc = sst(0, .2, zone(306000, 2785000, 14000, 13000));                                                       // 大屯火山
  return W;
}
function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }

/* ---------- 基礎高程 ---------- */
let gxx = 0, gzz = 0;
function cub(D, n, u, v) {
  u = clamp(u, 1.001, n - 2.001); const m = D.length / n; v = clamp(v, 1.001, m - 2.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j;
  const w0 = a * (-.5 + a * (1 - .5 * a)), w1 = 1 + a * a * (-2.5 + 1.5 * a), w2 = a * (.5 + a * (2 - 1.5 * a)), w3 = a * a * (-.5 + .5 * a);
  let k = (j - 1) * n + i - 1; const r = q => w0 * D[q] + w1 * D[q + 1] + w2 * D[q + 2] + w3 * D[q + 3];
  const r0 = r(k), r1 = r(k += n), r2 = r(k += n), r3 = r(k + n);
  return r0 * (b * (-.5 + b * (1 - .5 * b))) + r1 * (1 + b * b * (-2.5 + 1.5 * b)) + r2 * (b * (.5 + b * (2 - 1.5 * b))) + r3 * (b * b * (-.5 + .5 * b));
}
function wide(x, z, lod) {
  const I = W.island; if (!I) return 0; const u = (x + W.cx - I.ox) / I.cell, v = (-z + W.cy - I.oy) / I.cell;
  if (u < 1 || v < 1 || u > I.w - 3 || v > I.h - 3) return -60;
  let h = cub(I.d, I.w, u, v); if (h > 1 && lod < 260) { const e = clamp(Math.abs(I.d[(v | 0) * I.w + (u | 0)] - I.d[((v | 0) + 1) * I.w + (u | 0) + 1]) * .22, 0, 40); h += e * (ridge(x / 310, z / 310) - .5) + (lod < 130 ? e * .5 * noise(x / 140, z / 140) : 0); }
  return h;
}
function base(x, z, lod) {
  const m = Math.max(Math.abs(x), Math.abs(z)); if (m >= HALF - 60) return wide(x, z, lod);
  const h = cub(W.dem, N20, (x + HALF) / 20, (HALF - z) / 20);
  return m > HALF - 700 ? lerp(h, wide(x, z, lod), sst(HALF - 700, HALF - 60, m)) : h;
}

/* ---------- 完整取樣 ---------- */
// 輸出：h 高度；w[0..7] 材質權重：0 河床礫石 1 岩盤 2 泥土 3 草 4 林床 5 沙 6 泥岩 7 鋪面；aux
const w = new Float32Array(8), O = { h: 0, w, wet: 0, wl: -1e4, depth: 0, tree: 0, slope: 0, road: 0, rd: 1e3, rk: -1, river: 0, rough: 0, flowx: 0, flowz: 0, grad: 0, crop: 0, coast: 1e5, built: 0 };
const cw = new Float32Array(11), RV = Array.from({ length: 4 }, () => new Float64Array(8)); let nrv = 0; // 鄰近的不同河流：[線, e, d, hw, 水位, 坡降, 里程]
function real(x, z, lod) {
  w.fill(0); O.wet = 0; O.wl = -1e4; O.depth = 0; O.road = 0; O.rd = 1e3; O.rk = -1; O.river = 0; O.tree = 0; O.flowx = O.flowz = 0; O.grad = 0; O.crop = O.built = 0; O.coast = 1e5;
  const m = Math.max(Math.abs(x), Math.abs(z)); let h = base(x, z, lod);
  if (m > HALF - 30) { O.h = h; O.slope = 0; w[4] = 1; O.tree = h > 3 && h < 3400 ? 1 : 0; return O; }
  const u = (x + HALF) / 20, v = (HALF - z) / 20, D = W.dem;
  { const i = clamp(u | 0, 1, N20 - 3), j = clamp(v | 0, 1, N20 - 3), a = u - i, b = v - j, k = j * N20 + i;
    const dx0 = D[k + 1] - D[k], dx1 = D[k + N20 + 1] - D[k + N20], dy0 = D[k + N20] - D[k], dy1 = D[k + N20 + 1] - D[k + 1];
    gxx = lerp(dx0, dx1, b) / 20; gzz = -lerp(dy0, dy1, a) / 20; }
  const slope = Math.hypot(gxx, gzz); O.slope = slope;
  // 土地覆蓋（扭曲 + 雙線性，避免 20 m 方塊感）
  cw.fill(0); let cu = u, cv = v; if (lod < 12) { cu += noise(x / 21, z / 21) * .55; cv += noise(x / 21 + 9.2, z / 21 + 4.1) * .55; }
  { const i = clamp(Math.floor(cu), 0, N20 - 2), j = clamp(Math.floor(cv), 0, N20 - 2), a = sst(.15, .85, cu - i), b = sst(.15, .85, cv - j), k = j * N20 + i, C = W.cov;
    cw[C[k]] += (1 - a) * (1 - b); cw[C[k + 1]] += a * (1 - b); cw[C[k + N20]] += (1 - a) * b; cw[C[k + N20 + 1]] += a * b; }
  let tree = cw[1] + cw[10], shrub = cw[2] + cw[9], grass = cw[3], crop = cw[4], built = cw[5], bare = cw[6] + cw[7], wat = cw[8] + cw[0];
  const cst = O.coast = W.hasSea ? W.coast[clamp(Math.round(v), 0, N20 - 1) * N20 + clamp(Math.round(u), 0, N20 - 1)] : 1e5;
  // 線狀地物
  let rvD = 1e3, rvHW = 0, rvWL = 0, rvG = 0, tx = 0, tz = 0, rw = 0, rz = 0, rB = 0, rD = 1e3, rK = -1, rS = 0, rL = 0, rSide = 0; nrv = 0;
  { const g = W.gn, ci = Math.floor((x + HALF + 200) / CELL), cj = Math.floor((z + HALF + 200) / CELL), A = W.seg;
    if (ci >= 0 && cj >= 0 && ci < g && cj < g) for (let q = W.gs[cj * g + ci], e = W.gs[cj * g + ci + 1]; q < e; q++) {
      const s = W.gi[q] * 12, ax = A[s], az = A[s + 1], dx = A[s + 3] - ax, dz = A[s + 4] - az, L = A[s + 11];
      let t = ((x - ax) * dx + (z - az) * dz) / (L * L); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez), hw = A[s + 6] + (A[s + 7] - A[s + 6]) * t, y = A[s + 2] + (A[s + 5] - A[s + 2]) * t;
      if (A[s + 8] === 10) { const e1 = d - hw, li = A[s + 9]; let r = 0; while (r < nrv && RV[r][0] !== li) r++; if (r < nrv ? e1 < RV[r][1] : nrv < 4 && ++nrv) { const v = RV[r]; v[0] = li; v[1] = e1; v[2] = d; v[3] = hw; v[4] = y; v[5] = Math.abs(A[s + 5] - A[s + 2]) / L; v[6] = A[s + 10] + t * L; } if (rvHW === 0 || e1 < rvD - rvHW) { rvD = d; rvHW = hw; rvWL = y; rvG = Math.abs(A[s + 5] - A[s + 2]) / L; tx = dx / L; tz = dz / L; } }
      else { const q1 = clamp(1 - Math.max(0, d - hw) / 13.5, 0, 1), f = q1 * q1 * q1 / (.7 + Math.max(0, d - hw * .4) ** 2); rz += y * f; rB += f; if (d - hw < rD - (rK < 0 ? 0 : ROADW[rK])) { rD = d; rK = A[s + 8]; rS = A[s + 10] + t * L; rL = A[s + 9]; rSide = ex * dz - ez * dx > 0 ? 1 : -1; } }
    } }
  if (rB > 0) rz /= rB;
  let nearRv = 0; for (let r = 0; r < nrv; r++) { const rvD = RV[r][2], rvHW = RV[r][3]; nearRv = Math.max(nearRv, (1 - sst(rvHW + 1 + Math.min(6, rvHW), rvHW * 1.8 + 4 + Math.min(16, rvHW * 1.6), rvD)) * (rvHW < 6 ? sst(120, 700, cst) : 1)); }
  O.flowx = tx; O.flowz = tz; O.grad = rvG;
  const flat = 1 - sst(.22, .5, slope), alt = h;
  const sand = bare * sst(1500, 500, cst) * sst(95, 60, alt) * (1 - nearRv * .8);
  const mudk = W.mud * sst(.02, .07, slope);   // 泥岩區的緩坡是乾裂灰泥，不是礫石灘；幾乎全平的才是河床
  const bed = clamp(Math.max((bare * (1 - sand) * (1 - mudk) + wat * .9) * flat, nearRv * (1 - sst(.55, 1.1, slope))), 0, 1);
  const bad = clamp(W.mud * (1 - bed) * (bare + (1 - tree) * sst(.3, .6, slope) * .9 + shrub * .3) * sst(.03, .1, slope), 0, 1);
  const rock = clamp((bare * (1 - sand) * sst(.32, .8, slope) + sst(1.05, 1.7, slope) * .9 + (alt > 3000 ? bare * .6 : 0)) * (1 - bad) * (1 - bed), 0, 1);
  const open = 1 - Math.max(tree, 0);

  /* 細節位移 */
  const quiet = clamp(crop * .75 + built * .85, 0, 1), rough = (1 - quiet) * (.55 + slope * .6), nr = 1 - bed;
  let d = 0;
  if (lod < 9) d += noise(x / 37, z / 37) * 1.5 * rough * nr;
  if (lod < 4.5) d += noise(x / 16.3 + 3, z / 16.3) * .75 * rough * nr;
  if (lod < 2.2) d += noise(x / 7.7, z / 7.7 + 7) * .34 * rough * nr;
  if (lod < 1.1) d += noise(x / 3.7 + 1, z / 3.7) * .15 * rough * nr;
  if (lod < .6) d += noise(x / 1.7, z / 1.7) * .055 * rough * nr;
  if (lod < .3) d += noise(x / .8, z / .8) * .02 * rough * nr;
  if (rock > .02) { let q = 0; const st = 2.6 + noise(x / 90, z / 90) * .8, tl = (h + x * .31 + z * .17 + noise(x / 23, z / 23) * 2.2) / st, f = tl - Math.floor(tl);
    q += st * (sst(.36, .64, f) - f) * .5 * sst(3 * lod, 6 * lod, st / Math.max(slope, .4)); if (lod < 3) q += (ridge(x / 11, z / 11) - .55) * 1.5; if (lod < 1.1) q += (ridge(x / 3.9 + 5, z / 3.9) - .55) * .55; if (lod < .4) q += (ridge(x / 1.45, z / 1.45) - .55) * .17; d += q * rock; }
  if (bad > .02) { // 雨蝕溝：沿坡向拉長的稜脊
    const s = slope + 1e-3, px = -gzz / s, pz = gxx / s, a = x * px + z * pz, b = (x * gxx + z * gzz) / s, wv = noise(x / 30, z / 30) * 6; let q = 0;
    if (lod < 2.2) q += (Math.abs(noise((a + wv) / 7.5, b / 55)) * 2.2 - .8) * 2.4; if (lod < .6) q += (Math.abs(noise((a + wv) / 2.4 + 9, b / 21)) * 2 - .7) * .7; if (lod < .3) q += (Math.abs(noise((a + wv) / .8, b / 8)) * 2 - .7) * .16; d += q * bad * sst(.18, .5, slope); }
  if (sand > .02) { let q = 0; const wn = (x + z) * .7071, cr = (x - z) * .7071 + noise(x / 60, z / 60) * 14; if (lod < 8) { const f = wn / 23 + noise(cr / 40, wn / 70) * 1.4, g = f - Math.floor(f); q += (g < .72 ? g / .72 : (1 - g) / .28) * 1.35 - .6; } if (lod < 2) q += noise(x / 5, z / 5) * .13; d += q * sand * sst(4, 60, cst); }
  if (bed > .02) { // 辮狀河床：順流礫石壩與舊河道
    const wx = noise(x / 90 + 5, z / 90) * 26, wz = noise(x / 90, z / 90 + 8) * 26, big = sst(.005, .05, slope); let q = 0;
    if (lod < 6) q += (ridge((x + wx) / 47, (z + wz) / 47) - .55) * (.55 + big * .4); if (lod < 3) q += noise((x + wx) / 15, (z + wz) / 15) * .34; if (lod < 1.1) q += noise(x / 4.6, z / 4.6) * .13; if (lod < .6) q += noise(x / 2.1, z / 2.1) * .10; if (lod < .3) q += noise(x / 1.0, z / 1.0) * .07 + noise(x / .55, z / .55) * .034; d += q * bed; }
  h += d;

  /* 林道與道路 */
  let road = 0; const applyRoad = () => { const hw = ROADW[rK], bl = clamp(Math.abs(h - rz) * .95 + 1.6, 1.6, 13); road = 1 - sst(hw, hw + bl, rD); if (road <= 0) return; let r = rz;
    if (rK === 0) { const rd = Math.abs(rD - .82), k = noise(rS / 13 + rL, 3.3), k2 = noise(rS / 4.1, rL * 1.7 + rSide * 3);
        if (lod < .8) r -= (.075 + .11 * Math.max(0, k)) * Math.exp(-rd * rd / .075) * (1 + k2 * .7); if (lod < 6) r += noise(x / 9, z / 9) * .16; if (lod < 1.5) r += noise(x / 2.7, z / 2.7) * .085; if (lod < .6) r += noise(x / .9, z / .9) * .03; if (lod < 2) r -= .28 * sst(.42, .75, noise(rS / 17 + 5, rL * 2.3)) * sst(hw, 0, rD); }
    else if (rK === 1) { if (lod < 1.5) r += noise(x / 3, z / 3) * .035; if (lod < .6) r += noise(x / .8, z / .8) * .014; }
    else r += .05 - rD * .012;
    h = lerp(h, r, road); }; if (rB <= 0) rK = -1;
  if (rK === 0 || rK === 1) applyRoad();
  if (nrv) { let inW = false; for (let r = 0; r < nrv; r++) if (RV[r][1] < .5) inW = true;
    if (!inW) for (let r = 0; r < nrv; r++) { const v = RV[r], e = v[1], lv = v[4] + .1 + e * .02; if (e < 9 && h < lv) h = lerp(lv, h, sst(5, 9, e)); }  // 低灘抬到水位以上，避免水面懸空
    for (let r = 0; r < nrv; r++) { const v = RV[r], e = v[1]; if (e >= 24) continue; const hw = v[3], t = v[2] / hw, dep = .28 * Math.pow((2 * hw / 3.2) ** 2 + .01, .35), pool = .6 + .75 * clamp(noise(v[6] / 19, v[0] * 3.7) + .35, 0, 1.2); let c;
      if (t < 1) { c = v[4] - dep * pool * Math.pow(1 - t * t, .75); if (lod < .8) c += noise(x / 1.6, z / 1.6) * .11 + noise(x / .7, z / .7) * .05; } else c = v[4] + e * (.06 + .5 * sst(.05, .5, slope)) + e * e * .022;
      if (h > c) { const k = e < 0 ? 1 : 1 - sst(8, 24, e); h = lerp(h, c, k); if (e < 14) road *= 1 - k * .8; }
      if (e < 14 && v[4] > O.wl) O.wl = v[4]; O.river = Math.max(O.river, 1 - sst(0, 14, e)); } }
  if (rK >= 2) applyRoad();
  if (rK >= 0) { O.rd = rD; O.rk = rK; } O.road = road;
  // 湖泊與海
  { const l = W.lake[clamp(Math.round(v), 0, N20 - 1) * N20 + clamp(Math.round(u), 0, N20 - 1)]; if (l > -900) { if (h > l - 3 && road < .5) h = Math.min(h, l - 1.6 + noise(x / 9, z / 9) * .6); O.wl = Math.max(O.wl, l); O.river = 1; } }
  if (W.hasSea && h < 2.5 && cst < 400) { O.wl = Math.max(O.wl, 0); }
  O.depth = O.wl > -999 ? O.wl - h : -1; O.h = h;

  /* 材質權重 */
  const mm = lod < 6 ? noise(x / 6.1, z / 6.1) * .5 + noise(x / 1.9, z / 1.9) * .28 : 0;
  let wr = rock, wg = bed, ws = sand, wb = bad, rest = Math.max(0, 1 - wr - wg - ws - wb);
  w[1] = wr * (.8 + mm * .3); w[0] = wg + wr * .15; w[5] = ws; w[6] = wb;
  const lit = clamp(tree * 1.15 - shrub * .4, 0, 1); w[4] = rest * lit; w[3] = rest * (1 - lit) * clamp(1 - bare * .5 + mm * .6, .1, 1); w[2] = rest * (1 - lit) * clamp(.18 + bare * .5 - mm * .6 + crop * .35, 0, 1) + rest * lit * clamp(mm - .1, 0, 1) * .5;
  if (alt > 3050) { const a = sst(3050, 3500, alt); w[4] *= 1 - a; w[3] += rest * a * .5 * clamp(1 - slope, 0, 1); w[1] += rest * a * (.25 + slope * .4); }
  if (O.river > 0 && lod < 20) { const k = 1 - sst(.25, 1.1 + mm, h - O.wl); w[0] = Math.max(w[0], k * .9); w[3] *= 1 - k; w[4] *= 1 - k; O.wet = 1 - sst(-.05, .35, h - O.wl); }
  if (road > .02) { const k = sst(.35, .8, road + mm * .25); for (let i = 0; i < 8; i++) w[i] *= 1 - k; if (rK === 0) { const c = lod < 2 ? Math.exp(-((rD) ** 2) / .16) * (.5 + mm) : 0; w[2] += k * (.72 - c * .3); w[0] += k * .3 * (1 + mm); w[3] += k * clamp(c * .8, 0, .7); } else if (rK === 1) { w[0] += k * .6; w[2] += k * .4; } else { const p = rD < ROADW[rK] - .1 + mm * .1 ? 1 : 0; w[7] += k * p; w[2] += k * (1 - p) * .6; w[3] += k * (1 - p) * .5; } }
  let s = 0; for (let i = 0; i < 8; i++) { if (w[i] < 0) w[i] = 0; s += w[i]; } if (s > 0) for (let i = 0; i < 8; i++) w[i] /= s; else w[3] = 1;
  O.tree = tree * (1 - bed) * (1 - road) * (1 - bad * .8) * (1 - rock * .75); O.rough = rock; O.crop = crop * (1 - bed); O.built = built; O.shrub = shrub * (1 - bed); O.grass = grass; O.bed = bed; O.bad = bad; O.sand = sand;
  return O;
}
/* ---------- 手工場地（js/rcplace.js 的 site）----------
   20 公尺網格看不到的懸崖、溝、卵石灘在這裡補。真車比例 mag 是空的，RC 1:10 的是 10，同一個函式兩邊共用。 */
/* ---------- RC 1:10 場地 ----------
   車子、輪胎、物理都照原尺寸不動，改把「周圍」放大 W.mag 倍：地形、樹、草都從這裡取樣，所以只要在這裡換算一次。
   遊戲座標 1 公尺＝真實 1/mag 公尺；下面 SITE 裡的函式用真實公尺寫，車子在裡面就是 40 公分長的小車。 */
const SITE = {
  /** 軍艦岩：山頂一整片斜斜的砂岩。節理把它切成一塊塊，邊緣是一階一階的層面；20 公尺網格看不到這些，照實地的樣子做出來 */
  junjian(x, z, lod, o) {
    const X = x - (302310 - W.cx), Z = z - (W.cy - 2779958), d0 = Math.hypot(X, Z); if (d0 > 75) return;
    const u = X * .985 + Z * .174 + noise(x / 6, z / 6) * 1.7, v = Z * .985 - X * .174 + noise(x / 6 + 9, z / 6) * 1.7, q = Math.hypot(u / 34, v / 13), m = 1 - sst(.84, 1.2, q), calm = sst(1.0, 2.6, d0); let h = o.h;
    const far = sst(1.15, 1.6, q); o.tree *= far; o.road *= far; o.built *= far; if (far < .5) o.rk = -1;
    if (m > 0) {
      const top = 178.5 - .075 * v + .015 * u + noise(x / 9, z / 9) * .45 * calm + noise(x / 3.3, z / 3.3) * .10 * calm; h = lerp(h, top, m);
      { const t = .26 + .05 * noise(u / 7, 3), a = h + v * .06, f = a / t - Math.floor(a / t), k = clamp(4.2 * m * (1 - m), 0, 1); h += t * (sst(.5 - Math.max(.1, lod / t), .5 + Math.max(.1, lod / t), f) - f) * k; } // 邊緣的層面一階一階
      if (lod < 1) {
        const cut = (a, b, A, B, seed, off, gap, deep) => { const j = Math.floor(b / B), s = a + hash(j, seed, 1) * A * 3, i = Math.floor(s / A), fa = s / A - i, fb = b / B - j, e = Math.min(Math.min(fa, 1 - fa) * A, Math.min(fb, 1 - fb) * B), r = hash(i, j, seed), r1 = hash(i, j, seed + 1), r2 = hash(i, j, seed + 2), w = gap * (.5 + r1); let y = (r - .5) * off * 2 + (fa - .5) * (r1 - .5) * off * 1.6 + (fb - .5) * (r2 - .5) * off * 1.6; if (lod < gap * 1.5) y -= deep * (.5 + r2) * (1 - sst(w * .3, w, e)) + off * .35 * (1 - sst(0, B * .2, e)) ** 2; return y; };
        const a = u * .94 + v * .34, b = v * .94 - u * .34, garden = sst(.02, .30, noise(x / 8 + 3.3, z / 8 + 1.7)); // garden：碎成小塊、適合一塊一塊爬的地方
        h += cut(a, b, 3.3, 2.4, 11, .085, .075, .10) * m * calm + cut(a * .97 + b * .24, b * .97 - a * .24, .82, .58, 31, .042, .05, .05) * garden * m * calm;
        if (lod < .2) { const C = 1.5, i = Math.floor(u / C), j = Math.floor(v / C); if (hash(i, j, 51) < .42) { const r = .09 + .24 * hash(i, j, 52), dx = u - (i + .3 + .4 * hash(i, j, 53)) * C, dz = v - (j + .3 + .4 * hash(i, j, 54)) * C, d = Math.hypot(dx, dz * 1.3) / r; if (d < 1) h -= r * .26 * (1 - d * d) ** .7 * m * calm; } h += (noise(x / .31, z / .31) * .008 + noise(x / .11, z / .11) * .0035) * m; } // 風化的淺坑、砂岩表面的粗糙
      } }
    /* 從上面掉下來的大石塊：平台上少，坡腳多 */
    let bo = 0; if (q < 1.5 && lod < 1.2) { const C = 3.6, ci = Math.floor(x / C), cj = Math.floor(z / C); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (hash(i, j, 71) > .16 + .5 * sst(.7, 1, q)) continue; const r = .22 + .78 * hash(i, j, 72) ** 2, bx = (i + .25 + .5 * hash(i, j, 73)) * C, bz = (j + .25 + .5 * hash(i, j, 74)) * C, t = hash(i, j, 75) * 6.28, cs = Math.cos(t), sn = Math.sin(t), dx = ((x - bx) * cs + (z - bz) * sn) / r, dz = ((z - bz) * cs - (x - bx) * sn) / (r * .74), e = (Math.abs(dx) ** 3.2 + Math.abs(dz) ** 3.2) ** (1 / 3.2); if (e < 1 && Math.hypot(bx - x + X, bz - z + Z) > 2.4 + r) { const y = r * (.42 + .4 * hash(i, j, 76)) * (1 - e ** 5) ** .6 * (1 + .16 * dx * (hash(i, j, 77) - .5) * 2); if (y > bo) bo = y; } } h += bo; }
    /* 起點前方的石頭區：真實 20～80 公分的方塊，一顆接一顆，給小車慢慢爬 */
    const fd = Math.hypot(X / 7, (Z + 8.5) / 6.2); if (fd < 1 && lod < .6) { const C = .86, ci = Math.floor(x / C), cj = Math.floor(z / C), pr = .80 * (1 - sst(.55, 1, fd)) + .12; let b2 = 0; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (hash(i, j, 91) > pr) continue; const r = .12 + .38 * hash(i, j, 92) ** 1.5, bx = (i + .2 + .6 * hash(i, j, 93)) * C, bz = (j + .2 + .6 * hash(i, j, 94)) * C; if (Math.hypot(bx - x + X, bz - z + Z) < 1.3 + r) continue; const t = hash(i, j, 95) * 6.28, cs = Math.cos(t), sn = Math.sin(t), dx = ((x - bx) * cs + (z - bz) * sn) / r, dz = ((z - bz) * cs - (x - bx) * sn) / (r * (.6 + .4 * hash(i, j, 96))), e = (Math.abs(dx) ** 3 + Math.abs(dz) ** 3) ** (1 / 3); if (e < 1) { const y = r * (.50 + .45 * hash(i, j, 97)) * (1 - e ** 5) ** .55 * (1 + .30 * dx * (hash(i, j, 98) - .5) * 2); if (y > b2) b2 = y; } } h += b2; if (b2 > bo) bo = b2; }
    const k = Math.max(1 - sst(1.0, 1.16, q + noise(x / 1.3, z / 1.3) * .10), sst(.01, .05, bo)), s = k * clamp(.10 + noise(x / 2.1, z / 2.1) * .5, 0, .30); for (let i = 0; i < 8; i++) w[i] *= 1 - k; w[1] += k - s; w[5] += s * .7; w[2] += s * .3; o.rough = o.rough * (1 - k) + k * (.03 + .16 * sst(.75, 1, q)) /* 山頂乾淨，碎石都在邊緣和坡腳 */; o.bed *= 1 - k; o.h = h;
  },
};
const wset = (k, a) => { for (let i = 0; i < 8; i++) w[i] = w[i] * (1 - k) + a[i] * k; };
/** 水牛坑：林口台地邊的砂泥岩崩崖。位置照 OpenStreetMap 的懸崖線，形狀是手工做的（谷底沙地、溝紋崖面、南邊緩坡可以開上去） */
SITE.shuiniu = (x, z, lod, o) => {
  const E = x + W.cx - 282182, N = W.cy - z - 2779118; if (Math.abs(E - 120) > 420 || Math.abs(N) > 260) return; const h0 = o.h, sl = o.slope;
  const n1 = noise(x / 31, z / 31), n2 = noise(x / 11.5 + 4, z / 11.5), det = lod < 2.5 ? noise(x / 4.1, z / 4.1 + 8) : 0;
  /* 右邊大山坡：沿坡往下的雨溝 */
  const rg = (1 - sst(.72, 1, Math.hypot((E - 300) / 250, (N + 40) / 150))) * sst(.22, .46, sl); let h = o.h;
  if (rg > .01) { const s = sl + 1e-3, a = (-x * gzz + z * gxx) / s + n1 * 9, b = (x * gxx + z * gzz) / s; let q = (Math.abs(noise(a / 13, b / 95)) * 2.3 - .75) * 6.5; if (lod < 5) q += (Math.abs(noise(a / 5.1 + 9, b / 42)) * 2.1 - .7) * 2.3; if (lod < 1.2) q += (Math.abs(noise(a / 1.9, b / 16)) * 2 - .7) * .62; if (lod < .4) q += (Math.abs(noise(a / .7, b / 6)) * 2 - .7) * .16; h += q * rg; }
  /* 左邊的崖塊：四方圓角，邊緣被溝切得一凹一凸 */
  const c = .97, t = -.10, X = E * c + N * t, Z = N * c - E * t, dx = Math.abs(X) - 68, dz = Math.abs(Z) - 10, sd = Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - 19, far = 1 - sst(10, 26, sd); let cl = 0, top = 0;
  if (far > 0) { let s = -sd + n1 * 5 + (Math.abs(n2) * 2.4 - .75) * 5.5; if (lod < 2.5) s += (Math.abs(det) * 2.2 - .7) * 1.5; const n3 = noise(x / 23 + 11, z / 23), south = sst(2, -14, Z + n1 * 6) * sst(-40, 10, X), wd = 8.5 + 5 * n3 + 22 * south, fl = Math.min(h, 11.6 + N * -.012 + E * .006 + n1 * .5), T = 17 + n1 * 2.5, u = clamp(s / wd, 0, 1); cl = far * sst(-5, 0, s) * (1 - sst(wd, wd + 7, s)); top = sst(wd, wd + 6, s) * far;
    const ben = clamp(.50 + .30 * n3 + .12 * n2, .2, .8), uu = u + .16 * Math.sin((u - ben) * 6.28) * u * (1 - u) * 4; /* 中間緩一點，像崩過的平台 */ let y = fl + T * (lerp(uu, u, south) * .86 + .14 * sst(wd, wd + 20, s)) + (lod < 2 ? (noise(x / 2.3, z / 2.3) * .5 + (lod < .7 ? noise(x / .95, h / 1.3) * .22 : 0)) * 4 * u * (1 - u) : 0) + 2.6 * Math.exp(Math.min(0, s) / 3.4) * (1 - u); const m = 1 - sst(4, 24, sd); h = lerp(h, y, m);
    if (lod < 1.6 && south < .9) { const q = 1.1 + .3 * n3, a = h + X * .03 + n2 * .4, f = a / q - Math.floor(a / q); h += q * (sst(.5 - Math.max(.2, lod * .4), .5 + Math.max(.2, lod * .4), f) - f) * .7 * cl * (1 - south); } }
  /* 前後的沙地：車壓過的車痕與小坡 */
  let flr = (1 - sst(.8, 1.05, Math.hypot((E - 20) / 190, (N - 14) / 92) + n1 * .18)) * (1 - sst(.16, .34, sl)) * (1 - top) * (1 - cl) * (1 - clamp(o.road, 0, 1)); if (flr > 0) { if (lod < 5) h += noise(x / 19 + 2, z / 19) * .8 * flr; if (lod < 2) h += noise(x / 6.3, z / 6.3) * .30 * flr; if (lod < .6) { h += noise(x / 1.7, z / 1.7) * .07 * flr; const a = Math.abs(Math.sin((N + noise(x / 27, 5) * 22) / 3.4)); h -= .10 * sst(.93, 1, a) * flr; } if (lod < .15) h += (noise(x / .5, z / .5) * .03 + noise(x / .17, z / .17) * .009) * flr; }
  /* 從南邊斜切上平台的土路：93 公尺升 16 公尺 */
  let rp = 0; { const ax = E + 75, az = N + 44, L = 93.1, ux = .913, uz = .408, t = ax * ux + az * uz, s = Math.abs(ax * uz - az * ux + Math.sin(t / 17) * 1.2), y = 12 + 16 * clamp(t / L, 0, 1) + (lod < 1.5 ? noise(x / 3.1, z / 3.1) * .10 : 0) + (lod < .4 ? noise(x / .8, z / .8) * .03 : 0) + (lod < .1 ? noise(x / .22, z / .22) * .012 : 0); rp = (1 - sst(2.1, 2.5 + Math.abs(h - y) * .8, s)) * sst(-14, -2, t) * (1 - sst(L - 1, L + 12, t)); h = lerp(h, y, rp); cl *= 1 - rp; top *= 1 - rp; }
  flr = Math.max(flr, rp); const cr = Math.max(cl, rg * (1 - far) * (1 - rp)), bare = clamp(Math.max(cr, flr), 0, 1); if (lod < .15 && cr > 0) h += (noise(x / .42, z / .42) * .035 + noise(x / .15, z / .15) * .012) * cr;
  const keep = (1 - bare) * (1 - top); o.tree *= keep; o.built *= keep; o.crop *= keep; o.shrub *= keep; o.h = h; if (bare + top < .01) return;
  const v = clamp(.5 + n2 * .8 + det * .3, 0, 1), st = clamp(.5 + Math.sin(h * 2.1 + n2 * 2) * .5, 0, 1); wset(cr, [.16 * st, .10 + .16 * (1 - st), .30 + .30 * st, 0, 0, 0, .44 - .30 * st, 0]); /* 沙子的貼圖有波紋，貼在崖面會像木紋，所以不用 */ wset(flr * (1 - cr), [.14 + .10 * v, 0, .50 + .10 * v, .04, 0, .12 - .06 * v, .20 - .14 * v, 0]); wset(top, [0, 0, .30, .52, 0, .18, 0, 0]);
  o.reed = Math.max(top * .16, flr * sst(.30, .55, n1 + n2 * .4) * .30) * (1 - cr); o.bad = Math.max(o.bad, bare * .9); o.sand = Math.max(flr, cr) * .8; o.bed *= 1 - bare; o.rough = cr * .10; o.slope = Math.max(o.slope, cr * .8);
};
/** 大甲溪花樑鋼橋：橋從 (224214.4, 2685935) 往北 381.3 公尺到九號隧道口。p 沿橋、q 往東；河床改成卵石灘，兩端做出鐵路路基與隧道口的山壁 */
const BR = { E: 224214.4, N: 2685935, L: 381.3, a: -47.4 / 381.35, b: 378.4 / 381.35, y: 240.5 };
SITE.dajia = (x, z, lod, o) => {
  const e = x + W.cx - BR.E, n = W.cy - z - BR.N, p = e * BR.a + n * BR.b, q = e * BR.b - n * BR.a, aq = Math.abs(q); if (aq > 460 || p < -170 || p > 470) return; let h = o.h; const n1 = noise(x / 33 + 2, z / 33), n2 = noise(x / 12, z / 12 + 6);
  const m = (1 - sst(300, 440, aq)) * sst(20, 44, p + n1 * 7) * (1 - sst(326, 346, p + n1 * 8 - q * .02)); o.cob = 0;
  if (m > .001) { const dry = m * sst(.02, .5, o.wl > -999 ? h - o.wl : 1); let d = 0; if (lod < 9) d += (ridge(x / 52, z / 30) - .5) * 1.0; if (lod < 4) d += n2 * .38; if (lod < 1.2) d += noise(x / 4.6, z / 4.6) * .15; if (lod < .6) d += noise(x / 1.9, z / 1.9) * .085; if (lod < .3) d += noise(x / .9, z / .9) * .05; if (lod < .08) d += noise(x / .33, z / .33) * .022 + noise(x / .12, z / .12) * .009; const rd = clamp(o.road, 0, 1); h += d * dry * (1 - rd * .75); if (o.wl > -999 && dry > .3) h = Math.max(h, o.wl + .12);
    const isl = sst(.16, .42, n1 * .8 + n2 * .35) * sst(60, 110, p), sd = sst(.20, .45, noise(x / 17 + 9, z / 17)) * (1 - isl), k = m * (1 - sst(.3, 1.2, o.wl - h)); wset(k, [.80 - .38 * sd - .30 * isl, 0, .10 + .08 * isl, .24 * isl, 0, .10 + .30 * sd - .02 * isl, 0, 0]);
    o.tree *= 1 - m; o.built *= 1 - m; o.crop *= 1 - m; o.shrub *= 1 - m; o.sand = 0; o.grass *= 1 - m; o.bed = Math.max(o.bed, m * (1 - isl * .6)); o.cob = m; o.reed = k * isl * .5 * (1 - rd); }
  /* 兩端路基：跟橋面一樣高 */
  const mat = [.55, 0, .30, .10, 0, .05, 0, 0]; if (p < 2.2) { const k = (1 - sst(3.4, 4.2 + Math.abs(h - BR.y) * 1.5, aq)) * sst(-150, -60, p) * (1 - sst(.3, 1.8, p)); if (k > 0) { h = lerp(h, BR.y, k); const c = 1 - sst(2.5, 4, aq); wset(k * c, mat); } } if (p > 300 && p < 412) { const k = (1 - sst(3.2, 4.4, aq)) * sst(BR.L - 2.4, BR.L - .6, p) * (1 - sst(BR.L + 15, BR.L + 15.6, p)); if (k > 0) { h = lerp(h, BR.y, k); wset(k, mat); } const r = sst(BR.L - 26, BR.L - 6, p) * (1 - sst(60, 90, aq)) * sst(.5, .9, o.slope); wset(r * .6 * (1 - k), [0, .7, .3, 0, 0, 0, 0, 0]); }
  if (aq < 16 && p > -150 && p < BR.L + 22) { const k = sst(7, 12, aq); o.tree *= k; o.shrub *= k; o.reed = (o.reed || 0) * k; o.built *= k; } o.h = h;
};
/** 完整取樣（遊戲座標）。一般地點 mag、site 都是空的，跟 real() 一樣 */
function sample(x, z, lod) {
  if (!W.mag) { const o = real(x, z, lod); if (W.site) { o.reed = o.cob = 0; SITE[W.site]?.(x, z, lod, o); o.depth = o.wl > -999 ? o.wl - o.h : -1; } return o; } const k = W.mag; O.reed = O.cob = 0; const o = real(x / k, z / k, lod / k); SITE[W.site]?.(x / k, z / k, lod / k, o); o.h *= k; if (o.wl > -999) o.wl *= k; o.depth = o.wl > -999 ? o.wl - o.h : -1; o.rd *= k; o.coast *= k; return o; }
const height = (x, z) => sample(x, z, .25).h;

G.TC = { TS, TN, OX, OY, NX, NY, HALF, N20, clamp, sst, lerp, noise, ridge, hash, rng, unpng, undem, decodeTile, decodeVec, assemble, init, base, wide, sample, height, inside, ROADW, get W() { return W; }, set W(v) { W = v; } };
})(typeof globalThis !== 'undefined' ? globalThis : self);
