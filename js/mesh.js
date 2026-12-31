/* 現成 3D 模型的車身（tools/carpack.mjs 做的檔）。選到哪台才載哪台，CarModel 建車時直接拿；沒載到就用程式畫的車身 */
import { again } from './again.js';
const packs = new Map();
export const pack = f => packs.get(f);
/** 拆檔：b 是整個檔的 ArrayBuffer */
export function unpack(f, b) { const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
  const lite = h.g.some(g => g.d === 2), L = h.g.map(g => { const P = new Uint16Array(b, o + g.at[0], g.nv * 3), N = new Int8Array(b, o + g.at[1], g.nv * 3), I = new Uint16Array(b, o + g.at[2], g.ni), p = new Float32Array(g.ni * 3), q = new Float32Array(g.ni * 3); for (let i = 0; i < g.ni; i++) { const v = I[i] * 3, x = N[v], y = N[v + 1], z = N[v + 2], l = Math.hypot(x, y, z) || 1; for (let c = 0; c < 3; c++) p[i * 3 + c] = g.lo[c] + P[v + c] * g.sc[c]; q[i * 3] = x / l; q[i * 3 + 1] = y / l; q[i * 3 + 2] = z / l; } return { k: g.k, tag: g.tag, d: g.d | 0, p, n: q }; }); L.x = h; L.many = lite; packs.set(f, L);
}
const busy = new Map(), load = (f, root) => again(async () => { const r = await fetch(`${root}data/car/${f}.bin`); if (!r.ok) throw new Error(f + ' ' + r.status); unpack(f, await r.arrayBuffer()); }, 1);
export const prep = (files, root = './') => Promise.all(files.map(f => { if (packs.has(f)) return; if (!busy.has(f)) busy.set(f, load(f, root).finally(() => busy.delete(f))); return busy.get(f); }));
/** 有分粗細的檔：朋友的車用粗的（d＝2），手機不放小螺絲（d＝1） */
export const level = (P, q) => { P.lite = P.many && q < .7; P.pick = g => P.lite ? g.d === 2 : g.d === 0 || g.d === 1 && q >= 1; return P; };
/** 把某個標籤的零件放進 Kit；mat 可以換材質，mx 左右對調、f 搬位置 */
export function put(K, P, tag = '', o = {}) { for (const g of P) { if (g.tag !== tag || o.mat?.[g.k] === null || P.many && !P.pick(g)) continue; const b = K.bucket(o.mat?.[g.k] || g.k), n = g.p.length; if (o.f) { /* 先繞 y 轉半圈（檔案裡是左輪）*/ for (let i = 0; i < n; i += 3) { b.p.push(...o.f([-g.p[i], g.p[i + 1], -g.p[i + 2]])); b.n.push(-g.n[i], g.n[i + 1], -g.n[i + 2]); } continue; } for (let i = 0; i < n; i += 9) for (const j of o.mx ? [0, 6, 3] : [0, 3, 6]) { b.p.push(o.mx ? -g.p[i + j] : g.p[i + j], g.p[i + j + 1], g.p[i + j + 2]); b.n.push(o.mx ? -g.n[i + j] : g.n[i + j], g.n[i + j + 1], g.n[i + j + 2]); } } }
