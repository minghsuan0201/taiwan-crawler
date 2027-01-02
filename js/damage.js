/* 車損：凹痕、刮痕、玻璃裂碎、燈壞、後照鏡折。只改外觀，不影響性能。撞擊點來自 physics.js 的 V.bumps（車身座標） */
import * as THREE from 'three';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
/* 各材質多容易凹：鐵保桿硬、鈑金軟、輪胎幾乎不凹 */
const SOFT = { steel: .55, iron: .3, metal: .55, cage: .45, rubber: .12, rim: .2, trim: .9, wood: .3 }, FINE = { paint: 1, roof: 1, hood: 1, glass: 1.7, trim: 1.6, gloss: 1.8, chrome: 1.8, steel: 2.4, cage: 2, line: 2.2 }, CELL = .25, LAMP = ['head', 'drl', 'tail', 'stop', 'amber', 'turn', 'rev'], CR = 6, LEN = .22, MIN = .7;
let GEN = 0; const r3 = v => Math.round(v * 1000) / 1000;
const key = (a, b, c) => (a + 32) * 4096 + (b + 32) * 64 + c + 32;
/** 長邊從中點切開直到都夠短。切不切只看邊長，所以相鄰的三角形會切在同一點，不會裂開 */
function split(P, N, tag, L) {
  const p = [], n = [], t = [], S = []; for (let i = 0; i < P.length; i += 9) {
    const g = tag(i); S.push([P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]], [P[i + 3], P[i + 4], P[i + 5], N[i + 3], N[i + 4], N[i + 5]], [P[i + 6], P[i + 7], P[i + 8], N[i + 6], N[i + 7], N[i + 8]]);
    while (S.length) { const c = S.pop(), b = S.pop(), a = S.pop(), d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]), l = [d(a, b), d(b, c), d(c, a)], m = Math.max(...l);
      if (m <= (g === 'lining' ? L * .37 : L) || g === 'chassis') { for (const v of [a, b, c]) { p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); } t.push(g); continue; }
      const k = l.indexOf(m), [u, v, w] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], h = u.map((x, j) => (x + v[j]) / 2), q = Math.hypot(h[3], h[4], h[5]) || 1; h[3] /= q; h[4] /= q; h[5] /= q; S.push(u, h, w, h, v, w); } }
  return [new Float32Array(p), new Float32Array(n), t];
}
export class Damage {
  /** o：{ cell 細分邊長, au 音效, fx 粒子, env 燈光 } */
  constructor(cg, o = {}) {
    this.cg = cg; this.o = o; this.u = cg.M.uniforms; this.t = 0; this.rec = []; this.on = true; this.dirty = false; const L = o.cell || .11; this.m = []; /* 車牌底座跟著車牌一起動，不然撞歪後會蓋住車牌 */ const pls = cg.root.children.filter(c => c.isMesh && c.geometry.type === 'PlaneGeometry'), back = (P, i) => pls.some(c => { for (let v = i; v < i + 9; v += 3) if (Math.abs(P[v] - c.position.x) > .21 || Math.abs(P[v + 1] - c.position.y) > .1 || Math.abs(P[v + 2] - c.position.z) > .02) return false; return true; });
    for (const m of cg.body.children) { const G = m.geometry, sk = cg.sk.filter(s => s[0] === m.name), deco = m.name === 'decal', [p, n, t] = deco ? [G.attributes.position.array.slice(), G.attributes.normal.array.slice(), []] : split(G.attributes.position.array, G.attributes.normal.array, i => sk.find(s => i >= s[1] && i < s[2])?.[3] || (m.name === 'gloss' && back(G.attributes.position.array, i) ? 'plate' : undefined), L * (FINE[m.name] || 3)), g = new THREE.BufferGeometry(), dm = new Uint8Array(p.length / 3);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('dm', new THREE.BufferAttribute(dm, 1, true).setUsage(THREE.DynamicDrawUsage)); if (deco) g.setAttribute('uv', G.attributes.uv); G.dispose(); m.geometry = g; this.m.push({ g, k: SOFT[m.name] ?? 1, name: m.name, p, n, dm, p0: p.slice(), n0: n.slice(), t, a: 1e9, b: -1, c: 1e9, d: -1 }); }
    const rig = this.rig = []; for (const c of cg.root.children) if (c.isMesh && c.geometry.type === 'PlaneGeometry' || c.isGroup && c.children[0]?.material === cg.M.gloss) rig.push([c, c.position.clone(), c.rotation.clone(), c.isMesh ? this.m.map(m => { const L = []; m.t.forEach((t, k) => { if (t === 'plate') for (let v = k * 9; v < k * 9 + 9; v += 3) if (Math.abs(m.p0[v + 2] - c.position.z) < .03) L.push(v); }); return [m, L]; }).filter(q => q[1].length) : null]);
    this.idx = this.index(); this.panes = this.glass(); this.lamps = this.corners(); this.mir = [0, 0]; this.clear();
  }
  /** 25 公分格子的索引，撞擊和刮痕只看附近的頂點 */
  index() { const H = new Map(); this.m.forEach((m, j) => { m.e = new Float32Array(m.dm.length); for (let i = 0; i < m.p0.length; i += 3) { if (m.t[i / 9 | 0] === 'chassis') continue; const k = key(Math.floor(m.p0[i] / CELL), Math.floor(m.p0[i + 1] / CELL), Math.floor(m.p0[i + 2] / CELL)); let c = H.get(k); if (!c) H.set(k, c = this.m.map(() => null)); (c[j] ||= []).push(i); } }); return H; }
  /** 對半徑 r 內的格子逐頂點呼叫 f(m,i) */
  near(x, y, z, r, f) { const n = v => Math.floor(v / CELL); for (let a = n(x - r); a <= n(x + r); a++) for (let b = n(y - r); b <= n(y + r); b++) for (let c = n(z - r); c <= n(z + r); c++) { const L = this.idx.get(key(a, b, c)); if (L) for (let j = 0; j < L.length; j++) if (L[j]) { const m = this.m[j]; for (const i of L[j]) f(m, i); } } }
  /** 把相連的玻璃三角形分成一片一片；最前面中間那片是前擋 */
  glass() {
    const m = this.m.find(m => m.name === 'glass'); if (!m) return []; const P = m.p0, n = P.length / 9, F = Array.from({ length: n }, (_, i) => i), f = i => { while (F[i] !== i) i = F[i] = F[F[i]]; return i; }, H = new Map();
    for (let i = 0; i < n * 3; i++) { const k = [0, 1, 2].map(c => Math.round(P[i * 3 + c] * 500)).join(), t = i / 3 | 0; if (H.has(k)) F[f(t)] = f(H.get(k)); else H.set(k, t); }
    const G = new Map(); for (let t = 0; t < n; t++) { const r = f(t); let e = G.get(r); if (!e) G.set(r, e = { T: [], lo: [9, 9, 9], hi: [-9, -9, -9], hp: 1 }); e.T.push(t); for (let v = 0; v < 9; v++) { const c = v % 3, x = P[t * 9 + v]; if (x < e.lo[c]) e.lo[c] = x; if (x > e.hi[c]) e.hi[c] = x; } }
    const A = [...G.values()].filter(e => Math.hypot(...e.hi.map((v, c) => v - e.lo[c])) > .25), mid = A.filter(e => Math.abs(e.lo[0] + e.hi[0]) < .3).sort((a, b) => a.lo[2] - b.lo[2])[0]; if (mid) mid.front = true; return A;
  }
  /** 四個角的燈（左前、右前、左後、右後）；車頂的燈條不算 */
  corners() { const C = [[], [], [], []], lim = this.u.lamp.y.value, D = this.u.lamp.d.value; /* 引擎蓋小燈不算頭燈 */ for (const m of this.m) if (LAMP.includes(m.name)) for (let i = 0; i < m.p0.length; i += 9) { const [x, y, z] = [m.p0[i], m.p0[i + 1], m.p0[i + 2]]; if (y < lim && Math.abs(x) > .2 && Math.hypot(Math.abs(x) - D.x, y - D.y, z - D.z) >= D.w) C[(z > 0 ? 2 : 0) + (x > 0 ? 1 : 0)].push([x, y, z]); } /* 反光碗跟著變暗：以頭燈中心附近為準 */ C.forEach((L, i) => { if (L.length) { const c = [0, 1, 2].map(k => L.reduce((s, p) => s + p[k], 0) / L.length); this.u.lamp.c.value[i].set(...c, .17); } }); return C; }
  /** 全部修好 */
  clear() { const U = this.u; for (const m of this.m) { m.p.set(m.p0); m.n.set(m.n0); m.dm.fill(0); for (const k of ['position', 'normal', 'dm']) { const a = m.g.attributes[k]; a.clearUpdateRanges(); a.needsUpdate = true; } m.a = m.c = 1e9; m.b = m.d = -1; } for (const [c, p, r] of this.rig) { c.position.copy(p); c.rotation.copy(r); } for (const e of this.panes) e.hp = 1; U.lamp.b.value.set(0, 0, 0, 0); for (const v of U.ck.value) v.set(0, 0, 0, 0); this.ci = 0; this.mir[0] = this.mir[1] = 0; this.rec.length = 0; this.smoke = 0; this.dirty = false; this.lampK(); /* 給連線用的紀錄：gen 每次修好就換號，log＝每一下撞擊，sc＝刮痕（15 公分一格的累積量） */ this.gen = ++GEN; this.log = []; this.sc = new Map(); this.sn = new Set(); }
  lampK() { const b = this.u.lamp.b.value; if (this.o.env) this.o.env.lampK = 1 - (b.x + b.y) * .5; }
  /** 每個物理格呼叫一次 */
  step(V, dt = 1 / 60) {
    this.t += dt; if (!this.on) return; const B = V.bumps, H = this._h ||= []; H.length = 0; if (B.length) {
      for (const b of B) { const u = b[6]; if (u > MIN) { const j = H.findIndex(q => Math.hypot(q[0] - b[0], q[1] - b[1], q[2] - b[2]) < .3); if (j < 0) H.push(b); else if (u > H[j][6]) H[j] = b; } }
      for (const b of H) { /* 同一下撞擊會連續好幾格，只在更用力時再加深 */ const r = this.rec.find(r => this.t - r.t < .25 && Math.hypot(r.x - b[0], r.y - b[1], r.z - b[2]) < .35), u = b[6]; if (r) { if (u < r.u * 1.15) continue; const e = u - r.u; r.u = u; r.t = this.t; if (this.hit(b, u, e)) this.note(b, u, e); } else { if (this.rec.length > 12) this.rec.shift(); this.rec.push({ x: b[0], y: b[1], z: b[2], u, t: this.t }); if (this.hit(b, u, u - MIN)) this.note(b, u, u - MIN); } }
      for (const b of B) { const s = b[7]; if (s > .12 && b[8] > 300) { const k = cl(b[8] / 9000, .15, 1) * Math.min(s, 6) * dt * 1.3; this.rub(b[0], b[1], b[2], k); this.trace(b, k); } } }
    if (this.t - (this.tu || 0) > .08 && this.dirty) { this.tu = this.t; this.flush(); }
  }
  note(b, u, e) { if (this.log.length < 160 && (this.log.length < 90 || e > 1.5)) this.log.push([...b.slice(0, 6).map(r3), r3(u), r3(e)]); }
  trace(b, k) { const id = b.slice(0, 3).map(v => Math.round(v / .15)).join(); let c = this.sc.get(id); if (!c) { if (this.sc.size > 260) return; this.sc.set(id, c = [r3(b[0]), r3(b[1]), r3(b[2]), 0, 0]); } if (c[3] > 1.6) return; c[3] += k; if (c[3] - c[4] > .04) { c[4] = c[3]; this.sn.add(id); } }
  /** 撞一下：u 撞擊速度，e 比上一次多出來的部分；有留下痕跡就回傳 true */
  hit(b, u, e) { let did = false;
    const [x, y, z, ax, ay, az] = b, sill = ay > .55 || (y < this.u.lamp.lo && Math.abs(az) < .5) ? .22 : 1, h = Math.min(.17, e * .036) * sill, r = cl(.18 + u * .030, .2, .5); if (h > .004 && this.dent(x, y, z, ax, ay, az, h, r)) did = true; this.rub(x, y, z, cl(e * .12, 0, .6), r * .55); const A = this.o.au; if (h > .012) A?.crunch?.(cl(u / 9));
    const by = (e, q) => Math.hypot(...[x, y, z].map((v, c) => Math.max(e.lo[c] - v, v - e.hi[c], 0))) < q;
    if (u > 1.7) for (const e of this.panes) { if (!e.hp || !by(e, .20)) continue; did = true; if (u > 3.4 && !e.front) { this.shatter(e, b); A?.glass?.(1); } else { this.crack(e, x, y, z, cl(.14 + u * .05, .2, .75)); e.hp = Math.max(.3, e.hp - .3); if (!e.front && e.hp < .35) { this.shatter(e, b); A?.glass?.(1); } else A?.glass?.(.35); } }
    if (u > 1.8) this.lamps.forEach((L, i) => { const v = this.u.lamp.b.value; if (v.getComponent(i) || !L.some(p => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < .17)) return; v.setComponent(i, 1); did = this.dirty = true; this.lampK(); A?.glass?.(.5); this.spray(L[0], 8); });
    if (u > 1.4) { const q = this.mir[0] + this.mir[1]; this.fold(x, y, z, x > 0 ? 1 : 0, u); if (this.mir[0] + this.mir[1] > q) did = true; } if (u > 6 && az > .55 && !this.o.rc) did = this.smoke = 1; return !!did;
  }
  /** 凹痕：位移場 f＝h(1−(q/r)²)²·(1＋皺褶)，方向向內；法線用同一個場的梯度算，表面還是平順的 */
  dent(x, y, z, ax, ay, az, h, r) {
    let deep = 0; this.near(x, y, z, r * .55, (m, i) => { if (m.name !== 'paint' && m.name !== 'roof') return; const dx = m.p0[i] - x, dy = m.p0[i + 1] - y, dz = m.p0[i + 2] - z; if (dx * dx + dy * dy + dz * dz < r * r * .3) deep = Math.max(deep, Math.hypot(m.p[i] - m.p0[i], m.p[i + 1] - m.p0[i + 1], m.p[i + 2] - m.p0[i + 2])); }); h = Math.min(h, LEN - deep, r * .5); if (h < .003) return false; const r2 = r * r, sd = (x * 7.3 + y * 3.1 + z * 5.7) % 6.28, W = [27, 19, 23];
    this.near(x, y, z, r, (m, i) => { const { p, p0, n, dm, t } = m, X = p0[i], Y = p0[i + 1], Z = p0[i + 2], dx = X - x, dy = Y - y, dz = Z - z, q = dx * dx + dy * dy + dz * dz; if (q > r2) return; const tg = t[i / 9 | 0]; if (tg === 'plate') return; const w = 1 - q / r2, A = X * W[0] + sd, B = Y * W[1] + sd * 2, C = Z * W[2] - sd, cr = Math.sin(A) * Math.sin(B + C) * .34, H = h * m.k * (tg === 'flap' ? .4 : tg === 'lining' ? 1.3 : 1), f = H * w * w * (1 + cr);
        p[i] += ax * f; p[i + 1] += ay * f; p[i + 2] += az * f; const a = -4 * w / r2 * H * (1 + cr), c = H * w * w * .34, s = Math.sin(A), S = Math.sin(B + C), K = Math.cos(B + C), gx = a * dx + c * W[0] * Math.cos(A) * S, gy = a * dy + c * W[1] * s * K, gz = a * dz + c * W[2] * s * K, dn = ax * n[i] + ay * n[i + 1] + az * n[i + 2], k = dn / Math.max(.35, 1 + ax * gx + ay * gy + az * gz), nx = n[i] - gx * k, ny = n[i + 1] - gy * k, nz = n[i + 2] - gz * k, l = Math.hypot(nx, ny, nz) || 1; n[i] = nx / l; n[i + 1] = ny / l; n[i + 2] = nz / l;
        const v = i / 3; dm[v] = Math.min(255, dm[v] + w * w * h * 560); if (i < m.a) m.a = i; if (i > m.b) m.b = i; if (v < m.c) m.c = v; if (v > m.d) m.d = v; });
    for (const [c, c0, r0, bk] of this.rig) { const d = Math.hypot(c.position.x - x, c.position.y - y, c.position.z - z); if (d < r + .12) { const w = (1 - d / (r + .12)) * h * .8; c.position.x += ax * w; c.position.y += ay * w; c.position.z += az * w; c.rotation.z += w * 2.2 * (x > 0 ? 1 : -1); if (bk) { const a = (c.rotation.z - r0.z) * (Math.abs(r0.y) > 1.6 ? -1 : 1), C = Math.cos(a), S = Math.sin(a); for (const [m, L] of bk) for (const v of L) { const dx = m.p0[v] - c0.x, dy = m.p0[v + 1] - c0.y; m.p[v] = c.position.x + dx * C - dy * S; m.p[v + 1] = c.position.y + dx * S + dy * C; m.p[v + 2] = c.position.z + m.p0[v + 2] - c0.z; m.a = Math.min(m.a, v); m.b = Math.max(m.b, v); } } } } return this.dirty = true;
  }
  /** 刮痕：只加到表面的刮傷量，花紋由著色器畫 */
  rub(x, y, z, k, r = .15) { if (k < .0004) return; const r2 = r * r; this.near(x, y, z, r, (m, i) => { if (m.k < .15) return; const p = m.p0, dx = p[i] - x, dy = p[i + 1] - y, dz = p[i + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q > r2) return; const v = i / 3, e = m.e, dm = m.dm; e[v] += k * 255 * (1 - q / r2); if (e[v] < 1) return; const a = e[v] | 0; e[v] -= a; if (dm[v] === 255) return; dm[v] = Math.min(255, dm[v] + a); if (v < m.c) m.c = v; if (v > m.d) m.d = v; this.dirty = true; }); }
  crack(e, x, y, z, r) { const c = [x, y, z].map((v, i) => cl(v, e.lo[i], e.hi[i])), m = this.m.find(m => m.name === 'glass'); let b = 1e9, q = c; /* 移到玻璃面上最近的一點 */ for (const t of e.T) for (let v = 0; v < 9; v += 3) { const i = t * 9 + v, d = Math.hypot(m.p0[i] - c[0], m.p0[i + 1] - c[1], m.p0[i + 2] - c[2]); if (d < b) { b = d; q = [m.p0[i], m.p0[i + 1], m.p0[i + 2]]; } } this.u.ck.value[this.ci++ % CR].set(q[0], q[1], q[2], r); this.dirty = true; }
  /** 側窗、後窗整片碎掉 */
  shatter(e) { e.hp = 0; const m = this.m.find(m => m.name === 'glass'); for (const t of e.T) { for (let v = 0; v < 9; v++) m.p[t * 9 + v] = m.p[t * 9 + v % 3]; m.a = Math.min(m.a, t * 9); m.b = Math.max(m.b, t * 9 + 6); } this.dirty = true; const c = [0, 1, 2].map(i => (e.lo[i] + e.hi[i]) / 2); for (let i = 0; i < 3; i++) this.spray(c.map((v, k) => v + (Math.random() - .5) * (e.hi[k] - e.lo[k]) * .8), 12); }
  spray(p, n) { const V = this.V, F = this.o.fx; if (!V || !F) return; const w = V.toWorld(p), R = Math.random; for (let i = 0; i < n; i++) F.emit(w[0] + (R() - .5) * .2, w[1] + (R() - .5) * .15, w[2] + (R() - .5) * .2, V.v[0] * .6 + (R() - .5) * 2.4, R() * 1.8, V.v[2] * .6 + (R() - .5) * 2.4, .005 + R() * .008, 0, .8 + R() * .5, [.72, .84, .82], 1, 2, 9.8, .2); }
  /** 後照鏡往後折 */
  fold(x, y, z, s, u) {
    if (this.mir[s]) return; const g = s ? 1 : -1, L = []; let d = 1e9, px = 1e9, zs = 0, n = 0; for (const m of this.m) for (let i = 0; i < m.p.length; i += 3) if (m.t[i / 9 | 0] === 'mirror' && m.p0[i] * g > 0) { const e = Math.hypot(m.p0[i] - x, m.p0[i + 1] - y, m.p0[i + 2] - z); if (e < d) d = e; if (m.p0[i] * g < px) px = m.p0[i] * g; zs += m.p0[i + 2]; n++; L.push([m, i]); } if (!n || d > .3) return; this.mir[s] = 1; const a = (.7 + Math.min(.5, u * .05)) * g, cs = Math.cos(a), sn = Math.sin(a), X = px * g, Z = zs / n;
    for (const [m, i] of L) { const rot = (A, ox, oz) => { const p = A[i] - ox, q = A[i + 2] - oz; A[i] = ox + p * cs - q * sn; A[i + 2] = oz + p * sn + q * cs; }; rot(m.p, X, Z); rot(m.n, 0, 0); if (i < m.a) m.a = i; if (i > m.b) m.b = i; } this.dirty = true;
  }
  /** 只上傳動到的範圍 */
  flush() { this.dirty = false; for (const m of this.m) { const A = m.g.attributes; if (m.b >= 0) for (const k of ['position', 'normal']) { A[k].addUpdateRange(m.a, m.b - m.a + 3); A[k].needsUpdate = true; } if (m.d >= 0) { A.dm.addUpdateRange(m.c, m.d - m.c + 1); A.dm.needsUpdate = true; } m.a = m.c = 1e9; m.b = m.d = -1; } }
  /** 車頭撞壞冒白煙 */
  steam(V, dt, q = 1) { if (!this.smoke || !V.eng.on) return; let n = 9 * q * dt; const R = Math.random; while (n > R()) { n--; const w = V.toWorld([(R() - .5) * .8, this.u.lamp.y.value - .22, V.ax[0] - .15 + R() * .3]); this.o.fx?.emit(w[0], w[1], w[2], V.v[0] * .4 + (R() - .5) * .3, .7 + R() * .6, V.v[2] * .4 + (R() - .5) * .3, .10 + R() * .06, .55, 1.4 + R(), [.80, .82, .84], .30, 0, -.15, 1.1); } }
}
