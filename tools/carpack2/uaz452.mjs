import { split } from './_util.mjs';
/* 對 UAZ-452 原廠尺寸：軸距 2300、寬 1940、高 2090 */
const sx = .941, sy = .938, sz = .926, R = .39, wy = .3766, wz = 1.222, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
const rim = k => p => p.c[0] < 0 && p.c[2] < .5 && p.w[1] < .6 ? [k, 'wheel', { o: [-.8254 + 1, R, 0], e: .001, re: .7 }] : null;
const lamp = p => { const [x, y, z] = p.c; if (z < 0) return y < 1.05 && p.w[1] > .12 && y > .85 ? null : T('turn'); if (y > 1.5 || z < 2.5) return T('turn'); return p.w[1] > .2 ? split(p, [[c => c[1] > p.lo[1] + p.w[1] * .55, 'turn'], [c => c[1] > p.lo[1] + p.w[1] * .25, 'tail']], ['stop']) : p.w[1] < .1 && Math.abs(x) > .6 ? T('stop') : T('rev'); };
const out = /^Tire|Object_(24|25|30|31|32|33|34|37|29|39|8|46|51|53|72|74|68)$/;
export default { out: 'uaz452-1', by: 'UAZ 452 (Classic-Bukhanochka), zhe_kan, CC BY 4.0, https://sketchfab.com/3d-models/7d032b2a497d47e9aa3759520c76b8b9 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, R - wy * sy, wz * sz, 1], e: .0012,
  see: { glass: /^Windows/, skip: new RegExp(out.source + '|Object_(65|69|70)$') },
  inner: (c, m) => c[2] > -.95 && c[2] < 3.15 && c[1] > .62 && (Math.abs(c[0]) > .62 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.9 || c[2] < -.5),
  rules: [[/Object_65$/, rim('metal')], [/Object_69$/, rim('steel')], [/Object_70$/, rim('gloss')], [out, null], [/^Windows\|/, T('glass', '', { e: .001 })], [/^Light\|/, lamp],
    [/Object_12$/, p => T('trim', p.c[2] < 0 ? 'bumpF' : '', P)], [/Object_13$/, p => T('steel', p.c[2] < 0 ? 'bumpF' : '')], [/Object_57$/, T('roof', '', P)], [/^Paint_body(\.001)?\|/, T('paint', '', P)], [/Object_27$/, T('trim', 'grille')], [/Object_35$/, T('gloss', 'grille')], [/Object_55$/, T('steel', 'grille')],
    [/Object_10$/, null], [/Object_50$/, T('chrome', 'mirror', { e: .0015, re: .8 })], [/^Chrome/, T('chrome', '', { d: 1, e: .001, re: .8 })], [/Object_(43|58|61)$/, T('gloss')], [/^Interior_2/, T('steel', '', { d: 1 })], [/^(Blackback|Plastic|Interior)/, T('trim')]] };
