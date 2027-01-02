// 軟體算圖：node shot.mjs 車身.bin 輸出.png 'az/el/dist/ty[/fov]' [寬x高] [額外 json: {wb, r, tw, col}]
import fs from 'fs'; import zlib from 'zlib'; import { read } from './bin.mjs'; /* 沒有瀏覽器時看車身檔用：軟體算圖，光影很簡單，只看外形 */
const [, , src, out, cam = '35/12/7/.8', sz = '900x560', ex = '{}'] = process.argv, O = (0, eval)("(" + ex + ")");
const [W0, H0] = sz.split('x').map(Number), SS = 2, W = W0 * SS, H = H0 * SS;
const { G } = read(src), PAINT = O.col ?? 0x1e3b2c;
const C = { paint: PAINT, hood: PAINT, roof: PAINT, trim: 0x141414, glass: 0x1c2328, chrome: 0xb4b4b4, metal: 0x8a8d90, tail: 0xb01818, stop: 0xd01c1c, rev: 0xe8e8e8, turn: 0xe08a1c, lens: 0xd8dde0, inter: 0x1a1a1a, tyre: 0x1c1c1c, iron: 0x2a2a2a, flare: 0x101010, rubber: 0x101010 };
const rgb = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const tris = []; // [p0,p1,p2, col, spec]
const addG = (g, M = v => v) => { if (g.d === (O.d ?? 0) ? false : true) return; if (O.skip && O.skip.includes(g.k)) return; const col = rgb(C[g.k] ?? 0xff00ff), sp = { paint: .5, hood: .5, roof: .5, glass: .9, chrome: .8 }[g.k] ?? .15; for (const t of g.T) tris.push([...t.map(i => M(g.V[i])), col, sp]); };
const wb = O.wb ?? 3.045, r = O.r ?? .40, tw = O.tw ?? .84, tyW = O.tyw ?? .30;
for (const g of G) { if (g.tag === 'wheel') { for (const [sx, z] of [[1, 0], [-1, 0], [1, wb], [-1, wb]]) addG(g, v => [v[0] * sx * (tw / .86), v[1] + r, v[2] + z, v[3] * sx, v[4], v[5]]); } else addG(g); }
// 輪胎：圓筒＋胎紋
const tyre = (cx, cz, sx) => { const n = 48, col = rgb(C.tyre); for (let i = 0; i < n; i++) { const a0 = i / n * 2 * Math.PI, a1 = (i + 1) / n * 2 * Math.PI, rr = r * (i % 2 ? 1 : .985); const P = a => [Math.sin(a), Math.cos(a)], [s0, c0] = P(a0), [s1, c1] = P(a1), xo = cx + sx * tyW / 2, xi = cx - sx * tyW / 2, rim = r * .62;
  const q = (a, b, c, d, n) => { tris.push([[...a, ...n], [...b, ...n], [...c, ...n], col, .05]); tris.push([[...a, ...n], [...c, ...n], [...d, ...n], col, .05]); };
  q([xo, r + rr * c0, cz + rr * s0], [xo, r + rr * c1, cz + rr * s1], [xi, r + rr * c1, cz + rr * s1], [xi, r + rr * c0, cz + rr * s0], [0, (c0 + c1) / 2, (s0 + s1) / 2]);
  q([xo, r + rim * c0, cz + rim * s0], [xo, r + rim * c1, cz + rim * s1], [xo, r + rr * c1, cz + rr * s1], [xo, r + rr * c0, cz + rr * s0], [sx, 0, 0]); } };
for (const [sx, z] of [[1, 0], [-1, 0], [1, wb], [-1, wb]]) tyre(sx * tw, z, sx);
// 相機
const [az, el, dist, ty, fov = 30] = cam.split('/').map(Number), tz = O.tz ?? wb / 2, A = az * Math.PI / 180, E = el * Math.PI / 180;
const eye = [dist * Math.cos(E) * Math.sin(A), ty + dist * Math.sin(E), tz - dist * Math.cos(E) * Math.cos(A)], tgt = [0, ty, tz];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const f = nz(sub(tgt, eye)), rt = nz(cr(f, [0, 1, 0])), up = cr(rt, f), F = 1 / Math.tan(fov * Math.PI / 360), ORTHO = O.ortho;
const proj = p => { const d = sub(p, eye), x = dot(d, rt), y = dot(d, up), z = dot(d, f); if (ORTHO) return [W / 2 + x / ORTHO * H / 2, H / 2 - y / ORTHO * H / 2, z]; return [W / 2 + x / z * F * H / 2, H / 2 - y / z * F * H / 2, z]; };
const zb = new Float32Array(W * H).fill(1e9), img = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = y / H, g = .93 - .12 * t; img.set([g, g, g * 1.01], (y * W + x) * 3); }
// 地面
const L = nz([O.lx ?? .5, .85, O.lz ?? -.35]), L2 = nz([-.6, .4, .7]);
for (const [p0, p1, p2, col, sp] of tris) {
  const a = proj(p0), b = proj(p1), c = proj(p2); if (a[2] < .05 || b[2] < .05 || c[2] < .05) continue;
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-9) continue;
  let fn = nz(cr(sub(p1, p0), sub(p2, p0))); const vn = nz([p0[3] + p1[3] + p2[3], p0[4] + p1[4] + p2[4], p0[5] + p1[5] + p2[5]].map(x => x || 1e-6));
  const cen = [0, 1, 2].map(i => (p0[i] + p1[i] + p2[i]) / 3), V = nz(sub(eye, cen)); let n = dot(vn, V) < 0 ? vn.map(x => -x) : vn; if (dot(fn, V) < 0) fn = fn.map(x => -x);
  const dif = Math.max(0, dot(n, L)) * .75 + Math.max(0, dot(n, L2)) * .2 + .22 + .1 * n[1], hv = nz([L[0] + V[0], L[1] + V[1], L[2] + V[2]]), spec = Math.pow(Math.max(0, dot(n, hv)), 40) * sp, sky = Math.max(0, n[1]) * .06 * sp;
  const cc = col.map(v => Math.min(1, v * dif + spec + sky));
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area, w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * W + x; if (z < zb[i]) { zb[i] = z; img.set(cc, i * 3); } }
}
// 縮小＋PNG
const raw = Buffer.alloc((W0 * 3 + 1) * H0); for (let y = 0; y < H0; y++) { raw[y * (W0 * 3 + 1)] = 0; for (let x = 0; x < W0; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += img[((y * SS + j) * W + x * SS + i) * 3 + k]; raw[y * (W0 * 3 + 1) + 1 + x * 3 + k] = Math.round(Math.pow(Math.min(1, s / SS / SS), 1 / 1.1) * 255); } }
const crc = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; t[n] = c >>> 0; } return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; }; })();
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ih = Buffer.alloc(13); ih.writeUInt32BE(W0, 0); ih.writeUInt32BE(H0, 4); ih[8] = 8; ih[9] = 2;
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(out, tris.length);
