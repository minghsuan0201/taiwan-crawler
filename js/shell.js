/* 車身實心外形：從車模的三角形投影出六張表面深度圖（左右、上下、前後），給物理當實心車身用。座標同車身（x 右、y 上、-z 前，原點重心） */
const G = .05, BIG = 1e3;
/** 灰階閉運算：把比 2r 格窄的縫補起來（保桿和車身的縫、管架） */
function close(A, w, h, r) {
  const run = (src, f, hz) => { const o = new Float32Array(src.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = src[j * w + i]; for (let k = -r; k <= r; k++) { const a = hz ? i + k : i, b = hz ? j : j + k, v = a < 0 || b < 0 || a >= w || b >= h ? -BIG : src[b * w + a]; m = f(m, v); } o[j * w + i] = m; } return o; };
  return run(run(run(run(A, Math.max, 1), Math.max, 0), Math.min, 1), Math.min, 0);
}
export class Shell {
  /** parts：[頂點陣列, 要略過的範圍[[起,迄],…]]；o：{ gap 補縫格數, buggy } */
  constructor(parts, o = {}) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], T = []; for (const [P, sk = []] of parts) for (let i = 0; i + 8 < P.length; i += 9) { if (sk.some(s => i >= s[0] && i < s[1])) continue; const t = [P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5], P[i + 6], P[i + 7], P[i + 8]]; T.push(t); for (let c = 0; c < 9; c++) { const a = c % 3; if (t[c] < lo[a]) lo[a] = t[c]; if (t[c] > hi[a]) hi[a] = t[c]; } }
    const r = o.gap ?? 2, pad = r + 2; this.lo = lo; this.hi = hi; this.n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / G) + 1 + pad * 2); this.o = lo.map(v => v - pad * G);
    this.m = [[1, 2], [0, 2], [0, 1]].map(([a, b], k) => { // 每軸一張：hi＝最外側、lo＝另一側（存成負值，兩張都取最大）
      const w = this.n[a], h = this.n[b], oa = this.o[a], ob = this.o[b], H = new Float32Array(w * h).fill(-BIG), L = new Float32Array(w * h).fill(-BIG), S = [H.slice(), L.slice()], put = (A, q, v) => { if (v > A[q]) A[q] = v; };
      for (const t of T) { const ax = (t[a] - oa) / G, ay = (t[b] - ob) / G, bx = (t[3 + a] - oa) / G, by = (t[3 + b] - ob) / G, cx = (t[6 + a] - oa) / G, cy = (t[6 + b] - ob) / G, za = t[k], zb = t[3 + k], zc = t[6 + k], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (Math.abs(D) > 1e-6) for (let j = Math.ceil(Math.min(ay, by, cy)); j <= Math.max(ay, by, cy); j++) for (let i = Math.ceil(Math.min(ax, bx, cx)); i <= Math.max(ax, bx, cx); i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / D, v = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const z = za + (zb - za) * u + (zc - za) * v, q = j * w + i; put(H, q, z); put(L, q, -z); }
        /* 比一格細的零件不一定蓋到格點，沿邊取樣補上 */ for (let e = 0; e < 3; e++) { const p = e * 3, q = (e + 1) % 3 * 3, l = Math.hypot(t[p + a] - t[q + a], t[p + b] - t[q + b]), n = Math.max(1, Math.ceil(l / G)); for (let s = 0; s < n; s++) { const f = s / n, x = t[p + a] + (t[q + a] - t[p + a]) * f, y = t[p + b] + (t[q + b] - t[p + b]) * f, z = t[p + k] + (t[q + k] - t[p + k]) * f, c = Math.round((y - ob) / G) * w + Math.round((x - oa) / G); put(S[0], c, z); put(S[1], c, -z); } } }
      for (let i = 0; i < H.length; i++) if (H[i] < -99) { H[i] = S[0][i]; L[i] = S[1][i]; }
      return { a, b, w, h, H: close(H, w, h, r), L: close(L, w, h, r) }; });
    this.f = new Float64Array(6); this.g = new Float64Array(12); this.pts = this.points();
  }
  /** 一張圖在 (x,y) 的兩面深度與斜率；四個角裡沒有值的用最近的有值角代替，全空就回傳 false */
  at(k, u, v) {
    const M = this.m[k], x = (u - this.o[M.a]) / G, y = (v - this.o[M.b]) / G, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= M.w - 1 || j >= M.h - 1) return false;
    const s = x - i, t = y - j, q = j * M.w + i, near = M.H[q + (s > .5 ? 1 : 0) + (t > .5 ? M.w : 0)]; if (near < -99) return false; const F = this.f, D = this.g;
    for (let e = 0; e < 2; e++) { const A = e ? M.L : M.H, nv = A[q + (s > .5 ? 1 : 0) + (t > .5 ? M.w : 0)]; let a = A[q], b = A[q + 1], c = A[q + M.w], d = A[q + M.w + 1]; if (a < -99) a = nv; if (b < -99) b = nv; if (c < -99) c = nv; if (d < -99) d = nv; const g = k * 2 + e; F[g] = (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t; D[g * 2] = ((b - a) * (1 - t) + (d - c) * t) / G; D[g * 2 + 1] = ((c - a) * (1 - s) + (d - b) * s) / G; }
    return true;
  }
  /** 穿入深度：正值＝在車身裡；out＝外表面法線（車身座標） */
  depth(x, y, z, out) {
    const lo = this.lo, hi = this.hi; if (x < lo[0] - .05 || x > hi[0] + .05 || y < lo[1] - .05 || y > hi[1] + .05 || z < lo[2] - .05 || z > hi[2] + .05) return -1;
    if (!this.at(0, y, z) || !this.at(1, x, z) || !this.at(2, x, y)) return -1; const F = this.f, D = this.g; let m = 1e9, w = 0;
    for (let k = 0; k < 3; k++) { const c = k === 0 ? x : k === 1 ? y : z; for (let e = 0; e < 2; e++) { const g = k * 2 + e, a = D[g * 2], b = D[g * 2 + 1], d = (F[g] + (e ? c : -c)) / Math.sqrt(1 + a * a + b * b); if (d < m) { m = d; w = g; } } }
    if (out) { const k = w >> 1, M = this.m[k], a = D[w * 2], b = D[w * 2 + 1], l = 1 / Math.sqrt(1 + a * a + b * b); out[k] = (w & 1 ? -1 : 1) * l; out[M.a] = -a * l; out[M.b] = -b * l; }
    return m;
  }
  /** 表面取樣點：角和稜線先挑（約 15 公分一點），平面約 30 公分一點 */
  points() {
    const C = [], q = [0, 0, 0], dir = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a || b || c) { const l = .09 / Math.hypot(a, b, c); dir.push([a * l, b * l, c * l]); }
    this.m.forEach((M, k) => { for (let e = 0; e < 2; e++) for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) { const v = (e ? M.L : M.H)[j * M.w + i]; if (v < -99) continue; q[M.a] = this.o[M.a] + i * G; q[M.b] = this.o[M.b] + j * G; q[k] = e ? -v : v; if (this.depth(q[0], q[1], q[2]) < -.012) continue; let n = 0; for (const d of dir) if (this.depth(q[0] + d[0], q[1] + d[1], q[2] + d[2]) > 0) n++; C.push([q[0], q[1], q[2], n / 26]); } });
    C.sort((a, b) => a[3] - b[3]); const H = new Map(), P = [], S = .3, key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791;
    for (const c of C) { const r = c[3] < .36 ? .15 : c[3] < .44 ? .2 : .3, i = Math.floor(c[0] / S), j = Math.floor(c[1] / S), k = Math.floor(c[2] / S); let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (let d = -1; d < 2 && ok; d++) for (const p of H.get(key(i + a, j + b, k + d)) || []) if (Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r) { ok = false; break; } if (!ok) continue; const h = key(i, j, k); if (!H.has(h)) H.set(h, []); H.get(h).push(c); P.push(c); }
    const o = new Float32Array(P.length * 3); P.forEach((p, i) => { o[i * 3] = p[0]; o[i * 3 + 1] = p[1]; o[i * 3 + 2] = p[2]; }); return o;
  }
}
/* 石頭的稜線與尖角（世界座標），存在石頭物件上重複用 */
const FT = new Map();
export function feat(c) {
  if (c.fp) return c.fp; const TG = globalThis.TG, det = c.r > 1.6 ? 3 : c.r > .3 ? 2 : 1, k = c.shape * 4 + det; let U = FT.get(k);
  if (!U) { const g = TG.rockGeo(c.shape, det), n = g.p.length / 3, s = new Float32Array(n).fill(1); for (let i = 0; i < g.i.length; i += 3) for (let e = 0; e < 3; e++) { const a = g.i[i + e], b = g.i[i + (e + 1) % 3], d = g.n[a * 3] * g.n[b * 3] + g.n[a * 3 + 1] * g.n[b * 3 + 1] + g.n[a * 3 + 2] * g.n[b * 3 + 2]; s[a] = Math.min(s[a], d); s[b] = Math.min(s[b], d); }
    const lim = det === 1 ? 2 : [...s].sort((a, b) => a - b)[Math.min(n - 1, Math.floor(n * (det === 3 ? .3 : .55)))], o = []; for (let i = 0; i < n; i++) if (s[i] <= lim) o.push(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); FT.set(k, U = new Float32Array(o)); }
  const m = c.m, o = c.fp = new Float32Array(U.length); for (let i = 0; i < U.length; i += 3) { const a = U[i] * c.r, b = U[i + 1] * c.r, d = U[i + 2] * c.r; o[i] = c.x + m[0] * a + m[1] * b + m[2] * d; o[i + 1] = c.y + m[3] * a + m[4] * b + m[5] * d; o[i + 2] = c.z + m[6] * a + m[7] * b + m[8] * d; } return o;
}
