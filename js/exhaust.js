/* 排氣管：每台車的出口照真車放（車身座標：x 右正、y 離地高、z 從前軸往後），畫管子，也給特效知道煙從哪裡冒。
   t：R 後保桿下往後、RD 後保桿下往下（藏起來的）、SB 後輪後面往外、SF 後輪前面往外、H 從引擎蓋冒上來（管架攀岩車的直通管）
   x：1 右邊、-1 左邊、2 兩邊；ds：柴油（重踩油門冒黑煙）
   ok：0＝沒找到資料確認，照同年代同類車常見的做法放 */
export const EXH = {
  bronco: { t: 'R', x: 1, ok: 0 },          // 出口在後軸後面往後（bronco6g 論壇），哪一邊沒確認
  defender: { t: 'RD', x: 2, ok: 0 },       // P400 兩個出口藏在後保桿下面
  patrol: { t: 'R', x: 1, ds: 1, ok: 0 },
  raptor: { t: 'R', x: 1, ds: 1, ok: 0 },   // 2.0 雙渦輪柴油
  d90: { t: 'SB', x: -1, ds: 1, ok: 0 },    // 老 Defender：左後輪後面往外
  gladiator: { t: 'R', x: -1, ok: 0 },
  h1: { t: 'SF', x: 1, ds: 1, ok: 1 },      // 右後輪前面（steelsoldiers 論壇，悍馬軍車原廠）
  delica: { t: 'R', x: 1, ok: 0 },
  tj: { t: 'R', x: -1, ok: 0 },
  pajero: { t: 'R', x: 1, ok: 0 },
  niva: { t: 'R', x: 1, ok: 0 },
  uaz469: { t: 'SB', x: 1, ok: 0 },
  uaz452: { t: 'SF', x: -1, ok: 0 },
  bronco70: { t: 'SB', x: -1, ok: 0 },
  gaz69: { t: 'SB', x: 1, ok: 0 },
  bj40: { t: 'SB', x: -1, ds: 1, ok: 0 },
  wpickup: { t: 'SB', x: -1, ok: 0 },
  h2: { t: 'R', x: 1, ok: 0 },
  k5: { t: 'SF', x: 1, ds: 1, ok: 0 },
  pinz: { t: 'SB', x: 1, ds: 1, ok: 1 },    // 後面擋泥板支架附近往外（real4x4forums 的 710／712，716 沒找到）
  comanche: { t: 'SB', x: -1, ok: 0 },
  crawler: { t: 'H', x: 2, ok: 1 },         // 競技 V8：直通管從引擎蓋冒上來
  willys: { t: 'H', x: 2, ok: 1 },
  rrover: { t: 'R', x: -1, ok: 0 },
  patriot: { t: 'R', x: 1, ok: 0 },
  haflinger: { t: 'RD', x: 1, ok: 0 },      // 引擎在後面，出口在車尾下
};
const N = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
/** 每個出口：管子經過的點（從消音器後面開始）、管口位置、管口朝向 */
export function route(id, D, gc, R, fl) {
  const e = EXH[id] || { t: 'R', x: 1 }, L = D?.L ?? 2.5, Zr = (D?.Zr ?? L + .9) - .05, hw = D?.hw ?? .85, ex = v => Math.min(v, fl - .11), out = [];
  for (const sg of e.x === 2 ? [-1, 1] : [e.x]) {
    const a = [[.26, ex(gc + .2), 1.2], [sg * .30, ex(gc + .24), L - .75]], o = { sg };
    if (e.t === 'H') { const hy = (D?.cab?.yA ?? gc + 1.0), z = D ? (D.Zf + (D.cowl ?? 0)) / 2 : .2; o.path = [[sg * .30, gc + .45, z - .05], [sg * .34, hy - .12, z + .02], [sg * .40, hy + .16, z + .16]]; o.d = N(sg * .3, 1, .55); o.up = 1; }
    else if (e.t === 'SF') { o.path = [a[0], [sg * .30, ex(gc + .22), L - 1.0], [sg * .62, gc + .12, L - .74], [sg * (hw - .05), gc + .115, L - .71]]; o.d = N(sg, -.3, .1); }
    else if (e.t === 'SB') { o.path = [...a, [sg * .36, gc + .40, L - .25], [sg * .50, gc + .40, L + R + .18], [sg * (hw - .06), gc + .30, L + R + .26]]; o.d = N(sg * .8, -.45, .35); }
    else if (e.t === 'RD') { o.path = [...a, [sg * .36, gc + .40, L - .25], [sg * .52, gc + .40, L + .45], [sg * .56, gc + .34, Zr - .32], [sg * .56, gc + .22, Zr - .28]]; o.d = N(0, -1, .2); }
    else { o.path = [...a, [sg * .36, gc + .42, L - .25], [sg * .46, gc + .40, L + .45], [sg * .52, gc + .32, Zr - .03]]; o.d = N(0, -.12, 1); }
    o.p = o.path[o.path.length - 1]; out.push(o); }
  return out;
}
/** 畫：沿路的管子、比較粗的管口、管口裡面是黑的 */
export function pipes(K, list) {
  for (const o of list) { const P = o.path, p = o.p, d = o.d, q = [p[0] - d[0] * .11, p[1] - d[1] * .11, p[2] - d[2] * .11];
    if (o.up) K.tube('steel', [...P.slice(0, -1), q], .034, { bend: .10 }); else K.tube('metal', [[.20, P[0][1] + .04, .5], ...P.slice(0, -1), q], .028, { bend: .12 });
    K.rod(o.up ? 'steel' : 'metal', q, p, o.up ? .045 : .036, { seg: 14 }); K.rod('rubber', [p[0] - d[0] * .04, p[1] - d[1] * .04, p[2] - d[2] * .04], [p[0] + d[0] * .002, p[1] + d[1] * .002, p[2] + d[2] * .002], o.up ? .037 : .029, { seg: 14 }); }
}
