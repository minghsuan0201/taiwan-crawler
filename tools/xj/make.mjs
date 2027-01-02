/* 五門 Cherokee XJ（1997–2001）外形：拿 Comanche 的車身（comanche-2.bin，原作 aram.firozy25，CC BY 4.0）前半段（車頭、前門）
   在前門後縫切開，後半段（B 柱以後的車身、後門、後側窗、D 柱、尾門、尾燈、後保桿、後輪拱）照實車尺寸用程式做。
   實車：軸距 2576、全長 4255、寬 1762、高 1623（公釐）。座標：x 右、y 離地、z 從前軸往後（公尺）。
   node tools/xj/make.mjs [輸出=data/car/xj-1.bin] */
import { read, write } from './bin.mjs';
const OUT = process.argv[2] || 'data/car/xj-1.bin', SRC = 'data/car/comanche-2.bin';
const ZC = 1.535, WB = 2.576, ZA = WB, YA = .37, RH = .53, ZE = 3.475, LEAN = .13, YL = 1.08, RC = .05;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, lerp = (a, b, t) => a + (b - a) * t;
/* 車身斷面（右半，從門檻往上到車頂中間）：在 Comanche 駕駛室 z=1.56 量的 */
const P0 = [[.685, .475], [.723, .50], [.742, .525], [.752, .55], [.764, .60], [.772, .65], [.762, .685], [.754, .70], [.762, .80], [.767, .90], [.768, .95], [.766, 1.00], [.757, 1.015], [.751, 1.025], [.746, 1.05], [.724, 1.15], [.698, 1.275], [.675, 1.35], [.656, 1.40], [.628, 1.50], [.613, 1.55], [.600, 1.585], [.585, 1.605], [.560, 1.618], [.50, 1.625], [.40, 1.631], [.25, 1.636], [.10, 1.637], [0, 1.637]];
/* 重新取樣：每 1.5 公分一點 */
const arc = [0]; for (let i = 1; i < P0.length; i++) arc.push(arc[i - 1] + Math.hypot(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1]));
const SL = arc[arc.length - 1];
const at = s => { s = Math.max(0, Math.min(SL, s)); let i = 1; while (i < arc.length - 1 && arc[i] < s) i++; const t = (s - arc[i - 1]) / (arc[i] - arc[i - 1]), a = P0[i - 1], b = P0[i]; const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), ty / l, -tx / l]; };
/* 法線平滑一點：前後各 2 公分平均 */
const atS = s => { const p = at(s), a = at(s - .02), b = at(s + .02), n = nz([p[2] + a[2] + b[2], p[3] + a[3] + b[3], 0]); return [p[0], p[1], n[0], n[1]]; };
const sOfY = y => { let lo = 0, hi = arc[P0.findIndex(p => p[0] < .59)]; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; at(m)[1] < y ? lo = m : hi = m; } return (lo + hi) / 2; };
const zend = y => ZE - Math.max(0, y - YL) * LEAN;
/* 車身表面上一點：s 斷面位置、z、sx 左右、off 沿法線往外 */
const ZM = 3.0, S = (s, z, sx, off = 0) => { const [x, y, nx, ny] = atS(s), ze = zend(y), z0 = ze - RC; if (z > ZM) z = ZM + (Math.min(z, ZE) - ZM) / (ZE - ZM) * (ze - ZM); let d = 0, c = 1, sn = 0; if (z > z0) { const u = Math.min(1, (z - z0) / RC); sn = u; c = Math.sqrt(1 - u * u); d = RC * (1 - c); z = z0 + RC * u; } const n = [nx * c * sx, ny * c, sn], len = Math.hypot(...n); return [x * sx - nx * d * sx + n[0] / len * off, y - ny * d + n[1] / len * off, z + n[2] / len * off, n[0] / len, n[1] / len, n[2] / len]; };
const SY = (z, y, sx, off) => S(sOfY(y), z, sx, off);
/* 尾門平面上一點 */
const hwE = y => { /* 尾端斷面在 y 高度的半寬 */ let best = 0; for (let s = 0; s <= SL; s += .004) { const p = S(s, 9, 1); if (Math.abs(p[1] - y) < .006) best = Math.max(best, p[0]); } return best; };
const capN = y => nz([0, y > YL ? LEAN : 0, 1]);
const C = (x, y, off = 0) => { const n = capN(y); return [x + n[0] * off, y + n[1] * off, zend(y) + n[2] * off, ...n]; };
/* ---------- 組零件 ---------- */
const G = new Map(); const grp = (k, tag = '', d = 0) => { const key = k + '|' + tag + '|' + d; if (!G.has(key)) G.set(key, { k, tag, d, V: [], T: [] }); return G.get(key); };
const quad = (g, a, b, c, e) => { const i = g.V.length; g.V.push(a, b, c, e); g.T.push([i, i + 1, i + 2], [i, i + 2, i + 3]); };
const tri = (g, a, b, c) => { const i = g.V.length; g.V.push(a, b, c); g.T.push([i, i + 1, i + 2]); };
/* 三角形照法線方向排（外面看是逆時針），避免背面剔除看不到 */
const orient = g => { for (const t of g.T) { const [a, b, c] = t.map(i => g.V[i]), f = cr(sub(b, a), sub(c, a)), n = [a[3] + b[3] + c[3], a[4] + b[4] + c[4], a[5] + b[5] + c[5]]; if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] < 0) { const x = t[1]; t[1] = t[2]; t[2] = x; } } };
/* 1. Comanche 前半段：在 ZC 切開 */
const src = read(SRC);
const clip = (P, zc) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = a[2] < zc, ib = b[2] < zc; if (ia) out.push(a); if (ia !== ib) { const t = (zc - a[2]) / (b[2] - a[2]); out.push(a.map((v, k) => v + (b[k] - v) * t)); } } return out; };
for (const g of src.G) {
  if (g.tag === 'wheel') { const o = grp(g.k, g.tag, g.d); const base = o.V.length; o.V.push(...g.V); o.T.push(...g.T.map(t => t.map(i => i + base))); continue; }
  for (const t of g.T) {
    let P = t.map(i => g.V[i]); const c = [0, 1, 2].map(k => (P[0][k] + P[1][k] + P[2][k]) / 3);
    if ((g.k === 'chrome' || g.k === 'trim') && c[2] > .33 && c[2] < .54 && c[1] > .855 && c[1] < .90 && Math.abs(c[0]) > .75) continue; /* 葉子板上的 COMANCHE 字 */
    if (Math.max(...P.map(p => p[2])) >= ZC) { P = clip(P, ZC); if (P.length < 3) continue; }
    let k = g.k; if (k === 'paint' && c[2] > 1.505 && c[1] > 1.12 && c[1] < 1.535 && Math.abs(c[0]) > .5) k = 'trim'; /* B 柱黑色 */
    const o = grp(k, g.tag, g.d); for (let i = 1; i < P.length - 1; i++) tri(o, P[0], P[i], P[i + 1]);
    /* 前門把手複製到後門 */
    if (g.k === 'trim' && c[2] > 1.28 && c[2] < 1.53 && c[1] > .99 && c[1] < 1.08 && Math.abs(c[0]) > .70) tri(o, ...t.map(i => { const v = g.V[i]; return [v[0] * (Math.abs(v[0]) > .6 ? 1 : 1), v[1], v[2] + .84, v[3], v[4], v[5]]; }));
  }
}
/* 2. 後半段車身：從 ZC 擠到車尾 */
const inArch = (z, y, x) => Math.abs(x) > .5 && ((z - ZA) ** 2 + (y - YA) ** 2 < RH * RH || (y < YA && Math.abs(z - ZA) < RH));
const WIN = [[1.655, 2.400, 0], [2.500, 3.270, .045]], WY = [1.138, 1.505];
const inWin = (z, y) => WIN.some(([a, b]) => z > a && z < b) && y > WY[0] && y < WY[1];
const build = (d, ds, dz) => {
  const Ss = []; for (let s = 0; s <= SL + 1e-6; s += ds) Ss.push(s); if (Ss[Ss.length - 1] < SL) Ss.push(SL);
  /* 窗框邊和腰線要有一條格線 */
  for (const y of [.70, 1.025, WY[0] - .02, WY[1] + .02, YL]) Ss.push(sOfY(y)); Ss.sort((a, b) => a - b);
  const Zs = []; for (let z = ZC; z < ZE - .08; z += dz) Zs.push(z); for (let u = 0; u <= 1.0001; u += dz > .08 ? .25 : .1) Zs.push(ZE - .08 + u * .08); /* 車尾轉角要細 */
  for (let z = ZA - RH - .09; z < ZA + RH + .09; z += dz / 2.5) Zs.push(z); for (const [a, b] of WIN) Zs.push(a - .02, b + .02); Zs.sort((a, b) => a - b);
  const zs = [...new Set(Zs.map(z => +z.toFixed(4)))];
  for (const sx of [1, -1]) {
    const paint = grp('paint', '', d), trim = grp('trim', '', d), lin = grp('inter', 'lining', d);
    for (let i = 0; i < Ss.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const s0 = Ss[i], s1 = Ss[i + 1], z0 = zs[j], z1 = zs[j + 1]; if (s1 - s0 < 1e-5) continue;
      const a = S(s0, z0, sx), b = S(s1, z0, sx), c = S(s1, z1, sx), e = S(s0, z1, sx); if (Math.abs(c[2] - b[2]) < 1e-6 && Math.abs(e[2] - a[2]) < 1e-6) continue;
      const m = S((s0 + s1) / 2, (z0 + z1) / 2, sx); if (inArch(m[2], m[1], m[0])) continue; if (inWin(m[2], m[1])) continue;
      quad(m[1] < .70 ? trim : paint, a, b, c, e);
    }
    const s0 = sOfY(.95), ns = d ? 4 : 10, nzs = d ? 6 : 14; for (let i = 0; i < ns; i++) for (let j = 0; j < nzs; j++) { const sa = lerp(s0, SL, i / ns), sb = lerp(s0, SL, (i + 1) / ns), za = lerp(ZC, ZE, j / nzs), zb = lerp(ZC, ZE, (j + 1) / nzs), li = (p, q) => { const v = S(p, q, sx, -.03); v[3] *= -1; v[4] *= -1; v[5] *= -1; return v; }; quad(lin, li(sa, za), li(sa, zb), li(sb, zb), li(sb, za)); }
  }
  /* 尾門 */
  const rows = []; { const ys = new Set(); for (let s = 0; s <= SL; s += ds / 2) ys.add(+S(s, 9, 1)[1].toFixed(4)); rows.push(...[...ys].sort((a, b) => a - b)); }
  const HW = rows.map(y => hwE(y)), nc = d ? 12 : 28, cap = grp('paint', '', d), cl = grp('inter', 'lining', d);
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < nc; j++) { const t0 = -1 + 2 * j / nc, t1 = -1 + 2 * (j + 1) / nc, y0 = rows[k], y1 = rows[k + 1];
    quad(cap, C(HW[k] * t0, y0), C(HW[k] * t1, y0), C(HW[k + 1] * t1, y1), C(HW[k + 1] * t0, y1)); }
  { const q = (x, y) => { const v = C(x, y, -.03); v[3] *= -1; v[4] *= -1; v[5] *= -1; return v; }; for (let k = 0; k < 6; k++) { const ya = lerp(.95, 1.58, k / 6), yb = lerp(.95, 1.58, (k + 1) / 6), wa = HW[rows.findIndex(r => r >= ya)] - .04, wb = HW[rows.findIndex(r => r >= yb)] - .04; quad(cl, q(-wa, ya), q(-wb, yb), q(wb, yb), q(wa, ya)); } }
  return { hwAt: y => { let i = rows.findIndex(r => r >= y); if (i <= 0) return HW[0]; return lerp(HW[i - 1], HW[i], (y - rows[i - 1]) / (rows[i] - rows[i - 1])); } };
};
/* 貼在車身表面的圓角方塊（窗、框、燈、縫）：f(z,y)→點 */
const dens = (o, m = .022) => { const q = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / m)); for (let j = 0; j < k; j++) q.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); } return q; };
const rr = (cz, cy, hz, hy, r, n = 6, m = .022) => { const o = []; r = Math.min(r, hz, hy); for (const [qz, qy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; o.push([cz + qz * (hz - r) + r * Math.cos(a), cy + qy * (hy - r) + r * Math.sin(a)]); } return dens(o, m); };
const rrv = (cz, cy, hz, hy, r) => rr(cz, cy, hz, hy, Array.isArray(r) ? 0 : r);
const fill = (g, outline, f, rings = 4) => { const c = outline.reduce((a, p) => [a[0] + p[0] / outline.length, a[1] + p[1] / outline.length], [0, 0]); rings = Math.max(rings, Math.ceil(Math.max(...outline.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) / .06)); for (let k = 0; k < rings; k++) { const t0 = k / rings, t1 = (k + 1) / rings; for (let i = 0; i < outline.length; i++) { const p = outline[i], q = outline[(i + 1) % outline.length], P = (pt, t) => f(lerp(c[0], pt[0], t), lerp(c[1], pt[1], t)); if (k === 0) tri(g, P(p, 0), P(p, t1), P(q, t1)); else quad(g, P(p, t0), P(p, t1), P(q, t1), P(q, t0)); } } };
const ring = (g, inner, outer, f) => { for (let i = 0; i < inner.length; i++) { const j = (i + 1) % inner.length; quad(g, f(...inner[i]), f(...outer[i]), f(...outer[j]), f(...inner[j])); } };
const strip = (g, pts, f, w) => { /* 沿著 (z,y) 折線畫寬 w 的細條 */ for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), nzv = -dy / l * w / 2, ny = dz / l * w / 2, n = Math.max(1, Math.ceil(l / .06)); for (let k = 0; k < n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)]; quad(g, f(p[0] - nzv, p[1] - ny), f(q[0] - nzv, q[1] - ny), f(q[0] + nzv, q[1] + ny), f(p[0] + nzv, p[1] + ny)); } } };
const seg = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
const details = (d, cap) => {
  const lo = d ? 3 : 6;
  for (const sx of [1, -1]) {
    const f = off => (z, y) => SY(z, y, sx, off), glass = grp('glass', '', d), trim = grp('trim', '', d);
    /* 後門窗、後側窗：玻璃往內一點，外面一圈黑框蓋住車身的缺口 */
    for (const [a, b, r] of WIN) { const cz = (a + b) / 2, cy = (WY[0] + WY[1]) / 2, hz = (b - a) / 2, hy = (WY[1] - WY[0]) / 2, R = r || .012; const inner = rr(cz, cy, hz, hy, R, lo), outer = rr(cz, cy, hz + .024, hy + .024, R + .024, lo); fill(glass, rr(cz, cy, hz, hy, R, lo, .07), f(-.006), 3); ring(trim, inner, outer, f(.0015)); }
    /* B 柱、C 柱黑色；後門窗裡的分隔條 */
    fill(trim, rr((ZC + 1.655) / 2 - .002, (WY[0] + WY[1]) / 2, (1.655 - ZC) / 2 + .004, (WY[1] - WY[0]) / 2 + .024, .004, 1), f(.0012), 1);
    fill(trim, rr(2.45, (WY[0] + WY[1]) / 2, .05 + .004, (WY[1] - WY[0]) / 2 + .024, .004, 1), f(.0012), 1);
    fill(trim, rr(2.17, (WY[0] + WY[1]) / 2, .008, (WY[1] - WY[0]) / 2, .002, 1), f(-.002), 1);
    /* 門縫：後門前緣（B 柱下）、後門後緣（順著輪拱到輪眉）、車頂邊的門框縫 */
    const gap = .005, yf = YA + Math.sqrt((RH + .07) ** 2 - (2.43 - ZA) ** 2);
    strip(trim, seg([1.598, .475], [1.598, WY[0] - .02], 16), f(.0008), gap);
    strip(trim, seg([2.43, yf], [2.43, WY[0] - .024], 8), f(.0008), gap);
    strip(trim, seg([1.598, WY[1] + .03], [2.43, WY[1] + .03], 24), f(.0008), gap);
    /* 後輪眉（黑色切割款）：比車身凸 3.5 公分，內緣有一圈側面 */
    const fl = grp('trim', '', d), A0 = Math.asin((.48 - YA) / .60), n = d ? 14 : 36, r0 = RH - .03, r1 = RH + .07, h = .035;
    for (let i = 0; i < n; i++) { const a = lerp(Math.PI - A0, A0, i / n), b = lerp(Math.PI - A0, A0, (i + 1) / n), P = (r, t, o) => SY(ZA + r * Math.cos(t), YA + r * Math.sin(t), sx, o);
      quad(fl, P(r0, a, h), P(r1, a, h), P(r1, b, h), P(r0, b, h)); quad(fl, P(r1, a, 0), P(r1, a, h), P(r1, b, h), P(r1, b, 0));
      const ia = P(r0, a, 0), ib = P(r0, b, 0), ja = P(r0, a, h), jb = P(r0, b, h), nrm = v => { const q = [ZA - v[2], YA - v[1], 0], l = Math.hypot(q[0], q[1]); return [v[0], v[1], v[2], 0, q[1] / l, q[0] / l]; }; quad(fl, nrm(ia), nrm(ja), nrm(jb), nrm(ib));
      /* 輪拱內襯：半圓筒，到 x=.58 */
      const w0 = [.58 * sx, YA + RH * Math.sin(a), ZA + RH * Math.cos(a)], w1 = [.58 * sx, YA + RH * Math.sin(b), ZA + RH * Math.cos(b)], o0 = P(RH, a, -.002), o1 = P(RH, b, -.002), N = (p, t) => [...p.slice(0, 3), 0, -Math.sin(t), -Math.cos(t)];
      quad(fl, N(w0, a), N(o0, a), N(o1, b), N(w1, b)); }
    /* 加油蓋（左後側，x<0） */
    if (sx < 0) strip(trim, rr(2.93, .96, .075, .075, .012, 2).concat([[3.005, .96]]), f(.0008), .004);
  }
  /* 尾門：玻璃、尾燈、第三煞車燈、門縫、把手 */
  const Cf = off => (x, y) => C(x, y, off), glass = grp('glass', '', d), trim = grp('trim', '', d);
  const gi = rr(0, 1.30, .50, .185, .05, lo), go = rr(0, 1.30, .525, .21, .075, lo); fill(glass, rr(0, 1.30, .50, .185, .05, lo, .07), Cf(.002), 3); ring(trim, gi, go, Cf(.0022));
  fill(grp('stop', '', d), rr(0, 1.532, .12, .012, .006, 2), Cf(.006), 1);
  for (const sx of [1, -1]) strip(trim, seg([.545 * sx, .64], [.545 * sx, 1.52], 14), Cf(.0015), .005);
  strip(trim, seg([-.545, 1.548], [.545, 1.548], 12), Cf(.0015), .005); strip(trim, seg([-.545, .64], [.545, .64], 12), Cf(.0015), .005);
  fill(trim, rr(0, .985, .11, .018, .01, 2), Cf(.004), 1);
  /* 尾燈：直的、包到車尾轉角 */
  for (const sx of [1, -1]) for (const [k, y0, y1] of [['stop', .70, .80], ['rev', .80, .865], ['tail', .865, 1.075]]) { const g = grp(k, '', d), ny = d ? 2 : 4;
    for (let r = 0; r < ny; r++) { const ya = lerp(y0, y1, r / ny), yb = lerp(y0, y1, (r + 1) / ny), path = y => { const s = sOfY(y), pts = []; for (let u = 0; u <= 8; u++) pts.push(S(s, zend(y) - RC - .025 + (RC + .025) * u / 8, sx, .004)); const w = cap.hwAt(y); for (let u = 1; u <= 5; u++) pts.push(C(sx * (w - .13 * u / 5), y, .004)); return pts; }, A = path(ya), B = path(yb); for (let i = 0; i < A.length - 1; i++) quad(g, A[i], A[i + 1], B[i + 1], B[i]); } }
  /* 後保桿（黑色）：圓角方塊 */
  const bp = grp('trim', 'bumpP', d), bz0 = 3.28, bz1 = ZE + .105, bx = .80, y0 = .45, y1 = .625, r = .09; const pl = []; for (const [qx, qz, a0] of [[1, 1, 0], [-1, 1, 90]]) for (let i = 0; i <= 6; i++) { const a = (a0 + 90 * i / 6) * Math.PI / 180; pl.push([qx * (bx - r) + r * Math.cos(a), qz * (bz1 - r) + r * Math.sin(a)]); } pl.unshift([bx, bz0]); pl.push([-bx, bz0]);
  for (let i = 0; i < pl.length - 1; i++) { const [x0, z0] = pl[i], [x1, z1] = pl[i + 1], n = nz([z1 - z0, 0, -(x1 - x0)]).map(v => -v); quad(bp, [x0, y0, z0, n[0], 0, n[2]], [x1, y0, z1, n[0], 0, n[2]], [x1, y1, z1, n[0], 0, n[2]], [x0, y1, z0, n[0], 0, n[2]]); }
  for (let i = 1; i < pl.length - 1; i++) { tri(bp, [...pl[0].slice(0, 1), y1, pl[0][1], 0, 1, 0].slice(0, 6), [pl[i][0], y1, pl[i][1], 0, 1, 0], [pl[i + 1][0], y1, pl[i + 1][1], 0, 1, 0]); tri(bp, [pl[0][0], y0, pl[0][1], 0, -1, 0], [pl[i + 1][0], y0, pl[i + 1][1], 0, -1, 0], [pl[i][0], y0, pl[i][1], 0, -1, 0]); }
  fix(bp);
  /* 地板 */
  const fp = grp('trim', '', d); quad(fp, [-.62, .475, ZC, 0, -1, 0], [.62, .475, ZC, 0, -1, 0], [.62, .475, ZE - .02, 0, -1, 0], [-.62, .475, ZE - .02, 0, -1, 0]);
};
function fix(g) { /* 上面保桿的第一點寫法修正：確保每個點 6 個值 */ g.V = g.V.map(v => v.length >= 6 ? v : [...v, 0, 1, 0].slice(0, 6)); }
for (const [d, ds, dz] of [[0, .032, .065], [2, .06, .15]]) { const cap = build(d, ds, dz); details(d, cap); }
for (const g of G.values()) orient(g);
const list = [...G.values()].filter(g => g.T.length);
write(OUT, { by: 'Jeep Cherokee XJ：前半段改自 aram.firozy25 的 Jeep Comanche（CC BY 4.0，https://sketchfab.com/3d-models/169f1f09ceaf49ccac27760fc1a96c28），後半段程式做' }, list);
for (const g of list) console.log(g.k.padEnd(7), (g.tag || '').padEnd(7), g.d, g.T.length);
