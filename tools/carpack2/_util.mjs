/* 四個輪子的位置：左前輪留下來當鋼圈（外緣放在 x＝-1），其他輪子的零件丟掉 */
export const wheel = ({ L, y, r, x = .6, max = .42 }) => { const near = (p, z) => Math.hypot(p.c[1] - y, p.c[2] - z) < max * .75 && p.w[1] < max * 2.2 && p.w[2] < max * 2.2 && Math.abs(p.c[0]) > x; let lo = 9; return { hit: p => near(p, 0) || near(p, L), front: p => near(p, 0) && p.c[0] < 0 && p.w[1] < r * 2.1, o: () => [lo + 1, y, 0], see: p => { lo = Math.min(lo, p.lo[0]); } }; };
/* 把材質表變成規則：t＝{ 材質正規式: [材質, 標籤, 選項] 或函式 } */
export const table = t => Object.entries(t).map(([k, v]) => [new RegExp(k), v]);
/* 一塊裡面照三角形中心、法線再分：fs＝[[判斷(c, n), 材質, 標籤, 選項]…]，沒中的用最後一個 */
export const split = (p, fs, last) => { const out = fs.map(f => [f[1], f[2] || '', f[3] || {}, []]), rest = []; for (const t of p.T) { const q = t.map(v => p.V[v]), c = [0, 1, 2].map(i => (q[0][i] + q[1][i] + q[2][i]) / 3), n = [3, 4, 5].map(i => (q[0][i] + q[1][i] + q[2][i]) / 3), i = fs.findIndex(f => f[0](c, n)); (i < 0 ? rest : out[i][3]).push(t); } return [...out, ...(last ? [[last[0], last[1] || '', last[2] || {}, rest]] : [])].filter(r => r[3].length && r[0]); };
