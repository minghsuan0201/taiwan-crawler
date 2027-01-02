/* 五門 Cherokee XJ（1997–2001）外形：拿 Comanche 的車身（comanche-2.bin，原作 aram.firozy25，CC BY 4.0）前半段（車頭、前門）
   在前門後縫切開，後半段（B 柱以後的車身、後門、後側窗、D 柱、尾門、尾燈、後保桿、後輪拱）照實車尺寸用程式做。
   實車：軸距 2576、全長 4255、寬 1762、高 1623（公釐）。座標：x 右、y 離地、z 從前軸往後（公尺）。
   node tools/xj/make.mjs [輸出=data/car/xj-1.bin] */
import { read, write } from './bin.mjs';
const OUT = process.argv[2] || 'data/car/xj-1.bin', SRC = 'data/car/comanche-2.bin';
const ZC = 1.535, WB = 2.576, ZA = WB, YA = .37, RH = .53, ZE = 3.475, LEAN = .13, YL = 1.08, RC = .05;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, lerp = (a, b, t) => a + (b - a) * t;
/* 車身斷面（右半，從門檻往上到車頂中間）：在 Comanche 駕駛室 z=1.56 量的 */
const P0 = [[.685, .475], [.723, .50], [.742, .525], [.752, .55], [.764, .60], [.772, .65], [.762, .685], [.754, .70], [.762, .80], [.767, .90], [.768, .95], [.766, 1.00], [.757, 1.015], [.751, 1.025], [.746, 1.05], [.724, 1.15], [.698, 1.275], [.675, 1.35], [.656, 1.40], [.633, 1.47], [.614, 1.515], [.610, 1.540], [.610, 1.566], [.596, 1.590], [.579, 1.604], [.572, 1.611], [.528, 1.622], [.469, 1.628], [.383, 1.632], [.266, 1.636], [.13, 1.638], [0, 1.638]];
/* 重新取樣：每 1.5 公分一點 */
const arc = [0]; for (let i = 1; i < P0.length; i++) arc.push(arc[i - 1] + Math.hypot(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1]));
const SL = arc[arc.length - 1];
const at = s => { s = Math.max(0, Math.min(SL, s)); let i = 1; while (i < arc.length - 1 && arc[i] < s) i++; const t = (s - arc[i - 1]) / (arc[i] - arc[i - 1]), a = P0[i - 1], b = P0[i]; const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), ty / l, -tx / l]; };
/* 法線平滑一點：前後各 2 公分平均 */
const atS = s => { const p = at(s), a = at(s - .02), b = at(s + .02), n = nz([p[2] + a[2] + b[2], p[3] + a[3] + b[3], 0]); return [p[0], p[1], n[0], n[1]]; };
const sOfY = y => { let lo = 0, hi = arc[P0.findIndex(p => p[0] < .59)]; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; at(m)[1] < y ? lo = m : hi = m; } return (lo + hi) / 2; };
const zend = y => ZE - Math.max(0, y - YL) * LEAN;
/* 車身表面上一點：s 斷面位置、z、sx 左右、off 沿法線往外 */
const ZM = 3.30, S = (s, z, sx, off = 0) => { const [x, y, nx, ny] = atS(s), ze = zend(y), z0 = ze - RC; if (z > ZM) z = ZM + (Math.min(z, ZE) - ZM) / (ZE - ZM) * (ze - ZM); let d = 0, c = 1, sn = 0; if (z > z0) { const u = Math.min(1, (z - z0) / RC); sn = u; c = Math.sqrt(1 - u * u); d = RC * (1 - c); z = z0 + RC * u; } const n = [nx * c * sx, ny * c, sn], len = Math.hypot(...n); return [x * sx - nx * d * sx + n[0] / len * off, y - ny * d + n[1] / len * off, z + n[2] / len * off, n[0] / len, n[1] / len, n[2] / len]; };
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
const src = read(SRC), JEEP = [];
const clip = (P, zc) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = a[2] < zc, ib = b[2] < zc; if (ia) out.push(a); if (ia !== ib) { const t = (zc - a[2]) / (b[2] - a[2]); out.push(a.map((v, k) => v + (b[k] - v) * t)); } } return out; };
for (const g of src.G) {
  if (g.tag === 'wheel') { const o = grp(g.k, g.tag, g.d); const base = o.V.length; o.V.push(...g.V); o.T.push(...g.T.map(t => t.map(i => i + base))); continue; }
  for (const t of g.T) {
    let P = t.map(i => g.V[i]); const c = [0, 1, 2].map(k => (P[0][k] + P[1][k] + P[2][k]) / 3);
    if ((g.k === 'chrome' || g.k === 'trim') && c[2] > .33 && c[2] < .54 && c[1] > .855 && c[1] < .90 && Math.abs(c[0]) > .75) continue; /* 葉子板上的 COMANCHE 字 */
    if (g.k === 'trim' && c[2] < -.50 && Math.abs(c[0]) < .472 && c[1] > .805 && c[1] < .962) continue; /* 84–96 年的水箱罩，換成 97 年後七孔 */
    if (Math.max(...P.map(p => p[2])) >= ZC) { P = clip(P, ZC); if (P.length < 3) continue; }
    let k = g.k;
    if (k === 'chrome' && c[2] > .45 && c[2] < 1.03 && c[1] > 1.10 && Math.abs(c[0]) < .73) k = 'trim'; /* 擋風玻璃飾條：97 年後是黑的 */
    if (k === 'lens' && Math.abs(c[0]) > .48) k = 'turn'; /* 頭燈下面的方向燈（照參考照片，橘色） */ else if (k === 'turn' && g.tag === '') k = 'trim'; /* 車頭轉角原本的橘色側燈拿掉 */
    if (k === 'paint' && c[2] > 1.505 && c[1] > 1.12 && c[1] < 1.535 && Math.abs(c[0]) > .5) k = 'trim'; /* B 柱黑色 */
    const o = grp(k, g.tag, g.d); for (let i = 1; i < P.length - 1; i++) tri(o, P[0], P[i], P[i + 1]);
    if (g.k === 'chrome' && !g.d && Math.abs(c[0]) < .07 && c[1] > 1.0 && c[1] < 1.045 && c[2] < -.5) JEEP.push(t.map(i => g.V[i]));
    /* 前門把手複製到後門 */
    if (g.k === 'trim' && c[2] > 1.28 && c[2] < 1.53 && c[1] > .99 && c[1] < 1.08 && Math.abs(c[0]) > .70) tri(o, ...t.map(i => { const v = g.V[i]; return [v[0] * (Math.abs(v[0]) > .6 ? 1 : 1), v[1], v[2] + .84, v[3], v[4], v[5]]; }));
  }
}
/* 1b. 1997–2001 年水箱罩：七個直孔，黑色，孔內深 4 公分 */
const grille = d => { const g = grp('steel', '', d), hole = grp('liner', '', d), back = grp('liner', '', d), gz = y => lerp(-.608, -.578, (y - .80) / .16), X0 = .470, Y0 = .805, Y1 = .962, fr = .022, bar = .030, sw = (2 * X0 - 2 * fr - 6 * bar) / 7, sy0 = Y0 + .016, sy1 = Y1 - .018, dep = .045;
  const P = (x, y, o = 0) => [x, y, gz(y) + o, 0, .19, -1], N = [0, .19, -1];
  const rect = (x0, y0, x1, y1, o = 0) => quad(g, P(x0, y0, o), P(x1, y0, o), P(x1, y1, o), P(x0, y1, o));
  rect(-X0, Y0, X0, sy0); rect(-X0, sy1, X0, Y1); /* 上下框 */
  const xs = []; for (let i = 0; i < 7; i++) { const a = -X0 + fr + i * (sw + bar); xs.push([a, a + sw]); }
  rect(-X0, sy0, xs[0][0], sy1); rect(xs[6][1], sy0, X0, sy1); for (let i = 0; i < 6; i++) rect(xs[i][1], sy0, xs[i + 1][0], sy1, -.004); /* 直條 */
  for (const [a, b] of xs) { /* 孔的四面牆和底 */ const w = (p, q, n) => { const A = P(...p), B = P(...q), C = P(q[0], q[1], dep), E = P(p[0], p[1], dep); for (const v of [A, B, C, E]) { v[3] = n[0]; v[4] = n[1]; v[5] = n[2]; } quad(hole, A, B, C, E); };
    w([a, sy0], [b, sy0], [0, 1, 0]); w([b, sy1], [a, sy1], [0, -1, 0]); w([b, sy0], [b, sy1], [-1, 0, 0]); w([a, sy1], [a, sy0], [1, 0, 0]);
    quad(back, P(a, sy0, dep), P(b, sy0, dep), P(b, sy1, dep), P(a, sy1, dep)); }
  /* 外框一圈亮黑邊，蓋住和頭燈之間的縫 */
  for (const sx of [1, -1]) quad(g, [sx * X0, Y0, gz(Y0), sx, 0, 0], [sx * X0, Y1, gz(Y1), sx, 0, 0], [sx * X0, Y1, gz(Y1) + .05, sx, 0, 0], [sx * X0, Y0, gz(Y0) + .05, sx, 0, 0]);
};
/* 2. 後半段車身：從 ZC 擠到車尾 */
const inArch = (z, y, x) => Math.abs(x) > .5 && ((z - ZA) ** 2 + (y - YA) ** 2 < RH * RH || (y < YA && Math.abs(z - ZA) < RH));
const WIN = [[1.655, 2.400, 0], [2.500, 3.270, .045]], WY = [1.138, 1.505];
const inWin = (z, y) => WIN.some(([a, b]) => z > a && z < b) && y > WY[0] && y < WY[1];
const build = (d, ds, dz) => {
  const Ss = []; for (let i = 1; i < arc.length; i++) { const n = Math.max(1, Math.ceil((arc[i] - arc[i - 1]) / ds)); for (let k = 0; k < n; k++) Ss.push(lerp(arc[i - 1], arc[i], k / n)); } Ss.push(SL); /* 斷面每個轉折點都有一條格線，車頂邊和腰線才不會有鋸齒 */
  /* 窗框邊和腰線要有一條格線 */
  for (const y of [.70, 1.025, WY[0], WY[1], YL]) Ss.push(sOfY(y)); /* 窗的上下緣剛好是格線，車漆不會蓋到玻璃 */ Ss.sort((a, b) => a - b);
  const Zs = []; for (let z = ZC; z < ZE - .08; z += dz) Zs.push(z); for (let u = 0; u <= 1.0001; u += dz > .08 ? .25 : .1) Zs.push(ZE - .08 + u * .08); /* 車尾轉角要細 */
  for (let z = ZA - RH - .09; z < ZA + RH + .09; z += dz / 2.5) Zs.push(z); for (const [a, b] of WIN) Zs.push(a, b); Zs.sort((a, b) => a - b);
  const zs = [...new Set(Zs.map(z => +z.toFixed(4)))];
  for (const sx of [1, -1]) {
    const paint = grp('paint', '', d), trim = grp('trim', '', d), lin = grp('inter', 'lining', d);
    for (let i = 0; i < Ss.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const s0 = Ss[i], s1 = Ss[i + 1], z0 = zs[j], z1 = zs[j + 1]; if (s1 - s0 < 1e-5) continue;
      const a = S(s0, z0, sx), b = S(s1, z0, sx), c = S(s1, z1, sx), e = S(s0, z1, sx); if (Math.abs(c[2] - b[2]) < 1e-6 && Math.abs(e[2] - a[2]) < 1e-6) continue;
      const m = S((s0 + s1) / 2, (z0 + z1) / 2, sx); if (inArch(m[2], m[1], m[0])) continue; if (inWin(m[2], m[1])) continue;
      const flat = v => { if (v[4] < -.2) { const l = Math.hypot(v[3], -.2, v[5]); v[3] /= l; v[5] /= l; v[4] = -.2 / l; } return v; }; /* 下緣的法線不要太朝下，遊戲會把朝下的面當成車底畫泥巴 */
      quad(m[1] < .70 ? trim : paint, flat(a), flat(b), flat(c), flat(e));
    }
    /* 車內襯（窗戶的地方空著，從窗外看得到後座和後車廂） */
    const sub2 = (L, n) => L.flatMap((v, i) => i ? Array.from({ length: n }, (_, k) => lerp(L[i - 1], v, (k + 1) / n)) : [v]);
    const LS = sub2([sOfY(.95), sOfY(WY[0]), sOfY(WY[1]), sOfY(1.58), SL], d ? 1 : 3), LZ = sub2([ZC, 1.655, 2.40, 2.50, 3.27, ZE], d ? 1 : 3);
    for (let i = 0; i < LS.length - 1; i++) for (let j = 0; j < LZ.length - 1; j++) { const sa = LS[i], sb = LS[i + 1], za = LZ[j], zb = LZ[j + 1], m = S((sa + sb) / 2, (za + zb) / 2, sx); if (inWin(m[2], m[1])) continue; const li = (p, q) => { const v = S(p, q, sx, -.03); v[3] *= -1; v[4] *= -1; v[5] *= -1; return v; }; quad(lin, li(sa, za), li(sa, zb), li(sb, zb), li(sb, za)); }
  }
  /* 尾門 */
  const rows = []; { const ys = new Set(); for (let s = 0; s <= SL; s += ds / 2) ys.add(+S(s, 9, 1)[1].toFixed(4)); rows.push(...[...ys].sort((a, b) => a - b)); }
  const HW = rows.map(y => hwE(y)), nc = d ? 8 : 16, cap = grp('paint', '', d), cl = grp('inter', 'lining', d);
  /* 尾門：每一列 x 分三段（玻璃兩邊、玻璃寬度），玻璃的地方空著 */
  const GX = .50, GY = [1.115, 1.485], GR = .05, inGlass = (x, y) => { if (Math.abs(x) >= GX || y <= GY[0] || y >= GY[1]) return false; const cx = Math.max(0, Math.abs(x) - (GX - GR)), cy = Math.max(0, Math.max(GY[0] + GR - y, y - (GY[1] - GR))); return cx * cx + cy * cy < GR * GR; };
  const cols = (w, u) => w > GX + .02 ? [-w, -lerp(w, GX, .5), -GX, ...Array.from({ length: nc - 1 }, (_, i) => -GX + 2 * GX * (i + 1) / nc), GX, lerp(w, GX, .5), w] : Array.from({ length: nc + 1 }, (_, i) => -w + 2 * w * i / nc);
  for (let k = 0; k < rows.length - 1; k++) { const y0 = rows[k], y1 = rows[k + 1], A = cols(HW[k]), B = cols(HW[k + 1]); if (A.length !== B.length) { const n = nc; for (let j = 0; j < n; j++) { const t0 = -1 + 2 * j / n, t1 = -1 + 2 * (j + 1) / n; if (inGlass((HW[k] * t0 + HW[k] * t1) / 2, (y0 + y1) / 2)) continue; quad(cap, C(HW[k] * t0, y0), C(HW[k] * t1, y0), C(HW[k + 1] * t1, y1), C(HW[k + 1] * t0, y1)); } continue; }
    for (let j = 0; j < A.length - 1; j++) { if (inGlass((A[j] + A[j + 1] + B[j] + B[j + 1]) / 4, (y0 + y1) / 2)) continue; quad(cap, C(A[j], y0), C(A[j + 1], y0), C(B[j + 1], y1), C(B[j], y1)); } }
  { const q = (x, y) => { const v = C(x, y, -.03); v[3] *= -1; v[4] *= -1; v[5] *= -1; return v; }, hw = y => HW[Math.max(0, rows.findIndex(r => r >= y))] - .04;
    for (const [ya, yb, inner] of [[.95, 1.115, 0], [1.115, 1.485, .50], [1.485, 1.58, 0]]) { const wa = hw(ya), wb = hw(yb); if (!inner) quad(cl, q(-wa, ya), q(-wb, yb), q(wb, yb), q(wa, ya)); else for (const sx of [1, -1]) quad(cl, q(sx * wa, ya), q(sx * wb, yb), q(sx * inner, yb), q(sx * inner, ya)); } }
  return { hwAt: y => { let i = rows.findIndex(r => r >= y); if (i <= 0) return HW[0]; return lerp(HW[i - 1], HW[i], (y - rows[i - 1]) / (rows[i] - rows[i - 1])); } };
};
/* 貼在車身表面的圓角方塊（窗、框、燈、縫）：f(z,y)→點 */
const dens = (o, m = .022) => { const q = []; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / m)); for (let j = 0; j < k; j++) q.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); } return q; };
let DM = .03, RS = .10; /* 貼片外框的點距、填滿的圈距（細／粗兩級不同） */
const rr = (cz, cy, hz, hy, r, n = 6, m = DM) => { const o = []; r = Math.min(r, hz, hy); for (const [qz, qy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; o.push([cz + qz * (hz - r) + r * Math.cos(a), cy + qy * (hy - r) + r * Math.sin(a)]); } return dens(o, m); };
const rrv = (cz, cy, hz, hy, r) => rr(cz, cy, hz, hy, Array.isArray(r) ? 0 : r);
const fill = (g, outline, f, rings = 4) => { const c = outline.reduce((a, p) => [a[0] + p[0] / outline.length, a[1] + p[1] / outline.length], [0, 0]); rings = Math.max(rings, Math.ceil(Math.max(...outline.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) / RS)); for (let k = 0; k < rings; k++) { const t0 = k / rings, t1 = (k + 1) / rings; for (let i = 0; i < outline.length; i++) { const p = outline[i], q = outline[(i + 1) % outline.length], P = (pt, t) => f(lerp(c[0], pt[0], t), lerp(c[1], pt[1], t)); if (k === 0) tri(g, P(p, 0), P(p, t1), P(q, t1)); else quad(g, P(p, t0), P(p, t1), P(q, t1), P(q, t0)); } } };
const ring = (g, inner, outer, f) => { for (let i = 0; i < inner.length; i++) { const j = (i + 1) % inner.length; quad(g, f(...inner[i]), f(...outer[i]), f(...outer[j]), f(...inner[j])); } };
const strip = (g, pts, f, w) => { /* 沿著 (z,y) 折線畫寬 w 的細條 */ for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), nzv = -dy / l * w / 2, ny = dz / l * w / 2, n = Math.max(1, Math.ceil(l / .06)); for (let k = 0; k < n; k++) { const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)]; quad(g, f(p[0] - nzv, p[1] - ny), f(q[0] - nzv, q[1] - ny), f(q[0] + nzv, q[1] + ny), f(p[0] + nzv, p[1] + ny)); } } };
const wall = (g, pts, fa, fb) => { const cz = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, C0 = fa(cz, cy); for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length, A = fa(...pts[i]), B = fb(...pts[i]), Cc = fb(...pts[j]), D = fa(...pts[j]); let n = nz(cr(sub(B, A), sub(D, A))); if ((A[0] - C0[0]) * n[0] + (A[1] - C0[1]) * n[1] + (A[2] - C0[2]) * n[2] < 0) n = n.map(v => -v); const f = v => [v[0], v[1], v[2], ...n]; quad(g, f(A), f(B), f(Cc), f(D)); } }; /* 框的側面：法線照面的方向（用表面法線會讓影子出現鋸齒） */ /* 框的側面：同一圈點，兩個高度 */
/* 平滑連續的鍍鉻字：控制點先用 Catmull-Rom 補成曲線，接頭用斜接不裂開，有頂面和兩側面 */
const ribbon = (g, P, w, sub) => { const Q = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t; Q.push([0, 1].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); } } Q.push(P[P.length - 1]);
  const side = Q.map((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * w / 2, dx / l * w / 2]; });
  const T = (i, s, o) => { const v = C(Q[i][0] + side[i][0] * s, Q[i][1] + side[i][1] * s, o); return v; };
  for (let i = 0; i < Q.length - 1; i++) { quad(g, T(i, -1, .0042), T(i + 1, -1, .0042), T(i + 1, 1, .0042), T(i, 1, .0042)); for (const s of [-1, 1]) { const n = [side[i][0] * s, side[i][1] * s, 0], l = Math.hypot(...n) || 1, f = v => [v[0], v[1], v[2], n[0] / l, n[1] / l, .3]; quad(g, f(T(i, s, .0012)), f(T(i + 1, s, .0012)), f(T(i + 1, s, .0042)), f(T(i, s, .0042))); } }
  for (const i of [0, Q.length - 1]) { const a = T(i, -1, .0042), b = T(i, 1, .0042); tri(g, a, b, C(Q[i][0], Q[i][1], .0042)); } };
const seg = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
const details = (d, cap) => {
  const lo = d ? 3 : 6; DM = d ? .07 : .03; RS = d ? .2 : .10;
  for (const sx of [1, -1]) {
    const f = off => (z, y) => SY(z, y, sx, off), glass = grp('glass', '', d), trim = grp('trim', '', d);
    /* 後門窗、後側窗：玻璃往內一點，外面一圈黑框蓋住車身的缺口 */
    for (const [a, b, r] of WIN) { const cz = (a + b) / 2, cy = (WY[0] + WY[1]) / 2, hz = (b - a) / 2, hy = (WY[1] - WY[0]) / 2, R = r || .012; const inner = rr(cz, cy, hz, hy, R, lo), outer = rr(cz, cy, hz + .024, hy + .024, R + .024, lo); fill(glass, rr(cz, cy, hz, hy, R, lo, .07), f(-.006), 3); ring(trim, inner, outer, f(.004)); wall(trim, outer, f(0), f(.004)); wall(trim, inner, f(.004), f(-.007)); }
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
      quad(fl, P(r0, a, h), P(r1, a, h), P(r1, b, h), P(r0, b, h)); { const out = (v, t) => [v[0], v[1], v[2], 0, Math.sin(t), Math.cos(t)]; quad(fl, out(P(r1, a, 0), a), out(P(r1, a, h), a), out(P(r1, b, h), b), out(P(r1, b, 0), b)); } /* 輪眉外側面：法線朝外（以前用車身法線，影子有鋸齒） */
      const ia = P(r0, a, 0), ib = P(r0, b, 0), ja = P(r0, a, h), jb = P(r0, b, h), nrm = v => { const q = [ZA - v[2], YA - v[1], 0], l = Math.hypot(q[0], q[1]); return [v[0], v[1], v[2], 0, q[1] / l, q[0] / l]; }; quad(fl, nrm(ia), nrm(ja), nrm(jb), nrm(ib));
      /* 輪拱內襯：半圓筒，到 x=.58 */
      const w0 = [.58 * sx, YA + RH * Math.sin(a), ZA + RH * Math.cos(a)], w1 = [.58 * sx, YA + RH * Math.sin(b), ZA + RH * Math.cos(b)], o0 = P(RH, a, -.002), o1 = P(RH, b, -.002), N = (p, t) => [...p.slice(0, 3), 0, -Math.sin(t), -Math.cos(t)];
      quad(fl, N(w0, a), N(o0, a), N(o1, b), N(w1, b)); }
    /* 加油蓋（左後側，x<0） */
    if (sx < 0) strip(trim, rr(2.93, .96, .075, .075, .012, 2).concat([[3.005, .96]]), f(.0008), .004);
  }
  /* 尾門：玻璃、尾燈、第三煞車燈、門縫、把手 */
  const Cf = off => (x, y) => C(x, y, off), glass = grp('glass', '', d), trim = grp('trim', '', d);
  const gi = rr(0, 1.30, .50, .185, .05, lo), go = rr(0, 1.30, .525, .21, .075, lo); fill(glass, rr(0, 1.30, .50, .185, .05, lo, .07), Cf(-.006), 3); ring(trim, gi, go, Cf(.006)); wall(trim, go, Cf(0), Cf(.006)); wall(trim, gi, Cf(.006), Cf(-.007));
  fill(grp('stop', '', d), rr(0, 1.532, .12, .012, .006, 2), Cf(.007), 1); wall(trim, rr(0, 1.532, .13, .018, .008, 2), Cf(0), Cf(.007)); fill(trim, rr(0, 1.532, .13, .018, .008, 2), Cf(.0065), 1);
  /* 尾門和車身的縫、尾門下緣 */
  const sg = grp('liner', '', d); for (const sx of [1, -1]) strip(sg, seg([.545 * sx, .64], [.545 * sx, 1.52], 14), Cf(.0015), .006);
  strip(sg, seg([-.545, 1.548], [.545, 1.548], 12), Cf(.0015), .006); strip(sg, seg([-.545, .64], [.545, .64], 12), Cf(.0015), .006);
  /* 後窗下緣的折線：一條朝上的窄面 */
  { const pg = grp('paint', '', d); for (let i = 0; i < 12; i++) { const x0 = lerp(-.52, .52, i / 12), x1 = lerp(-.52, .52, (i + 1) / 12), P = (x, y, o) => { const v = C(x, y, o); v[3] = 0; v[4] = .72; v[5] = .69; return v; }; quad(pg, P(x0, 1.078, .003), P(x1, 1.078, .003), P(x1, 1.088, .0005), P(x0, 1.088, .0005)); } }
  /* 把手凹槽：往內凹 1.2 公分，中間黑色把手 */
  { const pk = rr(0, .985, .125, .028, .014, 2); fill(sg, pk, Cf(.0012), 1); fill(trim, rr(0, .975, .105, .011, .006, 2), Cf(.008), 1); wall(trim, rr(0, .975, .105, .011, .006, 2), Cf(.0012), Cf(.008)); } /* 把手凹槽（深色）和把手 */
  /* 牌照框（黑）和牌照燈 */
  { const pf = rr(0, .76, .175, .07, .012, 2), pi = rr(0, .76, .162, .058, .008, 2); ring(trim, pi, pf, Cf(.003)); wall(trim, pf, Cf(0), Cf(.003)); fill(grp('chrome', '', d), rr(0, .845, .06, .008, .004, 1), Cf(.006), 1); wall(trim, rr(0, .845, .066, .012, .005, 1), Cf(0), Cf(.006)); }
  /* 後雨刷：轉軸在玻璃下緣中間，平放在玻璃下緣往左 */
  { const wp = [0, 1.10]; fill(trim, rr(wp[0], wp[1], .02, .02, .02, 3), Cf(.018), 1); wall(trim, rr(wp[0], wp[1], .02, .02, .02, 3), Cf(.0), Cf(.018)); fill(trim, rr(-.17, 1.112, .17, .0075, .004, 1), Cf(.022), 1); wall(trim, rr(-.17, 1.112, .17, .0075, .004, 1), Cf(.012), Cf(.022)); fill(grp('liner', '', d), rr(-.20, 1.128, .19, .005, .003, 1), Cf(.016), 1); wall(grp('liner', '', d), rr(-.20, 1.128, .19, .005, .003, 1), Cf(.008), Cf(.016)); }
  /* Cherokee 草寫字（尾門右下，把手右邊）：細鍍鉻線，往右斜 */
  { const cg = grp('chrome', '', d), L = { C: [[[.55, .85], [.35, 1], [.12, .88], [0, .5], [.12, .12], [.35, 0], [.55, .15]]], h: [[[0, 1], [0, 0]], [[0, .45], [.15, .62], [.35, .62], [.45, .5], [.45, 0]]], e: [[[0, .32], [.45, .32], [.42, .52], [.25, .62], [.06, .52], [0, .3], [.06, .08], [.25, 0], [.44, .08]]], r: [[[0, .62], [0, 0]], [[0, .4], [.12, .58], [.3, .62]]], o: [[[.22, .62], [.05, .52], [0, .31], [.05, .1], [.22, 0], [.39, .1], [.44, .31], [.39, .52], [.22, .62]]], k: [[[0, 1], [0, 0]], [[.38, .62], [0, .25]], [[.12, .35], [.4, 0]]] }, W = { C: .65, h: .56, e: .54, r: .40, o: .54, k: .50 }, S0 = .068, X0 = .175, Y0 = .962; let x = 0;
    for (const ch of 'Cherokee') { for (const st of L[ch]) ribbon(cg, st.map(([u, v]) => [X0 + (x + u + v * .22) * S0, Y0 + v * S0]), .0072, d ? 1 : 4); x += W[ch]; } }
  /* Jeep 字樣：照引擎蓋上的鍍鉻字，貼到尾門左下 */
  { const cg = grp('chrome', '', d), n = [0, .876, -.483], u = [0, .483, .876], o = [0, 1.025, -.534], O = [-.36, 1.005]; for (const t of JEEP) { const q = t.map(v => { const w = sub(v, o), A = -w[0], B = w[1] * u[1] + w[2] * u[2], Cz = w[1] * n[1] + w[2] * n[2], nn = [-v[3], v[4] * u[1] + v[5] * u[2], v[4] * n[1] + v[5] * n[2]], p = C(O[0] + A, O[1] + B, .001 + Cz * 1.4); return [p[0], p[1], p[2], nn[0], nn[1], nn[2]]; }); tri(cg, ...q); } }
  /* 尾燈（1997–2001）：直立包到轉角，黑色燈框凸出 1.8 公分，燈罩往裡凹，上面紅色有橫紋，中間透明倒車燈，下面紅色 */
  for (const sx of [1, -1]) { const LP = (t, y, off) => { if (t < .45) { const z = zend(y) - RC - .03 + (RC + .03) * (t / .45); return S(sOfY(y), z, sx, off); } const u = (t - .45) / .55; return C(sx * (cap.hwAt(y) - .135 * u), y, off); };
    const nt = d ? 8 : 14, rows = (y0, y1, n) => Array.from({ length: n + 1 }, (_, i) => lerp(y0, y1, i / n)), bz = grp('trim', '', d), T0 = .05, T1 = .95, Y0 = .705, Y1 = 1.075, Yi0 = .722, Yi1 = 1.058, OB = .018, OL = .010;
    const patch = (g, ta, tb, ya, yb, off, ny, tilt) => { const Ys = rows(ya, yb, ny); for (let r = 0; r < ny; r++) for (let i = 0; i < nt; i++) { const t0 = lerp(ta, tb, i / nt), t1 = lerp(ta, tb, (i + 1) / nt), P = (t, y) => { const v = LP(t, y, off); if (tilt) { v[4] += tilt(r); const l = Math.hypot(v[3], v[4], v[5]); v[3] /= l; v[4] /= l; v[5] /= l; } return v; }; quad(g, P(t0, Ys[r]), P(t1, Ys[r]), P(t1, Ys[r + 1]), P(t0, Ys[r + 1])); } };
    /* 燈框：上下兩條、前後兩條 */
    patch(bz, 0, 1, Y0, Yi0, OB, 1); patch(bz, 0, 1, Yi1, Y1, OB, 1); patch(bz, 0, T0, Yi0, Yi1, OB, 6); patch(bz, T1, 1, Yi0, Yi1, OB, 6);
    /* 燈框外側面（車身到燈框）和內側面（燈框到燈罩） */
    const edge = (y, tA, tB, oa, ob, up) => { for (let i = 0; i < nt; i++) { const t0 = lerp(tA, tB, i / nt), t1 = lerp(tA, tB, (i + 1) / nt), f = v => [v[0], v[1], v[2], 0, up, 0]; quad(bz, f(LP(t0, y, oa)), f(LP(t1, y, oa)), f(LP(t1, y, ob)), f(LP(t0, y, ob))); } };
    edge(Y0, 0, 1, 0, OB, -1); edge(Y1, 0, 1, 0, OB, 1); edge(Yi0, T0, T1, OB, OL, 1); edge(Yi1, T0, T1, OB, OL, -1);
    for (const [t, tt] of [[0, 0], [1, 1], [T0, T0], [T1, T1]]) { const ys = rows(t === 0 || t === 1 ? Y0 : Yi0, t === 0 || t === 1 ? Y1 : Yi1, 6), oa = t === 0 || t === 1 ? 0 : OB, ob = t === 0 || t === 1 ? OB : OL; for (let r = 0; r < 6; r++) quad(bz, LP(tt, ys[r], oa), LP(tt, ys[r + 1], oa), LP(tt, ys[r + 1], ob), LP(tt, ys[r], ob)); }
    /* 燈罩：上紅（橫紋）、中透明、下紅，中間黑色分隔條 */
    patch(grp('tail', '', d), T0, T1, .905, Yi1, OL, d ? 4 : 8, r => r % 2 ? .35 : -.2);
    patch(grp('rev', '', d), T0, T1, .825, .895, OL - .003, 2, r => r % 2 ? .25 : -.25);
    patch(grp('stop', '', d), T0, T1, Yi0, .815, OL, d ? 2 : 6, r => r % 2 ? .3 : -.2);
    patch(bz, T0, T1, .895, .905, OL + .002, 1); patch(bz, T0, T1, .815, .825, OL + .002, 1);
    /* 倒車燈裡的反光碗（鍍鉻，往裡凹） */
    patch(grp('chrome', '', d), T0 + .2, T1 - .2, .832, .888, OL - .008, 1); }
  /* 後保桿（1997–2001 黑色塑膠）：兩頭貼著後側車身包到後輪拱後面，上緣一片平台，中間防滑踏板，兩端有端蓋 */
  const bp = grp('trim', 'bumpR', d), R0 = .17, bx = .672, bzb = ZE - .012, path = [], nr = d ? 5 : 12;
  for (let z = ZA + RH + .075; z < bzb - R0; z += .06) path.push([bx, z, 1, 0]);
  for (let i = 0; i <= nr; i++) { const a = Math.PI / 2 * i / nr; path.push([bx - R0 + R0 * Math.cos(a), bzb - R0 + R0 * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  for (let x = bx - R0 - .07; x > -1e-3; x -= .07) path.push([x, bzb, 0, 1]);
  const full = path.concat(path.slice(0, -1).reverse().map(([x, z, nx, nzv]) => [-x, z, -nx, nzv]));
  const sec = [[-.005, .452], [.05, .456], [.085, .472], [.102, .50], [.108, .545], [.105, .585], [.096, .603], [.08, .612], [.02, .616], [-.02, .616]];
  const side = i => Math.abs(full[i][3]) < .01, pt = (p, q, i) => { const [x, z, nx, nzv] = p, [o, y] = q, k = side(i) ? .55 : 1; return [x + nx * o * k, y, z + nzv * o * k]; };
  for (let i = 0; i < full.length - 1; i++) for (let j = 0; j < sec.length - 1; j++) { const A = pt(full[i], sec[j], i), B = pt(full[i + 1], sec[j], i + 1), Cc = pt(full[i + 1], sec[j + 1], i + 1), E = pt(full[i], sec[j + 1], i), dy = sec[j + 1][1] - sec[j][1], dox = sec[j + 1][0] - sec[j][0], l = Math.hypot(dy, dox), no = dy / l, nyv = -dox / l, nn = p => [p[2] * no, nyv, p[3] * no];
    quad(bp, [...A, ...nn(full[i])], [...B, ...nn(full[i + 1])], [...Cc, ...nn(full[i + 1])], [...E, ...nn(full[i])]); }
  /* 端蓋：前端收圓 */
  for (const [k, p] of [[0, full[0]], [full.length - 1, full[full.length - 1]]]) { const cen = pt(p, [.05, .535], k); for (let j = 0; j < sec.length - 1; j++) tri(bp, [...cen, 0, 0, -1], [...pt(p, sec[j], k), 0, 0, -1], [...pt(p, sec[j + 1], k), 0, 0, -1]); }
  /* 防滑踏板（中間一段，深灰） */
  { const st = grp('steelB', '', d), y = .6175; for (let i = 0; i < 8; i++) { const x0 = lerp(-.40, .40, i / 8), x1 = lerp(-.40, .40, (i + 1) / 8); quad(st, [x0, y, bzb + .022, 0, 1, 0], [x1, y, bzb + .022, 0, 1, 0], [x1, y, bzb + .085, 0, 1, 0], [x0, y, bzb + .085, 0, 1, 0]); }
    for (let i = 0; i <= 10; i++) { const x = lerp(-.38, .38, i / 10); quad(grp('liner', '', d), [x - .004, y + .0008, bzb + .028, 0, 1, 0], [x + .004, y + .0008, bzb + .028, 0, 1, 0], [x + .004, y + .0008, bzb + .079, 0, 1, 0], [x - .004, y + .0008, bzb + .079, 0, 1, 0]); } }
  fix(bp);
  /* 地板 */
  const fp = grp('trim', '', d); quad(fp, [-.62, .475, ZC, 0, -1, 0], [.62, .475, ZC, 0, -1, 0], [.62, .475, ZE - .02, 0, -1, 0], [-.62, .475, ZE - .02, 0, -1, 0]);
};
function fix(g) { /* 上面保桿的第一點寫法修正：確保每個點 6 個值 */ g.V = g.V.map(v => v.length >= 6 ? v : [...v, 0, 1, 0].slice(0, 6)); }
for (const [d, ds, dz] of [[0, .05, .095], [2, .08, .2]]) { const cap = build(d, ds, dz); details(d, cap); grille(d); }
for (const g of G.values()) orient(g);
const list = [...G.values()].filter(g => g.T.length);
write(OUT, { by: 'Jeep Cherokee XJ：前半段改自 aram.firozy25 的 Jeep Comanche（CC BY 4.0，https://sketchfab.com/3d-models/169f1f09ceaf49ccac27760fc1a96c28），後半段程式做' }, list);
for (const g of list) console.log(g.k.padEnd(7), (g.tag || '').padEnd(7), g.d, g.T.length);
