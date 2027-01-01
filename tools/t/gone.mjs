/* 拿掉的車（不用瀏覽器）：JSDOM=<jsdom 的路徑> node tools/t/gone.mjs
   真的跑 index.html＋main.js＋Game。選單只剩 26 台、沒有拿掉的三台；存檔選過拿掉的車，開起來換成 TJ，改裝、車色、地點照舊；拿掉的車身檔和規格還在，朋友用舊版開這幾台連進來時還是建得出原本的車 */
import { boot } from './dom.mjs'; import { spawnSync } from 'child_process'; import { fileURLToPath } from 'url';
let bad = 0; const ok = (n, v, x = '') => { console.log(v ? '好' : '壞', n, v ? '' : x); if (!v) bad++; };
const GONE = ['thar', 'ramch', 's3'], one = process.argv[2];
if (one === 'spot') { /* 拿掉的地點：存檔是隘寮北溪（3），開起來換成泰崗溪（8），清單和地圖都只剩 21 個 */
  const b = await boot({ sel: { car: 'tj', spot: 3, mod: { tj: { size: 2 } }, kind: -1 } }), { d, ui, errs } = b, S = ui.S; ui.tab('spot'); await b.run(30);
  const list = [...d.querySelectorAll('#p-spot .list button')].map(e => +e.dataset.spot), pins = [...d.querySelectorAll('#pins button')].map(e => +e.dataset.spot), OFF = [3, 4, 5, 6, 16, 17];
  ok('存檔是拿掉的地點：換成泰崗溪，改裝照舊', S.spot === 8 && S.mod?.tj?.size === 2, S.spot);
  ok('　地點清單 21 個、沒有拿掉的', list.length === 21 && !OFF.some(i => list.includes(i)), list.length + ' ' + list);
  ok('　地圖大頭針 21 個', pins.length === 21 && !OFF.some(i => pins.includes(i)), pins.length);
  ok('　沒有錯誤', !errs.length, errs.slice(0, 3).join(' | '));
  process.exit(bad ? 1 : 0);
}
if (one) { /* 每種存檔各開一次程式 */
  const b = await boot({ sel: { car: one, spot: 7, mod: { [one]: { size: 3 }, tj: { size: 2 } }, col: { tj: 3 } } }), { $, d, ui, errs } = b, S = ui.S;
  ui.tab('car'); await b.run(30); const cars = [...d.querySelectorAll('#p-car .cars button')].map(e => e.dataset.car);
  ok(`存檔是 ${one}：換成 TJ`, S.car === 'tj', S.car);
  ok('　地點、改裝、車色都照舊', S.spot === 7 && S.mod?.tj?.size === 2 && S.mod?.[one]?.size === 3 && S.col?.tj === 3, JSON.stringify({ spot: S.spot, mod: S.mod, col: S.col }));
  ok('　選單 26 台、沒有拿掉的車', cars.length === 26 && !GONE.some(g => cars.includes(g)), cars.length + ' ' + cars.filter(c => GONE.includes(c)));
  ok('　TJ 是選起來的那台', d.querySelector('#p-car .cars [aria-pressed=true]')?.dataset.car === 'tj');
  ok('　沒有錯誤', !errs.length, errs.slice(0, 3).join(' | '));
  process.exit(bad ? 1 : 0);
}
await import('./node3.mjs'); await import('../../js/core.js');
const { CARS, PICK, OFF, build } = await import('../../js/vehicles.js'), { CarModel } = await import('../../js/carmodel.js'), { ORDER, sorted } = await import('../../js/order.js');
ok('規格還在、選單 26 台', CARS.length === 29 && PICK.length === 26 && GONE.every(g => OFF.has(g) && CARS.some(c => c.id === g)), CARS.length + '/' + PICK.length);
ok('選單順序照原本排，拿掉的不在裡面', sorted(PICK).map(c => c.id).join() === ORDER.filter(i => !OFF.has(i)).join(), sorted(PICK).map(c => c.id).join());
for (const id of GONE) { let e = ''; try { const s = build(CARS.find(c => c.id === id), undefined, false); new CarModel(s, { color: 0x4f7396, lite: true }); } catch (x) { e = x.message; } ok(`朋友用舊版開 ${id}：還建得出原本的車`, !e, e); }
for (const g of [...GONE, 'nope', 'spot']) if (spawnSync(process.execPath, [fileURLToPath(import.meta.url), g], { stdio: 'inherit', env: process.env }).status) bad++;
console.log(bad ? `壞 ${bad} 項` : '全部通過'); process.exit(bad ? 1 : 0);
