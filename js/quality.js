/* 畫質預設。px＝像素預算（百萬），小螢幕會用到比 dpr 更高的倍率。env→Env、veg→Veg、post→Post、tex→textures、world→World。ss：1＝縫隙陰影＋透明水面；ring：車身映出周圍景色 */
export const QUALITY = {
  low: { name: '低', dpr: 1, px: .85, tex: 512, shadow: 1024, shadowFar: 50, env: { clouds: 5, drops: 2500 }, veg: { trees: 650, near: 28, mid: 85, grass: 0, under: 15 }, post: false, msaa: 0, k: 1.35, rocks: [260, 42] },
  mid: { name: '中', dpr: 1.25, px: 1.5, tex: 1024, shadow: 1536, shadowFar: 110, ring: 4, env: { clouds: 8, drops: 5000 }, veg: { trees: 1000, near: 42, mid: 125, grass: 24, under: 24, blades: 10 }, post: true, msaa: 4, k: 1.9, rocks: [520, 75] },
  high: { name: '高', dpr: 1.5, px: 2.4, tex: 1024, shadow: 2048, shadowFar: 160, ss: 1, ring: 6, env: { clouds: 10, drops: 7000 }, veg: { trees: 1300, near: 62, mid: 175, grass: 38, under: 34, blades: 14 }, post: true, msaa: 4, k: 2.2, rocks: [620, 90] },
  ultra: { name: '極致', dpr: 1.5, px: 3.4, tex: 1024, shadow: 4096, shadowFar: 220, ss: 1, ring: 8, env: { clouds: 14, drops: 9000 }, veg: { trees: 1700, near: 85, mid: 240, grass: 56, under: 48, blades: 14 }, post: true, msaa: 4, k: 2.7, rocks: [760, 125] },
};
/* 手機的顯示記憶體頻寬小，四倍抗鋸齒太吃力 */
if (globalThis.matchMedia?.('(pointer: coarse)').matches) for (const k in QUALITY) QUALITY[k].msaa = Math.min(2, QUALITY[k].msaa);
let G = null;
/** 瀏覽器實際使用的顯示卡名稱 */
export const gpu = () => { if (G != null) return G; try { const g = document.createElement('canvas').getContext('webgl', { powerPreference: 'high-performance' }), e = g.getExtension('WEBGL_debug_renderer_info'); G = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { G = ''; } return G; };
/** 瀏覽器沒有用到顯示卡，改由處理器硬畫（圖形加速被關掉、驅動程式壞掉時會這樣）。這時調低畫質也救不了多少 */
export const soft = (s = gpu()) => !s || /SwiftShader|Basic Render|llvmpipe|softpipe|Software|GDI Generic|\bWARP\b/i.test(s);
/** 3＝獨立顯卡（RTX、RX 6000 以上、M 系列 Pro/Max）、2＝一般獨顯、1＝內建顯示、0＝不明 */
export const tier = (s = gpu()) => /RTX|RX (6|7|9)\d{3}|Arc\(?.{0,5}[AB]\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(s) ? 3 : /GTX|GeForce|Quadro|RX \d{3}|Radeon Pro|Apple M\d/i.test(s) ? 2 : /Intel|UHD|Iris|Radeon.{0,8}Graphics|Vega/i.test(s) ? 1 : 0;
/** 給人看的顯示卡名稱：從 ANGLE 的長字串裡取出型號 */
export const gname = (s = gpu()) => (s.match(/ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?(.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| vs_.*|, .*)?\)$/i)?.[1] || s).replace(/\((R|TM)\)/g, '').replace(/\s+/g, ' ').trim();
/** 手機、平板：近幾年的中高階晶片用「中」，其他用「低」。蘋果不透露型號，改看系統版本（iOS 17 以上只剩 A12 之後的機種） */
export const phone = (s = gpu(), ua = navigator.userAgent) => { if (/Apple/i.test(s)) { const v = +(ua.match(/OS (\d+)[_\d]* like Mac/)?.[1] || (/Macintosh/.test(ua) ? 17 : 0)); return v >= 17 ? 'mid' : 'low'; } const a = +(s.match(/Adreno.{0,6}?(\d{3})/i)?.[1] || 0); if (a) return a >= 730 || (a >= 660 && a < 700) ? 'mid' : 'low'; return /Immortalis|Xclipse|Mali-G(7[6-9]|71\d|72\d)/i.test(s) ? 'mid' : 'low'; };
export const guess = () => { if (soft()) return 'low'; if (matchMedia('(pointer: coarse)').matches) return phone(); const t = tier(), n = navigator.hardwareConcurrency || 4; /* 筆電版與入門獨顯跑不動極致；老一點的內建顯示跑不動中 */ const s = gpu(); return t === 3 ? /Laptop|RTX [2-5]050|Arc\(?.{0,5}A3/i.test(s) ? 'high' : 'ultra' : t === 2 ? 'high' : n <= 4 ? 'low' : t === 1 ? /Xe|Iris.{0,6}Plus|Radeon.{0,8}[678]\d0M|Radeon.{0,8}8\d\dM/i.test(s) ? 'mid' : 'low' : n <= 8 ? 'mid' : 'high'; };
