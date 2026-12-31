/** 下載失敗就再試兩次（隔 0.6 秒、2 秒），網路晃一下不用整個重來。確定沒網路時不等 */
export const again = async (f, n = 2, ms = 600) => { for (;;) try { return await f(); } catch (e) { if (n-- <= 0 || navigator.onLine === false) throw e; await new Promise(r => setTimeout(r, ms)); ms *= 3.4; } };
/** 抓檔案，伺服器回錯誤也算失敗 */
export const got = url => again(async () => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r; });
