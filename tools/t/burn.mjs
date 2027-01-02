/* 燒胎和排氣煙（不用瀏覽器）：HOOK=$PWD/tools/t/burn.mjs node tools/t/cost.mjs 畫質 地點 車
   先找岩盤或鋪面，兩驅（2H）停著踩死煞車加油門 4 秒：車走了多遠、前後輪轉速、白煙、黑胎痕；再全油門開 4 秒數排氣煙 */
export default async function ({ G, IN }) {
  const V = G.V, F = G.fx, cnt = {}; let tag = '';
  const e0 = F.emit.bind(F); F.emit = (...a) => { const c = a[9], n = tag || (c[0] > .8 && a[11] === 0 ? '白煙' : a[11] === 0 ? '灰塵' : '其他'); cnt[n] = (cnt[n] || 0) + 1; return e0(...a); };
  const x0 = F.exhaust.bind(F); F.exhaust = (...a) => { tag = a[4]?.ds ? '黑煙' : '排氣淡煙'; const r = x0(...a); tag = ''; return r; };
  let now = G.last; const step = n => { for (let i = 0; i < n; i++) { now += 1000 / 60; G.last = now - 1000 / 60; G.frame(now); } };
  /* 找硬地 */ const S = G.g, W = G.W.start; let best = null; for (let r = 0; r < 120 && !best; r += 3) for (let a = 0; a < 6.28; a += .3) { const x = W.x + Math.cos(a) * r, z = W.z + Math.sin(a) * r, t = S.surf(x, z); if ((t.type === 1 || t.type === 7) && t.wet < .3 && !S.water(x, z)) { let ok = true; for (const [dx, dz] of [[2, 0], [-2, 0], [0, 3], [0, -3]]) { const u = S.surf(x + dx, z + dz); if (u.type !== t.type) ok = false; } if (ok) { best = [x, z, t.type]; break; } } }
  if (!best) { console.log('附近沒有岩盤或鋪面'); return; } await G.teleport(best[0], best[1]); V.range = 0; IN.v = { steer: 0, thr: 0, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }; step(30); for (const k in cnt) delete cnt[k];
  const p0 = [...V.p]; let om = [0, 0], bn = 0; IN.v = { steer: 0, thr: 1, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }; for (let i = 0; i < 240; i++) { step(1); om[0] += Math.abs(V.wheels[0].om) / 240; om[1] += Math.abs(V.wheels[2].om) / 240; if (V.burn) bn++; }
  const mk = t => { let n = 0; for (let i = 0; i < 4; i++) { const a = F.t[i].a; for (let j = 2; j < a.length; j += 3) if (a[j] > .2) n++; } return n; };
  const r1 = { 地面: best[2] === 1 ? '岩盤' : '鋪面', 車: G.spec.id, 燒胎格: bn, 車走了公尺: +Math.hypot(V.p[0] - p0[0], V.p[2] - p0[2]).toFixed(2), 前輪轉速: +om[0].toFixed(1), 後輪轉速: +om[1].toFixed(1), 黑胎痕段: mk(), 粒子: { ...cnt } };
  for (const k in cnt) delete cnt[k]; IN.v = { steer: 0, thr: 0, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }; step(60); for (const k in cnt) delete cnt[k];
  IN.v = { steer: .3, thr: 1, brk: 0, hand: 0, rsteer: 0, winch: 0, rev: 0 }; step(240); const r2 = { ...cnt }; for (const k in cnt) delete cnt[k]; IN.v = { steer: .3, thr: .15, brk: 0, hand: 0, rsteer: 0, winch: 0, rev: 0 }; step(240);
  console.log(JSON.stringify({ 燒胎: r1, 全油門4秒: r2, 輕油門4秒: { ...cnt }, 排氣管口: G.cg.exh?.map(o => o.p.map(v => +v.toFixed(2))) }));
}
