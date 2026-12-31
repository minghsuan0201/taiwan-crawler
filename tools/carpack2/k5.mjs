import { slice, split } from './_util.mjs';
/* 對 M1009（軍用 K5 Blazer）原廠尺寸：軸距 2705、寬 2022、高 1905。黑色圓孔鐵圈和護欄都是這款的原廠樣子；側標（部隊編號）不畫 */
const sx = 1.128, sy = 1.115, sz = 1.1333, cx = -.004, ty = .005, zf = 1.273, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
export default { out: 'k5-1', by: '1986 Chevrolet M1009, bunnyuwuj, CC BY 4.0, https://sketchfab.com/3d-models/d2a462c09f054bb093e360a263478732 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, cx * sx, ty, zf * sz, 1], e: .0012,
  see: { glass: /^Windows/, skip: /^(Wheel|Undercarriage)/ },
  inner: (c, m) => c[2] > .66 && c[2] < 3.66 && c[1] > .60 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 3.5),
  rules: [[/^Undercarriage/, null], [/^Wheel/, p => p.c[0] < 0 && p.c[2] < .4 && p.w[1] < .60 ? ['steel', 'wheel', { o: [-1.047 + 1, .385, 0], e: .001, re: .7 }] : null], [/^Windows/, p => p.w[0] < .2 && Math.abs(p.c[0]) > .97 ? T('chrome', 'mirror') : T('glass', '', { e: .001 })],
    [/^Lights/, p => p.c[2] > 3 ? slice(p, [.912, .944, .994], ['rev', 'turn', 'tail', 'stop']) : p.c[2] > -.6 ? T('turn') : null], [/^(Metalic|Metal\.|Plastic)/, T('trim')],
    [/Object_10$/, p => p.c[2] > 3 ? T('steel') : p.T.length > 1000 ? split(p, [[c => Math.abs(c[0]) < .655, 'gloss', 'grille']], ['trim', 'grille']) : T('steel', 'bumpF')], [/Object_11$/, p => p.c[2] < -.4 ? T('steel', 'bumpF') : p.c[2] > 3 ? T('steel') : p.c[2] > 1.4 ? T('trim') : T('trim', 'mirror')],
    [/^Body/, p => split(p, [[(c, n) => n[1] > .55 && c[2] < .60 && c[1] > 1.05, 'hood', '', P], [(c, n) => n[1] > .55 && c[1] > 1.80, 'roof', '', P]], ['paint', '', P])]] };
