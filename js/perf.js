/* 順不順的量測：畫面角落的每秒格數、一鍵找出拖慢的項目、太慢時自動變輕。game.js 每格呼叫 pre／post／tick，不開就幾乎不花時間 */
import { QUALITY, gname, soft } from './quality.js';
const mid = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; }, f1 = v => v < 10 ? v.toFixed(1) : String(Math.round(v));
/** [代號, 顯示的名稱]。每一項單獨關掉量 1.1 秒，跟全部打開的時候比 */
const TESTS = [['', '全部打開'], ['veg', '關掉植物'], ['shadow', '停掉影子'], ['gul', '關掉山坡溝紋'], ['ring', '停掉車身反射'], ['mir', '關掉後照鏡'], ['car', '不畫自己的車'], ['res', '解析度減半'], ['', '全部打開（再量一次）']];
export class Meter {
  constructor(G) { this.G = G; this.off = ''; this.show = false; this.a = []; this.g = []; this.js = 3; this.q = []; this.T = null; this.eco = 0; this.dt = 0; }
  /** 上方那塊字：放在小地圖右邊、按鈕左邊，不擋到按鈕 */
  on(v) { this.show = v; if (!v) { this.stop(); if (this.el) this.el.hidden = true; } }
  box() { if (this.el) return this.el; const e = this.el = document.createElement('div'); e.id = 'fps'; e.style.cssText = 'position:fixed;top:calc(56px + env(safe-area-inset-top));left:calc(100px + env(safe-area-inset-left));z-index:9;pointer-events:none;background:#0009;color:#fff;padding:5px 10px;border-radius:5px;font:500 12px/1.5 ui-monospace,Consolas,"Noto Sans TC",monospace;white-space:pre-wrap;max-width:min(300px,40vw)'; document.body.append(e); return e; }
  /** 顯示卡花的時間：瀏覽器有提供才量得到（電腦版 Chrome、Edge 有，手機多半沒有） */
  begin() { if (!this.show) return; const gl = this.G.r.getContext(), x = this.x ??= gl.getExtension('EXT_disjoint_timer_query_webgl2') || 0; if (!x || this.q.length > 3) return; const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); this.cur = q; }
  end() { const x = this.x, q = this.cur; if (!q) return; const gl = this.G.r.getContext(); gl.endQuery(x.TIME_ELAPSED_EXT); this.cur = null; this.q.push(q); const bad = gl.getParameter(x.GPU_DISJOINT_EXT); while (this.q.length && gl.getQueryParameter(this.q[0], gl.QUERY_RESULT_AVAILABLE)) { const p = this.q.shift(), t = gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(p); if (!bad && t > 0) { this.g.push(t); if (this.g.length > 60) this.g.shift(); } } }
  /** 只在測試時：單獨關掉一項 */
  set(k) { const G = this.G; this.off = k; G.veg.group.visible = k !== 'veg'; G.cg.root.visible = k !== 'car'; if (G.cg.tl) G.cg.tl.root.visible = k !== 'car'; G.r.shadowMap.autoUpdate = k !== 'shadow'; if (G.W.shared.uGu) G.W.shared.uGu.value = k === 'gul' ? 0 : 1; const r = k === 'res' ? this.T.rk * .5 : this.T.rk; if (Math.abs((G.rk || 1) - r) > .001) G.nk = r; }
  test() { this.on(true); const G = this.G; this.T = { i: -1, t: 0, r: [], rk: G.nk || G.rk || 1, sid: G.sid, L: TESTS.filter(t => t[0] !== 'mir' || G.view === 2) }; this.done = ''; this.next(); }
  next() { const T = this.T; if (T.i >= 0) T.r.push([mid(this.a), this.g.length > 5 ? mid(this.g) : 0]); T.i++; T.t = 0; T.w = true; if (T.i >= T.L.length) { this.done = this.sum(T); this.stop(); return; } this.set(T.L[T.i][0]); }
  stop() { if (!this.T) return; if (this.T.sid === this.G.sid && this.G.cg) this.set(''); this.off = ''; this.T = null; this.G.pt = -3000; }
  /** 結果：有顯示卡時間就比顯示卡時間，沒有就比每格時間 */
  sum(T) { const g = T.r.every(r => r[1]), i = g ? 1 : 0, b = Math.min(T.r[0][i], T.r[T.r.length - 1][i]), L = T.L.map((t, k) => { const v = T.r[k][i], d = v - b; return `${t[1]}　${f1(v)} ms${t[0] ? `（${d > -.35 ? '差不多' : '省 ' + f1(-d)}）` : ''}`; }); return `測完了，${g ? '數字是顯示卡畫一格的時間' : '數字是一格的時間'}\n${L.join('\n')}${!g && b < 17.5 ? '\n每格已經到螢幕上限，關掉哪一項都看不出差別' : ''}`; }
  tick(ms, js) { this.js += (js - this.js) * .05; if (!this.show) return; const G = this.G, T = this.T; if (T && T.sid !== G.sid) { this.off = ''; this.T = null; } this.a.push(ms); if (this.a.length > 120) this.a.shift();
    if (this.T) { T.t += ms; if (T.w && T.t > 500) { T.w = false; T.t = 0; this.a.length = this.g.length = 0; } else if (!T.w && T.t > 1100) this.next(); }
    if ((this.dt += ms) < 500 || !this.a.length) return; this.dt = 0; const e = this.box(), m = this.a.reduce((x, y) => x + y, 0) / this.a.length, s = G.r.domElement; e.hidden = false;
    e.textContent = `${Math.round(1000 / m)} 格/秒　一格 ${f1(m)} ms，最慢 ${f1(Math.max(...this.a))}\n程式 ${f1(this.js)} ms${this.g.length ? `　顯示卡 ${f1(mid(this.g))} ms` : ''}　畫質${QUALITY[G.q]?.name}　${s.width}×${s.height}${this.eco ? '　已省樹' : ''}\n${gname() || '讀不到顯示卡名稱'}${soft() ? '（瀏覽器沒有用到顯示卡）' : ''}${this.T ? `\n測試中 ${T.i + 1}/${T.L.length}：${T.L[T.i][1]}` : this.done ? '\n\n' + this.done : ''}`; }
  reset() { if (this.G.veg.b0) this.G.veg.near_(1); this.eco = this.f0 = 0; }
  /** 太慢就變輕：先降解析度（差多少降多少），再把樹和草收近，還是不行才通知換低一級畫質。改解析度會清空畫布，留到下一格畫之前才做，畫面才不會閃一下 */
  adapt(ms) { const G = this.G; G.ft += (Math.min(ms, 200) - G.ft) * .06; if (!G.opt.adapt || G.state !== 'play' || this.T) return; G.pt = (G.pt || 0) + ms; if (G.pt < 1500) return; const k = G.rk || 1, ft = G.ft, go = v => { G.nk = v; G.pt = 0; };
    if (ft > 23) { if (G.told) return; if (G.rose) G.up2 = true; this.f0 ||= ft; const js = this.js > ft * .6; /* 慢在程式就不用降解析度 */
      if (!js && k > .76) go(Math.max(.75, k * Math.max(.75, Math.min(.92, Math.sqrt(16 / ft))))); else if (!this.eco) { this.eco = 1; G.veg.near_(.7); G.pt = 0; } else if (!js && k > .56) go(Math.max(.55, k * .82)); else if (ft > 30) { if (ft > this.f0 * .93 && k < .9) go(.9); /* 解析度降了也沒變快，表示不是顯示卡的問題，把清楚的畫面還回去 */ G.told = true; G.on('slow'); } else G.pt = 0; }
    else if (ft < 17.4 && k < 1 && !G.up2) { G.nk = Math.min(1, k * 1.1); G.pt = -9000; G.rose = true; } else G.pt = 0; }
}
