import { slice, split } from './_util.mjs';
/* 對 Steyr-Puch Haflinger 700 AP 原廠尺寸：軸距 1500、寬 1350、高 1740（帆布篷）。照軸距整台縮小；車牌、軍用編號、彈簧、底盤用遊戲自己的，頭燈在 carmodel.js（原模型少一顆） */
const s = 1 / 3, zf = 2.3545, R = .278, dy = R - .922 * s, T = (k, t = '', o = { e: .0012, re: .8 }) => [k, t, o], P = { e: .0012, re: .8 }, C = { e: .002, re: .5 }, O = n => new RegExp(`Object_(${n})$`);
/* 側板內的平台（幾乎水平）整片算內襯，內襯也只照朝側面的面做：原本照法線 x 一點點的偏差、x=.60 一刀，一片內襯一片車漆，駕駛座左前方出現鋸齒條紋 */
const body = p => split(p, [[(c, n, q) => c[2] > -.42 && c[2] < .52 && c[1] > .75 && (n[0] * c[0] < -.02 || Math.abs(c[0]) < .60 && c[1] < 1.4 || Math.abs(n[1]) > .7 && q.every(v => Math.abs(v[0]) > .45 && Math.abs(v[0]) < .655) && c[1] > .82 && c[1] < 1.25), 'inter', 'lining', { e: .004, re: .8 }], [(c, n) => c[2] < -.42 && n[2] < -.3 && n[1] > .35 && c[1] < 1.17, 'hood', '', P]], ['paint', '', P]);
export default { out: 'haflinger-1', by: 'Haflinger, agt14032013, CC BY 4.0, https://sketchfab.com/3d-models/haflinger-315935a38a8e435fb6d7cbe1d5922c19 (modified)', m: [0, 0, -s, 0, 0, s, 0, 0, s, 0, 0, 0, 0, dy, zf * s, 1], e: .0012,
  see: { glass: O('2|18|37'), skip: O('3|4|5|9|15|16|17|19|20|21|22|23|26|27|34|35|36|38|39') },
  inner: (c, m) => c[2] > -.42 && c[2] < .52 && c[1] > .75 && (Math.abs(c[0]) > .5 ? m[0] * c[0] > 0 && Math.abs(m[0]) > Math.abs(m[1]) : m[1] > 0),
  rules: [[O('26|27'), p => p.c[0] < 0 && p.c[2] < .4 ? ['metal', 'wheel', { o: [-.638 + 1, R, 0], e: .001, re: .7 }] : null], [O('3|4|9|15|16|17|19|20|21|22|23|34|35|36|38|39'), null], [O('5'), T('liner', '', { e: .004, re: .7 })],
    [O('2|18|37'), T('glass', '', { e: .001 })], [O('7'), T('gloss', '', { d: 1, e: .001, re: .8 })], [O('8|10|33'), T('turn')], [O('11'), T('chrome', 'mirror')], [O('49'), p => slice(p, [.555], ['tail', 'stop'])],
    [O('24'), p => Math.abs(p.c[0]) < .25 && p.w[0] > .25 ? null : T('trim')], [O('4[0-8]'), p => split(p, [[c => c[2] < -.24, 'tarp', '', { e: .0008, re: .05 }]], ['tarp', '', C])], [O('31'), p => p.c[2] < -.6 ? T('trim', 'grille') : T('trim')],
    [O('1[234]'), p => Math.abs(p.c[0]) > .66 && p.c[1] > .95 ? T('trim', 'mirror') : p.hi[1] < .75 && p.c[1] < .42 ? T('steel') : T('trim')], [O('6|25|28|29|30|32'), body], [/./, null]] };
