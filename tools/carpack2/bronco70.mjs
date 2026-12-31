import { split } from './_util.mjs';
/* 對 1970 年 Bronco 原廠尺寸：軸距 2337、寬 1740、高約 1800。原模型裝了改裝輪眉、三十一吋胎和改裝圈，都拿掉換回原廠樣子 */
const sx = 1.012, sy = 1.0, sz = 1.0010, up = .060, wz = 1.169, T = (k, t = '', o = { e: .0015, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 };
const out = /^(Tire|Vint|Bolt|Rim\.001|material|Number|Chassi)\||Object_(208|215|217|111|196|194|141|162|188|198)$/;
export default { out: 'bronco70-1', by: 'Ford Bronco 1970, zhe_kan, CC BY 4.0, https://sketchfab.com/3d-models/85803c7c7fe347eca6c50ffc2dd5bb33 (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, up, wz * sz, 1], e: .0012,
  pre: L => { for (const l of L) if (/Object_153$/.test(l.name)) for (const v of l.V) v[0] *= .94; },
  see: { glass: /^Window/, skip: out },
  inner: (c, m) => c[2] > .62 && c[2] < 3.05 && c[1] > .60 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.9),
  rules: [[out, null], [/^Window/, T('glass', '', { e: .001 })], [/Object_151$/, T('chrome', 'bumpF', P)], [/Object_153$/, T('chrome', '', P)], [/Object_16[89]$/, p => T(p.c[2] > 2 ? /x/.test('x') && p.c[1] < .87 ? 'rev' : 'tail' : 'turn')], [/Object_155$/, T('turn')], [/Object_160$/, T('turn')], [/Object_171$/, null], [/Object_204$/, T('hood', '', P)],
    [/^Car_paint/, T('paint', '', P)], [/Object_14[3579]$/, T('cage', 'grille')], [/Object_213$/, T('roof', '', P)], [/^Metal_paint\|Object_212/, T('paint', '', P)], [/Object_190$|Object_192$/, null], [/Object_(137|139)$/, T('chrome', 'name', { d: 1, e: .0006 })],
    [/Object_157$/, p => T('chrome', p.w[0] < .25 && p.c[1] > 1.1 ? 'mirror' : '')], [/^(Chrom|Metal_polish|Car_pait)/, T('chrome')], [/./, T('trim')]] };
