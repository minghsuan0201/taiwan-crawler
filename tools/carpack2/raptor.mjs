import { split } from './_util.mjs';
const s = 1.0462, F = 'bumpF', A = p => p.c[2] < 1 && p.c[0] < 0;
const body = p => split(p, [[(c, n) => c[1] > 1.70 && n[1] > .5 && c[2] > .9 && c[2] < 2.55, 'roof'], [(c, n) => c[2] < .55 && n[1] > .5 && c[1] > 1.10, 'hood']], ['paint']);
const blk = (k, o = {}) => p => Math.abs(p.c[0]) > .96 && p.c[1] > 1.2 && p.c[2] < 1.2 && p.w[0] < .45 ? ['gloss', 'mirror', o] : p.hi[1] < .62 && p.w[2] > 1.4 ? ['trim', 'step', o] : p.hi[2] < -.45 && p.hi[1] < 1.0 && p.c[1] < .85 ? [k, F, o] : [k, '', o];
export default { out: 'raptor-1', by: 'Ford ranger raptor, haraldina, CC BY 4.0, https://sketchfab.com/3d-models/ford-ranger-raptor-fffd6f07668a467095718c5e062348e2 (modified)', m: [0, 0, -s, 0, 0, s, 0, 0, s, 0, 0, 0, -1.245 * s, .116 * s + .4155, 1.8695 * s, 1], e: .002,
  skip: /^$/, see: { glass: /^ayna|Glow_Glass|Fake_Glass/, skip: /Material.00[67]|Object_(33|3[5-9]|4[0-8]|53|58|63|68)$/ }, inner: (c, m) => c[2] > .55 && c[2] < 2.52 && c[1] > .70 && (Math.abs(c[0]) > .72 ? m[0] * c[0] > 0 : m[1] > 0),
  rules: [[/^Material.007/, p => A(p) ? ['metal', 'wheel', { o: [-1.0403 + 1, .4155, 0], e: .0012 }] : null], [/^Material.006/, null], [/Object_(33|3[5-9]|4[0-8]|53|58|63|68)$/, null], [/^Material.003/, body],
    [/^ayna/, p => Math.abs(p.c[0]) > .98 && p.c[2] < 1.1 && p.w[2] < .3 ? null : ['glass', '', { e: .001 }]], [/Glow_Glass/, p => p.c[2] < 1 ? ['lens', '', { e: .001 }] : ['tail', '', { e: .001 }]], [/Fake_Glass/, null],
    [/^Material.014/, ['head', '', { e: .006, re: .7 }]], [/^cyra/, ['gloss', '', { e: .002, re: .8 }]], [/^Material.015/, ['turn']], [/^Material.011/, ['tail', '', { e: .002 }]], [/^Material.01[23]/, blk('metal', { e: .002, re: .8 })],
    [/^Material.008/, ['trim', 'grille', { e: .004, re: .7 }]], [/^Material.010/, blk('steel', { e: .003, re: .8 })], [/^Material.00[459]/, blk('gloss', { e: .002, re: .8 })], [/^Material.00[12]/, blk('trim', { e: .0025, re: .8 })]] };
