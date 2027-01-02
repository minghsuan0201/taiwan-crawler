/* 物理用地面查詢。chunk(X,Z)→L0 塊高度陣列(或 null)、rocks(tier,i,j)→岩石清單(或 null)、trees(x,z,r)→樹幹清單 */
const TC = globalThis.TC, TG = globalThis.TG, C = .25;
//           礫石  岩盤  泥土  草   林床   沙    泥岩  鋪面
const MU  = [.74, .96, .72, .62, .60, .66, .66, .98], MUW = [.92, .74, .62, .72, .70, 1.05, .45, .78]; // 乾燥摩擦、濕時倍率
const SOFT = [.10, 0, .10, .10, .20, .85, .03, 0], SOFTW = [.02, 0, .40, .18, .25, -.35, .45, 0], RR = [.034, .014, .026, .042, .048, .055, .028, .012];
export class Ground {
  constructor(src) { this.src = src; this.wet = 0; this.snow = 0; this.S = { mu: .8, soft: 0, rr: .02, type: 0 }; this._n = null; }
  /** 與畫面 L0 網格同三角化的高度與法線 */
  h(x, z, o) { const X = Math.floor(x / 16), Z = Math.floor(z / 16); let n = this._n; if (!n || n.X !== X || n.Z !== Z) { const H = this.src.chunk(X, Z); n = H ? (this._n = { X, Z, H }) : null; }
    if (!n) { const a = TC.height(x, z), b = TC.height(x + .3, z), d = TC.height(x, z + .3), l = 1 / Math.hypot(a - b, .3, a - d); o[0] = a; o[1] = (a - b) * l; o[2] = .3 * l; o[3] = (a - d) * l; return o; }
    const u = (x - X * 16) / C, v = (z - Z * 16) / C, i = Math.min(63, u | 0), j = Math.min(63, v | 0), a = u - i, b = v - j, k = (j * 65 + i) * 2, H = n.H, h0 = H[k], h1 = H[k + 2], h2 = H[k + 130], h3 = H[k + 132]; let gx, gz, y;
    if ((i + j) & 1) { if (a + b < 1) { gx = h1 - h0; gz = h2 - h0; y = h0 + gx * a + gz * b; } else { gx = h3 - h2; gz = h3 - h1; y = h3 - gx * (1 - a) - gz * (1 - b); } } else if (a > b) { gx = h1 - h0; gz = h3 - h1; y = h0 + gx * a + gz * b; } else { gx = h3 - h2; gz = h2 - h0; y = h0 + gx * a + gz * b; }
    gx /= C; gz /= C; const l = 1 / Math.sqrt(gx * gx + gz * gz + 1); o[0] = y; o[1] = -gx * l; o[2] = l; o[3] = -gz * l; return o; }
  surf(x, z) { const o = TC.sample(x, z, .5), w = o.w, wt = Math.min(1, Math.max(this.wet, o.wet)); let m = 0, s = 0, r = 0, b = 0, t = 0; for (let i = 0; i < 8; i++) { const q = w[i]; m += q * MU[i] * (1 + (MUW[i] - 1) * wt); s += q * (SOFT[i] + SOFTW[i] * wt); r += q * RR[i]; if (q > b) { b = q; t = i; } }
    if (this.snow > 0) { const k = this.snow * (1 - o.tree * .4); m += (.34 - m) * k; s += (.45 - s) * k; r += (.06 - r) * k; if (k > .5) t = 8; } return { mu: m, soft: Math.max(0, s), rr: r, type: t, wet: wt }; }
  water(x, z) { const o = TC.sample(x, z, .5); if (o.wl < o.h + .02 || o.wl < -100) return null; const v = o.river > .3 ? .5 + Math.min(2.4, Math.sqrt(Math.max(0, o.grad || 0)) * 9) : 0; return { wl: o.wl, fx: (o.flowx || 0) * v, fz: (o.flowz || 0) * v }; }
  near(x, z, R) { const L = []; for (let t = 0; t < 2; t++) { const S = TG.RCELL[t], r = R + (t ? .7 : 3.6); for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) { const l = this.src.rocks(t, i, j); if (l) for (const c of l) if (Math.hypot(c.x - x, c.z - z) < R + c.r) L.push(c); } } if (this.src.trees) for (const c of this.src.trees(x, z, R)) L.push(c); if (this.cars) for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < R + c.r) L.push(c); if (this.extra) for (const c of this.extra) if (Math.hypot(c.x - x, c.z - z) < R + c.r) L.push(c); return L; }
  sdf(c, x, y, z, o) { return c.car || c.box ? c.sdf(x, y, z, o) : TG.sdf(c, x, y, z, o); }
}
