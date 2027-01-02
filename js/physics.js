/* 車輛動力學：車身 6 自由度 + 每軸 2 自由度（整體橋上下/側傾或獨立）+ 每輪轉動 + 引擎/變速箱。軸數由規格的 T 決定（2 軸、六輪車 3 軸、拖車 1 軸）。
   ground 介面：h(x,z,out)->out[0]=高, out[1..3]=法線；surf(x,z)->{mu,soft,rr,type}；rocks/trees 近鄰清單；water(x,z)->{wl,fx,fz} */
import { feat, hubs, tyre, ring, hull, axles } from './shell.js';
const G = 9.81, SUB = 10, DT = 1 / 60 / SUB, NA = 22, NL = 3, NS = NA * NL;
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
export class Vehicle {
  /** shell：車身實心外形（shell.js）。沒給就用舊的取樣點 */
  constructor(spec, ground, shell = null) {
    this.sh = shell; this.bumps = []; this.s = spec; this.g = ground; const s = spec;
    this.p = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.R = new Float64Array(9);
    const mu = s.sus.split('').map((t, i) => (t === 's' ? 95 : 60) + 2 * (18 + 62 * (s.R - .3) * (s.tw / .25)));   // 簧下質量/軸
    const nA = this.nA = s.T.length, nW = this.nW = nA * 2; this.ma = mu; this.M = mu.reduce((m, x) => m - x, s.mass + 90); this.Mt = s.mass + 90;
    const w2 = s.wid * s.wid, h2 = 1.5 * 1.5, l2 = s.len * s.len; this.I = [this.M * (l2 * .82 + h2) / 12, this.M * (l2 * .82 + w2) / 12, this.M * (w2 * .9 + h2) / 12];
    // 軸位置（車身座標：x 右、y 上、-z 前；原點 = 重心）
    this.ax = axles(s); this.zr = this.ax[nA - 1]; /* 最後一軸 */ this.wb = nA === 2 ? s.L : nA > 2 ? this.zr - this.ax[0] : s.L; this.hy = s.R - s.cg - .012;                                       // 靜態輪心相對重心高度
    this.Iw = 1.1 + 42 * Math.pow(s.R, 2) * (s.tw / .25) * .55; this.wheels = [];
    for (let i = 0; i < nW; i++) { const a = i >> 1, sd = i & 1 ? 1 : -1; this.wheels.push({ a, sd, x: sd * s.T[a] / 2, z: 0, dz: 0, om: 0, rot: 0, st: 0, N: 0, slip: 0, F: [0, 0, 0], sink: 0, hub: [0, 0, 0], axis: [1, 0, 0], defl: 0, br: new Float64Array(NS * 3), on: new Uint8Array(NS), surf: { mu: .8, soft: 0, rr: .015, type: 2 }, contact: false, cp: [0, 0, 0], sub: 0 }); }
    this.lw = s.tw; const L = this.loc = new Float64Array(NS * 3);
    for (let i = 0; i < NA; i++) for (let j = 0; j < NL; j++) { const t = i / NA * Math.PI * 2, r = s.R - (j === 1 ? 0 : .013), k = (i * NL + j) * 3; L[k] = (j - 1) * s.tw * .44; L[k + 1] = -Math.cos(t) * r; L[k + 2] = -Math.sin(t) * r; }
    this.Fst = nA === 1 ? [this.M * G * (1 - s.fw) / 2] : this.ax.map((z, a) => a ? this.M * G * (1 - s.fw) / 2 / (nA - 1) : this.M * G * s.fw / 2);
    this.eng = { w: s.idle * .1047, on: true, T: 0, load: 0, flood: 0 }; this.gear = 1; this.range = 0; this.shiftT = 0; this.locks = [0, 0]; this.sway = 1; this.aid = 0; this.al = new Array(nA).fill(0); this.tug = 0; this.jam = 0; this.psi = 32; this.esc = true; this.manual = false;
    this.steer = 0; this.rsteer = 0; this.t = 0; this.winch = null; this.scrape = 0; this.hit = 0; this.wet = 0; this.tr = null; this.hook = null; this.pts = this.makePts(); this.pb = new Float64Array(this.pts.length * 3); this.near = []; this.G = 0; this.speed = 0; this.damage = 0; this.contacts = [];
    this._o = new Float64Array(4); this._c = new Float64Array(5);
  }
  makePts() { // 底盤與車身碰撞點
    if (this.s.tl) return this.s.pts; const s = this.s, P = [], y0 = s.gc + (s.bel || 0) - s.cg + .03, f = this.ax[0], r = this.zr, L = this.wb, nb = L > 3.9 ? 9 : 6, fo = f - (s.len - L) * .47, ro = r + (s.len - L) * .53, hw = s.wid / 2 - .06, rad = Math.PI / 180, buggy = !!s.bug;
    const yf = s.R * 0 + Math.tan(s.ang[0] * rad) * (Math.abs(fo - f) - s.R * .55) - s.cg, yr = Math.tan(s.ang[2] * rad) * (Math.abs(ro - r) - s.R * .55) - s.cg;
    for (let i = 0; i <= nb; i++) for (const x of [-.48, -.16, .16, .48]) P.push([x, y0 + (i < 1 || i > nb - 1 ? .03 : 0), f + .32 + (L - .64) * i / nb, .45, 0]);
    if (!buggy) for (let i = 0; i <= 4; i++) for (const d of [-1, 1]) P.push([d * hw, y0 + .1, f + s.R + .08 + (L - 2 * s.R - .16) * i / 4, .45, 1]);
    for (const x of [-1, -.5, 0, .5, 1]) { P.push([x * hw * .9, Math.max(yf, y0 + .06), fo, .4, 2]); P.push([x * hw * .9, Math.max(yr, y0 + .06), ro, .4, 2]); P.push([x * hw * .5, Math.max(yf * .5 + y0 * .5, y0 + .03), (fo + f) / 2, .45, 0]); }
    const top = s.hgt - s.cg - .04, tw = hw * (buggy ? .62 : .8), hood = s.hgt * .6 - s.cg;
    for (const d of [-1, 1]) { P.push([d * tw, top, f + s.L * .42, .4, 3], [d * tw, top, f + s.L * .75, .4, 3], [d * tw, top, r + .1, .4, 3], [d * hw, hood, fo + .1, .4, 2], [d * hw, hood, ro - .05, .4, 2], [d * hw, hood, 0, .4, 2], [d * tw * .98, top * .7 + hood * .3, f + s.L * .35, .4, 3]); }
    P.push([0, top + .02, f + s.L * .6, .4, 3]); return this.sh ? P.filter(p => p[4] === 0) : P; /* 有實心外形時只留底盤的點 */
  }
  reset(x, y, z, yaw) { this.p = [x, y, z]; this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; for (const w of this.wheels) { w.z = 0; w.dz = 0; w.om = 0; w.br.fill(0); w.sink = 0; } this.pb.fill(0); this.winch = null; this.eng.on = true; this.eng.flood = 0; this.eng.w = this.s.idle * .1047; }
  /** 把車放到 (x,z)：貼合坡面、離開岩石與地面 */
  place(x, z, yaw) {
    const s = this.s, g = this.g, o = new Float64Array(4), sn = Math.sin(yaw), cs = Math.cos(yaw), H = (a, b) => { g.h(x + a * cs + b * sn, z - a * sn + b * cs, o); return o[0]; }, t = s.T[0] / 2, f = this.ax[0], r = this.zr, L = this.wb, fl = H(-t, f), fr = H(t, f), rl = H(-t, r), rr = H(t, r);
    const pit = Math.atan(((fl + fr) - (rl + rr)) / 2 / L), rol = Math.atan(((fr + rr) - (fl + rl)) / 2 / s.T[0]), mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
    const y0 = (fl + fr) / 2 * (r / L) + (rl + rr) / 2 * (-f / L); this.reset(x, y0 + s.cg / Math.cos(pit) / Math.cos(rol) + .04, z, yaw); this.q = mul(mul(this.q, [Math.sin(pit / 2), 0, 0, Math.cos(pit / 2)]), [0, 0, Math.sin(rol / 2), Math.cos(rol / 2)]); this.rot();
    this.tp = (this.tp || 0) + 1; const near = g.near(x, z, L + 1.5, y0).filter(k => !k.car), c = new Float64Array(5); let up = 0; const chk = (P, m) => { g.h(P[0], P[2], o); let d = o[0] - P[1] - m; for (const k of near) { const e = g.sdf(k, P[0], P[1], P[2], c); if (e > 0) d = Math.max(d, e / Math.max(.3, c[1]) - m); } if (d > up) up = d; };
    for (const l of this.pts) chk(this.toWorld(l), 0); if (this.sh) { const Q = this.sh.pts, S = this.sh; for (let i = 0; i < Q.length; i += 3) chk(this.toWorld([Q[i], Q[i + 1], Q[i + 2]]), 0); for (const k of near) if (k.top) { const F = feat(k), l = [0, 0, 0]; for (let i = 0; i < F.length; i += 3) { this.toLocal(F[i], F[i + 1], F[i + 2], l); if (S.depth(l[0], l[1], l[2]) > .02 && S.at(1, l[0], l[2])) up = Math.max(up, l[1] + S.f[3]); } } } for (const w of this.wheels) for (let i = 0; i < NS; i += 3) chk(this.toWorld([w.x, this.hy + this.loc[i * 3 + 1], this.ax[w.a] + this.loc[i * 3 + 2]]), .03); this.p[1] += Math.min(up, 3); return this.tr ? up + this.tr.follow(this) * .4 : up;
  }
  /** 掛上拖車：spec、外形、拖車球在車身的位置 */
  hitch(spec, shell, hook) { this.hook = hook; this.tr = spec ? new Vehicle(spec, this.g, shell) : null; return this.tr; }
  /** 整串的重量 */
  get kg() { return this.Mt + (this.tr ? this.tr.Mt : 0); }
  /** 拖車：在車子後面擺好，正後方有樹或大石頭就轉個角度。回傳有多不平整 */
  follow(V) {
    const s = this.s, g = this.g, H = V.toWorld(V.hook), y0 = Math.atan2(V.R[2], V.R[8]), o = new Float64Array(4), c = new Float64Array(5), za = s.za, near = g.near(H[0] + V.R[2] * za, H[2] + V.R[8] * za, za + 1.5, H[1]).filter(k => !k.car), mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; let best = null;
    const set = d => { const y = y0 + d, sn = Math.sin(y), cs = Math.cos(y), t = s.T[0] / 2, hh = e => { g.h(H[0] + sn * za + cs * t * e, H[2] + cs * za - sn * t * e, o); return o[0]; }, l = hh(-1), r = hh(1), rol = Math.atan((r - l) / t / 2); let up = 0, pit = 0;
      for (let k = 0; k < 2; k++) { pit = Math.asin(cl((H[1] - (s.tip[1] + s.cg - s.R) - (l + r) / 2 - s.R - up) / za, -.5, .5)); this.reset(0, 0, 0, y); this.q = mul(mul(this.q, [Math.sin(pit / 2), 0, 0, Math.cos(pit / 2)]), [0, 0, Math.sin(rol / 2), Math.cos(rol / 2)]); this.rot(); const e = this.toWorld(s.tip); this.p = [H[0] - e[0], H[1] - e[1], H[2] - e[2]]; let m = 0; for (const w of this.wheels) for (let i = 0; i < NS; i += 3) { const P = this.toWorld([w.x, this.hy + this.loc[i * 3 + 1], this.ax[0] + this.loc[i * 3 + 2]]); g.h(P[0], P[2], o); m = Math.max(m, o[0] - P[1] - .03); for (const k of near) { const q = g.sdf(k, P[0], P[1], P[2], c); if (q > 0) m = Math.max(m, q / Math.max(.3, c[1]) - .03); } } up += Math.min(m, .8); }
      let u = up + Math.abs(pit) * .4 + Math.abs(rol) * .4 + Math.abs(d) * .15; for (const k of near) if (k.tree) { const a = k.x - this.p[0], b = k.z - this.p[2]; if (Math.abs(a * cs - b * sn) < s.wid / 2 + k.r && Math.abs(a * sn + b * cs) < s.len / 2 + k.r + .3) u += 3; } else if (this.sh && k.top) { this.toLocal(k.top[0], k.top[1], k.top[2], this._l ||= [0, 0, 0]); const e = this.sh.depth(this._l[0], this._l[1], this._l[2]); if (e > 0) u += e; } return u; };
    for (const d of [0, .3, -.3, .65, -.65]) { const u = set(d); if (!best || u < best[0]) best = [u, d]; if (u < .2) break; } set(best[1]); this.wet = 0; this.loose = 40; return best[0];
  }
  rot() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y); R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x); R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y); }
  toWorld(l) { const R = this.R, p = this.p; return [p[0] + R[0] * l[0] + R[1] * l[1] + R[2] * l[2], p[1] + R[3] * l[0] + R[4] * l[1] + R[5] * l[2], p[2] + R[6] * l[0] + R[7] * l[1] + R[8] * l[2]]; }
  toLocal(x, y, z, o) { const R = this.R, p = this.p, a = x - p[0], b = y - p[1], c = z - p[2]; o[0] = R[0] * a + R[3] * b + R[6] * c; o[1] = R[1] * a + R[4] * b + R[7] * c; o[2] = R[2] * a + R[5] * b + R[8] * c; return o; }
  torque(rpm) { const t = this.s.tq; if (rpm <= t[0][0]) return t[0][1] * cl(rpm / t[0][0], .3, 1); for (let i = 1; i < t.length; i++) if (rpm < t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (rpm - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return 0; }
  ratio() { const s = this.s, g = this.gear; return g === 0 ? 0 : (g > 0 ? s.gears[g - 1] : -s.rev) * s.final * (this.range === 2 ? s.low : 1); }
  shift(g) { g = cl(g, -1, this.s.gears.length); if (g === this.gear) return; this.gear = g; this.shiftT = this.s.mt ? .3 : .16; }
  /** 每影格呼叫一次；inp: {steer,thr,brk,hand,rsteer}。有拖車就一起算，每個小步都把拖車頭接好 */
  step(inp) {
    const T = this.tr; inp = this.pre(inp); let ti; if (T) { T.aid = this.aid; T.psi = this.psi; ti = T.pre({ steer: 0, thr: 0, brk: T.loose > 0 ? 0 : inp.brk, hand: inp.hand, rsteer: 0, winch: 0 }); }
    for (let i = 0; i < SUB; i++) { this.sub(inp); if (T) { T.sub(ti); this.link(T); } }
    this.post(); if (T) { T.post(); if (T.loose > 0) T.loose--; /* 剛放下來先不煞車，讓它自己坐穩 */ if (T.bad) this.bad = true; this.hit = Math.max(this.hit, T.hit * .7); this.scrape = Math.max(this.scrape, T.scrape * .7); this.thud = Math.max(this.thud, T.thud * .5); }
  }
  pre(inp) {
    const s = this.s, near = this.g.near(this.p[0], this.p[2], this.wb + 1.4, this.p[1]); this.near = near; this.scrape = 0; this.hit = 0; this.contacts.length = 0; this.stemT = Math.max(0, (this.stemT || 0) - 1 / 60); this.stemF = Math.max(0, (this.stemF || 0) - 1 / 60); this.stemB = Math.max(0, (this.stemB || 0) - 1 / 60); /* 車頭、車尾剛頂到樹 */
    this.rot(); const R = this.R, fv = -(R[2] * this.v[0] + R[5] * this.v[1] + R[8] * this.v[2]); this.fv = fv; this.speed = Math.hypot(...this.v);
    const lim = s.steer * Math.PI / 180 * cl(1.15 - Math.abs(fv) / 30, .22, 1), tgt = inp.steer * lim, rate = (Math.abs(fv) > 1 ? 1.05 : .72) * (Math.abs(tgt) < Math.abs(this.steer) ? 1.35 : 1) * (s.rc ? s.rs || 2.4 : 1) / 60; // 打到底約 0.6 秒，回正較快
    this.steer += cl(tgt - this.steer, -rate, rate);
    if (s.rsteer) this.rsteer += cl((inp.rsteer || 0) * s.rsteer * Math.PI / 180 - this.rsteer, -.02, .02);
    for (const w of this.wheels) { const c = this.toWorld([w.x, this.hy + w.z - s.R, this.ax[w.a]]); w.surf = this.g.surf(c[0], c[2]); if (s.on) w.surf.mu *= s.on[w.surf.type] ?? 1; if (this.aid && w.surf.mu < .52) w.surf.mu = w.surf.mu * .35 + .338; if (s.mud !== 1 && s.mud && w.surf.soft > .1) w.surf.mu *= 1 + (s.mud - 1) * cl(w.surf.soft * 2.5, 0, 1); if (this._sf?.length) w.surf.mu *= .12; /* 推開時輪胎要能滑，不然會被推翻 */ const a = w.a ? this.rsteer : this.steer; w.st = a ? Math.atan(s.L / (s.L / Math.tan(a) + w.sd * -s.T[0] / 2 * (w.a ? -1 : 1))) : 0; if (!isFinite(w.st)) w.st = 0; }
    if (s.tl) this.fluid(); else { this.auto(inp); this.fluid(); inp = this.help(inp); } if (this.sh) this.wide(); return inp;
  }
  post() {
    const s = this.s;
    for (const w of this.wheels) { w.rot = (w.rot + w.om / 60) % 6283.185; const v = Math.hypot(this.v[0], this.v[2]); const so = w.surf.soft, st = so * (s.flot || 1) * (.045 + .10 * cl((this.psi - 8) / 30, 0, 1)) * cl(w.N / 5000, 0, 1.4), sl = Math.abs(w.slip); w.sink += (st - w.sink) * cl(v / 60 / .7, 0, 1) + (so > .05 && w.contact ? Math.min(sl, 6) * so * (this.aid ? .02 : .055) / 60 : 0); if (so < .05) w.sink *= .9; w.sink = cl(w.sink, 0, s.R * Math.min(.72, .12 + so * 1.3)); }
    this.thud = 0; for (const w of this.wheels) { const f = w.N / (this.Mt * G / this.nW), j = f - (w.lN ?? 1); w.lN = f; if (j > .9 && f > 2.6) this.thud = Math.max(this.thud, (f - 2.2) / 4); } // 輪胎載重突增 → 懸吊壓縮的悶響
    this.t += 1 / 60; const n = Math.hypot(...this.q); for (let i = 0; i < 4; i++) this.q[i] /= n; this.rot(); if (!isFinite(this.p[0] + this.q[0] + this.w[0])) { this.bad = true; }
  }
  /** 越野輔助（aid=1）：打滑時自動鎖差速器、收油門；踩著油門卻動不了超過 1 秒，慢慢加上推力 */
  help(inp) {
    this.tug = 0; if (!this.aid) { this.al.fill(0); this.jam = 0; return inp; }
    const s = this.s, w = this.wheels, go = inp.thr > .08 && inp.brk < .2, fv = Math.abs(this.fv); let sl = 0;
    for (const q of w) if (q.contact) sl = Math.max(sl, Math.abs(q.slip));
    for (let a = 0; a < this.nA; a++) { const d = Math.abs(w[a * 2].om - w[a * 2 + 1].om) * s.R, on = a || this.range > 0 || s.awd; if (go && on && fv < 6 && (d > .9 || (fv < .5 && sl > .5))) this.al[a] = 2.2; else this.al[a] = Math.max(0, fv > 8 ? 0 : this.al[a] - 1 / 60); }
    const up = this.R[4] > .45, dir = this.gear < 0 ? -1 : 1; if (this.stemT > 0) this.jam = 0; /* 被樹擋住時不要硬推 */ this.jam = go && up && this.gear && !(this.stemT > 0) && this.fv * dir < .45 ? this.jam + 1 / 60 : Math.max(0, this.jam - (this.fv * dir > 1.1 ? 3 : .6) / 60);
    const climb = -this.R[5] * dir; this.tug = go && up ? cl((this.jam - 1) / 1.6, 0, 1) * cl((1.8 - this.fv * dir) / 1.2, 0, 1) * cl((.66 - climb) / .14, 0, 1) * dir * cl(inp.thr * 1.6, 0, 1) : 0;
    return sl > 2.5 && go ? { ...inp, thr: inp.thr * cl(1.25 - sl / 10, .4, 1) } : inp;
  }
  /** 上坡時先算下一檔拉不拉得動；拉不動就留在低速檔，免得換檔斷動力往後溜 */
  pulls(g, w, cb) { const s = this.s; return cb < .12 || this.torque(Math.max(s.idle, w * g * 9.549)) * g * .85 / s.R > this.kg * G * (cb + .05) * 1.3; }
  auto(inp) { // 自動換檔
    const s = this.s, r = this.eng.w * 9.549; if (this.shiftT > 0) { this.shiftT -= 1 / 60; return; } if (this.manual || this.gear < 1) return;
    const w = this.shaft(), G1 = g => s.gears[g - 1] * s.final * (this.range === 2 ? s.low : 1), rp = Math.abs(w) * G1(this.gear) * 9.549, cb = -this.R[5], u0 = s.idle * 1.6 + (s.red * .93 - s.idle * 1.6) * (.22 + .78 * inp.thr), up = u0 + (s.red * .97 - u0) * cl((cb - .12) / .16, 0, 1), dn = u0 * .42;
    this.holdT = Math.max(0, (this.holdT || 0) - 1 / 60);
    if (this.gear < s.gears.length && rp > up && !this.holdT && this.gripOK() && this.pulls(G1(this.gear + 1), Math.abs(w), cb)) { this.shift(this.gear + 1); this.holdT = .7; } else if (this.gear > 1 && Math.abs(w) * G1(this.gear) * 9.549 < dn) { this.shift(this.gear - 1); this.holdT = .5; }
  }
  gripOK() { let m = 0; for (const w of this.wheels) m = Math.max(m, Math.abs(w.slip)); return m < 2.5; }
  shaft() { const w = this.wheels; const f = (w[0].om + w[1].om) / 2, r = this.nA > 2 ? (w[2].om + w[3].om + w[4].om + w[5].om) / 4 : (w[2].om + w[3].om) / 2; if (this.nA > 2) return (f + r * 2) / 3; return this.range === 0 && !this.s.awd ? r : (f + r) / 2; }
  fluid() { // 涉水：浮力、水流推力、進氣口
    const s = this.s, W = this.g.water(this.p[0], this.p[2]); this.wet = 0; this.ff = [0, 0, 0]; this.ft = [0, 0, 0]; if (!W || W.wl < this.p[1] - s.cg - .2) { this.eng.flood = Math.max(0, this.eng.flood - .01); for (const w of this.wheels) w.sub = 0; /* 出水了：以前這裡沒歸零，上岸後還一直噴水花、洗車 */ this.waterDepth = 0; return; }
    const add = (l, V, H, A) => { const c = this.toWorld(l), sub = cl((W.wl - (c[1] - H / 2)) / H, 0, 1); if (sub <= 0) return 0; const fy = 1000 * G * V * sub, vx = W.fx - this.v[0], vz = W.fz - this.v[2], sp = Math.hypot(vx, vz), fx = 520 * A * sub * sp * vx, fz = 520 * A * sub * sp * vz, fv = -900 * A * sub * this.v[1], rx = c[0] - this.p[0], ry = c[1] - this.p[1], rz = c[2] - this.p[2], F = [fx, fy + fv, fz]; for (let i = 0; i < 3; i++) this.ff[i] += F[i]; this.ft[0] += ry * F[2] - rz * F[1]; this.ft[1] += rz * F[0] - rx * F[2]; this.ft[2] += rx * F[1] - ry * F[0]; return sub; };
    for (const w of this.wheels) w.sub = add([w.x, this.hy + w.z, this.ax[w.a]], Math.PI * s.R * s.R * s.tw * .62, 2 * s.R, s.R * 1.1);
    const by = s.gc + .3 - s.cg, buggy = s.bug ? .12 : 1; for (const z of [-.33, 0, .33]) for (const x of [-.3, .3]) this.wet += add([x * s.wid, by, z * this.wb * 1.1], s.wid * this.wb * .5 / 6 * .42 * buggy, .6, .42 * (buggy + .3)) / 6;
    const ih = this.toWorld([.4, s.intake - s.cg, this.ax[0] * .7])[1]; if (W.wl > ih && this.eng.on) { this.eng.flood += 1 / 60; if (this.eng.flood > .6) this.eng.on = false; } this.waterDepth = W.wl - (this.p[1] - s.cg);
  }
  sub(inp) {
    this.rot(); const s = this.s, R = this.R, p = this.p, v = this.v, w = this.w, g = this.g, o = this._o, D = DT;
    const r0 = R[0], r3 = R[3], r6 = R[6], u0 = R[1], u1 = R[4], u2 = R[7], b0 = R[2], b1 = R[5], b2 = R[8];           // right, up, back
    let Fx = this.ff[0], Fy = this.ff[1], Fz = this.ff[2], Tx = this.ft[0], Ty = this.ft[1], Tz = this.ft[2];
    const add = (fx, fy, fz, x, y, z) => { Fx += fx; Fy += fy; Fz += fz; Tx += y * fz - z * fy; Ty += z * fx - x * fz; Tz += x * fy - y * fx; };
    const pf = cl((this.psi - 6) / 28, 0, 1.3), kn = (6800 + 15500 * pf) * (s.tw / .28), d0 = .05 + .03 * pf, side = s.R * .36, near = this.near, tyreMu = (s.gr || 1) * (1.17 - .17 * pf) * (this.aid ? 1 + .22 * cl((9 - Math.abs(this.fv)) / 4, 0, 1) : 1), nA = this.nA, nW = this.nW, Z0_ = this._z0 ||= [nW, nW, nA, nA, nW, nW].map(n => new Float64Array(n)), Q = Z0_[0].fill(0), Tw = Z0_[1], AM = Z0_[2].fill(0), AF = Z0_[3].fill(0);
    for (let i = 0; i < nW; i++) {
      const W = this.wheels[i], a = W.a, solid = s.sus[a] === 's', ot = this.wheels[i ^ 1], phi = solid ? (W.sd > 0 ? W.z - ot.z : ot.z - W.z) / s.T[a] : -W.sd * W.z * .12, dphi = solid ? (W.sd > 0 ? W.dz - ot.dz : ot.dz - W.dz) / s.T[a] : 0;
      // 輪心與輪軸方向
      const lx = W.x, ly = this.hy + W.z, lz = this.ax[a], hx = r0 * lx + u0 * ly + b0 * lz, hy = r3 * lx + u1 * ly + b1 * lz, hz = r6 * lx + u2 * ly + b2 * lz;
      const cs = Math.cos(W.st), sn = Math.sin(W.st), cp = Math.cos(phi), sp = Math.sin(phi);
      // 本地軸：X=(cs*cp, sp, sn...) 先側傾再轉向；轉向正=右轉
      const X0 = cs * cp, X1 = sp, X2 = sn * cp, Y0 = -cs * sp, Y1 = cp, Y2 = -sn * sp, Z0 = -sn, Z1 = 0, Z2 = cs;
      const ax0 = r0 * X0 + u0 * X1 + b0 * X2, ax1 = r3 * X0 + u1 * X1 + b1 * X2, ax2 = r6 * X0 + u2 * X1 + b2 * X2;
      const ay0 = r0 * Y0 + u0 * Y1 + b0 * Y2, ay1 = r3 * Y0 + u1 * Y1 + b1 * Y2, ay2 = r6 * Y0 + u2 * Y1 + b2 * Y2;
      const az0 = r0 * Z0 + b0 * Z2, az1 = r3 * Z0 + b1 * Z2, az2 = r6 * Z0 + b2 * Z2;
      const Hx = p[0] + hx, Hy = p[1] + hy, Hz = p[2] + hz; W.hub[0] = Hx; W.hub[1] = Hy; W.hub[2] = Hz; W.axis[0] = ax0; W.axis[1] = ax1; W.axis[2] = ax2;
      const vx = v[0] + w[1] * hz - w[2] * hy + u0 * W.dz, vy = v[1] + w[2] * hx - w[0] * hz + u1 * W.dz, vz = v[2] + w[0] * hy - w[1] * hx + u2 * W.dz;
      const ox = -ax0 * W.om, oy = -ax1 * W.om, oz = -ax2 * W.om, rl0 = w[0] - b0 * dphi, rl1 = w[1] - b1 * dphi, rl2 = w[2] - b2 * dphi;
      const loc = this.loc, S = W.surf, ks = kn, kt = kn * 1.15, ct = 95, adv = cl(Math.abs(W.om) * s.R * D / (.10 + .10 * (1 - pf)), 0, 1);
      // 近距離石頭／樹
      const cand = this._cand || (this._cand = []); cand.length = 0; for (const c of near) { if (c.soft) continue; const dx = c.x - Hx, dy = c.y - Hy, dz = c.z - Hz, rr = c.r + s.R + s.tw * .3; if (c.tree ? dx * dx + dz * dz < rr * rr : dx * dx + dy * dy + dz * dz < rr * rr) cand.push(c); }
      let fN = 0, fx = 0, fy = 0, fz = 0, tx = 0, ty = 0, tz = 0, mxd = 0, sl = 0, cx = 0, cy = 0, cz = 0, rockN = 0; const Z3 = this._z3 ||= [0, 0, 0];
      for (let k = 0; k < NS; k++) {
        const l0 = loc[k * 3], l1 = loc[k * 3 + 1], l2 = loc[k * 3 + 2], rx = ax0 * l0 + ay0 * l1 + az0 * l2, ry = ax1 * l0 + ay1 * l1 + az1 * l2, rz = ax2 * l0 + ay2 * l1 + az2 * l2, X = Hx + rx, Y = Hy + ry, Z = Hz + rz;
        g.h(X, Z, o); let d = (o[0] - W.sink - Y) * o[2], n0 = o[1], n1 = o[2], n2 = o[3], mu = S.mu, rk = 0, sv = Z3;
        for (let c = 0; c < cand.length; c++) { const e = g.sdf(cand[c], X, Y, Z, this._c); if (e > d) { d = e; n0 = this._c[0]; n1 = this._c[1]; n2 = this._c[2]; mu = this.aid && cand[c].tree ? .15 : cand[c].mu; rk = 1; sv = cand[c].car ? cand[c].v : Z3; } }
        const b = k * 3, br = W.br; if (d <= 0) { if (W.on[k]) { br[b] = br[b + 1] = br[b + 2] = 0; W.on[k] = 0; } continue; } W.on[k] = 1; if (d > mxd) mxd = d; if (d > .5) d = .5;
        // 胎體速度（不含滾動）→ 法向阻尼
        const kx = vx + rl1 * rz - rl2 * ry - sv[0], ky = vy + rl2 * rx - rl0 * rz - sv[1], kz = vz + rl0 * ry - rl1 * rx - sv[2], vn = kx * n0 + ky * n1 + kz * n2, q = d / d0;
        let N = ks * d * (1 + q * q * .55) + (d > side ? (d - side) * 260000 : 0) - vn * (170 + 900 * Math.min(d / .05, 1)); if (N <= 0) { br[b] = br[b + 1] = br[b + 2] = 0; continue; }
        const sx = kx + oy * rz - oz * ry, sy = ky + oz * rx - ox * rz, sz = kz + ox * ry - oy * rx, sN = sx * n0 + sy * n1 + sz * n2, tx0 = sx - sN * n0, ty0 = sy - sN * n1, tz0 = sz - sN * n2, sm = Math.sqrt(tx0 * tx0 + ty0 * ty0 + tz0 * tz0);
        let e0 = br[b] * (1 - adv) + tx0 * D, e1 = br[b + 1] * (1 - adv) + ty0 * D, e2 = br[b + 2] * (1 - adv) + tz0 * D; const en = e0 * n0 + e1 * n1 + e2 * n2; e0 -= en * n0; e1 -= en * n1; e2 -= en * n2;
        const mm = mu * tyreMu * (1 - .2 * Math.min(sm / 3.5, 1)) * N, em = Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2) * kt; if (em > mm) { const f = mm / em; e0 *= f; e1 *= f; e2 *= f; } br[b] = e0; br[b + 1] = e1; br[b + 2] = e2;
        let gx = -kt * e0 - ct * tx0, gy = -kt * e1 - ct * ty0, gz = -kt * e2 - ct * tz0; const gm = Math.sqrt(gx * gx + gy * gy + gz * gz); if (gm > mm) { const f = mm / gm; gx *= f; gy *= f; gz *= f; }
        const qx = n0 * N + gx, qy = n1 * N + gy, qz = n2 * N + gz, px = rx + n0 * d, py = ry + n1 * d, pz = rz + n2 * d;
        fx += qx; fy += qy; fz += qz; tx += py * qz - pz * qy; ty += pz * qx - px * qz; tz += px * qy - py * qx; fN += N; sl += sm * N; cx += px * N; cy += py * N; cz += pz * N; rockN += rk * N;
      }
      W.contact = fN > 1; W.N = fN; W.defl = mxd; W.slip = fN > 1 ? sl / fN : W.om * s.R; W.F[0] = fx; W.F[1] = fy; W.F[2] = fz; W.rock = fN > 1 ? rockN / fN : 0; let rr = 0;
      if (fN > 1) { cx /= fN; cy /= fN; cz /= fN; W.cp[0] = Hx + cx; W.cp[1] = Hy + cy; W.cp[2] = Hz + cz;
        const sd = W.sink / s.R; rr = fN * s.R * (S.rr + (1 - pf) * .012) * (1 - W.rock * .5); // 滾阻
        if (sd > .01) { const hv = Math.hypot(vx, vz) + 1e-4, k = fN * Math.min(1.1, sd * (1.05 + 1.0 * pf)) * Math.tanh(hv / .25); fx -= vx / hv * k; fz -= vz / hv * k; } }
      // 傳回車身：縱向力作用於接地點；整體橋側向力經由輪軸高度，垂直力走懸吊
      const Fu = fx * u0 + fy * u1 + fz * u2, Fr = fx * r0 + fy * r3 + fz * r6, Fb = fx * b0 + fy * b1 + fz * b2, X_ = hx + cx, Y_ = hy + cy, Z_ = hz + cz;
      add(b0 * Fb, b1 * Fb, b2 * Fb, X_, Y_, Z_); const cu = cx * u0 + cy * u1 + cz * u2, cr = cx * r0 + cy * r3 + cz * r6;
      if (solid) { AF[a] += Fu; AM[a] += (lx + cr) * Fu - cu * Fr; const k = Fr; add(r0 * k, r3 * k, r6 * k, hx + cx - u0 * cu, hy + cy - u1 * cu, hz + cz - u2 * cu); }
      else { Q[i] = Fu; const k = cu * .82; add(r0 * Fr, r3 * Fr, r6 * Fr, hx + cx - u0 * (cu - k), hy + cy - u1 * (cu - k), hz + cz - u2 * (cu - k)); }
      Tw[i] = -(tx * ax0 + ty * ax1 + tz * ax2); W.rr = rr;
    }
    this.driveline(inp, Tw);
    // 懸吊
    const up = this.sway, gu = G * u1, Fc = Z0_[4].fill(0);
    for (let a = 0; a < nA; a++) { const L = this.wheels[a * 2], Rr = this.wheels[a * 2 + 1], solid = s.sus[a] === 's', t = s.T[a], sb = solid ? .5 * Math.min(1, t / 1.6) : t / 2, k = s.k[a] * 1000, c = s.c[a] * 1000, zc = (L.z + Rr.z) / 2, dc = (L.dz + Rr.dz) / 2, ph = (Rr.z - L.z) / t, dp = (Rr.dz - L.dz) / t; let M = 0, F = 0;
      for (let j = 0; j < 2; j++) { const W = this.wheels[a * 2 + j], sd = W.sd, z = zc + ph * sb * sd, dz = dc + dp * sb * sd, tr = s.trav, zl = solid ? sb / (t / 2) : 1; let f = Math.max(0, this.Fst[a] + k * z), dn = -tr[0] * (solid ? .8 : 1), bp = tr[1] * (solid ? .85 : 1); f += (dz > 0 ? c * .75 : c * 1.35) * dz; if (z > bp) f += (z - bp) * 160000 + Math.max(0, dz) * 3500; if (z < dn) f += (z - dn) * 120000 + dz * 2000;
        const x = sd * sb, y = this.hy + .1, zz = this.ax[a]; add(u0 * f, u1 * f, u2 * f, r0 * x + u0 * y + b0 * zz, r3 * x + u1 * y + b1 * zz, r6 * x + u2 * y + b2 * zz); if (solid) { F += f; M += f * x; } else Fc[a * 2 + j] = f; }
      const Mb = s.arb * (a ? .45 : up) * ph * t * 2.2; // 防傾桿力矩
      Tx += b0 * Mb; Ty += b1 * Mb; Tz += b2 * Mb; if (solid) { this._M = M; AM[a] -= M + Mb; AF[a] -= F; } else { Fc[a * 2] -= Mb / t; Fc[a * 2 + 1] += Mb / t; } }
    if (this.tug) { const f = this.tug * this.kg * G, l = Math.abs(f); add(-b0 * f * .62 + u0 * l * .3, -b1 * f * .62 + u1 * l * .3, -b2 * f * .62 + u2 * l * .3, 0, 0, 0); }
    this.body(add, near); if (this.winch) this.pull(add, inp); if (this.tow) this.towed(add);
    // 空氣阻力 + 重力
    const sp = Math.hypot(v[0], v[1], v[2]); add(-.6 * s.cda * sp * v[0], -.6 * s.cda * sp * v[1], -.6 * s.cda * sp * v[2], 0, 0, 0);
    const Fu = Fx * u0 + Fy * u1 + Fz * u2, m1 = 1 / this.Mt, m2 = 1 / this.M - m1, aX = Fx * m1 + u0 * Fu * m2, aY = Fy * m1 + u1 * Fu * m2 - G, aZ = Fz * m1 + u2 * Fu * m2;
    // 角加速度（車身座標）
    const I = this.I, wx = w[0] * r0 + w[1] * r3 + w[2] * r6, wy = w[0] * u0 + w[1] * u1 + w[2] * u2, wz = w[0] * b0 + w[1] * b1 + w[2] * b2, t0 = Tx * r0 + Ty * r3 + Tz * r6, t1 = Tx * u0 + Ty * u1 + Tz * u2, t2 = Tx * b0 + Ty * b1 + Tz * b2;
    const e0 = (t0 - (I[2] - I[1]) * wy * wz) / I[0], e1 = (t1 - (I[0] - I[2]) * wx * wz) / I[1], e2 = (t2 - (I[1] - I[0]) * wx * wy) / I[2];
    // 簧下
    const aup = aX * u0 + aY * u1 + aZ * u2;
    for (let a = 0; a < nA; a++) { const L = this.wheels[a * 2], Rr = this.wheels[a * 2 + 1], m = this.ma[a], t = s.T[a], ab = aup - e0 * this.ax[a]; // 車身在該軸處的向上加速度
      if (s.sus[a] === 's') { const Ia = m * t * t * .17, h = AF[a] / m - gu - ab, r = AM[a] / Ia - e2; L.dz += (h - r * t / 2) * D; Rr.dz += (h + r * t / 2) * D; }
      else for (const W of [L, Rr]) { const i = a * 2 + (W === Rr ? 1 : 0); W.dz += ((Q[i] - Fc[i]) / (m / 2) - gu - ab - e2 * W.x) * D; }
      for (const W of [L, Rr]) { W.dz = cl(W.dz, -9, 9); W.z = cl(W.z + W.dz * D, -.6, .5); } }
    v[0] += aX * D; v[1] += aY * D; v[2] += aZ * D; const k = 1 - .02 * D;
    w[0] = (w[0] + (e0 * r0 + e1 * u0 + e2 * b0) * D) * k; w[1] = (w[1] + (e0 * r3 + e1 * u1 + e2 * b1) * D) * k; w[2] = (w[2] + (e0 * r6 + e1 * u2 + e2 * b2) * D) * k;
    if (Math.abs(u1) > .35) for (const c of near) if (c.tree) this.stem(c);
    if (this.sh) this.solid(); if (this._sf?.length) for (const [x, z] of this._sf) { const u = v[0] * x + v[2] * z; if (u < .6) { v[0] += x * (.6 - u) * .3; v[2] += z * (.6 - u) * .3; } } /* 跟朋友的車疊在一起：慢慢分開 */
    for (let i = 0; i < 3; i++) { v[i] = cl(v[i], -70, 70); w[i] = cl(w[i], -12, 12); p[i] += v[i] * D; }
    const q = this.q, h = D / 2, q0 = q[0], q1 = q[1], q2 = q[2], q3 = q[3]; q[0] += h * (w[0] * q3 + w[1] * q2 - w[2] * q1); q[1] += h * (w[1] * q3 + w[2] * q0 - w[0] * q2); q[2] += h * (w[2] * q3 + w[0] * q1 - w[1] * q0); q[3] += h * (-w[0] * q0 - w[1] * q1 - w[2] * q2);
    const n = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
    this.acc = aup;
  }
  driveline(inp, Tw) {
    if (this.s.tl) { const k = (inp.brk * .5 + (inp.hand || 0) * .4) * this.Mt * G * this.s.R * .5; for (let i = 0; i < 2; i++) { const w = this.wheels[i], d = (k + (w.rr || 0)) / this.Iw * DT; w.om = cl(w.om + Tw[i] / this.Iw * DT, -140, 140); w.om = Math.abs(w.om) <= d ? 0 : w.om - Math.sign(w.om) * d; } return; } /* 拖車：沒有動力，跟著車子一起煞車 */
    const s = this.s, W = this.wheels, D = DT, Iw = this.Iw, nA = this.nA, nW = this.nW, E = this.eng, G1 = this.shiftT > 0 ? 0 : this.ratio(), four = this.range > 0 || !!s.awd || nA > 2, clk = this.range > 0 ? 1e9 : 260 * D / Iw; // 全時四驅：中央差速限滑
    let rpm = E.w * 9.549; const sh = this.shiftT > 0 && this.gear ? this.shaft() * this.ratio() : -1, thr = !E.on ? 0 : sh >= 0 ? cl((sh - E.w) * .012, 0, .5) : inp.thr, /* 換檔時收油門，降檔補油對轉速 */ idle = E.on ? cl((s.idle + 40 - rpm) / 160, 0, .5) : 0, cut = rpm > s.red ? 0 : 1, fr = E.on ? 8 + rpm * (s.diesel ? .0125 : .0092) : 60; let Te = Math.max(thr * cut, idle) * (this.torque(rpm) + fr) - fr; E.load = Math.max(thr * cut, idle * .5);
    for (let i = 0; i < nW; i++) W[i].om += Tw[i] / Iw * D;
    const ws = this.shaft(), Is = Iw * (four ? nW : 2) + .8; let Tt = 0;                                                // 變速箱輸出（引擎側扭矩）
    if (s.rc) { const wt = ws * G1, J = G1 ? Is / (G1 * G1) + s.Ie : 1, mx = this.torque(Math.max(1, wt * 9.549)), pk = s.tq[0][1], thr = inp.thr < .03 ? 0 : inp.thr; E.on = true; Tt = G1 ? cl((thr * s.red * .1047 - wt) * J / D * .3, -pk, thr ? mx : 0) * Is / (Is + s.Ie * G1 * G1) : 0; E.load = cl(Tt / pk); E.w = Math.abs(wt); } /* 電變控制轉速：油門＝想要的速度 */
    else if (G1) { const wt = ws * G1; let we = E.w + Te / s.Ie * D;
      if (s.mt) { const rs = we * 9.549, tg = s.idle * .95 + 1500 * inp.thr, lock = Math.abs(wt) * 9.549 > s.idle * .8 && Math.abs(we - wt) < 12, cap = (inp.clutch ? 0 : 1) * (this.clu ||= Math.max(260, 1.5 * Math.max(...s.tq.map(t => t[1])))) * (lock ? 1 : Math.max(cl((rs - tg * .72) / (tg * .3), 0, 1), cl((wt - we) / 30, 0, 1))); Tt = cl((we - wt) / (D * (1 / s.Ie + G1 * G1 / Is)), -cap, cap); E.w = we - Tt / s.Ie * D; Tt *= .95; }
      else { const pk = s.tq.reduce((m, t) => Math.max(m, t[1]), 0), C = pk / Math.pow(235, 2), wr = Math.max(we, 1), sr = wt / wr; let Tp, tr = 1;
        if (sr < 1) { const r = Math.max(sr, -.3); Tp = C * wr * wr * (1 - Math.pow(Math.max(r, 0), 5)) * (1 + .15 * Math.max(0, -r)); tr = 1 + .95 * Math.max(0, 1 - Math.max(r, 0) / .86); if (r > .86) Tp += (wr - wt) * .8; } else Tp = -Math.min((wt - wr) * 1.5, pk * .8);
        const slope = Math.abs(Tp) / Math.max(12, Math.abs(wr - wt)) + .4; Tp /= 1 + D / s.Ie * slope; Tt = Tp * tr / (1 + D * G1 * G1 / Is * slope); E.w = we - Tp / s.Ie * D; Tt *= .94; } }
    else E.w += Te / s.Ie * D;
    if (!s.rc && E.w < 15) { E.w = E.on ? Math.max(E.w, s.mt ? 0 : 25) : Math.max(0, E.w); if (E.on && s.mt && E.w < 25 && !this.assist) E.w = 25; } if (E.w * 9.549 < 150 && !E.on) E.w = Math.max(0, E.w - 40 * D);
    E.T = Tt; const Tx = Tt * G1, per = Tx / (four ? nW : 2); if (four) for (const w of W) w.om += per / Iw * D; else { W[2].om += per / Iw * D; W[3].om += per / Iw * D; }
    // 煞車（含電子循跡）與滾阻 → 限幅趨零；差速鎖與分動箱 → 投影
    const bmax = this.Mt * 9.81 * s.R * .62, hold = this.gear === 0 && inp.park ? 1 : 0, burn = this.burn = !s.rc && nA === 2 && this.range === 0 && E.on && this.gear > 0 && inp.brk > .5 && inp.thr > .6 && Math.abs(this.fv) < 2.5; /* 燒胎：兩驅（2H）停著同時踩煞車和油門，只煞前輪，後輪可以空轉 */
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < nW; i++) { const w = W[i], a = w.a; let T = (burn && a ? 0 : inp.brk) * bmax * (a ? nA > 2 ? .34 : .38 : nA > 2 ? .46 : .62) * .5 * 2 + (a ? inp.hand * bmax * (nA > 2 ? .5 : .8) : 0) + hold * bmax; if (s.rc) T += bmax * .5 * cl(1 - inp.thr / .05, 0, 1); /* 放開油門就煞住 */ if (it === 0) { T += w.rr || 0; if (s.tc && this.esc && !this.locks[a && 1] && !this.al[a] && inp.thr > .05 && Math.abs(w.om) > Math.abs(W[i ^ 1].om) + 1.2) T += 900 * cl((Math.abs(w.om) - Math.abs(W[i ^ 1].om) - 1.2) / 3, 0, 1) * 1.3; }
        const d = T / Iw * D * (it ? .5 : 1); w.om = Math.abs(w.om) <= d ? 0 : w.om - Math.sign(w.om) * d; }
      for (let a = 0; a < nA; a++) { const l = W[a * 2], r = W[a * 2 + 1], d = l.om - r.om, lk = this.locks[a && 1] || this.al[a] ? 1e9 : a ? 60 : 18, m = lk * D / Iw; const j = cl(d / 2, -m, m); l.om -= j; r.om += j; }
      if (nA > 2) { let m = 0; for (const w of W) m += w.om / nW; for (let a = 0; a < nA; a++) { const j = cl(m - (W[a * 2].om + W[a * 2 + 1].om) / 2, -clk, clk); W[a * 2].om += j; W[a * 2 + 1].om += j; } } else if (four) { const f = (W[0].om + W[1].om) / 2, r = (W[2].om + W[3].om) / 2, j = cl((f - r) / 2, -clk, clk); W[0].om -= j; W[1].om -= j; W[2].om += j; W[3].om += j; }
    }
    for (const w of W) w.om = cl(w.om, -140, 140);
  }
  /** 離這個前後位置最近的是第幾軸 */
  axle(z) { if (this.nA === 2) return z < 0 ? 0 : 1; let m = 0; for (let a = 1; a < this.nA; a++) if (Math.abs(z - this.ax[a]) < Math.abs(z - this.ax[m])) m = a; return m; }
  /** 車身在幾個高度的實心輪廓：[高, 半寬, 前, 後]，拿來擋樹幹 */
  slabs() { if (this.s.tl) return this.s.slab; const s = this.s, f = this.ax[0], r = this.zr, L = this.wb, fo = f - (s.len - L) * .47, ro = r + (s.len - L) * .53, bug = !!s.bug, hw = s.wid / 2 - .03, y0 = s.gc - s.cg, hood = s.hgt * .6 - s.cg, top = s.hgt - s.cg, b = bug ? .62 : 1, tw = s.T[0] / 2 + s.tw / 2 - .03; return [[y0 + .20, hw * b, fo, ro], [hood * .9, hw * b, fo + .10, ro - .04], [top * .72 + hood * .28, hw * (bug ? .6 : .84), f + s.L * .38, r + .15], ...this.ax.map(z => [this.hy, tw, z - s.R * .8, z + s.R * .8])]; }
  /** 樹幹不會動，車身是實心的：直接把「往樹裡面鑽」的速度消掉，任何速度都穿不過去 */
  stem(c) {
    const R = this.R, p = this.p, v = this.v, w = this.w, I = this.I, dx = c.x - p[0], dz = c.z - p[2], S = this._sl ||= this.slabs();
    for (const [y, hw, z0, z1] of S) {
      const dy = (y - R[1] * dx - R[7] * dz) / R[4], h = p[1] + dy - c.y; if (h > c.h || h < -1.2) continue;
      const lx = R[0] * dx + R[3] * dy + R[6] * dz, lz = R[2] * dx + R[5] * dy + R[8] * dz, zc = (z0 + z1) / 2, qx = Math.abs(lx) - hw, qz = Math.abs(lz - zc) - (z1 - z0) / 2; if (qx > c.r || qz > c.r) continue;
      const sx = lx < 0 ? -1 : 1, sz = lz < zc ? -1 : 1; let nx, nz, d; if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz); d = c.r - l; if (d <= 0) continue; nx = -sx * qx / l; nz = -sz * qz / l; } else if (qx > qz) { d = c.r - qx; nx = -sx; nz = 0; } else { d = c.r - qz; nx = 0; nz = -sz; } // n：把車推開的方向（車身座標）
      const X = lx + nx * (c.r - d), Z = lz + nz * (c.r - d), M = 1 / this.Mt, vl = i => R[i] * v[0] + R[i + 3] * v[1] + R[i + 6] * v[2], wl = i => R[i] * w[0] + R[i + 3] * w[1] + R[i + 6] * w[2];
      const hitv = (ax, ay, az, want, lo, hi) => { const a = y * az - Z * ay, b = Z * ax - X * az, e = X * ay - y * ax, u = vl(0) * ax + vl(1) * ay + vl(2) * az + wl(0) * a + wl(1) * b + wl(2) * e, K = M + a * a / I[0] + b * b / I[1] + e * e / I[2], J = cl((want(u) - u) / K, lo, hi); for (let i = 0; i < 3; i++) { const q = i * 3; v[i] += (R[q] * ax + R[q + 1] * ay + R[q + 2] * az) * J * M; w[i] += (R[q] * a / I[0] + R[q + 1] * b / I[1] + R[q + 2] * e / I[2]) * J; } return [J, u]; };
      const out = Math.min(d * 5, .5), soft = 1 - Math.exp(-DT / .008), [J, u] = hitv(nx, 0, nz, u => u >= out ? u : u < -1.2 ? u + (out - u) * soft : out, 0, 1e9); if (J <= 0) continue;
      const m = (this.aid ? .16 : .4) * J; hitv(-nz, 0, nx, () => 0, -m, m); hitv(0, 1, 0, () => 0, -m, m); this.stemT = .4; if (nz > .35) this.stemF = .4; else if (nz < -.35) this.stemB = .4; if (-u > this.hit) this.hit = -u; this.scrape = Math.max(this.scrape, Math.min(1.2, J / DT / 60000 * Math.min(2, Math.abs(u) + .1)));
    }
  }
  /** 每影格一次：挑出這一格可能碰到的車身點與石頭稜角 */
  wide() {
    const S = this.sh, P = S.pts, R = this.R, p = this.p, near = this.near, lay = Math.abs(R[4]) <= .35, m = .06 + (this.speed + Math.hypot(...this.w) * 2.6) / 60, A = this._ca ||= [], B = this._cb ||= [], l = this._l ||= [0, 0, 0], o = this._o, lo = S.lo, hi = S.hi, C = this._cc ||= [], E = this._ce ||= [], F = this._cf ||= [], T = this._ct ||= []; A.length = B.length = C.length = E.length = F.length = T.length = 0; this.bumps.length = 0;
    (this._sf ||= []).length = 0; for (const c of near) { if (c.soft) { this._sf.push(c.away(this, [0, 0])); continue; } if (c.car) { this.meet(c, m + Math.hypot(...c.v) / 60, E, F, T); continue; } if (c.tree ? !lay : false) continue; if (c.tree) { C.push([c, 0, 0, 0, 1e9]); continue; } this.toLocal(c.x, c.y, c.z, l); const dx = Math.max(lo[0] - l[0], l[0] - hi[0], 0), dy = Math.max(lo[1] - l[1], l[1] - hi[1], 0), dz = Math.max(lo[2] - l[2], l[2] - hi[2], 0), r = c.r + m; if (dx * dx + dy * dy + dz * dz > r * r) continue; C.push([c, l[0], l[1], l[2], r * r]);
      if (c.top) { const F = feat(c); for (let i = 0; i < F.length; i += 3) { this.toLocal(F[i], F[i + 1], F[i + 2], l); if (l[0] > lo[0] - m && l[0] < hi[0] + m && l[1] > lo[1] - m && l[1] < hi[1] + m && l[2] > lo[2] - m && l[2] < hi[2] + m && S.depth(l[0], l[1], l[2]) > -m) B.push(F[i], F[i + 1], F[i + 2]); } } }
    for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], X = p[0] + R[0] * x + R[1] * y + R[2] * z, Y = p[1] + R[3] * x + R[4] * y + R[5] * z, Z = p[2] + R[6] * x + R[7] * y + R[8] * z; this.g.h(X, Z, o); const gr = (o[0] - Y) * o[2] > -m; let k = null; for (const c of C) { const a = c[1] - x, b = c[2] - y, d = c[3] - z; if (c[4] > 1e8 ? Math.hypot(c[0].x - X, c[0].z - Z) < c[0].r + m : a * a + b * b + d * d < c[4]) (k ||= []).push(c[0]); } if (gr || k) A.push([x, y, z, gr, k]); }
  }
  /** 每影格一次：挑出和別人的車可能碰到的點。E＝我的車身點對他、F＝他的表面點對我、T＝我的輪子點對他 */
  meet(c, m, E, F, T) {
    const S = this.sh, P = S.pts, s = this.s, l = this._l, W = hubs(this, s, this._hb ||= new Float64Array(this.nW * 6)), hw = s.tw / 2, t = this._lw ||= [], R = this.R, p = this.p, W3 = (x, y, z) => c.local(p[0] + R[0] * x + R[1] * y + R[2] * z, p[1] + R[3] * x + R[4] * y + R[5] * z, p[2] + R[6] * x + R[7] * y + R[8] * z, l); m += .03;
    for (let i = 0; i < P.length; i += 3) if (c.box(W3(P[i], P[i + 1], P[i + 2]), m)) E.push([P[i], P[i + 1], P[i + 2], c]);
    t.length = 0; for (let i = 0; i < this.nW; i++) ring(W, i, s.R, hw, t); const n = t.length / 3 / this.nW; for (let i = 0; i < t.length; i += 3) if (c.box(W3(t[i], t[i + 1], t[i + 2]), m)) T.push([t[i], t[i + 1], t[i + 2], c, i / 3 / n | 0]);
    const Q = c.pts(), x0 = Math.min(S.lo[0], -s.T[0] / 2 - hw - .1) - m, x1 = -x0, y0 = Math.min(S.lo[1], this.hy - s.R - .3) - m, y1 = S.hi[1] + m, z0 = Math.min(S.lo[2], this.ax[0] - s.R) - m, z1 = Math.max(S.hi[2], this.zr + s.R) + m; for (let i = 0; i < Q.length; i += 3) { this.toLocal(Q[i], Q[i + 1], Q[i + 2], l); if (l[0] > x0 && l[0] < x1 && l[1] > y0 && l[1] < y1 && l[2] > z0 && l[2] < z1) F.push([Q[i], Q[i + 1], Q[i + 2], c]); }
  }
  /** 車身是實心的：在速度層面擋住石頭和地面。車身分 12 區，每區只處理陷最深的一點 */
  solid() {
    const S = this.sh, R = this.R, p = this.p, v = this.v, w = this.w, I = this.I, A = this._ca, B = this._cb, g = this.g, o = this._o, c4 = this._c, l = this._l, n = this._n3 ||= [0, 0, 0], M = 1 / this.Mt, Q = this._q12 ||= Array.from({ length: 12 + this.nW }, () => new Float64Array(8)), E = this._ce, F = this._cf, T = this._ct; if (!A.length && !B.length && !E.length && !F.length && !T.length) return;
    const f0 = this.ax[0] + .3, f1 = this.zr - .3, hw = this.s.wid * .36, zt = (S.hi[2] - S.lo[2]) / 3, ym = (S.lo[1] + S.hi[1]) / 2; for (const q of Q) q[0] = 0;
    const put = (d, x, y, z, a, b, c) => { /* a,b,c＝把車推開的方向（車身座標）。車底中央交給底盤的點，陷得更深才接手 */ if (b > .6 && z > f0 && z < f1 && Math.abs(x) < hw) d -= .08; if (d <= 0) return; const q = Q[(z < S.lo[2] + zt ? 0 : z < S.hi[2] - zt ? 1 : 2) * 4 + (x < 0 ? 0 : 1) + (y < ym ? 0 : 2)]; if (d <= q[0]) return; q[0] = d; q[1] = x; q[2] = y; q[3] = z; q[4] = a; q[5] = b; q[6] = c; q.car = null; }, putc = (d, x, y, z, a, b, c, car, wh) => { /* 別人的車。wh＝我的哪顆輪子（輪胎會壓扁一點，踩在上面時交給懸吊） */ if (wh >= 0) { d -= .012; if (Math.abs(R[3] * a + R[4] * b + R[5] * c) > .72) return; } if (d <= 0) return; const q = Q[wh >= 0 ? 12 + wh : (z < S.lo[2] + zt ? 0 : z < S.hi[2] - zt ? 1 : 2) * 4 + (x < 0 ? 0 : 1) + (y < ym ? 0 : 2)]; if (d <= q[0]) return; q[0] = d; q[1] = x; q[2] = y; q[3] = z; q[4] = a; q[5] = b; q[6] = c; q.car = car; };
    if (E.length || T.length || F.length) { const hb = this._hb, R0 = this.s.R, hw0 = this.s.tw / 2; for (const L of [E, T]) for (const [x, y, z, k, wh] of L) { const X = p[0] + R[0] * x + R[1] * y + R[2] * z, Y = p[1] + R[3] * x + R[4] * y + R[5] * z, Z = p[2] + R[6] * x + R[7] * y + R[8] * z; const e = k.sdf(X, Y, Z, c4); if (e > 0) putc(e, x, y, z, R[0] * c4[0] + R[3] * c4[1] + R[6] * c4[2], R[1] * c4[0] + R[4] * c4[1] + R[7] * c4[2], R[2] * c4[0] + R[5] * c4[1] + R[8] * c4[2], k, wh ?? -1); }
      for (const [X, Y, Z, k] of F) { this.toLocal(X, Y, Z, l); let d = hull(S, l[0], l[1], l[2], n); if (d > 0) putc(d, l[0], l[1], l[2], -n[0], -n[1], -n[2], k, -1); d = tyre(hb, R0, hw0, l[0], l[1], l[2], n); if (d > 0) putc(d, l[0], l[1], l[2], -n[0], -n[1], -n[2], k, this.axle(l[2]) * 2 + (l[0] < 0 ? 0 : 1)); } }
    for (const [x, y, z, gr, k] of A) { const X = p[0] + R[0] * x + R[1] * y + R[2] * z, Y = p[1] + R[3] * x + R[4] * y + R[5] * z, Z = p[2] + R[6] * x + R[7] * y + R[8] * z; let d = 0, a = 0, b = 0, c = 0; if (gr) { g.h(X, Z, o); d = (o[0] - Y) * o[2]; a = o[1]; b = o[2]; c = o[3]; } if (k) for (const r of k) { const e = g.sdf(r, X, Y, Z, c4); if (e > d) { d = e; a = c4[0]; b = c4[1]; c = c4[2]; } } if (d > 0) put(d, x, y, z, R[0] * a + R[3] * b + R[6] * c, R[1] * a + R[4] * b + R[7] * c, R[2] * a + R[5] * b + R[8] * c); }
    for (let i = 0; i < B.length; i += 3) { this.toLocal(B[i], B[i + 1], B[i + 2], l); const d = S.depth(l[0], l[1], l[2], n); if (d > 0) put(d, l[0], l[1], l[2], -n[0], -n[1], -n[2]); }
    const mu = this.aid ? .16 : .4, soft = 1 - Math.exp(-DT / .004); let scr = 0;
    for (let qi = 0; qi < Q.length; qi++) { const q = Q[qi]; if (q[0] <= 0) continue; const d = q[0], x = q[1], y = q[2], z = q[3], ax = q[4], ay = q[5], az = q[6], K2 = q.car;
      const vx = R[0] * v[0] + R[3] * v[1] + R[6] * v[2], vy = R[1] * v[0] + R[4] * v[1] + R[7] * v[2], vz = R[2] * v[0] + R[5] * v[1] + R[8] * v[2], wx = R[0] * w[0] + R[3] * w[1] + R[6] * w[2], wy = R[1] * w[0] + R[4] * w[1] + R[7] * w[2], wz = R[2] * w[0] + R[5] * w[1] + R[8] * w[2];
      const px = vx + wy * z - wz * y, py = vy + wz * x - wx * z, pz = vz + wx * y - wy * x, u = px * ax + py * ay + pz * az; let out = Math.min(d * 5, .5), rel = 0, bang = -u; if (K2) { /* 對方也會動：他衝過來我被推走一半的速度，他開走我就跟得上 */ const c = K2.v, vn = (R[0] * c[0] + R[3] * c[1] + R[6] * c[2]) * ax + (R[1] * c[0] + R[4] * c[1] + R[7] * c[2]) * ay + (R[2] * c[0] + R[5] * c[1] + R[8] * c[2]) * az; rel = vn > 0 ? vn * .5 + Math.min(vn * .5, 1.2) * cl(d / .05, 0, 1) : Math.max(vn, -12); bang = (vn - u) * .7; out = Math.min(d * 10, 1.4) + rel; } if (u >= out) continue;
      const K = (a, b, c) => { const e = y * c - z * b, f = z * a - x * c, h = x * b - y * a; return M + e * e / I[0] + f * f / I[1] + h * h / I[2]; }, dn = R[3] * ax + R[4] * ay + R[5] * az; let J = (u - rel < -1.2 ? (out - u) * soft : out - u) / K(ax, ay, az); if (K2 && dn < -.4) J = Math.min(J, K2.kg * G * DT / 2); /* 他壓在我上面，最多就是他的重量 */ let jx = ax * J, jy = ay * J, jz = az * J;
      const tx = px - u * ax, ty = py - u * ay, tz = pz - u * az, tm = Math.sqrt(tx * tx + ty * ty + tz * tz); if (tm > 1e-4) { const a = tx / tm, b = ty / tm, c = tz / tm, F = Math.min((qi > 11 ? 0 : mu) * J, tm / K(a, b, c)); jx -= a * F; jy -= b * F; jz -= c * F; }
      const e = (y * jz - z * jy) / I[0], f = (z * jx - x * jz) / I[1], h = (x * jy - y * jx) / I[2]; for (let i = 0; i < 3; i++) { const r = i * 3; v[i] += (R[r] * jx + R[r + 1] * jy + R[r + 2] * jz) * M; w[i] += R[r] * e + R[r + 1] * f + R[r + 2] * h; }
      const N = J / DT; scr += N * Math.min(tm, 4); if (bang > this.hit) this.hit = bang; if (qi > 11) continue; const part = az > .55 || az < -.55 ? 2 : y > S.hi[1] * .72 ? 3 : 1; if (this.contacts.length < 24) this.contacts.push([p[0] + R[0] * x + R[1] * y + R[2] * z, p[1] + R[3] * x + R[4] * y + R[5] * z, p[2] + R[6] * x + R[7] * y + R[8] * z, tm, part, N / SUB]);
      this.bumps.push([x, y, z, ax, ay, az, bang, tm, N]); }
    this.scrape = Math.max(this.scrape, Math.min(1.5, scr / 6000 / SUB));
  }
  body(add, near) { // 車身/底盤對地形、岩石、樹
    const P = this.pts, R = this.R, p = this.p, v = this.v, w = this.w, g = this.g, o = this._o, c4 = this._c, s = this.s, lay = Math.abs(R[4]) > .35; let scr = 0, hit = 0;
    const con = (i, rx, ry, rz, d, n0, n1, n2, mu, part) => { const vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, vn = vx * n0 + vy * n1 + vz * n2; if (d > .4) d = .4; const N = 130000 * Math.min(d, .16) * (vn > .8 ? Math.max(0, 1.8 - vn) : 1) - vn * 5200 * Math.min(1, d / .02); if (N <= 0) return; const tx = vx - vn * n0, ty = vy - vn * n1, tz = vz - vn * n2, tm = Math.sqrt(tx * tx + ty * ty + tz * tz); const b = i * 3, B = this.pb; let e0 = B[b] + tx * DT, e1 = B[b + 1] + ty * DT, e2 = B[b + 2] + tz * DT; const en = e0 * n0 + e1 * n1 + e2 * n2; e0 -= en * n0; e1 -= en * n1; e2 -= en * n2; const mm = (this.aid ? mu * .5 : mu) * N, em = Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2) * 90000; if (em > mm) { const f = mm / em; e0 *= f; e1 *= f; e2 *= f; } B[b] = e0; B[b + 1] = e1; B[b + 2] = e2; const k = 90000, cdt = Math.min(900, mm / (tm + .05)); add(n0 * N - k * e0 - cdt * tx, n1 * N - k * e1 - cdt * ty, n2 * N - k * e2 - cdt * tz, rx, ry, rz); scr += N * Math.min(tm, 4); if (-vn > hit) hit = -vn; if (this.contacts.length < 12) this.contacts.push([p[0] + rx, p[1] + ry, p[2] + rz, tm, part, N]); };
    for (let i = 0; i < P.length; i++) { const l = P[i], rx = R[0] * l[0] + R[1] * l[1] + R[2] * l[2], ry = R[3] * l[0] + R[4] * l[1] + R[5] * l[2], rz = R[6] * l[0] + R[7] * l[1] + R[8] * l[2], X = p[0] + rx, Y = p[1] + ry, Z = p[2] + rz; g.h(X, Z, o); let d = (o[0] - Y) * o[2], n0 = o[1], n1 = o[2], n2 = o[3]; for (const c of near) { if (c.tree && lay || c.soft) continue; const dx = c.x - X, dy = c.y - Y, dz = c.z - Z; if ((c.tree ? dx * dx + dz * dz : dx * dx + dy * dy + dz * dz) < c.r * c.r) { const e = g.sdf(c, X, Y, Z, c4); if (e > d) { d = e; n0 = c4[0]; n1 = c4[1]; n2 = c4[2]; } } } if (d > 0) con(i, rx, ry, rz, d, n0, n1, n2, l[3], l[4]); else { const b = i * 3; this.pb[b] = this.pb[b + 1] = this.pb[b + 2] = 0; } }
    // 岩石頂點 vs 底盤平面、差速器
    const f = this.ax[0], y0 = s.gc + (s.bel || 0) - s.cg + .03, base = P.length; if (this.pb.length < (base + 48) * 3) { const n = new Float64Array((base + 48) * 3); n.set(this.pb); this.pb = n; } let ci = 0;
    for (const c of near) { if (c.tree || !c.top) continue; const dx = c.top[0] - p[0], dy = c.top[1] - p[1], dz = c.top[2] - p[2], lx = R[0] * dx + R[3] * dy + R[6] * dz, ly = R[1] * dx + R[4] * dy + R[7] * dz, lz = R[2] * dx + R[5] * dy + R[8] * dz; if (ci >= 48) break; const k = base + ci++; let hitp = false;
      if (Math.abs(lx) < .62 && lz > f + .3 && lz < this.zr - .3 && ly > y0 && ly < y0 + .45) { con(k, dx, dy, dz, ly - y0, R[1], R[4], R[7], .45, 0); hitp = true; }
      if (!hitp) for (let a = 0; a < this.nA; a++) if (s.sus[a] === 's') { const L = this.wheels[a * 2], r = this.wheels[a * 2 + 1], yc = this.hy + (s.prt || 0) + (L.z + r.z) / 2 + (r.z - L.z) / s.T[a] * lx, ez = lz - this.ax[a], rad = !s.tl && Math.abs(lx - (a ? 0 : .18)) < .2 ? .16 : .055, dd = Math.hypot(ly - yc, ez); if (Math.abs(lx) < s.T[a] / 2 - .2 && ly < yc + .1 && ly > yc - rad && dd < rad) { con(k, dx, dy, dz, rad - dd, R[1], R[4], R[7], .45, 0); hitp = true; } }
      if (!hitp) { const b = k * 3; this.pb[b] = this.pb[b + 1] = this.pb[b + 2] = 0; } }
    this.scrape = Math.max(this.scrape, scr / 6000); this.hit = Math.max(this.hit, hit);
  }
  /** 拖車頭：球形接點（三個方向都不能分開）＋左右、上下的角度極限。用衝量算，前後車的重量都會互相傳 */
  link(T) {
    this.rot(); T.rot(); const A = this._lk ||= { K: new Float64Array(9), b: [0, 0, 0], j: [0, 0, 0] }, B = [this, T], L = [this.hook, T.s.tip], r = B.map((V, k) => { const R = V.R, l = L[k]; return [R[0] * l[0] + R[1] * l[1] + R[2] * l[2], R[3] * l[0] + R[4] * l[1] + R[5] * l[2], R[6] * l[0] + R[7] * l[1] + R[8] * l[2]]; }), K = A.K.fill(0), b = A.b, j = A.j;
    const spin = (V, x, y, z) => { const R = V.R, I = V.I, a = (R[0] * x + R[3] * y + R[6] * z) / I[0], c = (R[1] * x + R[4] * y + R[7] * z) / I[1], d = (R[2] * x + R[5] * y + R[8] * z) / I[2]; return [R[0] * a + R[1] * c + R[2] * d, R[3] * a + R[4] * c + R[5] * d, R[6] * a + R[7] * c + R[8] * d]; };
    for (let k = 0; k < 2; k++) { const V = B[k], [x, y, z] = r[k], m = 1 / V.Mt, m2 = 1 / V.M - m; /* 上下方向只推得動懸吊以上的重量 */ for (let e = 0; e < 3; e++) { for (let q = 0; q < 3; q++) K[q * 3 + e] += m2 * V.R[q * 3 + 1] * V.R[e * 3 + 1]; const w = e === 0 ? spin(V, 0, z, -y) : e === 1 ? spin(V, -z, 0, x) : spin(V, y, -x, 0); K[e] += w[1] * z - w[2] * y; K[3 + e] += w[2] * x - w[0] * z; K[6 + e] += w[0] * y - w[1] * x; K[e * 4] += m; } }
    let far = 0; for (let e = 0; e < 3; e++) { const v = (V, q) => V.v[e] + V.w[(e + 1) % 3] * q[(e + 2) % 3] - V.w[(e + 2) % 3] * q[(e + 1) % 3], g = T.p[e] + r[1][e] - this.p[e] - r[0][e]; far = Math.max(far, Math.abs(g)); b[e] = -(v(T, r[1]) - v(this, r[0]) + cl(g * 75, -2, 2)); } if (far > 1.5) { T.follow(this); return; }
    const d = K[0] * (K[4] * K[8] - K[5] * K[7]) - K[1] * (K[3] * K[8] - K[5] * K[6]) + K[2] * (K[3] * K[7] - K[4] * K[6]); j[0] = (b[0] * (K[4] * K[8] - K[5] * K[7]) - K[1] * (b[1] * K[8] - K[5] * b[2]) + K[2] * (b[1] * K[7] - K[4] * b[2])) / d; j[1] = (K[0] * (b[1] * K[8] - K[5] * b[2]) - b[0] * (K[3] * K[8] - K[5] * K[6]) + K[2] * (K[3] * b[2] - b[1] * K[6])) / d; j[2] = (K[0] * (K[4] * b[2] - b[1] * K[7]) - K[1] * (K[3] * b[2] - b[1] * K[6]) + b[0] * (K[3] * K[7] - K[4] * K[6])) / d;
    for (let k = 0; k < 2; k++) { const V = B[k], s = k ? 1 : -1, [x, y, z] = r[k], w = spin(V, (y * j[2] - z * j[1]) * s, (z * j[0] - x * j[2]) * s, (x * j[1] - y * j[0]) * s), m = 1 / V.Mt, jl = (j[0] * V.R[1] + j[1] * V.R[4] + j[2] * V.R[7]) * (1 / V.M - m); for (let e = 0; e < 3; e++) { V.v[e] += (j[e] * m + V.R[e * 3 + 1] * jl) * s; V.w[e] += w[e]; } } T.pullF = Math.hypot(j[0], j[1], j[2]) / DT;
    /* 角度極限：左右 60 度、上下 34 度，再加一點接頭的摩擦 */ const R = this.R, Q = T.R, u = [R[1], R[4], R[7]], q = [Q[2], Q[5], Q[8]], bx = q[0] * R[0] + q[1] * R[3] + q[2] * R[6], by = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], bz = q[0] * R[2] + q[1] * R[5] + q[2] * R[8], yaw = Math.atan2(bx, bz); T.yaw = yaw;
    const turn = (n, f) => { const a = spin(this, n[0], n[1], n[2]), c = spin(T, n[0], n[1], n[2]), k = n[0] * (a[0] + c[0]) + n[1] * (a[1] + c[1]) + n[2] * (a[2] + c[2]), rate = (T.w[0] - this.w[0]) * n[0] + (T.w[1] - this.w[1]) * n[1] + (T.w[2] - this.w[2]) * n[2], J = f(rate) / k; if (!J) return; for (let e = 0; e < 3; e++) { T.w[e] += c[e] * J; this.w[e] -= a[e] * J; } };
    turn(u, w => { const o = Math.abs(yaw) - 1.05, s = yaw < 0 ? -1 : 1; return o > 0 && w * s > -Math.min(o * 8, 1) ? -s * Math.min(o * 8, 1) - w : -w * .0025; });
    const l = Math.hypot(q[1] * u[2] - q[2] * u[1], q[2] * u[0] - q[0] * u[2], q[0] * u[1] - q[1] * u[0]); if (l > .1 && Math.abs(by) > .56) { const s = by < 0 ? -1 : 1, o = Math.abs(by) - .56; turn([(q[1] * u[2] - q[2] * u[1]) / l, (q[2] * u[0] - q[0] * u[2]) / l, (q[0] * u[1] - q[1] * u[0]) / l], w => w * s > -Math.min(o * 8, 1) ? -s * Math.min(o * 8, 1) - w : 0); }
  }
  winchPoint() { const s = this.s; return s.wp || [0, s.gc + .28 - s.cg, this.ax[0] - (s.len - this.wb) * .46]; }
  /** 朋友用絞盤拉我：往他的車頭方向，拉力由他那邊算好傳過來，這裡慢慢跟上 */
  towed(add) { const W = this.tow, s = this.s, l = W.e ? [0, s.gc + .30 - s.cg, this.zr + (s.len - this.wb) * .46] : this.winchPoint(), R = this.R, p = this.p, rx = R[0] * l[0] + R[1] * l[1] + R[2] * l[2], ry = R[3] * l[0] + R[4] * l[1] + R[5] * l[2], rz = R[6] * l[0] + R[7] * l[1] + R[8] * l[2], dx = W.a[0] - p[0] - rx, dy = W.a[1] - p[1] - ry, dz = W.a[2] - p[2] - rz, d = Math.hypot(dx, dy, dz) + 1e-6; W.s += (cl(W.T, 0, 30000) - W.s) * Math.min(1, DT / .15); if (d < 1.2) return; const v = (this.v[0] * dx + this.v[1] * dy + this.v[2] * dz) / d, T = Math.max(0, W.s - Math.max(0, v) * 5200); add(dx / d * T, dy / d * T, dz / d * T, rx, ry, rz); }
  /** 停著時自動煞車要踩多少：被鋼索拉到撐得住坡度才慢慢放；我掛著朋友的車時自己煞住，把他拉過來 */
  holds() { const f = (a, T) => { const p = this.p, dx = a[0] - p[0], dy = a[1] - p[1], dz = a[2] - p[2], d = Math.hypot(dx, dy, dz) + 1e-6, need = Math.max(0, this.Mt * 9.81 * dy / d) + 500; return .55 * cl(1 - (T - need) / 900, 0, 1); }; let b = this.winch ? this.winch.p ? .8 : f(this.winch.a, this.winch.T) : .55; if (this.tow) b = Math.min(b, f(this.tow.a, this.tow.s)); return b; }
  attach(a) { const c = this.toWorld(this.winchPoint()); this.winch = { a, L: Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) + .05, T: 0 }; }
  pull(add, inp) { const W = this.winch, l = this.winchPoint(), R = this.R, p = this.p, rx = R[0] * l[0] + R[1] * l[1] + R[2] * l[2], ry = R[3] * l[0] + R[4] * l[1] + R[5] * l[2], rz = R[6] * l[0] + R[7] * l[1] + R[8] * l[2], dx = W.a[0] - p[0] - rx, dy = W.a[1] - p[1] - ry, dz = W.a[2] - p[2] - rz, d = Math.hypot(dx, dy, dz) + 1e-6, vx = this.v[0] + this.w[1] * rz - this.w[2] * ry, vy = this.v[1] + this.w[2] * rx - this.w[0] * rz, vz = this.v[2] + this.w[0] * ry - this.w[1] * rx, vr = -(vx * dx + vy * dy + vz * dz) / d, e = d - W.L; W.d = d;
    if (inp.winch > 0 && W.T < (W.max || 52000) - 200) W.L = Math.max(1.2, W.L - (.22 - .15 * Math.min(1, W.T / 45000)) * DT * (d > 1.4 ? 1 : 0)); if (inp.winch < 0) W.L += .5 * DT; if (e < -.3 && inp.winch > 0) W.L = d + .02;
    let T = e > 0 ? (W.k || 95000) * e + vr * (W.kc || 4500) : 0; T = cl(T, 0, W.max || 60000); W.T = T; add(dx / d * T, dy / d * T, dz / d * T, rx, ry, rz); }
}
