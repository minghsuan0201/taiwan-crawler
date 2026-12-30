/* 車身實心外形：從車模的三角形投影出六張表面深度圖（左右、上下、前後），給物理當實心車身用。座標同車身（x 右、y 上、-z 前，原點重心） */
const G = .05, BIG = 1e3;
/** 灰階閉運算：把比 2r 格窄的縫補起來（保桿和車身的縫、管架） */
function close(A, w, h, r) {
  const run = (src, f, hz) => { const o = new Float32Array(src.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = src[j * w + i]; for (let k = -r; k <= r; k++) { const a = hz ? i + k : i, b = hz ? j : j + k, v = a < 0 || b < 0 || a >= w || b >= h ? -BIG : src[b * w + a]; m = f(m, v); } o[j * w + i] = m; } return o; };
  return run(run(run(run(A, Math.max, 1), Math.max, 0), Math.min, 1), Math.min, 0);
}
export class Shell {
  /** parts：[頂點陣列, 要略過的範圍[[起,迄],…]]；o：{ gap 補縫格數, buggy } */
  constructor(parts, o = {}) { const w = this.make(parts, o); if (o.slow) this.work = w; else for (const _ of w); }
  /** 分段做：每 yield 一次就可以先停下來（朋友的車分好幾格算，畫面才不會頓） */
  *make(parts, o) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], T = []; for (const [P, sk = []] of parts) for (let i = 0; i + 8 < P.length; i += 9) { if (i % 9000 === 8991) yield; if (sk.some(s => i >= s[0] && i < s[1])) continue; const t = [P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4], P[i + 5], P[i + 6], P[i + 7], P[i + 8]]; T.push(t); for (let c = 0; c < 9; c++) { const a = c % 3; if (t[c] < lo[a]) lo[a] = t[c]; if (t[c] > hi[a]) hi[a] = t[c]; } } yield;
    const r = o.gap ?? 2, pad = r + 2; this.lo = lo; this.hi = hi; this.n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / G) + 1 + pad * 2); this.o = lo.map(v => v - pad * G);
    const X = [[1, 2], [0, 2], [0, 1]]; this.m = []; for (let k = 0; k < 3; k++) { const [a, b] = X[k]; // 每軸一張：hi＝最外側、lo＝另一側（存成負值，兩張都取最大）
      const w = this.n[a], h = this.n[b], oa = this.o[a], ob = this.o[b], H = new Float32Array(w * h).fill(-BIG), L = new Float32Array(w * h).fill(-BIG), S = [H.slice(), L.slice()], put = (A, q, v) => { if (v > A[q]) A[q] = v; };
      let cnt = 0; for (const t of T) { if (++cnt % 300 === 0) yield; const ax = (t[a] - oa) / G, ay = (t[b] - ob) / G, bx = (t[3 + a] - oa) / G, by = (t[3 + b] - ob) / G, cx = (t[6 + a] - oa) / G, cy = (t[6 + b] - ob) / G, za = t[k], zb = t[3 + k], zc = t[6 + k], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (Math.abs(D) > 1e-6) for (let j = Math.ceil(Math.min(ay, by, cy)); j <= Math.max(ay, by, cy); j++) for (let i = Math.ceil(Math.min(ax, bx, cx)); i <= Math.max(ax, bx, cx); i++) { const u = ((i - ax) * (cy - ay) - (cx - ax) * (j - ay)) / D, v = ((bx - ax) * (j - ay) - (i - ax) * (by - ay)) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const z = za + (zb - za) * u + (zc - za) * v, q = j * w + i; put(H, q, z); put(L, q, -z); }
        /* 比一格細的零件不一定蓋到格點，沿邊取樣補上 */ for (let e = 0; e < 3; e++) { const p = e * 3, q = (e + 1) % 3 * 3, l = Math.hypot(t[p + a] - t[q + a], t[p + b] - t[q + b]), n = Math.max(1, Math.ceil(l / G)); for (let s = 0; s < n; s++) { const f = s / n, x = t[p + a] + (t[q + a] - t[p + a]) * f, y = t[p + b] + (t[q + b] - t[p + b]) * f, z = t[p + k] + (t[q + k] - t[p + k]) * f, c = Math.round((y - ob) / G) * w + Math.round((x - oa) / G); put(S[0], c, z); put(S[1], c, -z); } } }
      for (let i = 0; i < H.length; i++) if (H[i] < -99) { H[i] = S[0][i]; L[i] = S[1][i]; }
      yield; const H2 = close(H, w, h, r); yield; this.m.push({ a, b, w, h, H: H2, L: close(L, w, h, r) }); yield; }
    this.f = new Float64Array(6); this.g = new Float64Array(12); this.pts = yield* this.points(); this.work = null;
  }
  /** 一張圖在 (x,y) 的兩面深度與斜率；四個角裡沒有值的用最近的有值角代替，全空就回傳 false */
  at(k, u, v) {
    const M = this.m[k], x = (u - this.o[M.a]) / G, y = (v - this.o[M.b]) / G, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= M.w - 1 || j >= M.h - 1) return false;
    const s = x - i, t = y - j, q = j * M.w + i, near = M.H[q + (s > .5 ? 1 : 0) + (t > .5 ? M.w : 0)]; if (near < -99) return false; const F = this.f, D = this.g;
    for (let e = 0; e < 2; e++) { const A = e ? M.L : M.H, nv = A[q + (s > .5 ? 1 : 0) + (t > .5 ? M.w : 0)]; let a = A[q], b = A[q + 1], c = A[q + M.w], d = A[q + M.w + 1]; if (a < -99) a = nv; if (b < -99) b = nv; if (c < -99) c = nv; if (d < -99) d = nv; const g = k * 2 + e; F[g] = (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t; D[g * 2] = ((b - a) * (1 - t) + (d - c) * t) / G; D[g * 2 + 1] = ((c - a) * (1 - s) + (d - b) * s) / G; }
    return true;
  }
  /** 穿入深度：正值＝在車身裡；out＝外表面法線（車身座標） */
  depth(x, y, z, out, flat) {
    const lo = this.lo, hi = this.hi; if (x < lo[0] - .05 || x > hi[0] + .05 || y < lo[1] - .05 || y > hi[1] + .05 || z < lo[2] - .05 || z > hi[2] + .05) return -1;
    if (!this.at(0, y, z) || !this.at(1, x, z) || !this.at(2, x, y)) return -1; const F = this.f, D = this.g; let m = 1e9, w = 0;
    for (let k = 0; k < 3; k++) { if (flat && k === 1) continue; /* flat＝只找水平的出口 */ const c = k === 0 ? x : k === 1 ? y : z; for (let e = 0; e < 2; e++) { const g = k * 2 + e, a = D[g * 2], b = D[g * 2 + 1], d = (F[g] + (e ? c : -c)) / Math.sqrt(1 + a * a + b * b); if (d < m) { m = d; w = g; } } }
    if (out) { const k = w >> 1, M = this.m[k], a = D[w * 2], b = D[w * 2 + 1], l = 1 / Math.sqrt(1 + a * a + b * b); out[k] = (w & 1 ? -1 : 1) * l; out[M.a] = -a * l; out[M.b] = -b * l; }
    return m;
  }
  /** 表面取樣點：角和稜線先挑（約 15 公分一點），平面約 30 公分一點 */
  *points() {
    const C = [], q = [0, 0, 0], dir = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a || b || c) { const l = .09 / Math.hypot(a, b, c); dir.push([a * l, b * l, c * l]); }
    for (let k = 0; k < 3; k++) { const M = this.m[k]; for (let e = 0; e < 2; e++) for (let j = 0; j < M.h; j++) { if (j % 3 === 2) yield; for (let i = 0; i < M.w; i++) { const v = (e ? M.L : M.H)[j * M.w + i]; if (v < -99) continue; q[M.a] = this.o[M.a] + i * G; q[M.b] = this.o[M.b] + j * G; q[k] = e ? -v : v; if (this.depth(q[0], q[1], q[2]) < -.012) continue; let n = 0; for (const d of dir) if (this.depth(q[0] + d[0], q[1] + d[1], q[2] + d[2]) > 0) n++; C.push([q[0], q[1], q[2], n / 26]); } } }
    C.sort((a, b) => a[3] - b[3]); const H = new Map(), P = [], S = .3, key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791;
    yield; let cn = 0; for (const c of C) { if (++cn % 500 === 0) yield; const r = c[3] < .36 ? .15 : c[3] < .44 ? .2 : .3, i = Math.floor(c[0] / S), j = Math.floor(c[1] / S), k = Math.floor(c[2] / S); let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (let d = -1; d < 2 && ok; d++) for (const p of H.get(key(i + a, j + b, k + d)) || []) if (Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r) { ok = false; break; } if (!ok) continue; const h = key(i, j, k); if (!H.has(h)) H.set(h, []); H.get(h).push(c); P.push(c); }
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

/** 各軸的前後位置（原點＝重心）。L＝前軸到後軸；六輪車的 L 是到兩根後軸的中間，bog＝兩根後軸的距離；拖車直接給 axz */
export const axles = s => s.axz || (s.T.length > 2 ? [-s.L * (1 - s.fw), s.L * s.fw - s.bog / 2, s.L * s.fw + s.bog / 2] : [-s.L * (1 - s.fw), s.L * s.fw]);
/** 靜止時的樣子，擺車模和朋友的車用 */
export const rest = s => ({ wheels: Array.from({ length: s.T.length * 2 }, (_, i) => ({ a: i >> 1, sd: i & 1 ? 1 : -1, x: (i & 1 ? 1 : -1) * s.T[i >> 1] / 2, z: 0, st: 0, rot: 0, defl: .03, contact: 0 })), hy: s.R - s.cg - .012, ax: axles(s), steer: 0 });
/** 前軸到最後一軸 */
export const wbase = s => { if (s.T.length === 2) return s.L; const a = axles(s); return a.length > 2 ? a[2] - a[0] : s.L; };
/* ---- 別人的車：車身實心外形＋每顆實心輪子，當成會動的障礙物 ---- */
/** 每顆輪子在車身座標的位置與輪軸：每顆 [x,y,z, 軸x,軸y,軸z] */
export function hubs(V, s, o) { for (let i = 0; i < V.wheels.length; i++) { const w = V.wheels[i], a = w.a, l = V.wheels[a * 2], r = V.wheels[a * 2 + 1], ph = s.sus[a] === 's' ? (r.z - l.z) / s.T[a] : -w.sd * w.z * .12, cs = Math.cos(w.st), sn = Math.sin(w.st), cp = Math.cos(ph), k = i * 6; o[k] = w.x; o[k + 1] = V.hy + w.z; o[k + 2] = V.ax[a]; o[k + 3] = cs * cp; o[k + 4] = Math.sin(ph); o[k + 5] = sn * cp; } return o; }
/** 兩台車互擋時，往上下推只差一點點就改往旁邊推，不然會從側面鑽進去 */
export const side = d => d * 2.5 + .06;
/** 車身：同樣的規則 */
export function hull(S, x, y, z, n) { const d = S.depth(x, y, z, n); if (d <= 0 || Math.abs(n[1]) < .6) return d; const f = S.depth(x, y, z, _f, true); if (f <= 0 || f > side(d)) return d; n[0] = _f[0]; n[1] = _f[1]; n[2] = _f[2]; return f; }
/** 點在哪顆輪子裡、多深；out＝輪子表面往外的方向 */
export function tyre(W, R, hw, x, y, z, out) { let m = -1; for (let k = 0; k < W.length; k += 6) { const a = x - W[k], b = y - W[k + 1], c = z - W[k + 2], q = a * W[k + 3] + b * W[k + 4] + c * W[k + 5], e = hw - Math.abs(q); if (e <= m) continue; const r2 = a * a + b * b + c * c - q * q, r = Math.sqrt(Math.max(r2, 1e-9)), f = R - r - Math.max(0, .035 - e) * .7; /* 胎肩是圓的 */ if (f <= m) continue; if (f < e) { m = f; const x1 = a - q * W[k + 3], y1 = b - q * W[k + 4], z1 = c - q * W[k + 5], rh = Math.hypot(x1, z1), h = Math.abs(y1) > r * .6 && rh > .02 ? Math.sqrt(Math.max(0, R * R - y1 * y1)) - rh : 9; if (h < side(f)) { m = h; if (out) { out[0] = x1 / rh; out[1] = 0; out[2] = z1 / rh; } } else if (out) { out[0] = x1 / r; out[1] = y1 / r; out[2] = z1 / r; } } else { m = e; if (out) { const g = q < 0 ? -1 : 1; out[0] = g * W[k + 3]; out[1] = g * W[k + 4]; out[2] = g * W[k + 5]; } } } return m; }
/** 輪胎表面的取樣點（輪子座標：軸向、切面兩個方向）：兩側胎肩、胎面、胎壁 */
const RING = (() => { const o = []; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); for (const [a, r] of [[-1, .97], [0, 1], [1, .97]]) o.push(a, c * r, s * r); if (i % 2) for (const a of [-1, 1]) o.push(a, c * .6, s * .6); } return new Float32Array(o); })();
/** 輪子 i 的取樣點換到車身座標，接在 L 後面 */
export function ring(W, i, R, hw, L) { const k = i * 6, a = W[k + 3], b = W[k + 4], c = W[k + 5], l = Math.hypot(a, b) || 1, ux = -b / l, uy = a / l, vx = b * 0 - c * uy, vy = c * ux, vz = a * uy - b * ux; for (let j = 0; j < RING.length; j += 3) { const q = RING[j] * hw, u = RING[j + 1] * R, v = RING[j + 2] * R; L.push(W[k] + a * q + ux * u + vx * v, W[k + 1] + b * q + uy * u + vy * v, W[k + 2] + c * q + vz * v); } }
export class Block {
  constructor(sh, s) { this.car = 1; this.sh = sh; this.s = s; this.mu = .45; this.W = new Float64Array(s.T.length * 12); this.v = [0, 0, 0]; this.n = [0, 0, 0]; this.lo = [0, 0, 0]; this.hi = [0, 0, 0]; this.fp = null; this.x = this.y = this.z = this.r = 0; this.R = null; this.kg = s.mass + 90; }
  /** 每影格更新位置、輪子、速度 */
  set(V) { const s = this.s, S = this.sh, W = hubs(V, s, this.W), hw = s.tw / 2, lo = this.lo, hi = this.hi; this.x = V.p[0]; this.y = V.p[1]; this.z = V.p[2]; this.R = V.R; this.v[0] = V.v[0]; this.v[1] = V.v[1]; this.v[2] = V.v[2]; let r = 0; for (let i = 0; i < 3; i++) { lo[i] = S.lo[i]; hi[i] = S.hi[i]; for (let k = 0; k < W.length; k += 6) { const e = i === 0 ? hw + .12 : s.R + .04; lo[i] = Math.min(lo[i], W[k + i] - e); hi[i] = Math.max(hi[i], W[k + i] + e); } r += Math.max(-lo[i], hi[i]) ** 2; } this.r = Math.sqrt(r); this.fp = null; return this; }
  local(x, y, z, o) { const R = this.R, a = x - this.x, b = y - this.y, c = z - this.z; o[0] = R[0] * a + R[3] * b + R[6] * c; o[1] = R[1] * a + R[4] * b + R[7] * c; o[2] = R[2] * a + R[5] * b + R[8] * c; return o; }
  box(l, m) { const a = this.lo, b = this.hi; return l[0] > a[0] - m && l[0] < b[0] + m && l[1] > a[1] - m && l[1] < b[1] + m && l[2] > a[2] - m && l[2] < b[2] + m; }
  /** 穿入深度，out＝世界座標往外的方向 */
  sdf(x, y, z, out) { const l = this.local(x, y, z, _l); if (!this.box(l, 0)) return -1; const a = l[0], b = l[1], c = l[2], n = this.n, t = tyre(this.W, this.s.R, this.s.tw / 2, a, b, c, _t), d = hull(this.sh, a, b, c, n), q = t > d ? _t : n, R = this.R; if (t <= 0 && d <= 0) return -1; out[0] = R[0] * q[0] + R[1] * q[1] + R[2] * q[2]; out[1] = R[3] * q[0] + R[4] * q[1] + R[5] * q[2]; out[2] = R[6] * q[0] + R[7] * q[1] + R[8] * q[2]; return Math.max(t, d); }
  /** 疊在一起時整台往哪邊推最快分開（俯視兩個長方形，水平方向）；o＝[x, z] */
  away(V, o) { const f = R => { const h = Math.hypot(R[2], R[8]) || 1; return [R[2] / h, R[8] / h]; }, a = f(V.R), b = f(this.R), s = V.s, t = this.s, dx = V.p[0] - this.x, dz = V.p[2] - this.z; let m = 1e9; for (const [x, z] of [[a[1], -a[0]], [b[1], -b[0]], a, b]) { const g = (u, q) => Math.abs(u[0] * x + u[1] * z) * q.len / 2 + Math.abs(u[1] * x - u[0] * z) * q.wid / 2, d = dx * x + dz * z, e = g(a, s) + g(b, t) - Math.abs(d); if (e < m - .02) { m = e; const k = d < 0 ? -1 : 1; o[0] = x * k; o[1] = z * k; } } return o; }
  /** 車身與輪子的表面點（世界座標），一格算一次 */
  pts() { if (this.fp) return this.fp; const P = this.sh.pts, L = this._L ||= []; L.length = 0; for (let i = 0; i < this.W.length / 6; i++) ring(this.W, i, this.s.R, this.s.tw / 2, L); const n = P.length, o = this._fp?.length === n + L.length ? this._fp : (this._fp = new Float32Array(n + L.length)), R = this.R; for (let i = 0; i < o.length; i += 3) { const A = i < n ? P : L, j = i < n ? i : i - n, a = A[j], b = A[j + 1], c = A[j + 2]; o[i] = this.x + R[0] * a + R[1] * b + R[2] * c; o[i + 1] = this.y + R[3] * a + R[4] * b + R[5] * c; o[i + 2] = this.z + R[6] * a + R[7] * b + R[8] * c; } return this.fp = o; }
}
const _l = [0, 0, 0], _t = [0, 0, 0], _f = [0, 0, 0];
