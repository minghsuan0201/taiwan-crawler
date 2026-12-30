/* 石頭會不會穿進車身：平地上放一顆石頭，車子用各種速度、角度撞上去，量石頭表面陷進車身最深多少。
   node tools/t/pen.mjs [車,車] [速度 m/s,…]；OLD=1 用舊的碰撞點、RC=1 遙控車、KIT=0 原廠、V=1 逐項列出 */
import './node3.mjs'; import '../../js/core.js'; import '../../js/gen.js';
const TG = globalThis.TG, { Vehicle } = await import('../../js/physics.js'), { CARS, build } = await import('../../js/vehicles.js'), { CarModel } = await import('../../js/carmodel.js'), { feat } = await import('../../js/shell.js');
const cars = (process.argv[2] || 'wrangler,crawler,h1,delica').split(','), sp = (process.argv[3] || '1,3,8,16.7').split(',').map(Number), rc = +process.env.RC || 0;
const dense = c => { const g = TG.rockGeo(c.shape, 3), o = []; for (let i = 0; i < g.p.length; i += 3) { const a = g.p[i] * c.r, b = g.p[i + 1] * c.r, d = g.p[i + 2] * c.r, m = c.m; o.push([c.x + m[0] * a + m[1] * b + m[2] * d, c.y + m[3] * a + m[4] * b + m[5] * d, c.z + m[6] * a + m[7] * b + m[8] * d]); } return o; };
for (const id of cars) { const s = build(CARS.find(c => c.id === id), process.env.KIT !== '0', rc), SH = new CarModel(s).shell(), all = {}; let bad = 0, ms = 0, n = 0;
  for (const how of ['正面', '斜角', '側面', '倒車']) { let worst = 0, avg = 0, k = 0, end = 0, wi = '';
    for (const v of sp) for (const r of [.55, 1.0, 1.7, 2.8]) for (const shape of [0, 4, 7]) for (const off of [0, .45, .9]) {
      const q = shape * .9 + off, m = [Math.cos(q), 0, Math.sin(q), 0, 1, 0, -Math.sin(q), 0, Math.cos(q)], c = { x: 0, y: r * .25, z: 0, r, m, shape, mu: .95 }; c.top = [0, c.y + r * .8, 0];
      const g = { h: (x, z, o) => { o[0] = 0; o[1] = 0; o[2] = 1; o[3] = 0; return o; }, surf: () => ({ mu: .8, soft: 0, rr: .02, type: 0 }), near: () => [c], sdf: TG.sdf, water: () => null }, V = new Vehicle(s, g, process.env.OLD ? null : SH), D = s.len * .55 + r + .8; V.aid = 1;
      const yaw = how === '斜角' ? .6 : 0, st = how === '側面' ? [-(s.wid / 2 + r + .6), off * 2 - .9] : how === '倒車' ? [off, -D] : [off * Math.cos(yaw) + Math.sin(yaw) * D, D * Math.cos(yaw) - off * Math.sin(yaw)]; V.reset(st[0], s.cg + .03, st[1], yaw); V.rot(); V.range = 2; for (let i = 0; i < 30; i++) V.step({ steer: 0, thr: 0, brk: 1, hand: 1 });
      const R = V.R, back = how === '倒車', sd = back ? 1 : -1; if (how === '側面') V.v = [Math.min(v, 8), V.v[1], 0]; else { V.v = [R[2] * sd * v, V.v[1], R[8] * sd * v]; for (const w of V.wheels) w.om = -sd * v / s.R; } if (back) V.shift(-1); const P = dense(c), l = [0, 0, 0], o = [0, 0, 0]; let mx = 0, last = 0;
      for (let i = 0; i < 150; i++) { const t0 = performance.now(); V.step({ steer: 0, thr: how === '側面' ? 0 : .5, brk: 0, hand: 0 }); ms += performance.now() - t0; n++; if (V.bad) { bad++; break; } let f = 0; for (const p of P) { V.toLocal(p[0], p[1], p[2], l); const d = SH.depth(l[0], l[1], l[2], o); if (d > f && !(o[1] < -.6 && Math.abs(l[0]) < s.wid * .36)) f = d; } if (f > mx) mx = f; last = f; }
      if (process.env.V && mx > .1) console.log(id, how, 'v', v, 'r', r, '形', shape, '偏', off, '最深', mx.toFixed(2), '最後', last.toFixed(2), 'up', V.R[4].toFixed(2)); if (mx > worst) { worst = mx; wi = `v${v} r${r} 形${shape} 偏${off}`; } avg += mx; k++; end = Math.max(end, last); }
    console.log(id, how, `最深 ${(worst * 100).toFixed(0)} cm（${wi}） 平均 ${(avg / k * 100).toFixed(1)} cm 停下後最多 ${(end * 100).toFixed(0)} cm`); }
  console.log(id, 'NaN', bad, '每影格', (ms / n).toFixed(2), 'ms'); }
