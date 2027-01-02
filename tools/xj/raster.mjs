/* 軟體算圖（沒有瀏覽器時看外形用）：tris = [[p0,p1,p2,[r,g,b],亮度]]，p = [x,y,z,nx,ny,nz] */
import fs from 'fs'; import zlib from 'zlib';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export function render(tris, out, { W0 = 900, H0 = 560, eye, tgt, fov = 30, L: L0 = [.5, .85, -.35], near = .05, bg = true } = {}) {
  const SS = 2, W = W0 * SS, H = H0 * SS, f = nz(sub(tgt, eye)), rt = nz(cr(f, [0, 1, 0])), up = cr(rt, f), F = 1 / Math.tan(fov * Math.PI / 360);
  const proj = p => { const d = sub(p, eye), x = dot(d, rt), y = dot(d, up), z = dot(d, f); return [W / 2 + x / z * F * H / 2, H / 2 - y / z * F * H / 2, z]; };
  const zb = new Float32Array(W * H).fill(1e9), img = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = .93 - .12 * y / H; img.set([g, g, g * 1.01], (y * W + x) * 3); }
  const L = nz(L0), L2 = nz([-L[0], .4, -L[2]]);
  for (const [p0, p1, p2, col, sp] of tris) {
    const a = proj(p0), b = proj(p1), c = proj(p2); if (a[2] < near || b[2] < near || c[2] < near) continue;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(area) < 1e-9) continue;
    const vn = nz([p0[3] + p1[3] + p2[3], p0[4] + p1[4] + p2[4], p0[5] + p1[5] + p2[5]].map(x => x || 1e-6)), cen = [0, 1, 2].map(i => (p0[i] + p1[i] + p2[i]) / 3), V = nz(sub(eye, cen)), n = dot(vn, V) < 0 ? vn.map(x => -x) : vn;
    const dif = Math.max(0, dot(n, L)) * .75 + Math.max(0, dot(n, L2)) * .2 + .22 + .1 * n[1], hv = nz([L[0] + V[0], L[1] + V[1], L[2] + V[2]]), spec = Math.pow(Math.max(0, dot(n, hv)), 40) * sp, cc = col.map(v => Math.min(1, v * dif + spec));
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area, w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * W + x; if (z < zb[i]) { zb[i] = z; img.set(cc, i * 3); } }
  }
  const raw = Buffer.alloc((W0 * 3 + 1) * H0); for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += img[((y * SS + j) * W + x * SS + i) * 3 + k]; raw[y * (W0 * 3 + 1) + 1 + x * 3 + k] = Math.round(Math.pow(Math.min(1, s / SS / SS), 1 / 1.1) * 255); }
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; T[n] = c >>> 0; }
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; }, chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W0, 0); ih.writeUInt32BE(H0, 4); ih[8] = 8; ih[9] = 2;
  fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
