/* 卡車測試：node tools/stuck.mjs <餘數> <除數> [車 id] [秒數] — 模擬一般玩家（踩油門朝大方向開，卡住就倒車換邊），統計卡住次數與原因
   環境變數：ONLY=0,8 只跑指定地點；STOCK=1 不裝套件；RC=1 遙控車手感；LOCK=1 開差速鎖；AID=1 開越野輔助；WET=1 雨天；OLD=1 用舊的車身碰撞點 */
import './t/node3.mjs'; import fs from 'fs'; import '../js/core.js'; import '../js/gen.js';
const { Ground } = await import('../js/ground.js'), { Vehicle } = await import('../js/physics.js'), { CARS, build } = await import('../js/vehicles.js'), TC = globalThis.TC, TG = globalThis.TG;
const { CarModel } = await import('../js/carmodel.js'), SP = build(CARS.find(c => c.id === (process.argv[4] || 'wrangler')), !process.env.STOCK, +process.env.RC || 0), SH = process.env.OLD ? null : new CarModel(SP).shell();
const R = new URL('../data/', import.meta.url).pathname, ix = JSON.parse(fs.readFileSync(R + 'index.json')), ab = q => { const b = fs.readFileSync(q); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const m = +process.argv[2] || 0, n = +process.argv[3] || 1, car = process.argv[4] || 'wrangler', sec = +process.argv[5] || 40, only = process.env.ONLY?.split(',').map(Number);
for (let q = m; q < ix.spots.length; q += n) {
  if (only && !only.includes(q)) continue; const s = ix.spots[q], ts = [];
  for (const t of ix.tiles) { const x = TC.OX + t[0] * TC.TS, y = TC.OY + t[1] * TC.TS; if (x < s[4] + 6200 && x + TC.TS > s[4] - 6200 && y < s[5] + 6200 && y + TC.TS > s[5] - 6200) ts.push({ i: t[0], j: t[1], ...await TC.decodeTile(ab(`${R}t/${t[0]}_${t[1]}.png`)) }); } TC.init(TC.assemble(s[4], s[5], ts));
  const cc = new Map(), rc = new Map(), tc = new Map(), memo = (M, k, f) => { let v = M.get(k); if (!v) M.set(k, v = f()); return v; };
  const trees = (x, z, Q) => { const L = [], S = TG.TCELL; for (let j = Math.floor((z - Q - 1) / S); j <= Math.floor((z + Q + 1) / S); j++) for (let i = Math.floor((x - Q - 1) / S); i <= Math.floor((x + Q + 1) / S); i++) for (const t of memo(tc, i + ':' + j, () => { const a = [], d = TG.trees(i, j); for (let k = 0; k < d.length; k += 8) if (d[k + 7] > 0) a.push({ tree: 1, x: d[k], y: d[k + 1], z: d[k + 2], r: d[k + 7], h: d[k + 3] * .6, mu: .7 }); return a; })) if (Math.hypot(t.x - x, t.z - z) < Q + t.r) L.push(t); return L; };
  const src = { chunk: (X, Z) => memo(cc, X + ':' + Z, () => TG.chunk(0, X, Z).h), rocks: (t, i, j) => memo(rc, t + ':' + i + ':' + j, () => TG.rockList(TG.rocks(t, i, j))), trees };
  const x0 = s[4] - TC.W.cx, z0 = TC.W.cy - s[5], tot = { n: 0, d: 0, t: 0 }, why = {};
  for (const off of [0, 1.2, -1.2]) {
    const V = new Vehicle(SP, new Ground(src), SH); V.place(x0, z0, s[7]); V.range = 2; V.psi = s[3] === 3 ? 14 : s[3] === 1 ? 16 : 20; V.g.wet = +process.env.WET || 0; V.aid = process.env.AID ? 1 : 0; if (process.env.LOCK || process.env.RC) V.locks = [1, 1];
    let head = s[7] + off, last = [V.p[0], V.p[2]], lt = 0, rev = 0, side = 1;
    for (let t = 0; t < sec; t += 1 / 60) {
      const yaw = Math.atan2(V.R[2], V.R[8]), e = Math.atan2(Math.sin(yaw - head), Math.cos(yaw - head)), I = { hand: 0, rsteer: 0, winch: 0, brk: 0, thr: 1, steer: Math.max(-1, Math.min(1, e * 1.6)) };
      if (rev > 0) { rev -= 1 / 60; if (V.gear > 0) V.shift(-1); I.steer = side; I.thr = .7; if (rev <= 0) { V.shift(1); last = [V.p[0], V.p[2]]; lt = t; head = yaw + side * .6; } }
      if (V.fv > 4) I.thr = .2; V.step(I); if (V.bad) { why.NaN = 1; break; }
      if (rev <= 0) { const d = Math.hypot(V.p[0] - last[0], V.p[2] - last[1]); if (d > .8) { tot.d += d; last = [V.p[0], V.p[2]]; lt = t; } else if (t - lt > 3) {
        tot.n++; const w = V.wheels, tr = V.near.some(c => c.tree && Math.hypot(c.x - V.p[0], c.z - V.p[2]) < V.s.len * .62 + c.r), belly = V.contacts.filter(c => c[4] < 2).reduce((a, c) => a + c[5], 0) / (V.Mt * 9.81), bump = V.contacts.some(c => c[4] === 2), sl = Math.max(...w.map(a => Math.abs(a.slip))), pit = Math.asin(-V.R[5]) * 57.3;
        const k = V.R[4] < .4 ? '翻車' : tr ? '樹' : belly > .15 ? '底盤架住' : bump ? '車頭頂到石頭或地' : pit > 24 ? '坡太陡' : sl > 1 ? '空轉' : w.some(a => a.rock > .3) ? '輪子頂住石頭' : '其他'; why[k] = (why[k] || 0) + 1;
        if (process.env.V) console.log(k, 'fv', V.fv.toFixed(2), 'gear', V.gear, 'rpm', (V.eng.w * 9.55).toFixed(0), 'pit', pit.toFixed(0), '底', belly.toFixed(2), '滑', w.map(a => a.slip.toFixed(1)).join(), '載', w.map(a => (a.N / 1000).toFixed(1)).join(), 'sink', w.map(a => a.sink.toFixed(2)).join(), 'mu', w[0].surf.mu.toFixed(2), '大石', V.near.filter(c => !c.tree && c.r > .4).length);
        if (V.R[4] < .4) break; rev = 2; side = -side; V.brk = 0; } }
      tot.t += 1 / 60; } }
  console.log(`${String(q).padStart(2)} ${s[1]} 卡 ${(tot.n / tot.t * 60).toFixed(1)} 次/分 平均 ${(tot.d / tot.t).toFixed(2)} m/s`, JSON.stringify(why));
}
