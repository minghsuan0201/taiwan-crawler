/* 沙地胎和雪鏈：自己一份，不動 carkit 裡其他胎的花紋。座標同輪子：x 朝外、y、z 是輪面，材質只用輪子本來就有的 */
import * as THREE from 'three';
import { PI, V2 } from './carkit.js';
const at = (x, r, t) => [x, Math.cos(t) * r, Math.sin(t) * r];
/** 沙地胎：圓胖的胎身，一片片往後彎的低槳，中間是平的。R 半徑、tw 胎寬、rr 輪框半徑 */
export function sandTyre(K, R, tw, rr, lite) {
  const h = tw / 2, b = R - .020, S = R - rr, P = [[rr - .006, .80], [rr + .012, .84], [rr + S * .28, .965], [rr + S * .50, 1.0], [rr + S * .70, .965], [b - .030, .86], [b - .011, .64], [b - .003, .36], [b, 0]], pr = [...P, ...P.slice(0, -1).reverse().map(p => [p[0], -p[1]])], g = new THREE.LatheGeometry(pr.map(p => new V2(p[0], p[1] * h)), lite ? 36 : 64); g.rotateZ(-PI / 2); K.add('rubber', g);
  /* 胎面在 u（0 中間、1 肩）那裡的半徑 */ const top = u => { for (let i = P.length - 1; i > 0; i--) { const [r1, x1] = P[i], [r0, x0] = P[i - 1]; if (u <= x0) return r1 + (r0 - r1) * (u - x1) / (x0 - x1); } return P[0][0]; }, n = Math.round(2 * PI * R / .150), m = lite ? 6 : 8;
  for (let i = 0; i < n; i++) { const A = i / n * 2 * PI, rows = []; for (let k = 0; k <= m; k++) { const u = (k / m * 2 - 1) * .93, q = Math.abs(u), a = A - .115 * q ** 1.7, r = top(q), e = .020 * (1 - .35 * q ** 4), w0 = .019 / R, w1 = .008 / R; rows.push([at(u * h, r - .006, a - w0), at(u * h, r + e, a - w1), at(u * h, r + e, a + w1), at(u * h, r - .006, a + w0)]); }
    /* 三個面分開畫，邊才會利 */ for (let j = 0; j < 3; j++) K.grid('rubber', rows.map(r => [r[j], r[j + 1]])); for (const [r, f] of [[rows[0], 1], [rows[m], 0]]) K.grid('rubber', f ? [[r[0], r[3]], [r[1], r[2]]] : [[r[1], r[2]], [r[0], r[3]]]); }
  if (!lite) for (const d of [-1, 1]) { for (const t of [.36, .60]) K.ring('rubber', rr + S * t, .0035, 'x', d * h * (t < .5 ? .980 : .985), 0, 0, { seg: 60, ts: 4 }); for (let i = 0; i < 2; i++) { const g = new THREE.LatheGeometry([[top(.20 + i * .28) - .004, d * h * (.17 + i * .28)], [top(.20 + i * .28) + .005, d * h * (.185 + i * .28)], [top(.20 + i * .28) + .005, d * h * (.215 + i * .28)], [top(.20 + i * .28) - .004, d * h * (.23 + i * .28)]].map(p => new V2(...p)), 72); g.rotateZ(-PI / 2); K.add('rubber', g); } }
}
/** 雪鏈：內外兩圈，胎面是菱形的網。一節一節的鏈子，低畫質和朋友的車改成長一點的方條 */
export function chains(K, R, tw, lite) {
  const h = tw / 2, rs = R - .088, n = lite ? 8 : 10, s = 2 * PI / n, path = [[h + .010, rs], [h * 1.01, R - .036], [h * .86, R + .004], [h * .45, R + .009], [0, R + .009]], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), U = new THREE.Vector3();
  /** 沿著折線排鏈節：一節平的、一節立的 */ const link = (Q, cl) => { const len = []; let L = 0; for (let i = 1; i < Q.length; i++) { a.set(...Q[i - 1]); b.set(...Q[i]); len.push(a.distanceTo(b)); L += len.at(-1); } const c = Math.max(2, Math.round(L / (lite ? .085 : .037))), p = t => { let w = t * L, i = 0; while (i < len.length - 1 && w > len[i]) w -= len[i++]; const f = Math.min(1, w / len[i]); return Q[i].map((v, k) => v + (Q[i + 1][k] - v) * f); };
    for (let i = 0; i < c; i++) { a.set(...p(i / c)); b.set(...p((i + 1) / c)); d.copy(b).sub(a); const l = d.length(), o = p((i + .5) / c); d.normalize(); U.set(o[0] * (cl ? 1 : .25), o[1], o[2]).normalize(); X.crossVectors(d, U).normalize(); Y.crossVectors(X, d); M.makeBasis(X, Y, d); const f = !lite && i & 1, g = lite ? new THREE.BoxGeometry(.013, .011, l * 1.1) : new THREE.BoxGeometry(f ? .0075 : .0200, f ? .0175 : .0075, l * 1.16); g.setIndex([...g.index.array].slice(0, 24)); /* 兩頭插在隔壁那節裡，看不到，不畫 */ g.applyMatrix4(M); K.add('metal', g, { at: o }); } };
  const net = []; for (let i = 0; i < n; i++) for (const e of [-1, 1]) for (const q of [-1, 1]) net.push(path.map(([x, r], k) => at(e * x, r, i * s + q * s / 2 * (1 - [0, .16, .34, .64, 1][k]))));
  if (lite) { for (const Q of net) link(Q); for (const e of [-1, 1]) K.ring('metal', rs, .0075, 'x', e * (h + .010), 0, 0, { seg: 26, ts: 4 }); }
  else { for (const Q of net) link(Q); for (const e of [-1, 1]) { const m = 48, Q = Array.from({ length: m + 1 }, (_, i) => at(e * (h + .012), rs, i / m * 2 * PI)); link(Q, 1); } }
  /* 外側的拉緊扣 */ K.box('metal', .012, .030, .075, h + .022, rs, 0, { r: .003 });
}
