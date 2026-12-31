/* 涉水喉有沒有貼住車身（不用瀏覽器）：node tools/t/snork.mjs [車,車] [0|1 全改裝] [lite：朋友看到的粗版]
   每台沿著管子量「管子外緣到車身外皮」的距離（公分，負的是插進車身）；· 是那一段後面沒有車身（引擎蓋上方） */
import './node3.mjs'; import { registerHooks } from 'module';
registerHooks({ load: (u, c, n) => { const r = n(u, c); return u.endsWith('/js/parts.js') ? { ...r, source: String(r.source).replace('  return { P, X };', '  globalThis.SNK(P, X, r);\n  return { P, X };') } : r; } });
await import('../../js/core.js'); const { CarModel } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js'), ids = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : 0; let o, bad = 0;
globalThis.SNK = (P, X, r) => { o = []; for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 4; k++) { const q = [0, 1, 2].map(j => P[i][j] + (P[i + 1][j] - P[i][j]) * k / 4), s = X(q[2], q[1]); o.push(s === null ? null : (q[0] - r - s) * 100); } };
for (const c of CARS) { if (c.bug || ids && !ids.includes(c.id)) continue; o = null; new CarModel(build(c, process.argv[3] === '1' || { snork: 1 }, 0), { lite: process.argv[4] === 'lite' }); const v = (o || []).filter(q => q !== null), up = (o || []).slice(4).filter(q => q !== null), w = v.length && Math.min(...v) > -3.5 && Math.min(...up) < 1.5 && v.length > o.length / 2; if (!w) bad++; console.log(w ? '好' : '要看', c.id.padEnd(9), (o || []).map(q => q === null ? '·' : q.toFixed(1)).join(' ')); }
console.log(bad ? `${bad} 台要看` : '全部貼住'); process.exit(bad ? 1 : 0);
