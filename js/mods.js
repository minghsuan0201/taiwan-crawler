/* 改裝：選項清單、預設組合、對規格的影響。只有「性能」與輪胎類會改物理，其餘是外觀與心情件 */
/** [鍵, 分頁, 標題, 選項[[值,名稱,說明]], 其他]；t: chips 按鈕、sw 色票、on 開關、txt 文字 */
const RED = 0xa3170f, INK = 0x17181a, WH = 0xe6e6e0;
export const TABS = [['perf', '性能'], ['wheel', '輪子'], ['look', '外觀'], ['gear', '配件'], ['fun', '心情件']];
export const MODS = [
  ['tyre', 'wheel', '輪胎款式', [['stock', '原廠胎', '舒適，石頭上容易滑'], ['at', '全地形 AT', '各種路面都平均'], ['mt', '泥胎 MT', '爛泥和鬆土最強'], ['sticky', '攀岩黏胎', '石頭上最黏，泥地普通'], ['sand', '沙地胎', '沙丘上最會推，也不容易陷；石頭和硬地普通']]],
  ['size', 'wheel', '輪胎大小', [[0, '原廠'], [1, '大一號'], [2, '大兩號'], [3, '特大']], '越大越好爬大石頭，但車會變高、變重。'],
  ['lift', 'perf', '升高', [[0, '不升高'], [.05, '5 公分'], [.10, '10 公分'], [.15, '15 公分']], '底盤離石頭更遠，重心也跟著變高，比較容易翻。'],
  ['damp', 'perf', '避震', [['stock', '原廠'], ['soft', '攀岩軟調', '輪子更貼地'], ['firm', '高速硬調', '跑快時穩']]],
  ['wide', 'perf', '輪距加寬', [[0, '原廠'], [.05, '5 公分'], [.12, '12 公分']], '站得更穩、不容易翻，窄路就難過。'],
  ['lock', 'perf', '前後差速鎖', 1, '輪子懸空時還推得動'],
  ['bump', 'perf', '絞盤前保桿', 1, '真的上不去時可以拉自己'],
  ['front', 'perf', '前保桿樣式', [['std', '絞盤護桿'], ['full', '全寬鋼板', '整片鋼板包到輪子前，兩側嵌燈'], ['stub', '短版', '兩邊收短，輪子露出來，斜著上石頭比較不會先碰到'], ['tube', '鋼管', '粗鋼管焊的，護到頭燈前面']], '選了新樣式會一起裝上絞盤。'],
  ['rear', 'perf', '後保桿', [['std', '原廠'], ['steel', '鋼板後保桿', '帶拖車方管和踏板，多 35 公斤'], ['carrier', '鋼板加備胎架', '備胎掛在可以打開的擺臂上，旁邊有油桶，多 60 公斤']]],
  ['snork', 'perf', '涉水喉', 1, '進氣口變高，可以過更深的水'],
  ['slide', 'perf', '側邊護桿與護板', 1, '側面可以靠著石頭滑過去'],
  ['ballast', 'perf', '低重心配重', 1, '輪子和車軸加重，重心降低，陡坡更穩'],
  ['rim', 'wheel', '輪圈樣式', [['stock', '原廠'], ['split', '雙肋五爪'], ['six', '粗六爪'], ['ten', '十爪'], ['steel', '圓孔鐵圈'], ['mesh', '網狀'], ['deep', '深唇五爪'], ['turbo', '渦輪扇']]],
  ['rimc', 'wheel', '輪圈顏色', [[0, '原廠色'], [0x1b1c1e, '黑'], [0x55595d, '槍灰'], [0xb9bcc0, '銀'], [0xe9e8e2, '白'], [0x8a6a35, '古銅'], [0x9c8c68, '沙']], null, 'sw'],
  ['bead', 'wheel', '防脫圈', [[0, '不裝'], [0x2c2e30, '黑'], [0x55595d, '槍灰'], [0xc4c7ca, '銀'], [0xb3231b, '紅'], [0x1f58b0, '藍']], '鎖在輪圈外緣的那一圈。', 'sw'],
  ['chain', 'wheel', '雪鏈', 1, '下雪時抓得住；開在乾的石頭和柏油上反而比較滑'],
  ['letter', 'wheel', '胎壁白字', 1, '胎壁印上白色字樣'],
  ['fin', 'look', '烤漆質感', [['gloss', '亮光'], ['metal', '金屬'], ['matte', '消光']]],
  ['decal', 'look', '塗裝', [['none', '素色'], ['two', '雙色下半身'], ['pin', '側邊細線'], ['glare', '引擎蓋防眩黑'], ['guard', '下緣防刮黑漆'], ['tri', '復古三色條', '七〇年代越野車的紅、橘、黃側條'], ['band', '腰身色帶'], ['hock', '曲棍球桿條', '細長側條，到後輪往上折'], ['bonnet', '引擎蓋雙條']], '都是原廠車和老越野車常見的樣式。'],
  ['dcol', 'look', '塗裝的顏色', [[WH, '白'], [0xb2b5b5, '銀'], [0x4b4f53, '槍灰'], [INK, '黑'], [0xb8a684, '沙'], [0x2b4334, '墨綠'], [0x22344e, '深藍'], [0x5d1d1a, '酒紅']], null, 'sw'],
  ['roofc', 'look', '車頂顏色', [[-1, '原廠'], [WH, '白'], [INK, '黑'], [0x4b4f53, '槍灰'], [0xb9a47c, '沙']], null, 'sw'],
  ['hoodc', 'look', '引擎蓋顏色', [[-1, '同車色'], [INK, '消光黑']], null, 'sw'],
  ['acc', 'look', '拖車鉤與彈簧', [[0, '原廠'], [INK, '黑'], [0xb9bcc0, '銀'], [RED, '紅'], [0xd8a826, '黃'], [0x2460a8, '藍']], null, 'sw'],
  ['tint', 'look', '深色隔熱紙', 1, ''],
  ['top', 'gear', '車頂', [['none', '不裝'], ['rack', '只裝行李架'], ['gear', '工具和脫困板'], ['cans', '兩個油桶'], ['water', '車頂水箱'], ['tent', '車頂帳篷'], ['box', '車頂箱'], ['sofa', '懶骨頭'], ['board', '衝浪板'], ['canoe', '獨木舟'], ['bike', '腳踏車']], '可以一起放好幾樣，再點一次就拿掉。帳篷、車頂箱、懶骨頭選一樣，衝浪板、獨木舟、腳踏車選一樣。', 'multi'],
  ['lamp', 'gear', '車頂燈', [['none', '不裝'], ['bar', '長條燈', '晚上開燈，車前照得更寬'], ['round', '四顆圓燈', '晚上開燈，照得更遠']]],
  ['glow', 'gear', '底盤燈', [[0, '不裝'], [0xfff0d8, '暖白'], [0xdfeaff, '冷白'], [0xffa030, '琥珀'], [0x4aa8ff, '藍'], [0xff3a28, '紅'], [0x58ff6a, '綠']], '晚上會照亮車底的石頭。', 'sw'],
  ['ditch', 'gear', '引擎蓋小燈', 1, '兩側各一顆，晚上兩旁的石頭看得更清楚'],
  ['awn', 'gear', '車邊帳', 1, '捲起來收在車頂邊'],
  ['ladder', 'gear', '後車梯', 1, '爬上車頂用的'],
  ['track', 'gear', '脫困板', 1, '兩片橘色的，掛在車側'],
  ['can', 'gear', '備用油桶', 1, '掛在車側，貨卡放車斗'],
  ['ant', 'gear', '無線電天線', 1, '引擎蓋旁一根長的'],
  ['trail', 'gear', '拖車', [['none', '不拖'], ['cargo', '貨斗拖車', '載裝備，比較輕'], ['camp', '露營拖車', '又高又重，過彎要慢']], '輪胎跟車子同款，過石頭會跟著扭。倒車時方向盤要反著打。'],
  ['flap', 'gear', '擋泥板', 1, '輪子後面掛一片'],
  ['tool', 'gear', '圓鍬', 1, '綁在車側'],
  ['cover', 'fun', '備胎蓋', [['none', '不蓋'], ['black', '素黑'], ['compass', '指北針'], ['paw', '貓掌'], ['boba', '珍珠奶茶'], ['smile', '笑臉'], ['tw', '台灣'], ['bear', '黑熊'], ['slip', '藍白拖']], '車尾有掛備胎的車才看得到。'],
  ['driver', 'fun', '駕駛', [[0, '沒人'], [1, '安全帽小人'], ['bear', '黑熊'], ['shiba', '柴犬'], ['monkey', '獼猴']]],
  ['pass', 'fun', '副駕', [[0, '沒人'], [1, '安全帽小人'], ['bear', '黑熊'], ['shiba', '柴犬'], ['monkey', '獼猴']]],
  ['duck', 'fun', '儀表台', [[0, '不放'], [1, '三隻小鴨'], ['dog', '搖頭狗'], ['plant', '多肉盆栽'], ['cat', '招財貓']], '搖頭狗會跟著車子顛，招財貓會招手。'],
  ['hang', 'fun', '後照鏡吊飾', [['none', '不掛'], ['amulet', '平安符'], ['dice', '骰子'], ['tree', '香片'], ['bear', '小黑熊']]],
  ['nose', 'fun', '車頭娃娃', [[0, '不綁'], ['bear', '黑熊'], ['rabbit', '兔子'], ['frog', '青蛙']]],
  ['flag', 'fun', '安全旗', [[0, '不插'], [1, '三角旗'], ['check', '黑白格'], ['koi', '鯉魚旗']], '長竿子會跟著車身晃。'],
  ['stick', 'fun', '後窗貼紙', [['none', '不貼'], ['team', '車隊字樣'], ['peak', '玉山'], ['paw', '貓掌'], ['baby', '新手爬石']]],
  ['honk', 'fun', '喇叭聲', [['stock', '原廠'], ['truck', '大卡車'], ['babu', '叭噗'], ['duck', '鴨子'], ['tune', '小旋律']]],
  ['num', 'fun', '車門號碼', 'txt', '最多 3 個字，貼在兩側前門', 3],
  ['plate', 'fun', '車牌文字', 'txt', '最多 8 個字', 8],
];
const fun0 = { rimc: 0, fin: 'gloss', decal: 'none', dcol: WH, roofc: -1, hoodc: -1, acc: 0, tint: 0, glow: 0, cover: 'none', driver: 0, duck: 0, flag: 0, flap: 0, tool: 0, ditch: 0, awn: 0, ladder: 0, track: 0, can: 0, ant: 0, pass: 0, hang: 'none', nose: 0, stick: 'none', honk: 'stock', num: '', plate: '', letter: 0 };
export const STOCK = { tyre: 'stock', size: 0, lift: 0, damp: 'stock', wide: 0, lock: 0, bump: 0, front: 'std', rear: 'std', snork: 0, slide: 0, ballast: 0, rim: 'stock', bead: 0, chain: 0, top: 'none', add: '', lamp: 'none', trail: 'none', ...fun0 };
export const FULL = { ...STOCK, tyre: 'mt', size: 2, lift: .05, wide: .05, lock: 1, bump: 1, snork: 1, slide: 1, bead: 0x2c2e30, acc: RED, top: 'gear', lamp: 'bar' };
/** 一鍵風格：[鍵, 名稱, 說明, 改裝]。從原廠開始配，車色和自己的小東西（MINE）留著 */
export const STYLES = [
  ['camp', '露營風', '車頂帳篷、車邊帳、後車梯，開慢一點', { tyre: 'at', size: 1, lift: .05, slide: 1, top: 'tent', awn: 1, ladder: 1, can: 1, flap: 1, ditch: 1 }],
  ['desert', '沙漠風', '涉水喉、脫困板、油桶，跑長途', { tyre: 'at', size: 1, lift: .05, bump: 1, snork: 1, top: 'gear', lamp: 'round', track: 1, can: 1, ant: 1, tint: 1, flag: 1, decal: 'guard' }],
  ['retro', '復古風', '白鐵圈、三色條、白車頂', { tyre: 'at', size: 1, rim: 'steel', rimc: 0xe9e8e2, decal: 'tri', roofc: WH, cover: 'black', flap: 1 }],
  ['comp', '競技風', '黏胎、軟避震、寬輪距，最會爬石頭', { tyre: 'sticky', size: 2, lift: .05, damp: 'soft', wide: .12, lock: 1, bump: 1, slide: 1, ballast: 1, rim: 'deep', bead: 0xb3231b, acc: RED, decal: 'glare', lamp: 'bar' }],
];
const MINE = ['driver', 'pass', 'duck', 'hang', 'nose', 'stick', 'honk', 'num', 'plate', 'trail'];
/** 套用風格：m 是現在的改裝 */
export const style = (m, id) => ({ ...STOCK, ...Object.fromEntries(MINE.map(k => [k, m[k]])), ...STYLES.find(s => s[0] === id)[3] });
/** 現在剛好是哪一套風格；改過任何一項就不算 */
export const styleOf = m => STYLES.find(s => { const q = style(m, s[0]); return Object.keys(q).every(k => q[k] === m[k]); })?.[0];
/* 車頂一起放：第一樣記在 top（舊版也看得懂），其餘用 + 接在 add */
const BIG = ['tent', 'box', 'sofa'], LONG = ['board', 'canoe', 'bike'], SMALL = ['gear', 'cans'], ROOFED = ['box', 'sofa'], ORDER = [...BIG, ...LONG, ...SMALL, 'water'], CAB1 = new Set(['wpickup', 'comanche']); /* 車頂太短，車頂箱、懶骨頭旁邊放不下桶子（帳篷改放車斗上） */
export const roofOf = m => ORDER.filter(k => m.top === k || String(m.add || '').split('+').includes(k));
const two = (G, a, b) => G.includes(a) && G.includes(b), clash = (a, b) => a !== b && (two(BIG, a, b) || two(LONG, a, b) || [[a, b], [b, a]].some(([p, q]) => p === 'sofa' && (LONG.includes(q) || q === 'gear') || p === 'tent' && q === 'bike'));
/** 放得下的組合：新加的 k 留著，擠不下的拿掉 */
const seat = (L, k, id) => { L = L.filter(q => q === k || !clash(q, k)); const has = G => L.some(q => G.includes(q)); if (has(SMALL) && (CAB1.has(id) ? has(ROOFED) : L.includes('box') && has(LONG))) L = L.filter(q => q === k || !(SMALL.includes(k) ? CAB1.has(id) ? ROOFED : LONG : SMALL).includes(q)); return L; };
const stow = L => { L = ORDER.filter(k => L.includes(k)); return { top: L[0] || 'none', add: L.slice(1).join('+') }; };
/** 點了車頂的一個選項：沒有就加上，有就拿掉 */
export function roofPick(m, k, id) { if (k === 'none' || k === 'rack') return { top: k === m.top && !m.add ? 'none' : k, add: '' }; const L = roofOf(m); return stow(L.includes(k) ? L.filter(q => q !== k) : seat([...L, k], k, id)); }
/** 別人傳來或舊存檔的組合：一樣一樣放，放不下的不要 */
const roofFix = (o, id) => { const L = roofOf(o); if (!L.length || !o.add && !(CAB1.has(id))) return { top: o.top, add: '' }; return stow(L.reduce((a, k) => { const b = seat([...a, k], k, id); return b.length > a.length ? b : a; }, [])); };
/** 競技車可以換的項目 */
export const BUGGY = new Set(['chain', 'rim', 'rimc', 'bead', 'letter', 'fin', 'decal', 'dcol', 'acc', 'glow', 'driver', 'flag', 'honk', 'plate', 'tyre', 'ballast', 'damp', 'trail']);
/** 這台車用不到的項目：沒掛備胎、原廠就有雙鎖 */
const BED = new Set(['raptor', 'gladiator', 'wpickup', 'comanche']), NOSP = new Set(['raptor', 'gladiator', 'h1', 'delica', 'niva', 'uaz452', 'gaz69', 'wpickup', 'comanche', 'h2', 'k5', 'ramch', 'rrover', 'patriot', 'haflinger']);
export const fits = (c, k) => c.bug ? BUGGY.has(k) || k === 'roofc' && !!c.own : !(k === 'cover' && NOSP.has(c.id)) && !(k === 'ladder' && BED.has(c.id)) && !(k === 'lock' && c.lock[0] && c.lock[1]);
/** 清單裡已經沒有的選項（例如拿掉的花俏塗裝）自動換回預設 */
const fix = o => { for (const [k, , , L] of MODS) if (Array.isArray(L) && !L.some(q => q[0] === o[k])) o[k] = STOCK[k]; return o; };
/** 這台車可以選的選項（管架車沒有引擎蓋可以貼防眩黑） */
const DECALS = MODS.find(q => q[0] === 'decal')[3], FLAT = new Set(['delica', 'uaz452', 'pinz', 'haflinger', 'h1']), PANEL = new Set(['glare', 'tri', 'band', 'hock', 'bonnet']); /* 平頭車沒有引擎蓋，悍馬一代的蓋子是散熱孔；管架車沒有整片側板 */
export const picks = (c, k, L) => k !== 'decal' ? L : L.filter(o => !(c.bug && PANEL.has(o[0])) && !(FLAT.has(c.id) && o[0] === 'bonnet'));
export const norm = m => { if (m === true) return { ...FULL }; if (!m) return { ...STOCK }; const o = fix({ ...STOCK, ...m }); return Object.assign(o, roofFix(o)); };
const PHY = ['tyre', 'size', 'lift', 'damp', 'wide', 'lock', 'bump', 'snork', 'slide', 'ballast'];
/** 成績分開記：只看影響性能的項目 */
export const modKey = m => { const s = JSON.stringify(PHY.map(k => m[k]).concat(m.trail && m.trail !== 'none' ? [m.trail] : [], m.chain ? ['chain'] : [], m.bump && m.front && m.front !== 'std' ? [m.front] : [], m.rear && m.rear !== 'std' ? [m.rear] : [])); if (s === JSON.stringify(PHY.map(k => FULL[k]))) return 'k'; if (s === JSON.stringify(PHY.map(k => STOCK[k]))) return ''; let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt()) >>> 0; return 'm' + h.toString(36); };
/** 隨機外觀：性能不動；外觀類多半維持原廠，配出來才像路上會看到的車 */
export function shuffle(m, c = {}) { const o = { ...m, add: '' }; for (const [k, t, , L] of MODS) { if (PHY.includes(k) || ['trail', 'chain', 'front', 'rear'].includes(k) || L === 'txt') continue; o[k] = L === 1 ? +(Math.random() < .3) : Math.random() < (t === 'look' ? .55 : .3) ? L[0][0] : (q => q[Math.floor(Math.random() * q.length)][0])(picks(c, k, L)); } return o; }

/* 輪胎：gr 抓地倍率、mud 泥沙加成、sink 下陷倍率 */
const TYRE = { stock: [1, 1, 1], at: [1.03, 1.05, .95], mt: [1, 1.1, .9], sticky: [1.14, .97, 1], sand: [.95, .98, .60] };
/* 看地面種類再乘的抓地：0 礫石 1 岩盤 2 泥土 3 草 4 林床 5 沙 6 泥岩 7 鋪面 8 雪 */
const SANDY = [1, 1, 1, 1, 1, 1.24, 1, 1, 1.05], CHAIN = [.94, .88, 1.03, 1.05, 1.05, 1, 1.10, .84, 1.62];
/** 回傳套用改裝後的規格；kit 可為 true（全套）、false（原廠）或改裝物件；rc 為遙控車手感 */
export function build(car, kit, rc) {
  const c = JSON.parse(JSON.stringify(car)), m = c.mod = norm(kit), bug = !!c.bug; let lift = 0; if (!picks(c, 'decal', DECALS).some(o => o[0] === m.decal)) m.decal = 'none'; Object.assign(m, roofFix(m, c.id));
  if (bug) { Object.assign(m, { size: 0, lift: 0, wide: 0, lock: 1, bump: 1, front: 'std', rear: 'std', snork: 0, slide: 0 }); if (m.tyre === 'stock') { m.tyre = 'sticky'; if (c.own) m.own = 1; /* 用模型自己的輪胎外形 */ } }
  else {
    const full = c.id === 'bronco' ? .06 : .095, R = c.R * (1 + [0, .5, 1, 1.5][m.size] * full), dR = R - c.R; lift = m.lift = Math.max(m.lift, Math.ceil(Math.max(0, dR - .036) * 100) / 100); const n = m.size / 2;
    c.gc += dR + lift; c.cg += dR + lift * .8; c.hgt += dR + lift; c.R = R; c.tw *= 1 + .15 * Math.min(n, 1.2); c.trav = [c.trav[0] + Math.min(lift, .12), c.trav[1] + Math.min(lift, .1) * .4]; c.mass += m.size * 12 + (m.bump ? 45 : 0) + ({ steel: 35, carrier: 60 }[m.rear] || 0) + (m.slide ? 26 : 0); c.T = c.T.map(t => t + m.wide); if (m.lock) c.lock = [1, 1]; if (m.snork) { c.wade += .1; c.intake += .55; }
    const a = lift * 40 + m.size, b = m.bump ? 1 : 0; c.ang = [c.ang[0] + a + b, c.ang[1] + a, c.ang[2] + a].map(v => Math.round(v)); c.k = c.k.map(k => k * (1 + lift * .8)); c.final *= 1 + .08 * n;
  }
  const y = TYRE[m.tyre]; c.gr = bug ? y[0] / 1.14 : y[0]; c.mud = y[1]; c.flot = y[2]; if (m.tyre === 'sand' || m.chain) c.on = SANDY.map((v, i) => (m.tyre === 'sand' ? v : 1) * (m.chain ? CHAIN[i] : 1)); c.lift = lift; c.kit = !!m.bump;
  if (m.damp === 'soft') { c.k = c.k.map(k => k * .84); c.c = c.c.map(k => k * .92); c.arb *= .6; c.trav = [c.trav[0] + .04, c.trav[1] + .02]; } else if (m.damp === 'firm') { c.k = c.k.map(k => k * 1.12); c.c = c.c.map(k => k * 1.35); c.arb *= 1.25; }
  if (m.ballast) { c.mass += 80; c.cg -= .05; }
  c.crawl = c.gears[0] * c.final * c.low; return rc ? toRC(c) : c;
}
/* 遙控攀岩車：電動馬達直驅、前後軸鎖死、拖曳煞車、大轉角、軟避震、前重。尺度仍用全尺寸計算，遊戲再把時間加快，看起來就像小車 */
function toRC(c) {
  const w = c.mass, n = c.T.length, W = c.T.map((_, a) => n > 2 && a ? .72 : 1); /* 六輪車：後面兩根軸分擔 */ c.rc = 1; c.sus = 's'.repeat(n); c.mt = false; c.diesel = false; c.awd = 1; c.tc = 0; c.lock = [1, 1]; c.steer = 43; c.arb = 500; c.k = W.map(q => w * .0105 * q); c.c = W.map(q => w * .00125 * q); c.trav = [.30, .16]; c.fw = n > 2 ? c.fw : Math.max(c.fw, .57); c.cg -= .11; c.gc += .05; c.gr *= 1.06; c.intake = 9; /* 電子裝置都防水 */ c.wade += .25; c.cda = .6;
  c.gears = [1]; c.rev = 1; c.final = 19; c.low = 2.1; c.idle = 0; c.red = 3400; c.Ie = .004; const T = w * 9.81 * c.R * 1.5 / (c.final * c.low); c.tq = [[1, T], [1700, T * .9], [2800, T * .5], [3500, 0]]; c.crawl = c.final * c.low; return c;
}
