/* 輪框：輻條、鋼圈、中心蓋、螺帽。原廠和改裝共用這一份。座標：x 朝外，y、z 是輪面；rr 輪框半徑、h 胎寬一半、m 正面材質
   側面和孔的深色用 line、亮件用 chrome，都是輪子本來就有的材質，不會多畫幾批。低畫質和朋友的車自動少切幾段，深色和螺帽併進 iron，少畫兩批 */
import * as THREE from 'three';
const PI = Math.PI, T2 = 2 * PI, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lo = K => K.constructor.q < 1, dk = K => lo(K) ? 'iron' : 'line', nu = K => lo(K) ? 'iron' : 'chrome', mix = (a, b, t) => a + (b - a) * t;
/** 把 [[t,值],…] 變成函數（t 0–1） */
const cv = P => typeof P === 'number' ? () => P : t => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, p] = P[i], [b, q] = P[i + 1], u = cl((t - a) / (b - a)); return p + (q - p) * u; };
const at = (x, r, t, v = 0) => [x, Math.cos(t) * r - Math.sin(t) * v, Math.sin(t) * r + Math.cos(t) * v];
/** 一圈一圈的面：P＝[[半徑, x],…]，由外往內 */
export function rings(K, m, P, n = lo(K) ? 28 : 60) { K.grid(m, P.map(([r, x]) => Array.from({ length: n + 1 }, (_, i) => at(x, r, i / n * T2)))); }
/** 一根輻條：正面有倒角和中稜，兩側有厚度。c 角度偏移、w 半寬、x 高度，都是沿半徑 t（0–1）的函數 */
function leg(K, m, a, r0, r1, o) {
  const L = lo(K), S = o.s || (L ? 3 : 8), b = L ? 0 : o.bev ?? .0032, dep = o.dep ?? .024, side = [[], []], F = [], B = [[], []], c = typeof o.c === 'function' ? t => o.c(r0 + (r1 - r0) * t) : cv(o.c || 0), w = cv(o.w), X = o.x, tilt = o.tilt || 0, cr = o.crown || 0;
  for (let i = 0; i <= S; i++) { const t = i / S, r = r0 + (r1 - r0) * t, q = w(t), p = (v, d) => at(X(r) + d + v * tilt, r, a + c(t) + v / r); side[0].push([p(-q, -dep), p(-q, -b)]); side[1].push([p(q, -b), p(q, -dep)]); if (b) { B[0].push([p(-q, -b), p(-q + b, 0)]); B[1].push([p(q - b, 0), p(q, -b)]); } F.push(cr ? [p(-q + b, 0), p(0, cr), p(q - b, 0)] : [p(-q + b, 0), p(q - b, 0)]); }
  for (const g of side) K.grid(o.side || dk(K), g); if (b) for (const g of B) K.grid(m, g); if (cr) { K.grid(m, F.map(r => [r[0], r[1]])); K.grid(m, F.map(r => [r[1], r[2]])); } else K.grid(m, F);
  if (o.pocket && !L) { const [u0, u1, k] = o.pocket, P = [], W = []; for (let i = 0; i <= 6; i++) { const t = u0 + (u1 - u0) * i / 6, r = r0 + (r1 - r0) * t, q = w(.5) * k * [.58, .93, 1][Math.min(i, 6 - i, 2)], p = (v, d) => at(X(r) + d + v * tilt + cr * (1 - Math.abs(v) / w(t)), r, a + c(t) + v / r); P.push([p(-q, .0007), p(0, .0007), p(q, .0007)]); } K.grid(dk(K), P); }
}
/** 輪框中心：安裝面、凹進去的螺帽孔、中心蓋 */
function hub(K, m, x, o) {
  const L = lo(K), R = o.r, n = o.lug || 5, q = o.lr || R * .66, k = o.cap ?? R * .42; K.cyl(dk(K), R * .98, R * .94, .040, 'x', x - .024, 0, 0, { seg: L ? 16 : 32 }); rings(K, m, [[R, x - .006], [R * .95, x], [k, x + .001]], L ? 18 : 40);
  if (!o.nolug) for (let i = 0; i < n; i++) { const t = (i + .5) / n * T2, [, y, z] = at(0, q, t); if (!L) K.cyl(dk(K), .0135, .0135, .004, 'x', x, y, z, { seg: 12 }); K.cyl(o.nut || nu(K), .0096, .0086, .016, 'x', x + .005, y, z, { seg: 6 }); }
  if (o.dome) { const D = [[k, x - .002], [k * .97, x + .010], [k * .82, x + .020], [k * .50, x + .026], [.0004, x + .028]]; rings(K, o.dome, D, L ? 16 : 32); } else { rings(K, m, [[k * 1.04, x], [k * 1.02, x + .010], [k * .88, x + .013]], L ? 14 : 30); K.cyl(dk(K), k * .88, k * .86, .010, 'x', x + .007, 0, 0, { seg: L ? 14 : 28 }); }
}
/** 鑄造鋁圈：n 組輻條，每組一到兩根 */
export function cast(K, rr, h, m, o = {}) {
  const L = lo(K), ri = rr - (o.lip ?? .020), hr = o.hub || .062, x0 = h * (o.off ?? .58), dish = o.dish ?? .008, rise = o.rise ?? .008, X = r => { const t = cl((r - hr) / (ri - hr)); return x0 - dish * Math.sin(t * PI) * .9 + rise * t ** 3; }, r0 = hr * .90, r1 = ri + .003, n = o.n;
  for (let k = 0; k < n; k++) for (const g of o.legs) leg(K, m, k / n * T2 + (g.a || 0) * T2 / n, g.r0 ? mix(r0, r1, g.r0) : r0, g.r1 ? mix(r0, r1, g.r1) : r1, { ...g, x: g.dx ? r => X(r) + g.dx : X });
  const xe = X(ri); rings(K, m, [[rr - .003, Math.max(xe + .010, h * (o.edge ?? .74))], [ri + .004, xe + .007], [ri - .007, xe - .001]]); rings(K, dk(K), [[ri - .007, xe - .001], [ri - .007, xe - .030]]);
  if (o.rivet && !L) for (let i = 0; i < o.rivet; i++) { const [, y, z] = at(0, ri - .001, (i + .5) / o.rivet * T2); K.cyl('chrome', .0040, .0036, .006, 'x', xe + .006, y, z, { seg: 6 }); }
  hub(K, m, X(hr) + .003 + Math.max(...o.legs.map(g => g.crown || 0)), { r: hr, ...o.c });
}
/** 沖壓鋼圈：碟盤一圈真的鏤空的孔，中間凸起，螺帽、輪轂或輪蓋。a–b 是孔的範圍（佔半徑幾成）、wd 孔寬、p 越大孔越方 */
export function disc(K, rr, h, m, o = {}) {
  const L = lo(K), N = o.n || 10, bead = o.crease ?? .022, X = r => { const t = r / rr; return h * (o.off ?? .50) + (t > .86 ? .030 * (t - .86) / .14 : t > .50 ? -bead * Math.sin((t - .50) / .36 * PI) : 0); }, a = rr * (o.a ?? .62), b = rr * (o.b ?? .84), c = (a + b) / 2, H = (b - a) / 2 * .92, wd = o.wd || .60, pw = o.p || 2, S = L ? 4 : 8, M = L ? 24 : 60;
  rings(K, m, [.985, .95, .90, b / rr].filter((v, i) => i === 3 || v > b / rr + .01).map(t => [t * rr, X(t * rr)]), M); const inn = [a / rr, .60, .55, .50, .43, .36].filter((v, i) => !i || v < a / rr - .01); rings(K, m, inn.map(t => [t * rr, X(t * rr)]), M);
  const e = r => { const q = Math.abs((r - c) / H); return q >= 1 ? 0 : PI / N * wd * (1 - q ** pw) ** (1 / pw); }, V = Array.from({ length: S + 1 }, (_, i) => c - H * Math.cos(i / S * PI)), E = [a, ...V, b], sub = L ? 1 : Math.max(1, Math.round(18 / N));
  for (let k = 0; k < N; k++) { const t0 = k / N * T2, t1 = (k + 1) / N * T2; K.grid(m, E.map(r => { const A = t0 + e(r), B = t1 - e(r); return Array.from({ length: sub + 2 }, (_, j) => at(X(r), r, A + (B - A) * j / (sub + 1))); })); const O = [...V.map(r => [r, t0 + e(r)]), ...V.slice(0, -1).reverse().map(r => [r, t0 - e(r)])]; K.grid(m, O.map(([r, t]) => [at(X(r), r, t), at(X(r) - .012, r * .998 + c * .002, t)])); }
  const x = X(rr * .4), R = rr * (o.boss || .37); K.cyl(m, R, R * .95, .022, 'x', x + .006, 0, 0, { seg: L ? 18 : 36 });
  if (o.cap) { /* 老車的鍍鉻輪蓋：扣在鋼圈中間的淺碗 */ const k = o.cap; rings(K, 'chrome', [[k, x - .006], [k * .985, x + .012], [k * .93, x + .024], [k * .80, x + .032], [k * .62, x + .035], [k * .56, x + .041], [k * .30, x + .049], [.0004, x + .051]], L ? 24 : 44); if (k > rr * .36) { if (!L) valve(); return; } }
  const nl = o.lug || 5, lr = o.lr || rr * .288, y0 = o.cap ? 0 : 1; if (y0) { K.cyl(o.axle || dk(K), rr * .215, rr * .195, .050, 'x', x + .036, 0, 0, { seg: L ? 14 : 28 }); K.cyl(o.axle || dk(K), rr * .13, rr * .12, .018, 'x', x + .066, 0, 0, { seg: L ? 12 : 22 }); if (!L) { K.ring(m, rr * .165, .0035, 'x', x + .061, 0, 0, { seg: 28, ts: 5 }); for (let i = 0; i < 6; i++) { const [, y, z] = at(0, rr * .165, i / 6 * T2); K.cyl('chrome', .005, .005, .006, 'x', x + .063, y, z, { seg: 6 }); } } }
  for (let i = 0; i < nl; i++) { const [, y, z] = at(0, Math.max(lr, o.cap ? o.cap + .016 : 0), i / nl * T2 + .3); K.cyl(nu(K), .0118, .0108, .022, 'x', x + .026, y, z, { seg: 6 }); if (!L) K.cyl(dk(K), .006, .006, .012, 'x', x + .040, y, z, { seg: 8 }); }
  function valve() { const p = (r, d) => { const q = at(X(rr * .80) + d, r, .95); return q; }; K.rod('line', p(rr * .80, .012), p(rr * .74, .040), .004, { seg: 6 }); } if (!L) valve();
}
/** 五幅雙肋鋁圈：正面車亮、側面黑，中間有蓋和五顆螺帽 */
export function twin(K, rr, h, m) {
  const L = lo(K), ri = rr - .020, X = r => h * .60 - .020 * Math.sin(cl(r / ri) * PI) + .016 * cl(r / ri) ** 3, r0 = .038;
  for (let k = 0; k < 5; k++) { const a = k / 5 * T2, C = Math.cos(a), S = Math.sin(a), f = o => (u, v, d) => [X(Math.hypot(u, v)) + o + d, u * C - v * S, u * S + v * C];
    const O = i => [[r0, -.022 + i * .3], [.080, -.034 + i], [.125, -.031 + i], [ri * .80, -.044 + i], [ri - i, -.066 + i], [ri + .002 - i, 0], [ri - i, .066 - i], [ri * .80, .044 - i], [.125, .031 - i], [.080, .034 - i], [r0, .022 - i * .3]], H = i => [[.112 - i, -.006 - i * .5], [ri * .80, -.020 - i], [ri * .925 + i, -.031 - i], [ri * .925 + i, .031 + i], [ri * .80, .020 + i], [.112 - i, .006 + i * .5]];
    K.plate(dk(K), O(0), [H(0)], .026, f(-.030), { bevel: L ? 0 : .002 }); K.plate(m, O(.0028), [H(.0022)], 0, f(-.0005)); }
  const xe = X(ri); rings(K, m, [[rr - .003, xe + .010], [ri + .004, xe + .006], [ri - .006, xe - .002]]); rings(K, dk(K), [[ri - .006, xe - .002], [ri - .006, xe - .030]]);
  const x = X(.05); K.cyl(dk(K), .078, .074, .030, 'x', x - .022, 0, 0, { seg: L ? 16 : 32 }); K.cyl(dk(K), .036, .033, .022, 'x', x + .004, 0, 0, { seg: L ? 14 : 28 }); K.ring(m, .0345, .0022, 'x', x + .014, 0, 0, { seg: L ? 14 : 28, ts: 6 });
  for (let i = 0; i < 5; i++) { const [, y, z] = at(0, .057, (i + .5) / 5 * T2); K.cyl(dk(K), .0125, .0125, .004, 'x', x - .006, y, z, { seg: 12 }); K.cyl(m, .0088, .0080, .016, 'x', x, y, z, { seg: 6 }); }
}
/* ---- 款式 ---- */
const V = (d0, d1, w0, w1) => [-1, 1].map(s => ({ c: [[0, s * d0], [.30, s * (d0 * .55 + d1 * .45)], [1, s * d1]], w: [[0, w0], [1, w1]], crown: .002, dep: .026 }));
export const STYLE = {
  /* 改裝用 */
  split: (K, rr, h, m) => cast(K, rr, h, m, { n: 5, hub: .066, legs: [...V(.10, .30, .017, .0145), { w: [[0, .036], [.6, .031], [1, .020]], r1: .36, crown: .004, dx: -.0015, dep: .026 }] }),
  six: (K, rr, h, m) => cast(K, rr, h, m, { n: 6, hub: .070, legs: [{ w: [[0, .028], [.5, .025], [1, .038]], crown: .003, pocket: [.22, .90, .52], dep: .030 }], c: { lug: 6 } }),
  ten: (K, rr, h, m) => cast(K, rr, h, m, { n: 10, hub: .068, dish: .008, legs: [{ w: [[0, .0125], [.4, .0095], [1, .0125]], crown: .004, dep: .024 }] }),
  steel: (K, rr, h, m) => disc(K, rr, h, m, { n: 8, a: .60, b: .86, wd: .52, crease: .016 }),
  mesh: (K, rr, h, m) => cast(K, rr, h, m, { n: 12, hub: .070, lip: .026, rivet: 24, legs: [1, -1].map(s => ({ c: r => s * (Math.acos(.050 / Math.max(r, .0505)) - .62), w: [[0, .0070], [1, .0068]], crown: .002, dx: s > 0 ? 0 : -.0035, dep: .018 })), c: { cap: .034 } }),
  deep: (K, rr, h, m) => { cast(K, rr, h, m, { n: 5, off: .10, hub: .070, lip: .034, edge: .16, rivet: 20, dish: .010, legs: [{ w: [[0, .036], [.5, .030], [1, .040]], crown: .004, pocket: [.25, .88, .50], dep: .032 }] }); rings(K, 'chrome', [[rr - .010, h * .80], [rr - .020, h * .70], [rr - .026, h * .34], [rr - .032, h * .20]]); },
  turbo: (K, rr, h, m) => { cast(K, rr, h, m, { n: 16, hub: .078, off: .66, dish: .008, rise: .006, legs: [{ c: [[0, 0], [1, .46]], w: [[0, .0085], [1, .0235]], tilt: .28, dep: .016, bev: .002, s: lo(K) ? 4 : 9 }], c: { cap: .040, nolug: 1, dome: m } }); },
  /* 原廠 */
  h2: (K, rr, h, m) => cast(K, rr, h, m, { n: 7, hub: .094, lip: .024, legs: V(.100, .092, .0085, .0105), c: { nolug: 1, cap: .078, dome: m } }),
  beadlock: (K, rr, h, m) => cast(K, rr, h, m, { n: 8, hub: .072, legs: [{ w: [[0, .022], [.5, .019], [1, .031]], crown: .003, pocket: [.24, .88, .50], dep: .032 }], c: { lug: 6 } }),
  dakar: (K, rr, h, m) => cast(K, rr, h, m, { n: 6, hub: .078, lip: .022, legs: V(.13, .40, .0145, .0135), c: { lug: 6, cap: .040, dome: m } }),
  canyon: (K, rr, h, m) => cast(K, rr, h, m, { n: 5, hub: .068, legs: [{ w: [[0, .038], [.45, .036], [1, .052]], crown: .007, dep: .034 }], c: { cap: .032 } }),
  wagon: (K, rr, h, m) => disc(K, rr, h, m, { n: 8, a: .52, b: .86, wd: .66, p: 4, crease: .010, cap: .055, boss: .42 }),
  dog: (K, rr, h, m, W) => disc(K, rr, h, m, { n: W.n || 10, a: .74, b: .89, wd: W.wd || .42, crease: .018, cap: W.cap, lug: W.lug, boss: .40 }),
  army: (K, rr, h, m, W) => disc(K, rr, h, m, { n: W.n || 10, a: W.a || .66, b: W.b || .84, wd: W.wd || .52, lug: W.lug, crease: .020 })
};
/** 照車子或改裝選的款式畫；沒寫款式的（現成車身還沒載到時）用圓孔鐵圈或同樣根數的爪圈 */
export const rim = (K, rr, h, m, W) => (STYLE[W.style] || (W.style === 'round' ? STYLE.army : (K, rr, h, m) => cast(K, rr, h, m, { n: W.n || 6, legs: [{ w: [[0, .19 / (W.n || 6)], [1, .23 / (W.n || 6)]], crown: .003, pocket: [.25, .88, .5], dep: .030 }] })))(K, rr, h, m, W);
