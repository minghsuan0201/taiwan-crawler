import { split, wheel } from './_util.mjs';
/* 對 1989 Hilux 4WD 單排長斗原廠尺寸：軸距 2850、長 4720、寬 1690、高約 1755。原模型是兩驅的高度，車身相對車軸墊高 11 公分 */
const s = 1, ty = .11, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .003, re: .8 }, W = wheel({ L: 2.80, y: .495, r: .37, x: .55, max: .45 });
const body = p => { if (W.hit(p)) return null; if (p.hi[1] < .80 && p.lo[2] > -.98 && p.hi[2] < 3.30 && Math.abs(p.c[0]) < .72) return null; const ax = Math.abs, F = { e: .002, re: .8 };
  const r = split(p, [[c => ax(c[0]) > .56 && Math.min(Math.hypot(c[1] - .495, c[2]), Math.hypot(c[1] - .495, c[2] - 2.80)) < .39, null],
    /* 車頭正面：保桿、水箱罩，水箱罩兩邊原本空著的燈位做黑底（頭燈在 carmodel.js 補） */
    [c => c[2] < -.62 && c[1] < .81 && c[1] > .71 && c[1] < .785 && ax(c[0]) > .46 && ax(c[0]) < .62, 'turn', '', F], [c => c[2] < -.55 && c[1] < .81 && c[1] > .62, 'chrome', 'bumpF', F],
    [c => c[2] < -.55 && ax(c[0]) < .40 && c[1] > .81 && c[1] < .97, 'gloss', 'grille', F], [c => c[2] < -.55 && ax(c[0]) < .68 && c[1] > .81 && c[1] < .97, 'gloss', '', F],
    /* 車尾：尾門兩側直立的尾燈（下段倒車燈），尾門下緣一條鍍鉻小保桿 */
    [c => c[2] > 3.90 && ax(c[0]) > .672 && c[1] > .805 && c[1] < .87, 'rev', '', F], [c => c[2] > 3.90 && ax(c[0]) > .672 && c[1] > .805 && c[1] < 1.066, 'stop', '', F],
    [c => c[2] > 3.85 && c[1] < .71 && ax(c[0]) < .68, 'chrome', '', F],
    [(c, n) => c[2] > -.70 && c[2] < .42 && c[1] > 1.10 && ax(c[0]) < .68 && n[1] > .55, 'hood', '', P], [(c, n) => c[2] > .95 && c[2] < 1.74 && c[1] > 1.66 && n[1] > .6, 'roof', '', P]], ['paint', '', P]); return r.length ? r : null; };
export default { out: 'hilux89-1', by: 'Toyota Hilux 1989, Plevako, CC BY 4.0, https://sketchfab.com/3d-models/5f545f0a2fdc4acd8d551e773fa24a1c (modified)', m: [0, 0, s, 0, 0, s, 0, 0, -s, 0, 0, 0, 0, ty, 1.64 * s, 1], e: .003, see: { glass: /^opacity/ },
  rules: [[/^opacity/, T('glass', '', { e: .001 })], [/./, body]] };
