/* 對 2020 年 Thar 原廠尺寸：軸距 2450、寬 1820、高 1844；原模型寬了一成 */
const sx = .1259, sy = .1378, sz = .1413, R = .394, wy = 2.778, wz = 9.429, cx = .169, T = (k, t = '', o = { e: .0018, re: .8 }) => [k, t, o], P = { e: .0015, re: .8 };
export default { out: 'thar-1', by: 'THAR 4X4, MB_Mahesh, CC BY 4.0, https://sketchfab.com/3d-models/66ee970b18014c98a1750064b65657b0 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, cx * sx, R - wy * sy, wz * sz, 1], e: .0012,
  see: { glass: /41SG/, skip: /SG\|Object_(2[346]|3[12345678]|49)$/ },
  inner: (c, m) => c[2] > .78 && c[2] < 2.98 && c[1] > .58 && (Math.abs(c[0]) > .55 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.8),
  rules: [[/Object_3[4567]$/, p => p.c[0] < 0 && p.c[2] < .5 && p.w[1] < .62 ? ['metal', 'wheel', { o: [-.869 + 1, R, 0], e: .001, re: .7 }] : null], [/Object_(2[3456]|3[123]|49|6|42|46|48|9|7)$/, null], [/Object_39$/, T('glass', '', { e: .001 })], [/Object_8$/, p => T(p.c[2] < 1 ? 'drl' : 'rev')], [/Object_10$/, T('lens', 'bumpF')], [/Object_11$/, T('chrome')],
    [/Object_40$/, T('tail')], [/Object_29$/, T('gloss')], [/Object_16$/, T('hood', '', P)], [/Object_20$/, T('roof', '', P)], [/Object_1[34]$|Object_17$/, T('gloss', 'grille')], [/Object_12$|Object_45$/, T('trim', 'bumpF')], [/Object_43$/, p => T('trim', p.c[2] < 1 ? 'bumpF' : '')], [/Object_21$/, T('trim', 'step')],
    [/Object_(2|3)$/, T('steel')], [/Object_(4|5|18|27|38|41|44)$/, T('paint', '', P)], [/./, T('trim')]] };
