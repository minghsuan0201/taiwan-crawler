import fs from 'fs';
/* 整台只有一個材質，靠貼圖顏色分；TEX＝貼圖縮成 1024×1024 的 RGB 原始檔。原模型畫得比較短，左右、上下、前後分開縮 */
const sx = 1.31, sy = 1.385, sz = 1.4115, R = .365, X = fs.readFileSync(process.env.TEX), px = (u, v) => { const i = ((Math.floor(v * 1024) & 1023) * 1024 + (Math.floor(u * 1024) & 1023)) * 3; return [X[i], X[i + 1], X[i + 2]]; };
const kind = ([r, g, b]) => r > g * 1.5 && r > 90 ? g > b * 1.15 ? 'turn' : 'tail' : b > r * 1.35 && b > 60 ? 'paint' : Math.max(r, g, b) < 62 ? 'trim' : r > 165 ? 'head' : Math.abs(r - 109) < 7 && Math.abs(g - 109) < 7 && b > 104 ? 'glass' : 'metal';
const O = { trim: { e: .002 }, metal: { e: .002 }, glass: { e: .001 }, head: { e: .002 }, turn: { e: .001 }, tail: { e: .001 }, paint: { e: .0012, re: .82 }, hood: { e: .0012, re: .82 }, roof: { e: .0012, re: .82 } };
export default { out: 'niva-1', uv: 1, inh: .02, by: 'Good Old Niva, Ivaskiv Grigory (Livagof), CC BY 4.0, https://sketchfab.com/3d-models/good-old-niva-93fc33be25e34b44b205c5b962d66e61 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, R - .2264 * sy, .8863 * sz, 1], e: .0012,
  inner: (c, m) => c[2] > .52 && c[2] < 2.85 && c[1] > .55 && (Math.abs(c[0]) > .5 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.7),
  rules: [[/^TireMat/, p => { /* 原模型是載重胎用的鋼圈，只留左前輪的鋼圈和螺帽；高寬縮放不同，前後補回正圓 */
    if (p.c[2] > .5 || p.c[0] > 0 || p.lo[1] < 0 || p.w[1] > .6 || p.hi[1] > .7 || p.hi[0] > -.55 || p.T.length === 66) return null; const done = new Set(); for (const t of p.T) for (const v of t) if (!done.has(v)) { done.add(v); p.V[v][2] *= sy / sz; } return ['metal', 'wheel', { o: [-.855 + 1, R, 0], e: .0015 }]; }], [/^NivaMat/, p => { /* 輪子：框比較圓，前後左右自己縮回來 */
    if ([0, 2.2].some(z => Math.abs(p.c[2] - z) < .12) && Math.abs(p.c[1] - R) < .1 && p.w[1] < .62 && Math.abs(p.c[0]) > .45) { if (p.c[0] > 0 || p.c[2] > 1) return null; const done = new Set(); for (const t of p.T) for (const v of t) if (!done.has(v)) { done.add(v); p.V[v][2] *= sy / sz; } return ['metal', 'wheel', { o: [-.835 + 1, R, 0], e: .0015 }]; }
    const G = {}; for (const t of p.T) { const q = t.map(v => p.V[v]), m = [0, 1, 2].map(i => (q[0][i] + q[1][i] + q[2][i]) / 3), n = q[0][4] + q[1][4] + q[2][4]; let k = kind(px((q[0][6] + q[1][6] + q[2][6]) / 3, (q[0][7] + q[1][7] + q[2][7]) / 3)); let tag = '';
      if (k === 'tail' && m[2] < 1 || k === 'turn' && m[2] > 2) k = m[2] < 1 ? 'turn' : 'tail'; if (k === 'glass' && (m[1] < .95 || p.w[2] < .3 && Math.abs(m[0]) > .7)) k = 'metal'; if (k === 'head' && m[2] > 2) k = 'rev';
      if ((k === 'head' || k === 'metal') && m[2] < -.3 && m[1] > .575 && m[1] < .862 && Math.abs(m[0]) < .645) continue; /* 大燈用遊戲的圓燈 */
      if (k === 'head' && m[2] > -.35 && m[2] < 2 || k === 'metal' && m[1] > .59 && (m[1] > .84 || m[2] > -.45 && m[2] < 2.8)) k = Math.abs(p.c[0]) > .6 && p.w[2] < .25 && m[1] > 1 ? 'trim' : 'paint'; /* 貼圖邊緣混到的灰 */
      if (k === 'paint') { if (m[1] > 1.45 && n > 1.5) k = 'roof'; else if (m[2] < .55 && n > 1.5 && m[1] > .85 && Math.abs(m[0]) < .62) k = 'hood'; }
      if (Math.abs(p.c[0]) > .66 && p.c[1] > 1.0 && p.c[2] < 1.2 && p.w[0] < .3 && p.w[2] < .25) tag = 'mirror'; else if (k !== 'paint' && k !== 'hood' && (p.hi[2] < -.40 && p.hi[1] < .72 || m[2] < -.25 && m[1] < .585)) tag = 'bumpF'; (G[k + '|' + tag] ||= []).push(t); }
    return Object.entries(G).map(([g, T]) => { const [k, t] = g.split('|'); return [k, t, O[k] || {}, T]; }); }]] };
