import { split } from './_util.mjs';
/* 對 UAZ-469B 原廠尺寸：軸距 2380、寬 1785、高約 2010；左右、上下、前後分開縮 */
const sx = .977, sy = .980, sz = .9585, R = .39, wy = .3766, wz = 1.222, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
const rim = k => p => p.c[0] < 0 && p.c[2] < .5 && p.w[1] < .6 ? [k, 'wheel', { o: [-.8665 + 1, R, 0], e: .001, re: .7 }] : null;
export default { out: 'uaz469-1', by: 'UAZ 469 1973 (Classic), zhe_kan, CC BY 4.0, https://sketchfab.com/3d-models/027fa204ce25452fac61a93ccfb8f1f8 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, R - wy * sy, wz * sz, 1], e: .0012,
  see: { glass: /^Windows/, skip: /^Tire|Object_(32|35|36|47|48|49|50|51|46|56|58|17|18|63|73|74|101|102|103|104|94|98|99|15|116|28)$/ },
  inner: (c, m) => c[2] > .62 && c[2] < 3.05 && c[1] > .55 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.9),
  rules: [[/^material\|Object_94$/, rim('metal')], [/Object_98$/, rim('steel')], [/Object_99$/, rim('gloss')], [/^Tire|Object_(32|35|36|47|48|49|50|51|46|56|58|17|18|63|73|74|101|102|103|104|15|116|28)$/, null],
    [/^Windows\|/, T('glass', '', { e: .001 })], [/^Light\|/, p => p.c[2] < 0 ? p.c[1] < .82 ? T('turn') : p.w[1] > .12 ? null : T('turn') : p.c[2] < 1 ? T('turn') : p.w[1] > .2 ? split(p, [[c => c[1] > .845, 'turn'], [c => c[1] > .765, 'tail']], ['stop']) : p.w[1] < .06 ? T('stop') : T('rev')],
    [/Object_10$/, T('paint', 'bumpF', P)], [/Object_92$/, T('trim')], [/Object_(42|44)$/, p => split(p, [[(c, n) => n[1] > .4 && Math.abs(c[0]) < .62, 'hood', '', P]], ['paint', '', P])], [/^Paint_body(\.001)?\|/, T('paint', '', P)], [/^Paint_body_2/, T('trim')], [/^Roof/, T('tarp', '', { e: .002, re: .6 })],
    [/Object_(14|70|71)$/, T('gloss', 'mirror', { e: .0015, re: .8 })], [/Object_33$/, T('steel', 'grille')], [/Object_38$/, T('gloss', 'grille')], [/Object_55$/, T('liner', '', { e: .004, re: .8 })], [/Object_61$/, T('gloss')], [/^Chrome/, T('chrome', '', { d: 1, e: .001, re: .8 })], [/^Interior_2\|/, T('steel', '', { d: 1, e: .0015, re: .8 })], [/^(Blackback|Plastic|Interior)/, T('trim')]] };
