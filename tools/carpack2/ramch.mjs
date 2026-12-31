import { slice, split } from './_util.mjs';
/* 對 Dodge Ramcharger 原廠尺寸：軸距 2692、寬 2019、高 1857。原模型架高又裝大三成的輪胎，這裡把車身降回原廠高度、輪圈改用程式畫的五孔鐵圈 */
const sx = .2776, sy = .2929, sz = .2929, cx = -3.730, ty = .940, zf = 5.683, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
export default { out: 'ramch-1', by: 'Dodge Ramcharger, bunnyuwuj, CC BY 4.0, https://sketchfab.com/3d-models/05706c6aabf2420484c752b65825cfdd (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, cx * sx, ty, zf * sz, 1], e: .0012,
  see: { glass: /^window/, skip: /^(wheels|Car_plate)|Object_6$/ },
  inner: (c, m) => c[2] > .80 && c[2] < 3.68 && c[1] > .58 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 3.4),
  rules: [[/^wheels|^Car_plate|Object_6$/, null], [/^window/, T('glass', '', { e: .001 })], [/^Lights/, p => p.c[2] > 3 ? slice(p, [.846, .888, .978], ['rev', 'turn', 'tail', 'stop']) : p.c[1] < .91 ? T('turn') : null],
    [/./, p => { const [x, y, z] = p.c, n = p.T.length, w = p.w; if (p.hi[1] < .60 && z > -.5 && z < 3.2 && !(w[2] > 1.2)) return null; /* 車橋、葉片 */ if (p.hi[1] < .57 && w[2] > 1.2) return T('steel', 'step');
      if (z < -.6 && p.hi[1] < .80) return T('steel', 'bumpF'); if (z > 3.5 && p.hi[1] < .72) return T('steel'); if (z < -.76 && w[2] < .16 && (p.lo[2] < -.84 || w[0] < .04 && w[1] > .4)) return T('steel', 'bumpF');
      if (z < -.7 && (n === 536 || n === 148 || n === 126 || w[0] > 1.05 && w[0] < 1.3 && w[2] < .08) && y > .88 && y < 1.2) return T('metal', 'grille'); /* 十字水箱罩鍍鉻 */
      if (z < -.6 && w[2] < .13 && y > .85 && y < 1.2) return T(w[0] > 1.5 || w[0] < .4 ? 'trim' : 'gloss', 'grille'); if (Math.abs(x) > .85 && z > .9 && z < 1.25 && w[2] < .3 && w[0] < .14 && y > 1.15) return p.hi[0] < -1.05 || p.lo[0] > 1.05 ? T(w[0] < .09 ? 'chrome' : 'trim', 'mirror') : T('trim', 'mirror');
      if (p.lo[1] > 1.85) return T('steel'); if (w[1] < .06 && w[2] > .9) return T('trim'); if (w[2] < .22 && Math.abs(x) > .8 && z > 1.4 && z < 1.8) return T('chrome');
      if (n === 1920 || n === 120 || n === 984 || n === 624 || n === 52 || n === 84) return T('trim'); return split(p, [[(c, m) => m[1] > .55 && c[2] < .86 && c[1] > 1.05, 'hood', '', P], [(c, m) => c[1] > 1.275 && (c[2] > .80), 'roof', '', P]], ['paint', '', P]); }]] };
