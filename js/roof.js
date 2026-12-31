/* 車頂裝備一起放：排誰在哪裡，還有箱子、油桶、水箱這些小件。只放一樣時，位置跟單獨放一樣 */
import { Kit } from './carkit.js'; import { roofOf } from './mods.js';
/** z0、z1 架子前後、w 半寬。回傳：tl、tz 帳篷長度和中心；bx 車頂箱往左移；edge 長的立在右邊；up 長的墊高多少；rx 腳踏車的左右；sz 懶骨頭中心；single 單排座貨卡：車頂很短，長的往後伸到車斗上面、帳篷改放車斗上 */
export function plan(m, { z0, z1, w }, B) {
  const S = new Set(roofOf(m)), has = k => S.has(k), L = z1 - z0, zm = (z0 + z1) / 2, small = has('gear') || has('cans'), long = ['board', 'canoe', 'bike'].find(has), P = { has, long, small, z0, z1, zm, w, L, n: S.size, single: L < 1 && !!B.D.bed, D: B.D, rack: m.top === 'rack' || S.size > +has('sofa'), tl: Math.min(L * .92, 1.45), tz: zm, bx: 0, up: 0, edge: false, rx: .18, sz: zm };
  P.roofT = has('tent') && !P.single; P.at = l => P.single ? z0 - .26 + l / 2 : zm; if (P.single) { const D = B.D, b = D.Zr - D.bed; P.tl = Math.min(1.35, b - .15); P.tz = D.bed + b / 2; P.ty = B.top(P.tz) + .13; }
  else if (has('tent') && small) { P.tl = Math.max(.80, Math.min(1.45, L - .46)); P.tz = z1 - P.tl / 2 - .01; } /* 帳篷往後，前面留一條放桶子 */
  if (has('box') && (long || small)) { P.bw = Math.min(w * .60, .42); P.bx = -(w - P.bw - .07); P.edge = !!long && long !== 'bike'; P.rx = w - .12; }
  else if (long && long !== 'bike') P.up = P.roofT ? .30 : has('cans') || has('gear') && L > 1.3 ? .37 : has('gear') ? .25 : 0; else if (small) P.rx = .10;
  if (has('sofa') && small) P.sz = zm + .12; return P;
}
/** 單排座貨卡的車斗：長東西後端的門形架、帳篷底下的矮架 */
function stage(K, P, y) {
  const D = P.D, x = D.hw - .13; if (P.long || P.has('box')) { const z = D.bed + (P.has('box') ? .22 : .55), h = y + P.up + (P.has('box') ? .072 : 0); K.tube('steel', [[-x, D.bedY, z], [-x, h - .018, z], [x, h - .018, z], [x, D.bedY, z]], .020, { bend: .10 }); for (const e of [-1, 1]) K.rod('steel', [e * x, D.bedY + .02, z + .24], [e * x, h - .30, z], .013, {}); }
  if (P.has('tent')) for (const d of [-.36, .36]) { const z = P.tz + d * P.tl; K.tube('steel', [[-x, D.bedY, z], [-x, P.ty - .012, z], [x, P.ty - .012, z], [x, D.bedY, z]], .018, { bend: .06 }); }
}
/** 架高長東西的兩根橫桿 */
export function bars(K, P, y) { if (P.single) stage(K, P, y); if (!P.up) return; for (const d of [-.27, .27]) { const z = P.roofT ? P.tz + d * P.tl : P.zm + d * P.L; K.box('steel', P.w * 1.86, .028, .050, 0, y + P.up - .016, z, { r: .006 }); for (const e of [-1, 1]) K.box('steel', .030, P.up, .040, e * P.w * .90, y + P.up / 2, z, { r: .006 }); } }
const jerry = (K, x, y, z) => { K.box('olive', .16, .30, .34, x, y + .15, z, { r: .03 }); K.box('trim', .03, .03, .16, x, y + .315, z, { r: .01 }); K.cyl('trim', .026, .026, .03, 'y', x, y + .32, z + .14, { seg: 12 }); }, press = (K, x, y, z) => { if (Kit.q >= 1) for (const e of [-1, 1]) for (const s of [-1, 1]) K.rod('olive', [x + e * .082, y + .15 - s * .095, z - .11], [x + e * .082, y + .15 + s * .095, z + .11], .008, { seg: 6 }); }; /* 側面壓出來的叉 */
const plank = (K, x, y, z, l) => { K.box('amber', .26, .05, l, x, y + .025, z, { r: .02 }); K.box('orange', .26, .02, l * .98, x, y + .065, z, { r: .008 }); };
const chest = (K, x, y, z, l, w = .40) => { K.box('gloss', w, .20, l, x, y + .10, z, { r: .03 }); K.box('trim', w + .02, .03, l + .02, x, y + .17, z, { r: .012 }); for (const d of [-.10, .10]) K.box('metal', .05, .05, .012, x + d * w / .40, y + .15, z - l / 2 - .006, { r: .004 }); };
/** 行李架上的裝備：脫困板、工具箱、兩個油桶、捲起來的睡墊。跟帳篷、車頂箱擠在一起時換個排法 */
export function load(K, P, y) {
  const { z0, z1, w, L, zm, has } = P, W = -w;
  if (P.roofT) { for (const x of [.20, .39]) jerry(K, W + x, y, z0 + .23); if (!has('cans')) chest(K, w - .29, y, z0 + .23, .30); if (!P.long) { const l = Math.min(1.05, P.tl * .86); plank(K, .10, y + .275, P.tz, l); for (const d of [-.3, .3]) K.box('line', .29, .012, .03, .10, y + .355, P.tz + d * l, { r: .003 }); } return; }
  if (has('box')) { const big = L > 1.6, a = z0 + .45, b = z1 - (big ? .46 : .05); for (const x of [.10, .28]) jerry(K, w - x, y, z0 + .23); plank(K, w - .19, y, (a + b) / 2, Math.min(1.05, Math.max(.35, b - a))); if (big) chest(K, w - .19, y, z1 - .24, .34, .30); return; }
  const l0 = Math.min(1.05, L * .8), l = has('cans') ? Math.min(l0, L - .48) : l0; plank(K, w - .20, y, has('cans') ? z1 - l / 2 - .02 : zm, l); chest(K, W + .28, y, z1 - .30, Math.min(.5, L * .4));
  if (L > 1.3) { for (const x of [.20, .39]) jerry(K, W + x, y, z0 + .26); if (P.long !== 'bike') { K.cyl('cloth', .085, .085, .62, 'x', .05, y + .085, z1 - .72, {}); for (const x of [-.16, .26]) K.cyl('trim', .089, .089, .03, 'x', x, y + .085, z1 - .72, {}); } }
}
/** 單獨選的小件：兩個油桶、車頂水箱 */
export function extras(K, P, y) {
  const { z0, w, L, zm, has } = P;
  if (has('cans')) { const f = P.roofT || has('box') ? .23 : .26, r = has('box') ? has('gear') ? null : 1 : has('gear') ? 1 : -1; if (r) for (const x of r > 0 ? [w - .10, w - .28] : [-w + .20, -w + .39]) { jerry(K, x, y, z0 + f); press(K, x, y, z0 + f); K.box('line', .166, .02, .346, x, y + .22, z0 + f, { r: .004 }); } }
  if (has('water')) { /* 架在左邊欄杆上的長管，太陽曬熱了可以沖水 */ const l = Math.min(L * .84, 1.6), x = -(w - .002), h = y + .115; K.cyl('gloss', .055, .055, l, 'z', x, h, zm, { seg: 22 }); for (const e of [-1, 1]) { K.cyl('trim', .059, .059, .045, 'z', x, h, zm + e * l / 2, { seg: 22 }); K.box('steel', .040, .070, .045, x, h - .050, zm + e * l * .32, { r: .006 }); K.ring('steel', .057, .005, 'z', x, h, zm + e * l * .32, { seg: 24, ts: 5 }); } K.cyl('trim', .020, .020, .030, 'y', x, h + .062, zm - l * .40, { seg: 12 }); const b = zm + l / 2 + .03; K.cyl('metal', .010, .010, .05, 'z', x, h - .02, b, { seg: 8 }); K.box('acc', .012, .040, .012, x, h, b + .012, { r: .003 }); for (let i = 0; i < 3; i++) K.ring('line', .045 - i * .004, .0075, 'z', x + .004, h - .075, b - .045 + i * .013, { seg: 20, ts: 5 }); }
}
/** 立著放用的 J 型架和束帶：d 東西多厚、h 多高 */
export function cradle(K, w, y, zm, L, d, h) { for (const e of [-.27, .27]) { const z = zm + e * L, a = w - .015, b = a - d - .02; K.tube('steel', [[b - .06, y + .10, z], [b, y + .015, z], [a, y + .015, z], [a + .02, y + h * .72, z]], .013, { bend: .04 }); K.tube('line', [[b + .01, y + .02, z + .02], [b + .01, y + h, z + .02], [a, y + h, z + .02], [a + .02, y + h * .70, z + .02]], .008, { bend: .05 }); } }
