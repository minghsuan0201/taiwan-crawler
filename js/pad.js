/* 手把操作選單：開始畫面、暫停、設定、說明、連線、天氣、成績、地圖、拍照、載入。開車時的手把在 input.js，這裡完全不插手。
   只有接了手把才會開始每格讀取；開車中每格只比對一次狀態就離開。畫面上的框（.pf）和按鍵提示（#padh）只在用手把時出現 */
const $ = i => document.getElementById(i), cl = (v, a, b) => v < a ? a : v > b ? b : v, all = (s, e = document) => [...e.querySelectorAll(s)];
/* 按鍵名稱：照手把廠牌顯示，認不出來用 Xbox 的。位置都一樣：0 下、1 右、2 左、3 上、4 5 上肩鍵、6 7 下肩鍵、8 選單、9 開始、10 11 按下搖桿 */
const NAME = { x: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '檢視鍵', '☰'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS'], sw: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '－', '＋'] };
export const brand = (id = '') => /054c|dualsense|dualshock|playstation/i.test(id) ? 'ps' : /057e|joy-con|pro controller/i.test(id) ? 'sw' : 'x';
/* 鍵盤的功能對到手把哪個鍵：數字是按鍵編號，兩個一組是「按住前面再按後面」 */
const KEY = { KeyW: 7, KeyS: 6, KeyA: '左搖桿', KeyD: '左搖桿', Space: 0, KeyR: 1, KeyF: 2, KeyV: 3, KeyQ: 4, KeyE: 5, KeyG: 5, KeyH: 4, KeyM: 8, Escape: 9, KeyT: '十字↑', Digit1: '十字←', Digit2: '十字→', Digit3: '十字↓', KeyL: '按左搖桿', KeyX: '按右搖桿', Equal: [4, '↑'], Minus: [4, '↓'], Comma: [4, '←'], Period: [4, '→'], KeyB: [4, 0], KeyO: [4, 1], KeyK: [4, 2], KeyJ: [4, 3], KeyN: [4, 8], KeyI: [4, 9], rear: [4, '右搖桿'] };
export const padKey = (l, id) => { const N = NAME[brand(id)]; return [KEY[l] ?? l].flat().map(k => typeof k === 'number' ? N[k] : k).join('＋'); };
const vert = d => d === 'up' || d === 'down';
/** 框要畫在哪：開關和滑桿框整列 */
const box = e => e.closest('.tog') || (e.type === 'range' && e.closest('.sl')) || e;
const isText = e => e.tagName === 'TEXTAREA' || e.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(e.type);
/** 重畫之後用來找回同一個項目 */
export const keyOf = e => e.id ? '#' + e.id : (e.closest('[id]')?.id || '') + '|' + (Object.keys(e.dataset).length ? JSON.stringify({ ...e.dataset }) : e.getAttribute('aria-label') || e.textContent);
/** o：{ inp, G, hud, tab() 目前分頁, spin(x,y) 轉展示車, wake() 有按鍵時（聲音、全螢幕）, unbind() 正在等鍵盤按鍵就取消並回傳 true, label() 換成／換掉手把時重寫提示 } */
export function padNav(o) {
  const { inp, G, hud } = o; let raf = 0, last = 0, on = false, drove = true, prev = [], cur = null, key = '', sc = null, mem = {}, lockT = 0, dir = '', dirT = 0, dirN = 0, ptr = 0, tip = null, msg = '', msgT = 0, odd = {}, tipK = '', mx = null, my = 0, id = 'x';
  /* ---- 現在在哪一層 ---- */
  const scope = () => { const d = all('dialog[open]').at(-1); if (d) return d; for (const i of ['load', 'volp', 'map', 'photo', 'menu']) { const e = $(i); if (e && !e.hidden) return e; } return null; };
  /** 畫面上有展示車的兩頁 */ const show3 = () => o.tab() === 'car' || o.tab() === 'mod';
  const zone = e => sc?.id !== 'menu' ? 'all' : e.closest('nav') ? 'nav' : e.closest('.body') ? 'body' : e.closest('footer') ? 'foot' : 'stage';
  const scr = e => sc?.id === 'menu' ? e.closest('.body') : sc?.tagName === 'DIALOG' || sc?.id === 'volp' ? sc : null;
  const cands = () => all('button,input,select,textarea', sc).filter(e => !e.disabled && e.type !== 'color' && !e.closest('#pins,[hidden]') && box(e).getClientRects().length);
  /** 位置。黏在上緣的那幾排（改裝分頁、設定的返回鍵）換算回原本該在的地方，上下移動的順序才對 */
  const R = e => { const r = box(e).getBoundingClientRect(), t = e.closest('.mtab'), h = e.closest('.pg>header'), w = e.closest('.who'); let y = 0; if (w) { const b = w.closest('.body'); y = b.getBoundingClientRect().top - b.scrollTop - w.getBoundingClientRect().top; } else if (t) y = Math.min(0, t.previousElementSibling.getBoundingClientRect().bottom + 16 - t.getBoundingClientRect().top); else if (h) y = -sc.scrollTop; return { left: r.left, right: r.right, top: r.top + y, bottom: r.bottom + y, w: r.width, h: r.height }; };
  /** 捲動區裡真的看得到的範圍：扣掉黏在上緣的那排和下緣的按鍵提示 */
  const view = (s, e) => { const r = s.getBoundingClientRect(), h = s.querySelector(':scope>header'), t = s.querySelector('.mtab'), w = s.querySelector('.who'); let a = r.top, b = r.bottom; if (w && e && !w.contains(e)) a = Math.max(a, w.getBoundingClientRect().bottom); if (h && s.classList.contains('pg')) a += h.offsetHeight; if (t && e && !t.contains(e) && t.compareDocumentPosition(e) & 4) a += t.offsetHeight; if (tip && tip.parentNode === s && !tip.hidden) b -= tip.offsetHeight; return { top: a, bottom: b }; };
  const seen = (r, V) => r.bottom > V.top + 6 && r.top < V.bottom - 6;
  const find = k => cands().find(e => keyOf(e) === k);
  /** 每一層一開始停在哪 */
  const first = () => { const i = sc?.id; if (!sc || i === 'load' || i === 'map') return null; const q = s => sc.querySelector(s), L = cands(); if (i === 'menu') return (o.tab() === 'car' ? q('.cars [aria-pressed=true]') : o.tab() === 'mod' ? q('.mtab [aria-selected=true]') : o.tab() === 'sky' ? q('#p-sky [aria-pressed=true]') : null) || q('nav [aria-selected=true]'); if (i === 'photo') return $('ph-f'); if (i === 'd-help') return q('[data-close]'); if (i === 'd-net') return $('n-host') || $('n-share') || L[0]; if (i === 'd-mod') return q('.mtab [aria-selected=true]') || L[0]; if (i === 'd-wx' || i === 'd-car') return q('[aria-pressed=true]') || L[0]; return L.find(e => !('close' in e.dataset) && !('vx' in e.dataset) && !isText(e)) || L[0] || null; };
  /* ---- 選取框 ---- */
  function ring() { for (const e of all('.pf')) if (!on || !cur || e !== box(cur)) e.classList.remove('pf'); if (on && cur) box(cur).classList.add('pf'); }
  function ensure(e) {
    const s = scr(e), h = e.closest('.cars,.pre'); if (h && h.scrollWidth > h.clientWidth + 2) { const a = e.getBoundingClientRect(), b = h.getBoundingClientRect(); h.scrollLeft += (a.left + a.right - b.left - b.right) / 2; }
    if (!s) return; const V = view(s, e), r = R(e), m = 14; if (r.top < V.top + m) s.scrollTop -= V.top + m - r.top; else if (r.bottom > V.bottom - m) s.scrollTop += Math.min(r.bottom - V.bottom + m, r.top - V.top - m);
  }
  function focus(e) { cur = e || null; if (cur) { key = keyOf(cur); if (zone(cur) === 'body') mem.body = key; if (on) ensure(cur); } ring(); hint(); }
  function show(v) { if (on === v) return; on = v; document.documentElement.classList.toggle('pad', v); if (v) { inp.kind = 'pad'; sync(performance.now()); if (cur) ensure(cur); } else if (G.state !== 'play' && inp.kind === 'pad') inp.kind = 'key'; ring(); hint(); o.label(); }
  /** 換了一層、或內容重畫過，把選取框接回去 */
  function sync(t) {
    const s = scope(); if (s !== sc) { if (sc && cur && (sc.id === 'menu' || sc.id === 'd-pause')) mem[sc.id] = key; const back = s && mem[s.id]; sc = s; msg = ''; dir = 'x'; if (s && (s.id === 'd-done' || s.id === 'load')) lockT = t + 600; cur = null; tipK = ''; if (s) { focus(back && find(back) || first()); delete mem[s.id]; } else { ring(); hint(); } return; }
    if (s && cur && (!cur.isConnected || cur.closest('[hidden]'))) focus(find(key) || first()); else if (s && !cur) { const f = first(); if (f) focus(f); }
  }
  /* ---- 移動 ---- */
  function best(L, r, d, far) {
    let c = null, m = 1e9; const v = vert(d), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, Q = []; for (const e of L) { if (e === cur) continue; const q = R(e), g = d === 'down' ? q.top - r.bottom : d === 'up' ? r.top - q.bottom : d === 'right' ? q.left - r.right : r.left - q.right; if (g < -6) continue; const ov = v ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom), c0 = v ? Math.abs((q.left + q.right) / 2 - cx) : Math.abs((q.top + q.bottom) / 2 - cy); if (!v && !far && (q.bottom <= r.top + 4 || q.top >= r.bottom - 4)) continue; Q.push([e, Math.max(0, g), ov, c0, q.h]); }
    /* 上下：先找最近的一排，再從那排挑最靠近的；左右：同一排最近的 */ if (v && !far) { let g0 = 1e9, h = 0; for (const q of Q) if (q[1] < g0) { g0 = q[1]; h = q[4]; } for (const q of Q) if (q[1] <= g0 + h * .6) { const k = q[2] * 4 + q[3]; if (k < m) { m = k; c = q[0]; } } } else for (const q of Q) { const k = q[1] + q[2] * 2 + q[3] * .05; if (k < m) { m = k; c = q[0]; } } return c;
  }
  const roll = (s, d, k = .5) => { const y = s.scrollTop; s.scrollTop += (d === 'down' ? 1 : -1) * s.clientHeight * k; return Math.abs(s.scrollTop - y) > 1; };
  function move(d) {
    if (!cur) return focus(first()); if (!vert(d) && cur.type === 'range') return slide(cur, d === 'right' ? 1 : -1); if (!vert(d) && cur.tagName === 'SELECT') { const i = cl(cur.selectedIndex + (d === 'right' ? 1 : -1), 0, cur.options.length - 1); if (i !== cur.selectedIndex) { cur.selectedIndex = i; send(cur); } return; }
    if (isText(cur)) cur.blur(); const z = zone(cur), L = cands(), same = L.filter(e => zone(e) === z), s = scr(cur), r = R(cur), V = s && view(s, cur);
    if (V && vert(d) && !seen(r, V)) { /* 用右搖桿捲走了：從看得到的裡面接著選 */ const q = same.filter(e => !e.closest('.mtab,.who,.pg>header') && seen(R(e), V)); if (q.length) return focus(d === 'down' ? q[0] : q.at(-1)); if (roll(s, d)) return hint(); }
    let c = best(same, r, d); if (V && vert(d)) { const q = c && R(c); if ((!c || (d === 'down' ? q.top - V.bottom : V.top - q.bottom) > (V.bottom - V.top) * .4) && roll(s, d)) return hint(); /* 中間是長長的文字，一次捲半頁，才讀得到 */ }
    if (!c && sc.id === 'menu') { const B = $('p-' + o.tab()), W = view(B, null), X = L.filter(e => zone(e) !== z && (zone(e) !== 'body' || seen(R(e), W))); if (vert(d)) { c = best(X, r, d, 1); if (z === 'nav' && d === 'down' && (!c || zone(c) !== 'body')) { if (roll(B, d)) return; } } else if (z !== 'foot') c = best(X.filter(e => zone(e) !== 'foot'), r, d, 1); if (c && z !== 'nav' && (zone(c) === 'body' || z === 'stage' && d === 'right' && zone(c) === 'nav')) c = find(mem.body) || c; }
    if (c) focus(c);
  }
  const send = e => { for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); };
  function slide(e, k) { const st = +e.step || 1, v = +e.value, n = cl(v + k * st * (dirN > 26 ? 4 : dirN > 10 ? 2 : 1), +e.min, +e.max); e.value = Math.round(n / st) * st; if (+e.value !== v) send(e); }
  /* ---- 按鍵 ---- */
  function press(e) {
    if (!e) return; const s = scr(e), V = s && view(s, e); if (V && !e.closest('.mtab,.who,.pg>header') && !seen(R(e), V)) return ensure(e); if (isText(e)) { e.focus(); return say('這格要用鍵盤打字'); } if (e.type === 'range') return;
    const y = s?.scrollTop, was = sc, k = key, T = e.dataset.tab; e.click(); if (scope() !== was) return; if (T) return focus(first()); if (e.dataset.key) say(`按鍵盤上要用的鍵，${NAME[id][1]} 取消`); const n = e.isConnected ? e : find(k); if (n && s && !n.dataset.mt) s.scrollTop = y; focus(n || first());
  }
  function back() { const i = sc.id; if (i === 'd-done') return void (performance.now() > lockT && $('dn-free').click()); if (i === 'd-pause') return void $('pz').querySelector('button')?.click(); if (i === 'photo') return $('ph-x').click(); if (i === 'menu') { if (o.tab() === 'mod') { sc.querySelector('#p-mod .who button').click(); return focus(first()); } focus(sc.querySelector('nav [aria-selected=true]')); $('p-' + o.tab()).scrollTop = 0; return; } if (o.unbind()) { msg = ''; return focus(find(key) || first()); } sc.querySelector('[data-close],[data-vx]')?.click(); }
  /** 肩鍵：換分頁 */
  function turn(d) { const T = all('nav [data-tab]', sc), i = T.findIndex(b => b.dataset.tab === o.tab()); T[(i + d + T.length) % T.length].click(); $('p-' + o.tab()).scrollTop = 0; focus(first()); }
  /** 下肩鍵：上一台／下一台車、上一個／下一個地點、早一點／晚一點 */
  function step(d) { const t = o.tab(); if (t === 'sky') { const h = $('w-h'); h.value = cl(+h.value + d * .5, +h.min, +h.max); return send(h); } if (t === 'mod' || sc.id === 'd-mod') { const T = all('.mtab button', sc), i = T.findIndex(b => b.getAttribute('aria-selected') === 'true'); T[(i + d + T.length) % T.length].click(); return focus(first()); } const L = all(t === 'car' ? '#p-car .cars button' : '#p-spot .list button'), i = L.findIndex(b => b.getAttribute('aria-pressed') === 'true'); if (!L.length) return; L[i < 0 ? 0 : (i + d + L.length) % L.length].click(); if (t === 'spot') $('p-spot').scrollTop = 0; focus(first()); }
  function hit(i, t) {
    const n = sc?.id; if (!sc) return; if (n === 'load') { if (t > lockT && (i === 1 || i === 0 && $('l-x').textContent === '回選單')) $('l-x').click(); return; }
    if (n === 'map') { if (i === 1 || i === 8) $('m-x').click(); else if (i === 0 && hud.tele) { const p = hud.pick, m = hud.mv; if (p && Math.hypot(p[0] - m.x, p[1] - m.z) * m.s < 4) { if (!$('m-go').disabled) $('m-go').click(); } else hud.choose(m.x, m.z); hint(); } else if (i === 3) { const B = all('#m-mates button'); if (B.length) B[mem.mate = ((mem.mate ?? -1) + 1) % B.length].click(); } return; }
    if (i === 0) { if (t > lockT) press(cur); } else if (i === 1) back(); else if (i === 9) { if (n === 'menu') { if (!$('go').disabled) $('go').click(); } else if (n === 'd-pause') back(); } else if (n === 'd-mod' && i > 3 && i < 8 && !G.timed) { if (i < 6) $('mv').click(); else step(i === 6 ? -1 : 1); } else if (n === 'menu') { if (i === 4 || i === 5) turn(i === 4 ? -1 : 1); else if (i === 6 || i === 7) step(i === 6 ? -1 : 1); }
  }
  /* ---- 按鍵提示 ---- */
  function say(t) { msg = t; msgT = performance.now() + 5000; hint(); }
  function hint() {
    if (!tip) { if (!on && !msg) return; tip = document.createElement('p'); tip.id = 'padh'; tip.setAttribute('role', 'status'); } const n = sc?.id, N = NAME[id]; let L = []; if (on && sc) {
      const lr = cur?.type === 'range' ? [['← →', '調整']] : []; if (n === 'menu') L = [[N[4], N[5], '換分頁'], [N[6], N[7], { car: '換車', mod: '換分類', spot: '換地點', sky: '換時間' }[o.tab()]], ...(show3() ? [['右搖桿', '轉車子']] : []), ...(lr.length ? lr : [[N[0], '選']]), ...(o.tab() === 'mod' ? [[N[1], '回去換車']] : []), [N[9], '出發']]; else if (n === 'load') L = [[N[1], $('l-x').textContent]]; else if (n === 'map') L = [['搖桿', '移動'], [N[6], N[7], '縮放'], ...(hud.tele ? [[N[0], hud.pick && !$('m-go').disabled ? '再按一次把車放過去' : '選中間的位置']] : []), [N[1], '返回']]; else if (n === 'photo') L = [['右搖桿', '轉鏡頭'], ['← →', '焦段'], [N[1], '返回']]; else L = [...(lr.length ? lr : [[N[0], '選']]), [N[1], n === 'd-pause' || n === 'd-done' ? '繼續開' : '返回'], ...(n === 'd-help' ? [['右搖桿', '往下看']] : []), ...(n === 'd-mod' && !G.timed ? [[N[6], N[7], '換分類'], [N[5], '看車頭車尾']] : [])]; }
    const h = msg ? `<span>${msg}</span>` : L.map(q => `<span>${q.slice(0, -1).map(k => `<b>${k}</b>`).join('')}${q.at(-1)}</span>`).join(''), to = sc?.tagName === 'DIALOG' ? sc : n === 'menu' ? $('stage') : document.body, k = n + h; if (k !== tipK) { tipK = k; tip.innerHTML = h; tip.className = n === 'photo' || n === 'map' ? n : ''; } tip.hidden = !h; if (h && tip.parentNode !== to) to.append(tip);
  }
  /* ---- 每格 ---- */
  const down = (g, i) => { const q = g.buttons[i]; return !!q && (i === 6 || i === 7 ? q.value > (prev[i] ? .3 : .5) : q.pressed); }, dz = v => Math.abs(v || 0) < .2 ? 0 : v - Math.sign(v) * .2;
  function frame(t) {
    raf = requestAnimationFrame(frame); if (G.state === 'play') { if (!drove) { /* 進遊戲：框和提示全部收掉 */ drove = true; on = false; document.documentElement.classList.remove('pad'); sc = cur = null; msg = ''; ring(); if (tip) tip.hidden = true; } return; } const dt = Math.min(.05, (t - last) / 1000); last = t; const g = inp.gp(); if (msg && t > msgT) { msg = ''; hint(); }
    if (!g) { for (const p of navigator.getGamepads?.() || []) if (p?.connected && p.mapping !== 'standard' && !odd[p.id] && p.buttons.some(q => q.pressed)) { odd[p.id] = 1; say('認不得這支手把的按鍵排列。手把上有 X／D 切換的話，切到 X（Xbox）再試'); } return; }
    const B = g.buttons.map((q, i) => down(g, i)); if (drove) { /* 剛從遊戲出來：按著的鍵不算 */ drove = false; prev = B; mem = {}; sc = cur = null; id = brand(g.id); tipK = ''; show(inp.kind === 'pad' && t - ptr > 300); dir = 'x'; return; }
    const a = g.axes, x = a[0] || 0, y = a[1] || 0, big = Math.max(Math.abs(x), Math.abs(y)), held = dir && dir !== 'x', st = big > (held ? .4 : .6) ? Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up' : '', d = B[12] ? 'up' : B[13] ? 'down' : B[14] ? 'left' : B[15] ? 'right' : st, rx = dz(a[2]), ry = dz(a[3]);
    const hits = []; B.forEach((v, i) => { if (v && !prev[i]) { hits.push(i); inp.hold[i] = 1; } else if (!v) inp.hold[i] = 0; }); prev = B; if (hits.length) { o.wake(); const b = brand(g.id); if (b !== id) { id = b; tipK = ''; } }
    if (on || hits.length || d || rx || ry) sync(t); if (!on && (hits.length || d && dir !== 'x' || rx || ry)) { /* 剛拿起手把：第一下先讓人看到選在哪裡 */ show(true); if (d) dir = 'x'; if (hits.every(i => i === 0 || i > 11)) return; }
    if (!on) { if (!d) dir = ''; return; }
    for (const i of hits) if (i < 12) { hit(i, t); sync(t); if (G.state === 'play') return; }
    if (sc?.id === 'map') { dir = 'x'; const m = hud.mv, k = 520 * dt / m.s, vx = dz(x) + rx + (B[15] - B[14]), vy = dz(y) + ry + (B[13] - B[12]), z = (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0); if (vx || vy || Math.abs(z) > .1) { m.x += vx * k; m.z += vy * k; if (Math.abs(z) > .1) hud.zoom(Math.exp(z * dt * 1.8)); hud.drawMap(); hint(); } return; }
    if (!d) dir = ''; else if (dir !== 'x') { if (d !== dir) { dir = d; dirN = 0; dirT = t + 380; move(d); } else if (t > dirT) { dirN++; dirT = t + 95; move(d); } }
    if (rx || ry) { if (sc?.id === 'menu' && show3()) o.spin(rx * dt * 3, ry * dt * 1.6); else if (sc && sc.id !== 'photo') { const s = sc.id === 'menu' ? $('p-' + o.tab()) : sc; s.scrollTop += ry * dt * 1100; } }
  }
  const start = () => { if (!raf) { last = performance.now(); drove = G.state === 'play'; prev = []; dir = 'x'; try { const g = inp.gp(); /* 讓瀏覽器認得手把的那一下不算 */ if (g) { prev = g.buttons.map((q, i) => down(g, i)); id = brand(g.id); if (!drove && prev.some(Boolean)) { o.wake(); show(true); } } } catch { } raf = requestAnimationFrame(frame); } }, any = () => { try { return [...navigator.getGamepads?.() || []].some(p => p?.connected); } catch { return false; } };
  addEventListener('gamepadconnected', start); addEventListener('gamepaddisconnected', () => { if (any()) return; cancelAnimationFrame(raf); raf = 0; inp.hold = []; show(false); }); if (any()) start();
  /* 改用滑鼠、觸控、鍵盤：框和提示收起來 */
  addEventListener('pointerdown', () => { ptr = performance.now(); show(false); }, true); addEventListener('keydown', () => show(false), true); addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; /* 用螢幕座標比：進全螢幕、版面變動時瀏覽器會補送沒真的移動的事件 */ if (on && mx != null && Math.hypot(e.screenX - mx, e.screenY - my) > 6) show(false); if (!on || mx == null) { mx = e.screenX; my = e.screenY; } }, true);
  return { get cur() { return cur; }, get on() { return on; }, get scope() { return sc?.id; } };
}
