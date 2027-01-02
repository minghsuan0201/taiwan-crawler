/* 燒胎和排氣，朋友那邊看到的一不一樣（不用瀏覽器）：HOOK=$PWD/tools/t/burnnet.mjs node tools/t/cost.mjs 畫質 地點 車 */
export default async function ({ G, IN }) {
  const { Net } = await import(new URL('../../js/net.js', import.meta.url).href); let T = 1e6; const pn = performance.now.bind(performance); performance.now = () => T;
  const V = G.V, F = G.fx, S = G.g, W = G.W.start; let best = null; for (let r = 0; r < 120 && !best; r += 3) for (let a = 0; a < 6.28; a += .3) { const x = W.x + Math.cos(a) * r, z = W.z + Math.sin(a) * r, t = S.surf(x, z); if ((t.type === 1 || t.type === 7) && t.wet < .3 && !S.water(x, z)) { let ok = true; for (const [dx, dz] of [[2, 0], [-2, 0], [0, 3], [0, -3]]) if (S.surf(x + dx, z + dz).type !== t.type) ok = false; if (ok) { best = [x, z]; break; } } }
  if (!best) { console.log('附近沒有岩盤或鋪面'); return; } await G.teleport(best[0], best[1]); V.range = 0;
  const net = new Net(G, () => { }); net.solid = () => { }; G.net = net; net.add(1, { name: '朋友', car: { id: G.o.car, kit: {}, rc: false, color: 0xffffff }, b: 6 });
  const cnt = { me: {}, peer: {} }; let who = null, tag = ''; const w0 = F.wheels.bind(F); F.wheels = (VV, ...a) => { who = VV === V ? 'me' : 'peer'; const r = w0(VV, ...a); who = null; return r; }; const x0 = F.exhaust.bind(F); F.exhaust = (VV, ...a) => { who = VV === V ? 'me' : 'peer'; tag = '排氣'; const r = x0(VV, ...a); who = null; tag = ''; return r; };
  const e0 = F.emit.bind(F); F.emit = (...a) => { if (who) { const n = tag || (a[9][0] > .8 && a[11] === 0 ? '白煙' : a[11] === 0 ? '灰塵' : '其他'); cnt[who][n] = (cnt[who][n] || 0) + 1; } return e0(...a); };
  let now = G.last, acc = 0; const step = (n, v) => { for (let i = 0; i < n; i++) { IN.v = v; now += 1000 / 60; T += 1000 / 60; G.last = now - 1000 / 60; G.frame(now); acc += 1 / 60; if (acc >= 1 / 15) { acc -= 1 / 15; net.put(1, net.pack()); } } };
  step(60, { steer: 0, thr: 0, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }); for (const k of ['me', 'peer']) cnt[k] = {};
  step(240, { steer: 0, thr: 1, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }); step(30, { steer: 0, thr: 0, brk: 1, hand: 0, rsteer: 0, winch: 0, rev: 0 }); step(240, { steer: .3, thr: 1, brk: 0, hand: 0, rsteer: 0, winch: 0, rev: 0 });
  const p = net.peers.get(1), mk = o => { let n = 0; for (let i = o; i < o + 4; i++) { const a = F.t[i].a; for (let j = 2; j < a.length; j += 3) if (a[j] > .2) n++; } return n; };
  performance.now = pn; console.log(JSON.stringify({ 車: G.spec.id, 自己: cnt.me, 朋友: cnt.peer, 深色胎痕段: { 自己: mk(0), 朋友: p.ln != null ? mk(p.ln) : null } }));
}
