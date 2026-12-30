/* 關卡：在真實地形上找得到路的路線（Dijkstra，考慮坡度、側傾、水深、巨石、樹），沿線立關門 */
import * as THREE from 'three'; import { findPath, sampleAt, lenOf } from './route.js';
const TC = globalThis.TC, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const MODES = { free: { name: '自由探索', note: '不計時，12 公里見方隨你開。可在地形圖上把車拖到任何地方。' }, gate: { name: '攀岩過門', note: '沿崎嶇路線穿過關門。倒車、碰桿、絞盤、扶正都會罰秒。' }, route: { name: '計時路線', note: '沿林道或河床跑完全程，越快越好。' } };
export const PEN = { rev: ['倒車', 2], post: ['碰桿', 10], winch: ['絞盤', 15], recover: ['回正', 30], miss: ['漏門', 20] };
export class Course {
  constructor(scene, env, W, mode, spec) {
    this.mode = mode; this.g = new THREE.Group(); scene.add(this.g); this.scene = scene; this.gates = []; this.i = 0; this.time = 0; this.pen = {}; this.sec = 0; this.state = 'ready'; if (mode === 'free') return;
    const path = this.path = findPath(W, mode, spec), L = this.len = lenOf(path), gate = mode === 'gate', step = gate ? 15 : 115, n = Math.min(gate ? 11 : 16, Math.max(0, Math.floor((L - 4) / step))); this.wide = gate ? spec.wid + 1.5 : 9; if (n < 2) { this.fail = true; return; }
    const pole = new THREE.CylinderGeometry(.022, .03, gate ? 1.9 : 2.8, 8).translate(0, gate ? .95 : 1.4, 0), rib = new THREE.PlaneGeometry(.62, .085, 8, 1).translate(.31, 0, 0); const wood = new THREE.MeshStandardMaterial({ color: 0xb9a26a, roughness: .8 }); this.mats = {}; for (const [k, c] of [['L', 0xd9261c], ['R', 0x1c5fd0], ['done', 0x8d9490], ['end', 0xf3c21a]]) this.mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: .75, side: 2, emissive: c, emissiveIntensity: .25 }); // 左紅右藍
    for (const m of [...Object.values(this.mats), wood]) { m.onBeforeCompile = s => { s.uniforms.uTime = W.shared.uTime; if (m !== wood) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fw=position.x/.62;vec2 fo=vec2(modelMatrix[3].x,modelMatrix[3].z);transformed.z+=sin(position.x*13.-uTime*7.+fo.x*3.)*.07*fw;transformed.y+=sin(position.x*8.-uTime*5.+fo.y)*.04*fw-fw*fw*.12;'); }; env.car([m]); }
    for (let k = 1; k <= n; k++) { const p = sampleAt(path, k * step), G = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, posts: [], hit: [0, 0] }; const w = this.wide / 2; for (const e of [-1, 1]) { const x = p.x - p.dz * w * e, z = p.z + p.dx * w * e, o = new THREE.Group(), q = new THREE.Mesh(pole, wood); q.castShadow = true; o.add(q); const M = k === n ? this.mats.end : e < 0 ? this.mats.L : this.mats.R; for (let r = 0; r < 3; r++) { const f = new THREE.Mesh(rib, M); f.position.y = (gate ? 1.8 : 2.65) - r * .16; f.rotation.y = r * .5 - .6; f.castShadow = true; o.add(f); } o.position.set(x, TC.height(x, z) - .12, z); this.g.add(o); G.posts.push({ o, x, z, y: o.position.y, tilt: 0 }); } this.gates.push(G); }
  }
  get next() { return this.gates[this.i]; }
  add(k) { if (this.state !== 'run') return; this.pen[k] = (this.pen[k] || 0) + 1; this.sec += PEN[k][1]; this.on?.('pen', k); }
  /** 每物理步 */
  step(V, dt) {
    if (this.mode === 'free' || this.fail || this.state === 'done') return; if (this.state === 'ready') { if (Math.hypot(V.v[0], V.v[2]) > .35) { this.state = 'run'; this.on?.('go'); } else return; } this.time += dt;
    if (this.mode === 'gate') { if (V.gear < 0 && V.fv < -.25) { if (!this.rv) { this.rv = 1; this.add('rev'); } } else if (V.fv > .3) this.rv = 0; const s = V.s, hw = s.wid / 2 + .03, f = V.ax[0] - (s.len - s.L) * .47, r = V.ax[1] + (s.len - s.L) * .53; for (const G of this.gates) if (Math.hypot(G.x - V.p[0], G.z - V.p[2]) < 8) G.posts.forEach((p, e) => { const dx = p.x - V.p[0], dz = p.z - V.p[2], dy = p.y + .8 - V.p[1], lx = V.R[0] * dx + V.R[3] * dy + V.R[6] * dz, lz = V.R[2] * dx + V.R[5] * dy + V.R[8] * dz; if (Math.abs(lx) < hw && lz > f && lz < r) { if (!G.hit[e]) { G.hit[e] = 1; this.add('post'); } p.tilt = Math.min(1.2, p.tilt + dt * 4); p.ax = [V.v[2], -V.v[0]]; } }); }
    for (const G of this.gates) for (const p of G.posts) if (p.tilt && p.ax) { const l = Math.hypot(...p.ax) || 1; p.o.quaternion.setFromAxisAngle(this._a ||= new THREE.Vector3(), 0); this._a.set(p.ax[0] / l, 0, p.ax[1] / l); p.o.quaternion.setFromAxisAngle(this._a, p.tilt); }
    const chk = G => { const q = V.toWorld([0, 0, V.ax[0]]), a = (q[0] - G.x) * G.dx + (q[2] - G.z) * G.dz, b = Math.abs(-(q[0] - G.x) * G.dz + (q[2] - G.z) * G.dx), o = G.a; G.a = a; return o != null && o < 0 && a >= 0 && b < this.wide / 2 + .15; };
    for (let k = this.i; k < Math.min(this.gates.length, this.i + 3); k++) if (chk(this.gates[k])) { for (let j = this.i; j < k; j++) this.add('miss'); for (let j = this.i; j <= k; j++) for (const p of this.gates[j].posts) for (const m of p.o.children) if (m.material !== p.o.children[0].material) m.material = this.mats.done; this.i = k + 1; if (this.i >= this.gates.length) { this.state = 'done'; this.on?.('done'); } else this.on?.('gate'); break; }
  }
  get total() { return this.time + this.sec; }
  dispose() { this.scene.remove(this.g); this.g.traverse(o => o.geometry?.dispose()); }
}
