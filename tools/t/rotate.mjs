/* 手機轉向和選單的全螢幕鍵（不用瀏覽器）：JSDOM=<jsdom 的路徑> node tools/t/rotate.mjs
   真的跑 index.html＋main.js＋Game。全螢幕不鎖方向；開車中從橫拿轉直拿再轉回來，畫面跟著變、不暫停、沒有錯誤；選單的全螢幕鍵跟遊戲裡那顆同步；不支援全螢幕時兩顆都不顯示 */
import { boot } from './dom.mjs'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
const two = process.argv[2] === 'nofs'; /* 開機一次只能跑一種，第二種另開一個程式 */
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? '好' : '壞', n, v ? '' : x); if (!v) bad++; };
if (!two) { const b = await boot({ W: 750, H: 360, coarse: true, opt: { full: true, steer: 'slide' } }), { $, d, w, game: G, run, until, state, errs } = b, S = b.ui.S;
  const tap = async e => { for (const t of ['pointerdown', 'pointerup']) { const v = new w.MouseEvent(t, { bubbles: true, clientX: 5, clientY: 5 }); Object.defineProperty(v, 'pointerType', { value: 'touch' }); e.dispatchEvent(v); } e.click(); await run(40); };
  const rot = async (W, H) => { for (const [k, v] of [['innerWidth', W], ['innerHeight', H]]) { Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); try { Object.defineProperty(w, k, { value: v, configurable: true }); } catch { } } w.dispatchEvent(new w.Event('resize')); globalThis.dispatchEvent?.(new w.Event('resize')); await run(200); };
  ok('選單看得到全螢幕鍵', !$('m-full').hidden);
  await tap($('stage')); ok('第一下觸控進全螢幕、沒有鎖方向', !!state.el && state.lock === 0, 'lock ' + state.lock);
  ok('　全螢幕時選單的鍵換成「離開」圖示', d.body.classList.contains('full'));
  await run(1600); await tap($('m-full')); ok('按選單的鍵離開全螢幕，還在選單', !state.el && G.state === 'menu');
  await run(1600); await tap($('m-full')); ok('再按進得去', !!state.el && state.lock === 0);
  S.car = 'tj'; await tap($('go')); await until(() => G.state === 'play'); await run(300);
  const cam = () => G.cam || G.camera; const a0 = cam()?.aspect;
  await rot(360, 750); const a1 = cam()?.aspect;
  ok('開車中轉成直拿：鏡頭比例跟著變、沒暫停', G.state === 'play' && a1 && Math.abs(a1 - 360 / 750) < .02, a0 + ' → ' + a1 + ' ' + G.state);
  ok('　還在全螢幕、沒有鎖方向', !!state.el && state.lock === 0);
  await run(500); await rot(750, 360); const a2 = cam()?.aspect;
  ok('再轉回橫拿：比例回來、還在開', G.state === 'play' && a2 && Math.abs(a2 - 750 / 360) < .02, String(a2));
  ok('遊戲裡的全螢幕鍵也看得到', !$('h-full').hidden);
  ok('全程沒有錯誤', !errs.length, errs.slice(0, 3).join(' | '));
}
if (two) { const b = await boot({ W: 390, H: 800, coarse: true, full: false, opt: { full: true } }), { $ } = b;
  ok('瀏覽器不支援全螢幕（像 iPhone）：選單和遊戲裡的鍵都不顯示', $('m-full').hidden && $('h-full').hidden);
}
if (two) process.exit(bad ? 1 : 0);
if (spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'nofs'], { stdio: 'inherit', env: process.env }).status) bad++;
console.log(bad ? `壞 ${bad} 項` : '全部通過'); process.exit(bad ? 1 : 0);
