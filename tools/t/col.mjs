/* 車色：自己沒挑過車色時，朋友看到的顏色跟自己看到的一樣（不用瀏覽器）。比對 js/net.js 的 cleanCar 跟 js/main.js 的 myCar 算出的顏色 */
import './node3.mjs'; await import('../../js/core.js'); import fs from 'fs';
const { CarModel, PALETTE } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js');
const src = s => fs.readFileSync(new URL('../../js/' + s, import.meta.url), 'utf8'), clean = new Function('CARS', 'STOCK', 'MODS', 'PALETTE', src('net.js').match(/function cleanCar[^\n]*\}; \}/)[0] + ';return cleanCar')(CARS, {}, [], PALETTE);
const mine = src('main.js').match(/myCar = \(\) => \(\{[^\n]*?\}\);/)[0], sent = new Function('S', 'PALETTE', 'mod', 'return (' + mine.replace('myCar = ', '').replace(/;$/, '') + ')()');
const hex = (id, color) => new CarModel(build(CARS.find(c => c.id === id), 0, 0), { color }).M.paint.color.getHexString();
let bad = 0; for (const { id } of CARS) for (const pick of [undefined, 0x123456]) { const S = { car: id, col: pick === undefined ? {} : { [id]: pick }, rc: 0 }, me = hex(id, S.col[id]), fr = hex(id, clean(JSON.parse(JSON.stringify(sent(S, PALETTE, () => ({}))))).color), old = pick === undefined ? hex(id, clean({ id, color: PALETTE[id] }).color) : me; if (me !== fr || old !== me) { bad++; console.log(id, pick ? '挑過' : '沒挑', '自己', me, '朋友', fr, '舊版送來', old); } }
console.log(bad ? '不一樣 ' + bad : '車色都一樣 ' + CARS.length); process.exit(bad ? 1 : 0);
