/* 現成車身的加工：照實車照片，用程式把門縫、壓筋、字、燈具細節貼在模型表面上。全部併進原本的材質，不多下載、不多畫幾批 */
import * as THREE from 'three';
import { Kit, V3, PI, cl } from './carkit.js'; import { twin, disc } from './wheels.js';
/** 查車身表面：從外面往裡看，回傳最外層那一點和法線。side(z,y,左右)、front/back(x,y)、top(x,z) */
export function surf(K, mats = ['paint', 'hood', 'trim', 'gloss']) {
  const T = [], C = .06, G = [new Map(), new Map(), new Map()];
  for (const k of mats) { const b = K.b.get(k); if (!b) continue; for (let i = 0; i < b.p.length; i += 9) { const p = b.p, t = T.length; T.push([b, i]); for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, U = [p[i + u], p[i + 3 + u], p[i + 6 + u]], W = [p[i + v], p[i + 3 + v], p[i + 6 + v]]; if (Math.abs((U[1] - U[0]) * (W[2] - W[0]) - (U[2] - U[0]) * (W[1] - W[0])) < 1e-7) continue; for (let x = Math.floor(Math.min(...U) / C); x <= Math.floor(Math.max(...U) / C); x++) for (let y = Math.floor(Math.min(...W) / C); y <= Math.floor(Math.max(...W) / C); y++) { const q = x * 4096 + y; let l = G[a].get(q); if (!l) G[a].set(q, l = []); l.push(t); } } } }
  const hit = (a, U, W, s, ok) => { const u = (a + 1) % 3, v = (a + 2) % 3; let best = null, d = -1e9; for (const t of G[a].get(Math.floor(U / C) * 4096 + Math.floor(W / C)) || []) { const [b, i] = T[t], p = b.p, ax = p[i + u], ay = p[i + v], bx = p[i + 3 + u] - ax, by = p[i + 3 + v] - ay, cx = p[i + 6 + u] - ax, cy = p[i + 6 + v] - ay, D = bx * cy - cx * by, x = U - ax, y = W - ay, e = (x * cy - cx * y) / D, f = (bx * y - x * by) / D; if (e < -.001 || f < -.001 || e + f > 1.001) continue; const w = p[i + a] + e * (p[i + 3 + a] - p[i + a]) + f * (p[i + 6 + a] - p[i + a]); if (w * s <= d || ok && !ok(w)) continue; d = w * s; const n = b.n, g = 1 - e - f, N = [0, 1, 2].map(c => g * n[i + c] + e * n[i + 3 + c] + f * n[i + 6 + c]), l = Math.hypot(...N) * (N[a] * s < 0 ? -1 : 1) || 1, P = []; P[a] = w; P[u] = U; P[v] = W; best = { p: P, n: N.map(c => c / l) }; } return best; };
  return { side: (z, y, s = 1, ok) => hit(0, y, z, s, ok), front: (x, y, ok) => hit(2, x, y, -1, ok), back: (x, y, ok) => hit(2, x, y, 1, ok), top: (x, z, ok) => hit(1, z, x, 1, ok) };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(c => c / l); };
/** 沿表面走的細條。P 是 [u,v] 折線，at(u,v) 查表面；prof 是斷面 [[離中線, 凸起], …]。表面突然跳開的地方自動斷開 */
export function strip(K, mat, P, at, prof, o = {}) {
  const Q = [], d = (o.d || .035) / Math.max(.6, Kit.q); for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let j = 0; j < n; j++) Q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } Q.push(P[P.length - 1]);
  let run = []; const J = o.jump ?? .03, flush = () => { if (run.length > 1) { const R = run.map((h, i) => { const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], t = unit(sub(b.p, a.p)), w = unit(cross(h.n, t)); return prof.map(([x, y]) => [0, 1, 2].map(c => h.p[c] + w[c] * x + h.n[c] * y)); }); for (let j = 0; j < prof.length - 1; j++) K.grid(mat, R.map(r => [r[j], r[j + 1]])); } run = []; };
  for (const q of Q) { const h = at(...q), l = run[run.length - 1]; if (!h) { flush(); continue; } if (l && Math.hypot(...sub(h.p, l.p)) > d + J) flush(); run.push(h); } flush();
}
/** 板件接縫：黑色細縫，兩邊各一條微微翻起的漆邊，會有真的反光 */
export function seam(K, P, at, w = .006, o = {}) { strip(K, 'line', P, at, [[-w / 2, .0030], [w / 2, .0030]], o); if (Kit.q >= 1 && !o.bare) for (const s of [-1, 1]) strip(K, o.mat || 'paint', P, at, [[s * w / 2, .0028], [s * (w / 2 + .0012), .0042], [s * (w / 2 + .008), .0002]], o); }
/** 壓筋：板子上凸起來的長條 */
export function rib(K, P, at, w = .03, h = .006, o = {}) { strip(K, o.mat || 'paint', P, at, [[-w / 2, -.001], [-w / 2 + h * 1.2, h], [w / 2 - h * 1.2, h], [w / 2, -.001]], o); }
/* 筆畫字母：0–1 的方格，每筆一條折線 */
const GL = { T: [.62, [[0, 1], [.62, 1]], [[.31, 1], [.31, 0]]], H: [.62, [[.06, 0], [.06, 1]], [[.56, 0], [.56, 1]], [[.06, .5], [.56, .5]]], A: [.68, [[0, 0], [.34, 1], [.68, 0]], [[.13, .32], [.55, .32]]], R: [.62, [[.06, 0], [.06, 1], [.44, 1], [.56, .88], [.56, .62], [.44, .5], [.06, .5]], [[.30, .5], [.58, 0]]], 4: [.60, [[.44, 0], [.44, 1], [0, .32], [.60, .32]]], X: [.56, [[0, 0], [.56, 1]], [[0, 1], [.56, 0]]] };
/** 立體字：從 (u0,v0) 開始、字高 h；dir＝u 往哪邊走才讀得順 */
export function word(K, s, u0, v0, h, at, o = {}) { const w = h * (o.w || .17), t = o.t || .004; let u = u0; for (const c of s) { const g = GL[c]; for (const L of g.slice(1)) strip(K, o.mat || 'chrome', L.map(p => [u + (o.dir || 1) * p[0] * h, v0 + p[1] * h]), at, [[-w / 2, 0], [-w / 2, t], [w / 2, t], [w / 2, 0]], { d: h, jump: .05 }); u += (o.dir || 1) * (g[0] + .24) * h; } return u; }
/** 圓頭燈：外圈放射紋反光碗、內圈深碗、燈泡遮罩、透明玻璃。z 是玻璃邊緣的位置 */
export function lamp(K, x, y, z, r, o = {}) {
  const lo = Kit.q < 1, n = lo ? 20 : 48, D = { m: 1 }, ring = (rr, zz, fl = 0) => Array.from({ length: n + 1 }, (_, j) => { const a = -j / n * 2 * PI, k = rr * (1 + (j & 1 ? fl : 0)); return [x + Math.cos(a) * k, y + Math.sin(a) * k, z + zz]; }), dp = o.depth ?? .045;
  K.grid('gloss', [ring(r * 1.10, o.skirt ?? .030), ring(r * 1.10, -.006), ring(r * 1.04, -.012), ring(r * .97, -.006), ring(r * .95, .008)], D); if (o.rim) K.ring(o.rim, r * 1.03, .0045, 'z', x, y, z - .010, { m: 1, seg: 44, ts: 6 });
  K.grid('chrome', [ring(r * .95, .006), ring(r * .80, .020, .02), ring(r * .66, .014, .03)], D); K.grid('gloss', [ring(r * .67, .013), ring(r * .63, .008), ring(r * .60, .012)], D); { const R = []; for (let i = 0; i <= 6; i++) { const t = i / 6; R.push(ring(r * (.60 - .46 * t), .012 + (dp - .012) * (1 - (1 - t) ** 2))); } R.push(ring(.0005, dp)); K.grid('head', R, D); }
  K.cyl('chrome', r * .13, r * .10, dp * .55, 'z', x, y, z + dp * .62, { m: 1, seg: 16 }); K.cyl('gloss', r * .105, r * .105, .004, 'z', x, y, z + dp * .33, { m: 1, seg: 16 }); if (!lo) for (const a of [0, PI]) K.rod('chrome', [x + Math.cos(a) * r * .12, y, z + dp * .5], [x + Math.cos(a) * r * .55, y, z + .020], .0022, { m: 1, seg: 5 });
  const L = []; for (let j = 0; j <= 6; j++) { const t = j / 6; L.push(ring(Math.max(.0005, r * .97 * t), -.004 - r * (o.dome ?? .16) * (1 - t * t))); } K.grid('lens', L, D);
}
/** 方形封閉式頭燈：銀框、直條紋反光碗、透明玻璃 */
export function square(K, x, y, z, w, h) {
  const lo = Kit.q < 1, n = lo ? 20 : 48, D = { m: 1 }, P = (v, k) => Math.sign(v) * Math.abs(v) ** k, ring = (s, zz, e = .28) => Array.from({ length: n + 1 }, (_, i) => { const g = -i / n * 2 * PI; return [x + P(Math.cos(g), e) * w / 2 * s, y + P(Math.sin(g), e) * h / 2 * s, z + zz]; });
  K.grid('gloss', [ring(1.02, .030), ring(1.02, -.004), ring(.97, -.010), ring(.92, -.004)], D); K.grid('chrome', [ring(.92, -.004), ring(.89, -.007), ring(.86, .002)], D);
  { const c = lo ? 8 : 26, R = []; for (let j = 0; j <= 4; j++) { const v = j / 4 * 2 - 1; R.push(Array.from({ length: c + 1 }, (_, i) => { const u = i / c * 2 - 1, q = Math.max(u * u, v * v); return [x + u * w * .44, y + v * h * .44, z + .022 - .018 * q * q - (i & 1 ? .0030 : 0)]; })); } K.grid('chrome', R, D); }
  { const r = Math.min(w, h) * .26, R = []; for (let i = 0; i <= 4; i++) { const t = i / 4; R.push(Array.from({ length: (lo ? 12 : 24) + 1 }, (_, j) => { const a = -j / (lo ? 12 : 24) * 2 * PI, q = Math.max(.0004, r * (1 - t)); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + .012 + .010 * Math.sqrt(1 - (1 - t) ** 2)]; })); } K.grid('head', R, D); K.ring('chrome', r, .0028, 'z', x, y, z + .012, { m: 1, seg: 24, ts: 5 }); }
  K.grid('lens', [ring(.90, -.004), ring(.60, -.009), ring(.001, -.011)], D);
}
/** 一片柵網：x0–x1、y0–y1 之間 nx 條直的、ny 條橫的 */
export function net(K, mat, x0, x1, y0, y1, z, nx, ny, w = .006, o = {}) { const at = (x, y) => ({ p: [x, y, z + (o.f ? o.f(x, y) : 0)], n: [0, 0, -1] }), p = [[-w / 2, 0], [0, w * .6], [w / 2, 0]], c = o.clip || ((x, y) => true); if (Kit.q < 1) { nx = Math.ceil(nx / 2); ny = Math.ceil(ny / 2); } const go = (a, b, d) => { let run = null; for (let i = 0; i <= 12; i++) { const q = [a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12]; if (c(...q)) (run ||= []).push(q); else { if (run?.length > 1) strip(K, mat, [run[0], run[run.length - 1]], at, p, { d }); run = null; } } if (run?.length > 1) strip(K, mat, [run[0], run[run.length - 1]], at, p, { d }); }; for (let i = 1; i <= nx; i++) { const x = x0 + (x1 - x0) * i / (nx + 1); go([x, y0], [x, y1], o.d || .5); } for (let i = 1; i <= ny; i++) { const y = y0 + (y1 - y0) * i / (ny + 1); go([x0, y], [x1, y], o.d || .5); } }
/** 一顆六角螺絲（朝 ax 方向） */
export const bolt = (K, x, y, z, ax = 'z', r = .009, o = {}) => { if (Kit.q >= 1) K.cyl(o.mat || 'steel', r, r * .92, .009, ax, x, y, z, { m: o.m ?? 1, seg: 6 }); };
const fil = (P, r) => { const o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(b[2] ?? r, la * .45, lc * .45); for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; o.push([0, 1].map(j => u * u * (b[j] + (a[j] - b[j]) * q / la) + 2 * u * t * b[j] + t * t * (b[j] + (c[j] - b[j]) * q / lc))); } } o.push(P[P.length - 1]); return o; };
const both = f => { for (const s of [-1, 1]) f(s); };

/* ---- Thar（2020 年硬頂三門） ---- */
export const thar = {
  /* 葉子板上的白方塊換成真的燈組；霧燈原本是白球 */
  mat: { drl: null }, bmat: { lens: null },
  /* 內襯在前擋上緣和 A 柱會戳出車漆，往車內縮一點 */ lining: p => p[2] < 1.07 && p[1] > 1.36 ? [p[0] * (Math.abs(p[0]) > .56 ? .970 : 1), p[1] - (p[1] > 1.66 ? .014 : 0), p[2] + .024] : p,
  body(K, F) {
    const S = surf(K), sd = s => (z, y) => S.side(z, y, s, x => x * s > .55), hi = Kit.q >= 1;
    lamp(K, .497, 1.005, -.462, .092, { depth: .070, skirt: .11, rim: hi ? 'chrome' : 0 });
    /* 水箱罩直條前緣的銀色飾條：直條在一半高的地方往後折 */ for (const x of [-.268, -.156, -.044, .060, .172, .276]) strip(K, 'chrome', [[x, .738], [x, .862], [x, .882], [x, 1.058]], (u, v) => ({ p: [u, v, -.4965 + Math.max(0, v - .872) * .600], n: unit([0, .25, -1]) }), [[-.0075, -.004], [-.0050, .004], [.0050, .004], [.0075, -.004]], { d: .06 });
    both(s => { const a = sd(s); seam(K, fil([[.790, 1.225], [.800, .600], [1.795, .600], [1.815, .80], [1.822, 1.725]], .07), a, .0065);
      word(K, 'THAR', s > 0 ? .712 : .545, 1.030, .046, a, { dir: -s, mat: 'chrome', w: .20 }); for (const y of [1.020, 1.086]) strip(K, 'chrome', [[.540, y], [.716, y]], a, [[-.0026, .003], [.0026, .003]]);
      word(K, '4X4', s > 0 ? 2.870 : 2.690, 1.120, .060, a, { dir: -s, mat: 'chrome', w: .22 });
      const g = a(1.60, 1.150); if (g && hi) K.cyl('gloss', .011, .011, .006, 'x', g.p[0] + s * .002, 1.150, 1.735, { seg: 14 }); });
    /* 輪眉側燈、引擎蓋的橡膠扣、天線 */ F.pod(K, 'turn', .022, .024, .072, .800, 1.043, .075, { e: 4 }); F.pod(K, 'trim', .046, .056, .060, .620, 1.096, -.255, { e: 3 });
    K.soft('ant', () => { K.cyl('trim', .014, .019, .026, 'y', -.560, 1.262, .640, { seg: 14 }); K.rod('trim', [-.560, 1.27, .640], [-.572, 1.52, .700], .0028, { seg: 6 }); });
    /* 後側窗：黑色窗框，把原模型窗角那個缺口蓋掉 */ both(s => strip(K, 'trim', [...fil([[2.40, 1.366], [2.032, 1.362], [1.985, 1.722], [2.838, 1.722], [2.838, 1.374], [2.40, 1.366]], .060)], (z, y) => ({ p: [s * (.8045 - .0888 * y), y, z], n: [s * .996, .088, 0] }), [[-.018, -.030], [-.018, .001], [-.015, .004], [.015, .004], [.018, .001], [.018, -.030]], { d: .10 }));
    /* 前擋一圈膠條：原模型上緣和兩個角是破的 */ strip(K, 'trim', fil([[-.634, 1.365], [-.600, 1.698], [.600, 1.698], [.634, 1.365]], .035), (x, y) => ({ p: [x, y, Math.min(.938, .817 + (y - 1.38) * .404)], n: [0, .27, -.963] }), [[-.024, -.022], [-.021, .001], [-.016, .004], [.016, .004], [.021, .001], [.024, -.022]], { d: .3 });
    { /* 雨刷下面的進氣飾板：原模型這裡的邊緣是破的，做一塊完整的蓋過去 */ const R = [[1.258, .752], [1.300, .757], [1.332, .772], [1.354, .794], [1.358, .812]]; K.grid('trim', R.map(([y, z]) => [-.668, -.655, -.22, .22, .655, .668].map((x, i) => [x, y, z + (i % 5 ? 0 : .022)]))); if (hi) for (const x of [-.44, 0, .44]) for (const [y, z] of [[1.307, .758], [1.320, .764]]) K.box('line', .30, .004, .006, x, y, z, { r: .001 }); }
    { /* 葉子板燈組：黑殼、上緣日行燈、下面方向燈、透明罩。照原本方塊那個斜面擺 */ const t = [Math.asin(.52), 0, 0], at = (u, v, d) => [.745 + u, .968 + v * .856 + d * .515, -.4345 + v * .515 + d * .856 * -1], bx = (m, w, h, dp, u, v, d, r = .003) => { const [x, y, z] = at(u, v, d); K.box(m, w, h, dp, x, y, z, { m: 1, rot: t, r }); };
      bx('gloss', .128, .116, .060, 0, 0, -.022, .010); for (const [u, v, w, h] of [[0, .050, .118, .008], [0, -.050, .118, .008], [-.056, 0, .008, .10], [.056, 0, .008, .10]]) bx('gloss', w, h, .014, u, v, .012, .003); bx('chrome', .098, .084, .004, 0, 0, .0085); for (let i = 0; i < 4; i++) bx('gloss', .098, .004, .008, 0, .036 - i * .012, .012, .001);
      bx('drl', .090, .010, .008, .002, -.034, .013); bx('drl', .010, .040, .008, .042, -.018, .013); bx('turn', .070, .022, .007, -.008, -.014, .012); bx('lens', .106, .094, .004, 0, 0, .0185, .001); }
  },
  fbump(K, F) { /* 霧燈：黑色凹框、反光碗、玻璃 */ lamp(K, .738, .618, -.588, .043, { depth: .046, dome: .06 }); K.ring('trim', .057, .011, 'z', .738, .618, -.580, { m: 1, seg: 28, ts: 8, rot: [0, -.30, 0] }); F.hook(K, .33, .470, -.560, 'steel'); },
  rear(K, F) {
    const S = surf(K, ['paint']), a = (x, y) => S.back(x, y, z => z > 2.9); seam(K, fil([[-.530, 1.268], [-.530, .668], [.530, .668], [.530, 1.268]], .06), a, .0065);
    /* 尾燈：黑框 */ for (const [y, w, h] of [[1.076, .124, .009], [1.013, .108, .006], [.942, .108, .006], [.872, .124, .009]]) K.box('gloss', w, h, .016, .612, y, 3.162, { m: 1, r: .003 }); for (const x of [.553, .671]) K.box('gloss', .009, .205, .016, x, .974, 3.162, { m: 1, r: .003 });
    /* 備胎上方的第三煞車燈、尾門鉸鏈、後雨刷 */ K.tube('trim', [[0, 1.19, 3.13], [0, 1.36, 3.155], [0, 1.468, 3.17], [0, 1.490, 3.22]], .013, { bend: .05, seg: 8 }); F.pod(K, 'gloss', .200, .036, .050, 0, 1.494, 3.235, { m: 0, e: 5 }); F.pod(K, 'stop', .172, .020, .012, 0, 1.494, 3.259, { m: 0, e: 6 });
    for (const y of [.76, 1.13]) { const h = a(.53, y); if (h) { K.cyl('trim', .014, .014, .070, 'y', .545, y, h.p[2] + .012, { seg: 12 }); F.pod(K, 'trim', .110, .044, .018, .488, y, h.p[2] + .008, { m: 0, e: 5 }); } }
    F.pod(K, 'trim', .060, .040, .044, -.300, 1.300, 3.098, { m: 0, e: 3 }); K.rod('trim', [-.300, 1.300, 3.122], [-.055, 1.395, 3.098], .006, { seg: 6 }); K.rod('trim', [-.200, 1.310, 3.108], [.120, 1.445, 3.088], .005, { seg: 6 });
  },
  face: (K, rr, h, m) => twin(K, rr, h, m)
};

/* ---- Pinzgauer 710（軟篷四輪） ---- */
export const pinz = {
  body(K, F) {
    const S = surf(K, ['paint', 'hood', 'trim']), sd = s => (z, y) => S.side(z, y, s, x => x * s > .80), fr = (x, y) => S.front(x, y, z => z < -.7), tp = (x, z) => S.top(x, z), hi = Kit.q >= 1;
    lamp(K, .572, .890, -1.218, .088, { depth: .034, rim: 'chrome', dome: .20 });
    /* 燈的鋼管護架：從水箱罩旁邊繞過頭燈、方向燈，折回車側 */ K.tube('trim', [[.462, 1.034, -1.180], [.462, 1.034, -1.292], [.888, 1.034, -1.292], [.905, 1.034, -1.050]], .0105, { m: 1, bend: .045, seg: 8 }); K.tube('trim', [[.888, 1.034, -1.285], [.888, .770, -1.285]], .0105, { m: 1, seg: 8 }); K.tube('trim', [[.888, .845, -1.285], [.905, .845, -1.050]], .0105, { m: 1, seg: 8 });
    /* 車頭斜板、駕駛室頂的壓筋 */ for (const x of [.545, .640, .735]) both(s => rib(K, [[s * x, 1.150], [s * x, 1.400]], fr, .026, .006)); for (const x of [-.56, -.28, 0, .28, .56]) rib(K, [[x, -.56], [x, .33]], tp, .050, .008);
    both(s => { const a = sd(s); seam(K, fil([[.140, 1.965], [.140, 1.015], [-.385, 1.015], [-.545, .735], [-.745, .735], [-.745, 1.435]], .05), a, .008); rib(K, [[-.690, 1.150], [.095, 1.150]], a, .034, .006);
      for (const y of [.82, 1.33]) { const h = a(-.70, y); if (h) { K.cyl('trim', .012, .012, .085, 'y', h.p[0] + s * .012, y, -.752, { seg: 10 }); F.pod(K, 'paint', .014, .040, .105, h.p[0] + s * .005, y, -.690, { m: 0, e: 5 }); } }
      for (const z of [.52, 2.98]) { const h = a(z, 1.135); if (h) { K.cyl('gloss', .026, .026, .008, 'x', h.p[0] + s * .004, 1.135, z, { seg: 20 }); K.cyl('turn', .021, .019, .008, 'x', h.p[0] + s * .009, 1.135, z, { seg: 20 }); } } });
    { /* 車篷：弓架撐起來的橫稜、後角的穿繩、後窗的包邊 */ const T = surf(K, ['tarp']); for (const z of [.78, 1.48, 2.18, 2.86]) rib(K, [[-.76, z], [.76, z]], (x, zz) => T.top(x, zz), .060, .010, { mat: 'tarp' });
      const b = (x, y) => T.back(x, y, z => z > 3), W = [[-.300, 1.500], [-.300, 1.770], [.300, 1.770], [.300, 1.500]]; for (let i = 0; i < 4; i++) rib(K, [W[i], W[(i + 1) % 4]], b, .026, .009, { mat: 'trim' }); K.grid('gloss', [[[-.300, 1.500, 3.176], [.300, 1.500, 3.176]], [[-.300, 1.770, 3.176], [.300, 1.770, 3.176]]], {});
      both(s => { const P = []; for (let i = 0; i <= 8; i++) { const y = 1.430 + i * .062, h = i & 1 ? T.side(3.045, y, s, x => x * s > .6) : b(s * .775, y); if (h) P.push([0, 1, 2].map(c => h.p[c] + h.n[c] * .006)); } const e = y => [s * (.853 - Math.max(0, y - 1.5) * .11), y, 3.160]; for (let i = 0; i < P.length - 1; i++) { const m = e((P[i][1] + P[i + 1][1]) / 2); K.rod('trim', P[i], m, .0042, { seg: 5 }); K.rod('trim', m, P[i + 1], .0042, { seg: 5 }); if (hi) K.cyl('steel', .010, .010, .004, i & 1 ? 'x' : 'z', ...P[i], { seg: 10 }); } }); }
    K.soft('mirror', () => { K.tube('trim', [[.862, 1.655, -.712], [.95, 1.675, -.722], [1.020, 1.650, -.728]], .009, { m: 1, bend: .04 }); });
  },
  fbump(K, F) { /* 保桿：螺絲、拖車鉤座、腳踏管 */ for (const x of [.24, .40, .80]) for (const y of [.697, .755]) bolt(K, x, y, -1.318, 'z', .010, { mat: 'metal' }); K.box('steel', .17, .066, .06, 0, .728, -1.332, { r: .008 }); K.box('steel', .13, .012, .075, 0, .766, -1.372, { r: .004 }); K.box('steel', .13, .012, .075, 0, .690, -1.372, { r: .004 }); K.cyl('metal', .013, .013, .115, 'y', 0, .730, -1.385, { seg: 12 }); K.ring('metal', .017, .004, 'x', 0, .800, -1.385, { seg: 14, ts: 6 });
    K.tube('trim', [[.560, .680, -1.225], [.560, .565, -1.255], [.800, .565, -1.235], [.800, .680, -1.170]], .012, { m: 1, bend: .05, seg: 8 }); },
  rear(K, F, md) {
    const S = surf(K, ['paint']), b = (x, y) => S.back(x, y, z => z > 3); both(s => seam(K, fil([[s * .795, 1.375], [s * .795, 1.020]], .03), b, .008)); for (const y of [1.150]) both(s => rib(K, [[s * .43, y], [s * .765, y]], b, .034, .007));
    /* 尾燈護架、拖車鉤 */ for (const y of [.795, .625]) K.tube('trim', [[.462, y, 3.13], [.462, y, 3.238], [.915, y, 3.238], [.915, y, 3.07]], .0115, { m: 1, bend: .045, seg: 8 }); for (const x of [.475, .905]) K.rod('trim', [x, .795, 3.236], [x, .625, 3.236], .0115, { m: 1, seg: 8 });
    K.box('trim', .400, .030, .026, .660, .998, 3.156, { m: 1, r: .005 }); /* 原模型這條飾條是歪的，蓋過去 */ for (const x of [.52, .72]) { K.cyl('trim', .012, .012, .10, 'x', x, 1.002, 3.160, { m: 1, seg: 10 }); F.pod(K, 'trim', .060, .075, .014, x, 1.040, 3.156, { e: 5 }); }
    if (!md?.flap) K.soft('flap', () => { K.box('rubber', .270, .250, .012, .735, .440, 2.955, { m: 1, r: .005 }); K.box('steel', .270, .028, .020, .735, .555, 2.952, { m: 1, r: .004 }); });
  },
  face: (K, rr, h, m) => disc(K, rr, h, m, { n: 10 })
};

/** 車門縫（z,y）和尾門縫（x,y）：左右各畫一次 */
const doors = (K, L, q = .55, w = .0065) => { const S = surf(K, ['paint']); both(s => { for (const [P, r] of L) seam(K, fil(P, r), (z, y) => S.side(z, y, s, x => x * s > q), w); }); }, gate = (K, P, r, z0) => { const S = surf(K, ['paint']); seam(K, fil(P, r), (x, y) => S.back(x, y, z => z > z0), .0065); };
/* ---- 小修的九台：只換掉看起來假的燈和水箱罩 ---- */
const near = (c, x0, x1, y0, y1, z0, z1) => Math.abs(c[0]) > x0 && Math.abs(c[0]) < x1 && c[1] > y0 && c[1] < y1 && c[2] > z0 && c[2] < z1, cut = (k, ...b) => c => near(c, ...b) ? null : k;
export const raptor = { /* 頭燈：黑色燈殼、魚眼、日行燈 */ mat: { head: c => near(c, .55, .95, .90, 1.2, -.8, -.2) ? 'gloss' : 'head', lens: 'glass' }, body(K) {
  const S = surf(K, ['glass']), at = d => (x, y) => { const h = S.front(x, y); return h && { p: [x, y, h.p[2] + d], n: h.n }; }; const h = at(.050)(.759, 1.060); if (h) { const [x, y, z] = h.p; K.cyl('gloss', .058, .058, .03, 'z', x, y, z + .006, { m: 1, seg: 28 }); K.ring('chrome', .052, .005, 'z', x, y, z - .010, { m: 1, seg: 32, ts: 6 }); K.add('head', new THREE.SphereGeometry(.046, 20, 10), { at: [x, y, z - .006], s: [1, 1, .5], m: 1 }); }
  both(s => strip(K, 'drl', fil([[s * .875, 1.118], [s * .700, 1.112], [s * .665, 1.060], [s * .690, .985], [s * .860, .985]], .03), at(-.002), [[-.006, 0], [0, .005], [.006, 0]], { jump: .05 })); doors(K, [[[[.625, 1.20], [.605, .500], [1.700, .500], [1.735, 1.215]], .05], [[[1.700, .500], [2.330, .500], [2.520, .800], [2.565, 1.215]], .10]]); },
  rear(K, F) { gate(K, [[-.735, 1.255], [-.735, .815], [.735, .815], [.735, 1.255]], .03, 4); /* 尾燈中間那排的黑框 */ F.pod(K, 'gloss', .086, .290, .014, .842, 1.025, 4.3965, { e: 6, rot: [0, .06, 0] }); } };
export const bj40 = { mat: { turn: cut('turn', .5, .9, .88, 1.05, -.45, -.2) }, body(K, F) { /* 葉子板方向燈：黑座、鍍鉻框、有稜的燈罩 */ F.pod(K, 'gloss', .150, .098, .060, .690, .958, -.302, { e: 5 }); F.pod(K, 'chrome', .140, .088, .020, .690, .958, -.330, { e: 5 }); F.pod(K, 'turn', .126, .074, .026, .690, .958, -.336, { e: 6 }); if (Kit.q >= 1) for (let i = -3; i <= 3; i++) K.box('turn', .003, .064, .004, .690 + i * .016, .958, -.349, { m: 1, r: .001 }); } };
export const uaz452 = { mat: { turn: cut('turn', .50, .58, .99, 1.07, -1, -.8) }, body(K) { net(K, 'trim', -.360, .360, .715, .918, -.900, 0, 5, .016); net(K, 'trim', -.232, .232, 1.020, 1.120, -.890, 0, 3, .012); } };
export const niva = { mat: { trim: c => near(c, .36, .70, .926, 1.02, -.52, -.455) ? null : near(c, .688, .84, .62, 1.06, -.50, -.22) ? 'paint' : 'trim', turn: cut('turn', .36, .75, .85, 1.02, -.52, -.30), head: cut('head', .36, .70, .92, 1.02, -.52, -.455), metal: c => near(c, .69, .72, .66, .84, -.50, -.47) ? 'paint' : 'metal' }, bmat: { head: null },
  body(K, F) { F.pod(K, 'gloss', .014, .066, .122, .7265, .886, -.363, { e: 5, rot: [0, .14, 0] }); F.pod(K, 'turn', .028, .050, .104, .7285, .886, -.363, { e: 5, rot: [0, .14, 0] }); /* 引擎蓋前緣的示寬燈加方向燈 */ K.box('gloss', .256, .066, .050, .510, .960, -.466, { m: 1, r: .008 }); K.box('chrome', .240, .052, .006, .510, .960, -.492, { m: 1, r: .002 }); K.box('turn', .112, .044, .010, .570, .960, -.496, { m: 1, r: .003 }); K.box('head', .110, .044, .010, .452, .960, -.496, { m: 1, r: .003 }); K.box('gloss', .005, .050, .014, .511, .960, -.496, { m: 1, r: .001 }); if (Kit.q >= 1) for (let i = 0; i < 6; i++) K.box('turn', .003, .040, .004, .528 + i * .017, .960, -.502, { m: 1, r: .001 }); },
  fbump(K) { lamp(K, .519, .490, -.532, .054, { depth: .034, rim: 'chrome' }); } };
export const h2 = { mat: { lens: (c, n) => c[1] < 1 ? null : 'lens' }, fbump(K) { lamp(K, .589, .896, -.822, .050, { depth: .026 }); } };
export const k5 = { body(K) { const z = -.732, at = (x, y) => ({ p: [x, y, z], n: [0, 0, -1] }); for (const L of [[[-.650, .812], [.645, .812]], [[-.650, 1.128], [.645, 1.128]], [[-.650, .970], [.645, .970]]]) strip(K, 'chrome', L, at, [[-.006, 0], [-.004, .005], [.004, .005], [.006, 0]], { d: .7 }); doors(K, [[[[.715, 1.33], [.730, .600], [1.755, .600], [1.768, 1.36], [1.735, 1.76]], .06]]); }, rear(K) { gate(K, [[-.790, 1.300], [-.800, .770], [.800, .770], [.790, 1.300]], .04, 3.4); } };
export const ramch = { body(K) { doors(K, [[[[.760, 1.265], [.765, .600], [1.780, .600], [1.788, 1.262]], .06]]); }, rear(K) { gate(K, [[-.745, 1.210], [-.745, .745], [.745, .745], [.745, 1.210]], .04, 3.4); } };
export const s3 = { /* 頭燈的鍍鉻圓蓋換成真的燈，示寬燈和方向燈換成圓滑的燈罩 */ mat: { chrome: c => near(c, .4, .7, .7, 1, -.5, -.3) && Math.hypot(Math.abs(c[0]) - .5425, c[1] - .859) < .078 ? null : 'chrome', drl: null, turn: cut('turn', .6, .8, .7, .9, -.5, -.4) }, body(K) { const n = Kit.q < 1 ? [14, 6] : [28, 10]; for (const [m, y] of [['drl', .950], ['turn', .810]]) { K.cyl('gloss', .044, .046, .014, 'z', .700, y, -.424, { m: 1, seg: 28 }); K.add(m, new THREE.SphereGeometry(.039, ...n), { at: [.700, y, -.430], s: [1, 1, .85], m: 1 }); } } };
