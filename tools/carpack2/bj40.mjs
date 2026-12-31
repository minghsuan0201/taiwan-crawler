import { split } from './_util.mjs';
/* 對 BJ40 原廠尺寸：軸距 2285、寬 1665、高 1930。原模型的防撞桿、改裝圈、寬胎都拿掉，換回原廠的鐵保桿和鋼圈 */
const sx = .660, sy = .6753, sz = .6753, ty = .691, wz = .088, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
const out = /\|(Array_1|pneu_|siege_|volant|pedales|levier|Cube_2_6_(Mat|NOIR)|Cylinder_4|Cube_13|Boole_1_|Cube_6_3|Cube_7_4|Cube_8_3|Cylinder_3_|traverse|pc__0|Torus|Cube_5_Mat|Cube_5_noir|Cube_2_Mat\.9|Cylinder_1_4|pare_bufle|toyota_cal|Extrude_[12]|Capsule_NOIR|Capsule_chrome|Subdivision|Cube_3_2_|Cube_10|eg_|plancher|Extrude_Mat|phares_2_Mat|Cube_8_Mat|Cube_7_2|Cube_8_gris|Capsule_1_NOIR|charniere_av|Cube_3_3|Cube_2__0|Cube_2_2|grille_|configcars)/;
export default { out: 'bj40-1', by: '4x4 toyota Bj, maxipub, CC BY 4.0, https://sketchfab.com/3d-models/32e23077157a4cd397bc1e5338b44808 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, ty, wz * sz, 1], e: .0012,
  see: { glass: /^vitre/, skip: out },
  inner: (c, m) => c[2] > .80 && c[2] < 3.02 && c[1] > .56 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.9),
  rules: [[out, null], [/^vitre/, T('glass', '', { e: .001 })], [/pc_chassis/, T('metal', 'bumpF', P)], [/Cylinder_1_3_Mat/, T('turn')], [/Cylinder_1_3_NOIR/, T('gloss')], [/Cube_5_2_Mat/, T('tail')],
    [/Cube_7_Mat\.[23]_0$/, p => T('turn')], [/Cube_7_Mat\.5/, p => split(p, [[c => Math.abs(c[0]) > .56, 'tail']], ['stop'])], [/Cube_7_Mat\.6/, T('rev')], [/CAPOT/, T('hood', '', P)], [/Cube_3_Mat\.10|Sweep_5/, T('roof', '', P)], [/^calandre/, T('cage', 'grille', P)], [/barre_calandre/, T('gloss', 'grille')],
    [/Cube_4_2_CHROME/, T('chrome', 'mirror')], [/Cube_4_2_noir/, T('gloss', 'mirror')], [/^(chrome|CHROME)/, T('chrome', '', { d: 1, e: .0015, re: .8 })], [/pot_Jeep/, T('steel', '', { d: 1, e: .003, re: .8 })], [/phares_2_noir/, T('gloss')], [/croch_capot_color/, T('paint', '', { d: 1, e: .002, re: .8 })],
    [/^(color_base|Mat_|face|porte|Mat\.0)/, T('paint', '', P)], [/./, T('trim', '', { e: .002, re: .8 })]] };
