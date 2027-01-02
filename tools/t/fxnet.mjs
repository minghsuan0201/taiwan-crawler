/* 一個假朋友：把自己的車每 1/15 秒打包（跟真的連線一樣），交給 Net 當成朋友的車擺出來，比較兩邊噴出來的東西。
   HOOK=$PWD/tools/t/fxnet.mjs node tools/t/cost.mjs 畫質 地點 車   FR=格數 V=速度 MODE=spin */
export default async function ({ G, IN }) {
  const { Net } = await import(new URL('../../js/net.js', import.meta.url).href);
  let T = 1e6; const pn = performance.now.bind(performance); performance.now = () => T;
  const net = new Net(G, () => { }); net.solid = () => { }; let tf = 0, nf = 0; { const f0 = net.feel.bind(net); net.feel = (...a) => { const t = pn(); f0(...a); tf += pn() - t; nf++; }; } G.net = net; net.add(1, { name: '朋友', car: { id: G.o.car, kit: G.o.kit === true ? {} : G.o.kit, rc: !!G.o.rc, color: 0xffffff }, b: 6 });
  const F = G.fx, cnt = { me: {}, peer: {} }; let who = null; const w0 = F.wheels.bind(F); F.wheels = (V, ...a) => { who = V === G.V || V === G.V.tr ? 'me' : 'peer'; const r = w0(V, ...a); who = null; return r; };
  const e0 = F.emit.bind(F); F.emit = (...a) => { if (who) { const k = a[11], n = k === 1 ? '水滴' : k === 1.3 ? '水幕' : k === 2 ? '泥塊碎石' : '灰塵'; cnt[who][n] = (cnt[who][n] || 0) + 1; } return e0(...a); };
  const V = G.V, FR = +(process.env.FR || 900), V0 = +(process.env.V || 5), spin = process.env.MODE === 'spin'; let now = G.last, acc = 0, stuck = 0, peak = 0;
  const trk = o => { let n = 0; for (let i = o; i < o + 4; i++) { const a = F.t[i].a; for (let j = 2; j < a.length; j += 3) if (a[j] > .02) n++; } return n; };
  const series = { me: [], peer: [] }; let lastMe = 0, lastPeer = 0; const dbg = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 };
  for (let i = 0; i < FR; i++) {
    const e = Math.sin(i / 180) * .4; IN.v = spin ? { steer: e, thr: 1, brk: 0, hand: 0, rsteer: 0, winch: 0, rev: 0 } : { steer: e, thr: Math.max(0, Math.min(.9, .25 + (V0 - V.fv) * .4)), brk: V.fv > V0 + 1 ? .4 : 0, hand: 0, rsteer: 0, winch: 0, rev: 0 };
    now += 1000 / 60; T += 1000 / 60; G.last = now - 1000 / 60; G.frame(now); acc += 1 / 60; peak = Math.max(peak, G.fx.m.geometry.instanceCount);
    if (acc >= 1 / 15) { acc -= 1 / 15; const d = net.pack(); net.put(1, d); }
    if (V.speed < .3 && !spin) { if (++stuck > 120) { G.placeCar(V.p[0] + 6 * Math.sin(i), V.p[2] + 6 * Math.cos(i), G.yaw() + 1.2); stuck = 0; } } else stuck = 0;
    { const P = net.peers.get(1)?.V; if (P?.wheels[0].sub !== undefined) { dbg.a += V.wheels.reduce((a, w) => a + w.sub, 0); dbg.b += P.wheels.reduce((a, w) => a + w.sub, 0); dbg.c += V.wheels.reduce((a, w) => a + Math.abs(w.om), 0); dbg.d += P.wheels.reduce((a, w) => a + Math.abs(w.om), 0); dbg.e += V.wet; dbg.f += P.wet || 0; } }
    if (i % 30 === 29) { if (process.env.DBG) console.log(i, 'sub', (dbg.a / 30).toFixed(2), (dbg.b / 30).toFixed(2), 'om', (dbg.c / 30).toFixed(1), (dbg.d / 30).toFixed(1), 'wet', (dbg.e/30).toFixed(2), (dbg.f/30).toFixed(2), 'v', V.speed.toFixed(1)); dbg.a = dbg.b = dbg.c = dbg.d = dbg.e = dbg.f = 0; const s = o => Object.values(cnt[o]).reduce((a, b) => a + b, 0); series.me.push(s('me') - lastMe); series.peer.push(s('peer') - lastPeer); lastMe = s('me'); lastPeer = s('peer'); }
  }
  const p = net.peers.get(1); { const P = p.V; console.log("me", V.p.map(v=>+v.toFixed(2)), V.speed.toFixed(2), V.wheels.map(w=>[w.sub.toFixed(2),w.om.toFixed(1),+w.contact].join("/")).join(" "), "peer", P.p.map(v=>+v.toFixed(2)), Math.hypot(...P.v).toFixed(2), P.wheels.map(w=>[(w.sub??-1).toFixed(2),(w.om??0).toFixed(1),+w.contact].join("/")).join(" "), "q", p.q.length, p.cg.root.visible, G.state); } { const P=p.V, a=G.g.water(V.p[0],V.p[2]), b=G.g.water(P.p[0],P.p[2]); console.log("wl me", a&&a.wl.toFixed(3), "wl peer", b&&b.wl.toFixed(3), "cg", V.s.cg, "wd", V.waterDepth?.toFixed(2)); } performance.now = pn;
  console.log('同時最多粒子', peak, '朋友特效每格毫秒', (tf / Math.max(1, nf)).toFixed(3), '粒子上限', F.p.length, '胎痕條數', F.t.length); console.log(JSON.stringify({ 自己: cnt.me, 朋友: cnt.peer, 胎痕段數: { 自己: trk(0), 朋友: p.ln != null ? trk(p.ln) : null }, 每半秒噴幾顆_自己: series.me.join(' '), 每半秒噴幾顆_朋友: series.peer.join(' ') }));
}
