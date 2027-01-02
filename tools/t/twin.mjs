import { registerHooks } from 'module'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { execFile } from 'child_process';
const NEW = path.resolve(new URL('../..', import.meta.url).pathname), OLD = NEW;
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? '好' : '壞', n, v ? '' : x); if (!v) bad++; }, nap = t => new Promise(r => setTimeout(r, t)), def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
registerHooks({ resolve: (s, c, n) => s === 'three' ? { url: pathToFileURL((c.parentURL?.includes(OLD + '/') ? OLD : NEW) + '/js/lib/three.module.js').href, shortCircuit: true } : n(s, c) });
const g2 = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? s => ({ width: s.length * 10 }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() { } }) : /ImageData/.test(String(k)) ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => { }, set: (t, k, v) => (t[k] = v, true) }), el = () => ({ getContext: () => g2, width: 0, height: 0, style: {}, append() { }, remove() { } });
def('document', { createElement: el, getElementById: el, head: el() }); def('addEventListener', () => { }); def('innerWidth', 800); def('innerHeight', 400);
/* 假的 PeerJS */ class Em { constructor() { this.L = {}; } on(e, f) { (this.L[e] ||= []).push(f); } fire(e, x) { for (const f of this.L[e] || []) f(x); } } const ALL = new Map();
class Conn extends Em { constructor() { super(); this.open = true; } send(m) { const s = JSON.stringify(m), o = this.o; setTimeout(() => { if (o.open) o.fire('data', JSON.parse(s)); }, 40); } close() { if (!this.open) return; this.open = false; this.fire('close'); const o = this.o; setTimeout(() => { if (o.open) { o.open = false; o.fire('close'); } }, 40); } }
def('Peer', class extends Em { constructor(id) { super(); this.id = id || 'x' + Math.random(); this.C = []; ALL.set(this.id, this); setTimeout(() => this.fire('open'), 5); } connect(id) { const a = new Conn(), b = new Conn(); a.o = b; b.o = a; this.C.push(a); const p = ALL.get(id); setTimeout(() => { if (!p || p.destroyed) return this.fire('error', { type: 'peer-unavailable' }); p.C.push(b); p.fire('connection', b); a.fire('open'); }, 20); return a; } destroy() { this.destroyed = true; ALL.delete(this.id); for (const c of this.C) c.close(); } });
const load = async R => { const J = f => import(pathToFileURL(`${R}/js/${f}.js`).href), dir = `${R}/docs/data/car/`; await J('core'); await J('gen'); const { unpack } = await J('mesh'); for (const f of fs.readdirSync(dir)) unpack(f.replace('.bin', ''), new Uint8Array(fs.readFileSync(dir + f)).buffer); const { rest } = await J('shell'), { Net } = await J('net'), { CARS, build } = await J('vehicles'), { norm } = await J('mods'), T = await import(pathToFileURL(`${R}/js/lib/three.module.js`).href);
  return { CARS, mk(name, id) { const ev = [], G = { au: { peer() { } }, env: { cars: new Set(), car() { }, lampOn: 1 }, S: new T.Scene(), q: 'low', cam: new T.PerspectiveCamera(), state: 'play', o: { spot: 3 }, inp: { brk: 1, turn: 2 }, dirt: .4 }; G.cam.position.set(0, 5, 10); const seat = id => { const s = G.spec = build(CARS.find(c => c.id === id), norm(true), false); G.V = { ...rest(s), s, p: [name === 'A' ? 0 : 8, 1, 0], q: [0, 0, 0, 1], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], steer: .2, eng: { on: true, w: 200, load: .3 }, gear: 2 }; }; seat(id); const n = new Net(G, (e, p) => ev.push([e, p?.name ?? p])); n.spots = 27; n.G.net = n; n.car = { id, kit: norm(true), rc: false, color: 0x336699 }; n.name = name; return { n, G, ev, seat, car: id => ({ id, kit: norm(true), rc: false, color: 0x336699 }) }; } }; };
/* 以下：房主 A 開 Wrangler TJ，朋友 B 在自己的畫面上看 A。逐項把「A 自己看到的車」和「B 看到的 A」比一遍 */
const RR = NEW, JJ = f => import(pathToFileURL(`${RR}/js/${f}.js`).href), { CarModel } = await JJ('carmodel'), { build, CARS } = await JJ('vehicles'), { norm, FULL } = await JJ('mods'), { Damage } = await JJ('damage'), { rest } = await JJ('shell');
const VN = await load(RR), A = VN.mk('A', 'tj'), B = VN.mk('B', 'niva'), run = async ms => { for (let t = 0; t < ms; t += 30) { for (const q of [A, B]) q.n.tick(.03); await nap(3); } await nap(90); }, till = async f => { for (let i = 0; i < 15 && !f(); i++) await run(60); return f(); };
if (process.env.PEERD) { B.G.peerDetail = process.env.PEERD; B.G.q = 'high'; } /* PEERD=full：朋友的車用跟自己一樣細 */ await A.n.host({ spot: 3, weather: 'sun', hour: 12, month: 5, go: true }); await B.n.join(A.n.code); await run(900); const pb = () => [...B.n.peers.values()][0];
ok('連上了，朋友看得到房主', pb()?.name === 'A' && !!pb()?.cg);
/* 指紋：每個材質的顏色、發光、透明度，加上泥巴四塊的分布、濕度、泥色、髒度 */
const hex = c => c?.getHexString?.() ?? '', fp = cg => { const o = {}; for (const [k, m] of Object.entries(cg.M)) { if (!m || typeof m !== 'object' || !('type' in m)) continue; o[k] = [hex(m.color), hex(m.emissive), +(m.emissiveIntensity ?? 0).toFixed(3), +(m.opacity ?? 1).toFixed(2), !!m.visible]; } const U = cg.M.uniforms; if (U) o.泥巴 = [...U.spb.value.toArray(), ...U.spw.value.toArray(), U.wet.value, ...U.mud.value.toArray()].map(v => +v.toFixed(2)); o.髒度 = +(+cg.dirt).toFixed(2); return o; };
const diff = (a, b) => Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(k => `${k}: 自己${JSON.stringify(a[k])} 朋友${JSON.stringify(b[k])}`);
let own = null; const mkOwn = (car) => { own = new CarModel(build(CARS.find(c => c.id === car.id), car.kit, car.rc), { color: car.color, lite: false, fine: true }); own.dirt = .12; return own; };
const same = (t, f = () => true) => { const d = diff(fp(own), fp(pb().cg)).filter(f); ok(t, !d.length, d.slice(0, 6).join(' | ')); };
const sv = { b: [0, 0, 0, 0], f: [0, 0, 0, 0], w: 1, c: [.3, .25, .2] };
for (const [t, car] of [['原廠、預設顏色', { id: 'tj', kit: norm(false), rc: false, color: 0x2b4a7a }], ['全改裝、紅色', { id: 'tj', kit: norm(true), rc: false, color: 0xb03020 }], ['改裝換一組、綠色', { id: 'tj', kit: norm({ ...FULL, tyre: 'at', size: 1, top: 'none', lamp: 'none', snork: 0 }), rc: false, color: 0x3d6b3a }]]) {
  A.n.myCar(car, 'A'); A.n.car = car; await till(() => pb()?.car.color === car.color && JSON.stringify(pb()?.car.kit) === JSON.stringify(car.kit) && pb()?.cg);
  ok(`車色一樣（${t}）`, pb().car.color === car.color && hex(pb().cg.M.paint?.color ?? pb().cg.M.body?.color) === hex((mkOwn(car)).M.paint?.color ?? own.M.body?.color), `${pb().car.color?.toString(16)} vs ${car.color.toString(16)}`);
  ok(`改裝一樣（${t}）`, JSON.stringify(pb().car.kit) === JSON.stringify(car.kit) && JSON.stringify(pb().s.mod) === JSON.stringify(build(CARS.find(c => c.id === 'tj'), car.kit, false).mod));
  const parts = cg => { const s = new Set(); cg.root.traverse(o => { if (o.isMesh && o.visible) s.add(o.name || o.material?.name || o.type); }); return [...s].sort().join(); };
  { const a = parts(own).split(","), b = parts(pb().cg).split(","); const lo = x => x !== "line"; /* line＝車門縫的黑線：朋友的車是省細節版，原廠車上會少這個 */ if (a.includes("line") !== b.includes("line")) console.log(`注意 車門縫黑線只有${a.includes("line") ? "自己" : "朋友"}看得到（${t}）`); ok(`看得到的零件一樣（${t}）`, a.filter(lo).join() === b.filter(lo).join(), `只有自己有：${a.filter(x => !b.includes(x))}；只有朋友有：${b.filter(x => !a.includes(x))}`); }
}
/* 車燈：大燈關、開、遠燈；煞車；左右方向燈 */
for (const [t, lamp, brk, turn] of [['大燈關', 0, 0, 0], ['大燈開', 1, 0, 0], ['遠光燈', 2, 0, 0], ['踩煞車', 1, 1, 0], ['左轉燈', 0, 0, 1], ['右轉燈', 0, 0, 2]]) {
  A.G.env.lampOn = lamp; A.G.inp = { brk, turn }; await run(1500); own.lights(lamp); const V = { ...rest(own.s), s: own.s, p: [0, 0, 0], q: [0, 0, 0, 1], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], eng: { on: true }, steer: 0 }; try { own.update(V, { brk, turn }); } catch (e) { }
  const L = k => [own.M[k], pb().cg.M[k]].map(m => m ? +(m.emissiveIntensity ?? 0).toFixed(2) : '-'), ks = Object.keys(own.M).filter(k => own.M[k]?.emissive), d = ks.filter(k => { const [a, b] = L(k); return a !== b; });
  ok(`${t}一樣`, !d.length, d.map(k => `${k} 自己${L(k)[0]} 朋友${L(k)[1]}`).join(' | '));
}
A.G.env.lampOn = 0; A.G.inp = { brk: 0, turn: 0 };
/* 髒污：整台灰灰的、只有後輪附近噴泥、紅土泥、全身濕 */
const G = A.G, dn = G.dent = new Damage(mkOwn(A.n.car), { cell: .13 }); G.md = { ...sv, b: [...sv.b], f: [...sv.f], c: [...sv.c] };
for (const [t, set] of [['整台灰灰的', () => { G.dirt = .45; }], ['只有後面噴到泥', () => { G.md.b = [0, 0, .8, .8]; G.md.f = [0, 0, 0, 0]; }], ['前輪甩泥到前面', () => { G.md.f = [.7, .6, 0, 0]; }], ['紅土泥', () => { G.md.c = [.45, .22, .12]; }], ['剛涉水、車身濕', () => { G.md.w = .2; }]]) {
  set(); await run(1500); own.dirt = G.dirt; own.spray(G.md.b, G.md.f, G.md.w, G.md.c); const k = 'wear'; const d = diff({ 泥巴: fp(own).泥巴, 髒度: fp(own).髒度 }, { 泥巴: fp(pb().cg).泥巴, 髒度: fp(pb().cg).髒度 });
  ok(`髒污一樣：${t}`, !d.length, d.join(' | '));
}
/* 撞傷和刮痕：撞三下、刮一道 */
const hits = [[.8, .3, -1.6, 0, 0, 1, 6, 5], [-.9, .5, .4, -1, 0, 0, 5, 4], [0, 1.2, 1.5, 0, 1, 0, 4, 3]]; for (const h of hits) { dn.hit(h, h[6], h[7]); dn.note(h, h[6], h[7]); } dn.trace?.([.9, .4, 0, .6], .6); await run(1500); await till(() => pb().hn === dn.log.length);
ok('撞傷一樣多', pb().c?.h.length === dn.log.length && pb().hn === dn.log.length, `自己 ${dn.log.length} 下 朋友收到 ${pb().c?.h.length} 畫上 ${pb().hn}`);
ok('刮痕一樣多', (pb().c?.s.size || 0) === dn.sc.size, `自己 ${dn.sc.size} 道 朋友 ${pb().c?.s.size}`);
/* 朋友晚到：房主已經髒了、撞了，朋友第二個人進來要整份拿到 */
const C2 = VN.mk('C', 'bronco'); await C2.n.join(A.n.code); for (let i = 0; i < 40 && ![...C2.n.peers.values()].find(p => p.name === 'A')?.c; i++) { for (const q of [A, B, C2]) q.n.tick(.03); await nap(8); } for (let t = 0; t < 900; t += 30) { for (const q of [A, B, C2]) q.n.tick(.03); await nap(3); } const pc = [...C2.n.peers.values()].find(p => p.name === 'A');
ok('晚進來的朋友也看到一樣的泥巴、撞傷', pc?.c && JSON.stringify(pc.c.m) === JSON.stringify(pb().c.m) && pc.c.h.length === pb().c.h.length, `${JSON.stringify(pc?.c?.m)} vs ${JSON.stringify(pb().c.m)}`);
const lite = (() => { let a = 0, b = 0; own.root.traverse(o => { if (o.isMesh) a += o.geometry.index ? o.geometry.index.count / 3 : (o.geometry.attributes.position?.count || 0) / 3; }); pb().cg.root.traverse(o => { if (o.isMesh) b += o.geometry.index ? o.geometry.index.count / 3 : (o.geometry.attributes.position?.count || 0) / 3; }); return [a | 0, b | 0]; })();
console.log(`資訊 三角形：自己的車 ${lite[0]}、朋友看到的同一台 ${lite[1]}`);
console.log(bad ? `壞了 ${bad} 項` : '全部一樣'); process.exit(bad ? 1 : 0);
