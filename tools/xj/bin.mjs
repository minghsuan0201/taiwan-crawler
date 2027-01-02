// 讀寫遊戲車身檔 (.bin)：{k,tag,d, V:[[x,y,z,nx,ny,nz]], T:[[a,b,c]]}
import fs from 'fs';
export function read(f) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)), base = 4 + n, G = [];
  for (const g of h.g) {
    const P = new Uint16Array(b.buffer.slice(b.byteOffset + base + g.at[0], b.byteOffset + base + g.at[0] + g.nv * 6)),
      N = new Int8Array(b.buffer.slice(b.byteOffset + base + g.at[1], b.byteOffset + base + g.at[1] + g.nv * 3)),
      I = new Uint16Array(b.buffer.slice(b.byteOffset + base + g.at[2], b.byteOffset + base + g.at[2] + g.ni * 2)), V = [], T = [];
    for (let i = 0; i < g.nv; i++) V.push([0, 1, 2].map(c => g.lo[c] + P[i * 3 + c] * g.sc[c]).concat([0, 1, 2].map(c => N[i * 3 + c] / 127)));
    for (let i = 0; i < g.ni; i += 3) T.push([I[i], I[i + 1], I[i + 2]]);
    G.push({ k: g.k, tag: g.tag || '', d: g.d || 0, V, T });
  }
  const { g, ...rest } = h; return { head: rest, G };
}
export function write(f, head, G) {
  const hd = [], body = []; let off = 0;
  for (const g of G) {
    const { V, T } = g; if (!T.length) continue;
    const used = [...new Set(T.flat())], U = used.map(i => V[i]);
    const lo = [0, 1, 2].map(c => Math.min(...U.map(v => v[c]))), hi = [0, 1, 2].map(c => Math.max(...U.map(v => v[c]))), sc = hi.map((h, c) => (h - lo[c]) / 65535 || 1e-9);
    const id = new Map(), P = [], N = [], I = [];
    for (const t of T) { const q = t.map(v => { const a = V[v], p = [0, 1, 2].map(c => Math.round((a[c] - lo[c]) / sc[c])), l = Math.hypot(a[3], a[4], a[5]) || 1, m = [3, 4, 5].map(c => Math.round(a[c] / l * 127)), k = p.join() + '|' + m.join(); if (!id.has(k)) { id.set(k, P.length / 3); P.push(...p); N.push(...m); } return id.get(k); }); if (new Set(q).size === 3) I.push(...q); }
    const nv = P.length / 3; if (nv > 65535) throw new Error(g.k + ' too many ' + nv);
    const B = [Buffer.from(new Uint16Array(P).buffer), Buffer.from(new Int8Array(N).buffer), Buffer.from(new Uint16Array(I).buffer)]; let l = 0;
    const at = B.map(x => { const o = off + l; l += x.length + 3 & ~3; return o; });
    hd.push({ k: g.k, tag: g.tag, ...(g.d ? { d: g.d } : {}), nv, ni: I.length, lo, sc, at });
    for (const x of B) body.push(x, Buffer.alloc((4 - x.length % 4) % 4)); off += l;
  }
  let h = JSON.stringify({ ...head, g: hd }); while (Buffer.byteLength(h) % 4) h += ' ';
  const H = Buffer.alloc(4); H.writeUInt32LE(Buffer.byteLength(h)); fs.writeFileSync(f, Buffer.concat([H, Buffer.from(h), ...body]));
}
