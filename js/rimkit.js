// 原廠輪框（照實車）：沖壓鋼圈的盤面、鏤空的翻邊、螺帽、中心蓋、氣嘴。盤面是一張連續的高度圖，法線用算的，近看圓順。
import * as THREE from 'three';
import { Kit, fillet, smo, PI } from './carkit.js';
const V2 = THREE.Vector2, lo = () => Kit.q < .7, geo = (P, N, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; };
/** 繞輪軸轉出來的件：P 是 [半徑, 往外的位置] */
const lathe = (K, m, P, x, seg) => { const g = new THREE.LatheGeometry(P.map(p => new V2(p[0], p[1])), seg); g.rotateZ(-PI / 2); g.translate(x, 0, 0); K.add(m, g); };
/**
 * 有鏤空的盤面。s：n 幾孔、r0/r1 內外半徑、win 一個孔的輪廓 [[半徑, 橫向]…]、fr 圓角、f 高度 [[半徑, 高]…]、
 * lip [翻邊寬, 往內捲多深]、th 孔壁深、ph 起始角。每一格都是「孔的輪廓 → 格子的邊」一圈一圈放大。
 */
export function disc(K, m, x, s) {
  const L = lo(), n = s.n, W = PI / n, f = r => smo(s.f, r), w = (s.fr ? fillet(s.win, s.fr, true) : s.win).map(p => [p[0], p[1]]), rc = w.reduce((a, p) => a + p[0], 0) / w.length, [lw, ld] = s.lip;
  const hit = (c, d) => { let b = 1e9; for (let i = 0; i < w.length; i++) { const p = w[i], q = w[(i + 1) % w.length], ex = q[0] - p[0], ey = q[1] - p[1], k = c * ey - d * ex; if (Math.abs(k) < 1e-12) continue; const t = ((p[0] - rc) * ey - p[1] * ex) / k, u = ((p[0] - rc) * d - p[1] * c) / k; if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) b = Math.min(b, t); } return b; };
  const dist = (r, y) => { let b = 1e9; for (let i = 0; i < w.length; i++) { const p = w[i], q = w[(i + 1) % w.length], ex = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((r - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1))); b = Math.min(b, Math.hypot(r - p[0] - ex * t, y - p[1] - ey * t)); } return b; };
  const H = (r, y) => { const t = Math.min(1, dist(r, y) / lw); return f(Math.hypot(r, y)) - ld * (1 - Math.sqrt(1 - (1 - t) ** 2)); };
  const na = L ? (n > 8 ? 6 : n > 6 ? 8 : 11) : s.na || 30, A = []; for (let i = 0; i < na; i++) A.push(i / na * 2 * PI); for (const [r, e] of [[s.r0, 1], [s.r1, 1], [s.r0, -1], [s.r1, -1]]) A.push((Math.atan2(e * W * rc, r - rc) + 2 * PI) % (2 * PI)); A.sort((a, b) => a - b);
  const sl = L ? [0, .35, 1] : s.mid ? [0, .10, .32, .62, 1] : [0, .07, .17, .32, 1], P = [], N = [], I = [], bP = [], bN = [], bI = [], G = [], B = [];
  const edge = A.map(a => { const c = Math.cos(a), d = Math.sin(a), t = hit(c, d); let q = 1e9; if (c > 1e-9) q = Math.min(q, (s.r1 - rc) / c); if (c < -1e-9) q = Math.min(q, (s.r0 - rc) / c); if (Math.abs(d) > 1e-9) q = Math.min(q, W * rc / Math.abs(d)); const R = rc + c * q, th = d * q / rc; return [rc + c * t, d * t, R * Math.cos(th), R * Math.sin(th)]; });
  for (const k of sl) for (const e of edge) { /* 先走一小段翻邊，再拉到格子邊 */ const l = Math.hypot(e[2] - e[0], e[3] - e[1]) || 1, u = L ? k : k < .33 ? Math.min(k, k / .32 * lw / l) : Math.min(1, lw / l) + (k - .32) / .68 * (1 - Math.min(1, lw / l)), r = e[0] + (e[2] - e[0]) * u, y = e[1] + (e[3] - e[1]) * u, h = H(r, y), q = 4e-4; let gx = (H(r + q, y) - H(r - q, y)) / (2 * q), gy = (H(r, y + q) - H(r, y - q)) / (2 * q); if (k === 0) { const a = Math.max(1e-6, Math.hypot(e[2] - e[0], e[3] - e[1])), g = 1.1; gx = (e[2] - e[0]) / a * g; gy = (e[3] - e[1]) / a * g; } const z = Math.hypot(1, gx, gy); G.push([h, r, y, 1 / z, -gx / z, -gy / z]); }
  for (let i = 0; i < edge.length; i++) { const p = edge[i], a = edge[(i + 1) % edge.length], b = edge[(i + edge.length - 1) % edge.length], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ny = (a[0] - b[0]) / l, nr = -(a[1] - b[1]) / l, h = H(p[0], p[1]); B.push([h, p[0], p[1], 0, nr, ny], [h - s.th, p[0], p[1], 0, nr, ny]); }
  const m0 = edge.length; for (let i = 0; i < n; i++) { const a = (s.ph || 0) + i * 2 * W, c = Math.cos(a), d = Math.sin(a), put = (Q, p, q) => { const o = p.length / 3; for (const v of Q) { p.push(v[0] + x, v[1] * c - v[2] * d, v[1] * d + v[2] * c); q.push(v[3], v[4] * c - v[5] * d, v[4] * d + v[5] * c); } return o; }, o = put(G, P, N), b = put(B, bP, bN);
    for (let j = 0; j < sl.length - 1; j++) for (let k = 0; k < m0; k++) { const u = o + j * m0 + k, v = o + j * m0 + (k + 1) % m0; I.push(u, u + m0, v, v, u + m0, v + m0); } for (let k = 0; k < m0; k++) { const u = b + k * 2, v = b + (k + 1) % m0 * 2; bI.push(u, v, u + 1, v, v + 1, u + 1); } }
  K.add(m, geo(P, N, I)); K.add(s.edge || m, geo(bP, bN, bI));
}
/** 盤面內外圈（沒有孔的部分） */
const band = (K, m, x0, f, a, b) => { const R = [b, ...f.map(p => p[0]).filter(r => r > a + .002 && r < b - .002).reverse(), a], P = []; R.forEach((r, i) => { P.push([r, smo(f, r)]); const q = R[i + 1]; if (q != null && r - q > .009 && !lo()) P.push([(r + q) / 2, smo(f, (r + q) / 2)]); }); lathe(K, m, P, x0, lo() ? 22 : 56); }; /* 照高度圖的轉折點取樣 */
/** 螺帽：錐形座、六角、倒角的頭 */
const nuts = (K, x, r, n, ph, s = 1, m = 'chrome') => { for (let i = 0; i < n; i++) { const a = ph + i / n * 2 * PI, y = Math.cos(a) * r, z = Math.sin(a) * r; if (!lo()) K.cyl(m, .0155 * s, .0125 * s, .005, 'x', x + .0025, y, z, { seg: 10, open: 1 }); K.cyl(m, .0112 * s, .0112 * s, .015 * s, 'x', x + .005 + .0075 * s, y, z, { seg: 6, open: !lo() }); if (!lo()) { K.cyl(m, .0112 * s, .0070 * s, .004 * s, 'x', x + .005 + .017 * s, y, z, { seg: 6, open: 1 }); K.cyl(m, .0062 * s, .0050 * s, .004 * s, 'x', x + .005 + .021 * s, y, z, { seg: 8 }); } } };
/** 盤面後面的鋼圈內壁塗暗，花樣才跳得出來；氣嘴和配重塊 */
const back = (K, rr, h, x, ph) => { const L = lo(); lathe(K, L ? 'iron' : 'line', [[rr - .0405, x - .012], [rr - .0405, -h * .30], [rr - .028, -h * .42]], 0, L ? 20 : 36); if (L) return; const a = ph, r = rr - .046, y = Math.cos(a) * r, z = Math.sin(a) * r; K.cyl('line', .0058, .0042, .026, 'x', x + .010, y, z, { seg: 8, open: 1 }); K.cyl('chrome', .0045, .0045, .009, 'x', x + .026, y, z, { seg: 7 }); K.add('chrome', new THREE.BoxGeometry(.010, .007, .034), { at: [h * .80, Math.cos(a + 2.2) * (rr - .017), Math.sin(a + 2.2) * (rr - .017)], rot: [a + 2.2, 0, 0] }); };
const step = (K, m, rr, h, x) => { /* 外緣的捲邊和一圈台階 */ const L = lo(); lathe(K, m, [[rr + .0015, h * .853], [rr + .0002, h * .853 + .0042], [rr - .0035, h * .853 + .0054], [rr - .0072, h * .853 + .0040], [rr - .0090, h * .853 - .0010]], 0, L ? 28 : 56); if (!L && h * .62 > x + .03) lathe(K, m, [[rr - .0205, h * .60 + .004], [rr - .0262, h * .60 + .0005], [rr - .0225, h * .60 - .005]], 0, 56); };
const oval = (r, a, b, n = 26) => Array.from({ length: n }, (_, i) => [r + Math.cos(i / n * 2 * PI) * a, Math.sin(i / n * 2 * PI) * b]);
const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

export const RIMS = {
  /** Comanche：八輻鋼圈，扇形孔往內捲邊，五顆螺帽，中間鍍鉻蓋 */
  comanche(K, rr, h, m) { const x = h * .20, r1 = rr - .033, f = [[.030, .010], [.066, .010], [.073, .0045], [.081, .0040], [.098, .0065], [.122, .0075], [.142, .0040], [r1, -.004]];
    disc(K, m, x, { n: 8, ph: .2, mid: 1, na: 26, r0: .081, r1: .150, win: [at(.088, -.085), at(.088, .085), at(.143, .235), at(.1455, 0), at(.143, -.235)], fr: .010, f, lip: [.0060, .0060], th: .013 }); band(K, m, x, f, .030, .0815); band(K, m, x, f, .1495, r1 + .001);
    nuts(K, x + .010, .0572, 5, .3); const g = lo() ? 16 : 28; lathe(K, 'chrome', [[.0385, .006], [.0385, .012], [.0350, .015], [.0340, .034], [.0315, .0385], [.0270, .0400], [.0255, .0375]], x, g); lathe(K, 'gloss', [[.0262, .0378], [.0140, .0392], [0, .0400]], x, g); back(K, rr, h, x, .59); step(K, m, rr, h, x); },
  /** Patriot：沖壓鋼圈，隆起的一圈上十個孔，黑色中心蓋露出五顆螺帽 */
  patriot(K, rr, h, m) { const x = h * .50, r1 = rr - .0262, f = [[.080, -.016], [.096, -.012], [.108, .004], [.122, .014], [.136, .0135], [.150, .003], [.158, -.005], [r1, -.007]];
    disc(K, m, x, { n: 10, na: 22, mid: 1, r0: .110, r1: .152, win: oval(.1315, .0125, .0165, 22), f, lip: [.0060, .0055], th: .014 }); band(K, m, x, f, .086, .1105); band(K, m, x, f, .1515, r1 + .001);
    const c = [[.030, .030], [.046, .0285], [.066, .0240], [.082, .0150], [.090, .0040], [.094, -.0100]]; if (lo()) lathe(K, 'gloss', c.map(p => [p[0], p[1] - .004]).reverse(), x, 20); else disc(K, 'gloss', x, { n: 5, r0: .044, r1: .088, win: oval(.0665, .0165, .0165, 18), f: c, lip: [.0040, .0035], th: .024, edge: 'gloss', na: 18 }); if (!lo()) { band(K, 'gloss', x, c, .034, .0445); band(K, 'gloss', x, c, .0875, .094); } nuts(K, lo() ? x + .012 : x - .004, .0665, 5, 0);
    lathe(K, 'gloss', [[.0345, .030], [.0330, .0345], [.0300, .0360], [.0290, .0345], [.0150, .0350], [0, .0352]], x, lo() ? 18 : 36); K.ring('chrome', .0305, .0016, 'x', x + .036, 0, 0, { seg: 30, ts: 4 }); lathe(K, 'iron', [[.095, -.018], [0, -.018]], x, 20); back(K, rr, h, x, .314); step(K, m, rr, h, x); },
  /** Haflinger：十二吋鋼圈，八個大圓孔，中間是輪轂減速箱的凸緣和一圈螺栓 */
  haflinger(K, rr, h, m) { const x = h * .28, r1 = rr - .033, f = [[.020, .006], [.043, .006], [.050, .000], [.058, .001], [.076, .006], [.094, .002], [.104, -.006], [r1, -.010]];
    disc(K, m, x, { n: 8, r0: .052, r1: .1015, win: oval(.0765, .0175, .0175, 30), f, lip: [.0055, .0055], th: .012 }); band(K, m, x, f, .026, .0525); band(K, m, x, f, .101, r1 + .001);
    nuts(K, x + .006, .0375, 6, .26, .62); lathe(K, m, [[.0285, .004], [.0285, .016], [.0265, .019], [.0200, .020], [.0190, .030], [.0170, .033], [0, .034]], x, lo() ? 16 : 32); K.cyl('chrome', .0075, .0075, .007, 'x', x + .037, 0, 0, { seg: 6 }); back(K, rr, h, x, .39); step(K, m, rr, h, x); },
  /** Range Rover：Rostyle 沖壓鋼圈（照 1973 年實車）。五個三角形的深凹，螺帽鎖在凹裡，靠外緣一道黑色小縫，中間是黑的軸孔 */
  rrover(K, rr, h, m) { const x = h * .36, r1 = rr - .0305, f = [[.0385, -.004], [.042, .0015], [.049, .0035], [.062, .0035], [.110, .0075], [.146, .0075], [.158, .003], [.168, -.005], [r1, -.009]];
    disc(K, m, x, { n: 5, mid: 1, na: 34, r0: .050, r1: .1595, win: [at(.0605, -.20), at(.0605, .20), at(.112, .400), at(.146, .385), at(.152, .13), at(.152, -.13), at(.146, -.385), at(.112, -.400)], fr: .013, f, lip: [.0085, .0080], th: .024 }); band(K, m, x, f, .0385, .0505); band(K, m, x, f, .159, r1 + .001);
    disc(K, 'metal', x, { n: 5, na: 20, r0: .050, r1: .160, win: [[.1305, -.021], [.1305, .021], [.1400, .021], [.1400, -.021]], fr: .0035, f: [[.050, -.021], [.160, -.021]], lip: [.0025, .0020], th: .008 }); lathe(K, lo() ? 'iron' : 'line', [[.150, -.031], [.120, -.031]], x, lo() ? 16 : 30);
    nuts(K, x - .021, .0826, 5, 0, 1.1); const q = lo() ? 16 : 30; lathe(K, 'gloss', [[.0392, -.003], [.0375, -.013], [.0330, -.0145], [.0315, -.009], [.0180, -.007], [0, -.0065]], x, q); back(K, rr, h, x, PI / 5); step(K, m, rr, h, x); },
};
RIMS.xj = RIMS.comanche; /* 同一款八輻鋼圈 */
