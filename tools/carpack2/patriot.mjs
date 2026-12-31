import { slice, split } from './_util.mjs';
/* 對 2012 年 UAZ Patriot 原廠尺寸：軸距 2760、長 4700（含備胎）、寬 1950、高 1910（車頂架 2000）。照軸距整台放大；引擎蓋前緣的擋板、泥土貼圖、車牌、字樣不用，水箱罩改成原廠的橫條（在 carmodel.js） */
const s = 1.0554, zf = 1.390, R = .372, dy = R - .391 * s, T = (k, t = '', o = { e: .0005, l: .003 }) => [k, t, o], P = { e: .0005, nw: .1, l: .004 }, N = { e: .0003, l: .003 }; /* 原模型面數不多，外觀幾乎照原樣留 */
const rim = (k, o = {}) => p => p.c[0] < 0 && p.c[2] < 1 && p.w[1] < .60 ? [k, 'wheel', { o: [-.9636 + 1, R, 0], e: .001, re: .7, ...o }] : null;
export default { out: 'patriot-2', by: 'UAZ 3163 Patriot 2012, zhe_kan, CC BY 4.0, https://sketchfab.com/3d-models/uaz-3163-patriot-2012-18341219ad244087a2c48ae50bb2bcd6 (modified)', m: [-s, 0, 0, 0, 0, s, 0, 0, 0, 0, -s, 0, 0, dy, zf * s, 1], e: .001,
  see: { glass: /^(Windows|Light_glass)/, skip: /^(Tire|Blackback|Number|material)|Object_(31|36|41|38|47|63|65|67|69|71|73|77|78|80|84|85)$/ },
  inner: (c, m) => c[2] > .62 && c[2] < 3.42 && c[1] > .55 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 3.2),
  rules: [[/^material\|Object_73$/, rim('metal')], [/Object_80$/, rim('gloss')], [/Object_77$/, rim('metal', { d: 1 })], [/^(Tire|Blackback|Number|material)|Object_(31|38|41|47|63|65|67|69|77|78|80|9)$/, null], [/Object_71$/, T('chrome', '', N)] /* 備胎蓋的 PATRIOT */, [/Object_36$/, T('chrome', '', { e: .0006, re: .7 })] /* 排氣管尾 */,
    [/^Windows/, T('glass', '', { e: .001 })], [/^Light_glass/, T('lens', '', { e: .001 })], [/^Mirror\|Object_53$/, p => p.w[0] > .3 ? T('metal') : T('head', '', { e: .0004, re: .9 })] /* 大燈：外殼、三個反光碗 */, [/^Mirror\|/, T('chrome', 'mirror')], [/Object_54$/, p => p.w[0] > .2 ? null : T('board', '', { e: .0003 })] /* 燈泡 */, [/Object_52$/, T('gloss')], [/^Light_signal/, T('turn')],
    [/^Light_rear/, p => slice(p, [.945, 1.040], ['stop', 'rev', 'tail'])], [/^Screenshot/, T('tail')],
    [/Object_40$/, T('hood', '', P)], [/^Paint_body_1/, p => split(p, [[(c, n) => c[1] > 1.86 && n[1] > .5, 'roof', '', P]], ['paint', '', P])], [/Object_8$/, T('trim', 'bumpF', P)], [/^Paint_body_2/, T('trim', '', P)],
    [/Object_22$/, T('trim', 'mirror')], [/Object_(16|17|18)$/, T('trim', 'step')], [/Object_8[45]$/, T('gloss', '', { d: 1, e: .0015, re: .8 })], [/^(Interior|Plastic)/, T('trim')], [/./, null]] };
