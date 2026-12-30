/* 畫質預設。px＝像素預算（百萬），小螢幕會用到比 dpr 更高的倍率。env→Env、veg→Veg、post→Post、tex→textures、world→World */
export const QUALITY = {
  low: { name: '低', dpr: 1, px: .85, tex: 512, shadow: 1024, shadowFar: 50, env: { clouds: 5, drops: 2500 }, veg: { trees: 650, near: 28, mid: 85, grass: 0 }, post: false, msaa: 0, k: 1.35, rocks: [260, 42] },
  mid: { name: '中', dpr: 1.25, px: 1.5, tex: 1024, shadow: 1536, shadowFar: 110, env: { clouds: 8, drops: 5000 }, veg: { trees: 1000, near: 42, mid: 125, grass: 24 }, post: true, msaa: 4, k: 1.9, rocks: [520, 75] },
  high: { name: '高', dpr: 1.5, px: 2.6, tex: 1024, shadow: 2048, shadowFar: 160, env: { clouds: 10, drops: 7000 }, veg: { trees: 1300, near: 62, mid: 175, grass: 38 }, post: true, msaa: 4, k: 2.2, rocks: [620, 90] },
};
export const guess = () => { const m = matchMedia('(pointer: coarse)').matches, n = navigator.hardwareConcurrency || 4; return m || n <= 4 ? 'low' : n <= 8 ? 'mid' : 'high'; };
