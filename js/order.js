/* 選單裡車子的順序：相似的放一起，每組由小到大。只管顯示；vehicles.js 的 CARS 順序不要動，車牌號碼是照那個順序算的 */
export const ORDER = [
  'niva', 'bj40', 'bronco70', 'tj', 'thar', 'gaz69', 'uaz469', 'pajero', // 小型短軸
  'd90', 's3', // Land Rover
  'haflinger', 'uaz452', 'delica', 'pinz', // 廂型車
  'rrover', 'bronco', 'k5', 'ramch', 'defender', 'patriot', 'patrol', // 大型休旅
  'h1', 'h2', // 悍馬
  'wpickup', 'hilux89', 'comanche', 'raptor', 'gladiator', // 皮卡
  'willys', 'crawler', // 攀岩車
];
/** 照 ORDER 排；還沒做的車略過，沒寫進 ORDER 的車放最後，不會不見 */
export const sorted = cars => { const at = c => { const i = ORDER.indexOf(c.id); return i < 0 ? ORDER.length : i; }; return [...cars].sort((a, b) => at(a) - at(b)); };
