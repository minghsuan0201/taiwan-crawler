/* RC 1:10 場地（試玩）。data/index.json 會被手機永久存著，新地點寫在那裡老玩家看不到，所以寫在程式裡，開機時接在地點表最後面（編號只能往後加，存檔和連線房間都用編號）。
   欄位跟 index.json 的 spots 一樣，最後多一個 {mag 周圍放大幾倍, site 地形細節用 core.js 的哪一個 SITE, alt 起點海拔} */
const AT = 27, PLACES = [['junjian', '軍艦岩', '臺北北投', 4, 302310, 2779958, '山頂一大片砂岩，節理切成一塊塊。這裡是 1:10 的世界，車子只有 40 公分長。', 0, { mag: 10, site: 'junjian', alt: 178 }]];
export const addRC = spots => { PLACES.forEach((p, i) => { spots[AT + i] ??= p; }); return spots; }, isRC = s => !!s?.[8];
