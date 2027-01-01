# 台灣攀岩車越野（開發中）
## 進度
- [x] 1 全台 1:1 地形資料　[x] 2 地形串流　[x] 3 物理　[x] 4 車輛模型　[x] 5 環境　[x] 6 選單、HUD、操控、音效
## 決定
- 車款用目前熱門越野車（實際車名與規格）；three 0.188，用 examples 的 SunLight 做級聯陰影；樹木用 @dgreenheck/ez-tree（MIT）；地表材質自行程序化產生
## 重建 data/（依序執行，TW_WORK 指向暫存資料夾）
下載 Copernicus/WorldCover（WorldCover 需要：wc_N21E120、wc_N24E120）→ clone OsmHackTW/terrain-rgb 的 gh-pages 取 tiles/13 → `s2list.py` → `ov.py` `ov2.py` → `dem.py` → `flow.py` → `vectors.py` → `s2comp.py` → `sea.py` → `pack.py all`
## 資料來源
內政部 20 公尺網格數值地形模型（經 OsmHackTW/terrain-rgb）；Copernicus Sentinel-2 2019–2025；ESA WorldCover 2021 (CC BY 4.0)；© OpenStreetMap contributors / Overture Maps


## 進度更新：第 2、3 項完成（地形串流、物理）
新檔案
- `js/gen.js` 網格／岩石（含碰撞 SDF）／河面／日照遮蔽／起點搜尋，主執行緒與 worker 共用
- `js/worker.js`、`js/world.js` 圖磚載入、worker 池、四元樹 LOD（L0 = 0.25 m）、岩石實例、河面；`world.source()` 給物理用
- `js/ground.js` 物理的高度／摩擦／岩石／水流查詢（與畫面 L0 網格同三角化）
- `js/physics.js` 實測後修正：離合器、全時四驅、底盤卡入不彈飛、`place()` 貼坡放車
- `js/materials.js` 暫用材質（衛星色 + 程序化細節），第 5 項要換成正式 PBR
- `dev.html` 開發檢視頁：`python3 -m http.server` 後開 `dev.html#地點編號`
- `js/core.js` 新增 `stitch()`：路口高度縫合；河道雕刻改為支援多條鄰近河流

驗收腳本（在專案根目錄執行）
- `node tools/place.mjs 0 1` 27 地點 × 8 車放車穩定度；`node tools/phys.mjs <車> flat|real|road <地點>` 性能／實地／沿林道
- `node tools/stream.mjs`、`node tools/drive.mjs <地點> <車> <檔名>` 需先在 8137 埠開本機伺服器
- 改動 `core.js`／`gen.js` 後要重跑 `node tools/resolve.mjs`（重算起點）

已知限制
- 約 0.1–1.5% 的林道取樣點仍有突兀高差（河道切過路面、陡坡交會）；圖資上的死路盡頭是山壁
- 遠處陡坡有條紋狀陰影，等第 5 項植被與材質處理
- 效能只在無顯示卡的測試環境量過，真實顯示卡的 FPS 未測
- 樹木尚無，因此也還沒有樹幹碰撞；部分車輛規格仍待查證

## 進度更新：第 4 項完成（車輛模型）
- `js/carkit.js` 幾何工具：車身放樣（`Body`）、輪拱、車窗、輪胎輪圈、含泥污的材質；`js/carmodel.js` 八台車設計（`X`）與 `CarModel`
- `CarModel(spec,{color,roof,plate})`：`.root` 加入場景、`.update(V,inp)` 同步物理、`.lights(on)`、`.dirt=0..1`、`.paint(色,車頂)`；`PALETTE` 為每車 5 色
- 改裝版（`build(car,true)`）自動換絞盤保桿、呼吸管、車頂架、燈條、側護管
- 檢視：`cars.html`；截圖 `node tools/carshot.mjs`、尺寸核對 `node tools/carcheck.mjs`（需 8137 埠本機伺服器）
- 已查證：LC250 軸距/輪距/離地高、Raptor 尺寸/重量/角度、Defender 尺寸/重量、Bronco 重量/離地高/接近角、Hilux 軸距/涉水、Jimny 齒比
- 未查證：扭力曲線、彈簧阻尼、Defender 輪距與角度、多數變速箱齒比、Jimny 分動箱低速 2.002
- 每車約 10–12 萬三角形（單輪約 1.1 萬，含備胎約佔四到五成）；開陰影時約加倍；手機版要做低模

## 進度更新：第 5 項完成（環境）
- `tools/tex.py`：自製可拼接貼圖（卵石、岩盤、土、草、落葉、沙、泥岩、鋪面、葉片圖集、雜訊）→ `data/tex/`，約 7 MB，無外部素材
- `js/sky.js`（`Env`）：依日期/時刻/經緯度算太陽 → CPU 大氣散射查表 → 天空、雲、霧、雨雪、曝光、車燈；`env.set({month,day,hour,weather,alt})`、`env.shade()`（山體陰影）、`env.car(材質)`、`env.lamps(車)`、`env.ground(Ground,海拔)`（濕滑/積雪傳給物理）、每格 `env.update(dt,cam)`
- 天氣：clear / cloudy / overcast / rain / typhoon / fog / snow（雪只積在雪線約 2700 m 以上）
- `js/materials.js`：8 層貼圖混合、積水漣漪、積雪、岩石、河水；`js/veg.js`（`Veg`）：10 種植物依海拔分布、近景網格＋遠景圖板、草葉、樹幹碰撞；`js/post.js`：泛光、曝光、調色、鏡頭雨滴；`js/quality.js`：低/中/高
- 工具：`tools/shot.mjs`（任意地點/天氣/時刻截圖，環境變數 Q=low|mid|high）、`tools/trees.mjs`（樹種檢視）、`tools/place.mjs`（含樹木擋路檢查）
- 已知限制：畫面流暢度未在真實顯示卡上測；樹種依海拔與地表覆蓋推定，不是實際樹木位置；水面只反射天空與概略山色；沒有水花、揚塵、胎痕（第 6 項）

## 進度更新：第 6 項完成（選單、HUD、操控、音效）
- 入口 `index.html`＋`css/game.css`；`js/main.js` 選單流程與設定；`js/game.js`（`Game`）遊戲主迴圈、鏡頭、扶正、傳送、絞盤；`js/hud.js` 儀表與地圖；`js/topo.js` 地形圖、天際線
- `js/input.js` 鍵盤／手把／觸控；`js/audio.js` 全合成音效；`js/fx.js` 揚塵、水花、泥塊、胎痕、鋼索
- `js/route.js` 自動找路（道路沿路網，野地用格點搜尋）；`js/course.js` 關門、罰秒
- 玩法：自由探索、攀岩過門（27 處）、計時路線（20 處；`main.js` 的 `NOROUTE` 七處地形太窄或太碎）
- 惡地修正：`tools/pack.py` 的 `bare()` 用衛星顏色把誤判成樹林的裸岩改回裸地（`python3 pack.py patch` 只改既有圖磚的地類）；`core.js` 泥岩緩坡改為乾裂灰泥
- 起點異動：泰崗溪、草山、田寮、利吉、火炎山、九九峰（`data/index.json` 與 `tools/spots.json` 同步）。**不要直接重跑 `tools/resolve.mjs`，會蓋掉這些起點**
- 工具：`tools/ui.mjs`（介面截圖，可執行步驟）、`tools/course.mjs <餘數> <除數> gate|route drive <車>`（找路＋自動駕駛）、`tools/tune.mjs <地點>`（找三台車都能完成的起點）、`tools/relief.*`（選單地形圖）
- 已知限制：聲音沒有人耳聽過；真實顯示卡與手機的流暢度未測；塔羅灣溪配 Jimny 排不出過門路線，會改成自由探索；計時路線的長度只有部分由自動駕駛跑完

## 進度更新：第 7 項（效能與發布）
- `tools/perf.mjs <low|mid|high> <地點> <車> [CPU 降速] [寬x高]`：不需顯示卡，量每格 JS 耗時、繪製次數、三角形、貼圖記憶體、各載入階段
- 修正低畫質載入要 70 秒：`game.settle` 等待的地形範圍超過低畫質會細分的範圍，改為 3×3 塊
- 陰影只畫陰影距離內的地形（`World.castR`）；低畫質減少地形細分、岩石、車輪細節（`wheelKit` 的 `lite`）
- 發布只需 `index.html`、`css`、`js`、`data`（319 檔、95 MB，分兩次上傳）

- 尚未驗證：真實顯示卡上的 FPS、實際聲音、實體手機與手把
- 全螢幕：`js/main.js` 的 `full()`；電腦、手機都預設打開（`fv` 記錄電腦的舊存檔改過一次了）。全螢幕時按 Esc 或手機返回會離開並暫停。設定打開時，網頁打開後第一下點擊、觸控、按鍵就進（`firstFull()`），只自動進一次，自己離開後要等按「出發」才會再進。手把按鍵只有 Chrome 系瀏覽器算使用者動作，其他瀏覽器安靜跳過。從主畫面圖示打開（`display-mode: fullscreen`）不再要求
- 選單用手把：`js/pad.js`，接了手把才有迴圈，開車中每格只比對一次狀態。選取框是 `.pf`，提示是 `#padh`，`<html>` 有 `.pad` 才顯示。新的視窗只要用 `<dialog>`、關閉鍵有 `data-close` 就會自動支援；要指定一開始停在哪改 `first()`
- 返回：每一頁左上角都有「← 返回」，手把 B、手機返回鍵（`popstate`）、按鈕走同一套（`goBack()`）。暫停的返回＝繼續遊戲。設定、天氣一改就存就套用，沒有確定鍵；遊戲中改畫質是按返回後才重建世界
- 手把按鍵：`js/input.js` 的 `PAD`（單按）和 `COMBO`（按住 LB）。單按 LB／RB：自排是放／打胎壓（`inp.auto`），手排是降／升檔；LB 等放開才算。自排倒車只靠按住 LT，往前按 RT。選單用掉的鍵放開前不會進遊戲（`hold`、`arm()`）
- 畫面上寫按鍵一律用 `js/main.js` 的 `kb('KeyR')`：會照手把（含廠牌）、鍵盤自訂鍵換字；`how()` 是現在用哪種輸入。手把的對照表是 `js/pad.js` 的 `KEY`
- 越野輔助（`Vehicle.aid`，設定可關，預設開）：打滑自動鎖差速器、限制空轉、低抓地路面補摩擦、卡住 1 秒後逐漸加推力、翻車自動扶正（計時模式除外）
- `tools/stuck.mjs <餘數> <除數> <車> <秒>`：模擬一般玩家並統計卡住原因；`AID=1` 輔助、`WET=1` 雨天、`ONLY=0,8` 指定地點。Wrangler 乾地 27 處平均每分鐘 3.1 → 1.3 次
- 矮螢幕（高 386 以下）版面在 `css/game.css`；低畫質調色在 `js/game.js` 的 CustomToneMapping
- 重量感：`tools/feel.mjs` 量測；方向盤轉速（`Vehicle.step` 的 rate）、油門遲滯（`Game.drive`）、鏡頭慣性彈簧（`Game.feel`）、懸吊悶響（`Vehicle.thud` → `Audio.thud`、`Input.buzz`）
- 地面與岩石（`js/materials.js`）：`W.hq` 0/1/2＝低/中/高。高：地表視差（POM）與小石頭陰影，30 公尺內；中、高：岩石近看細節與凹凸；全部：石縫變暗、陡坡換泥土岩面、石頭底部泥沙與水線（實例屬性 `base`＝地面高、水面高）
- 新增車款要改三處：`js/vehicles.js`（規格）、`js/carmodel.js`（外觀 `X.<id>`）、`js/audio.js`（引擎聲 `ENG`）。`lc80`、`patrol`（Y60）的齒比、扭力曲線中段、接近／離去角與懸吊參數含估計值，未逐項對過原廠手冊
- 獨立網站版：`node tools/site.mjs <輸出資料夾>` 產生可直接放到任何靜態空間的版本（加上 `manifest.webmanifest`、`sw.js` 離線快取、圖示；範本在 `tools/site/`）。約 92 MB、325 個檔案，路徑都是相對的，放在子目錄也能跑
- 雲層：細紋理用較小的層間位移（`cl` 的 `pf`），避免貼近地平線出現橫紋；車漆底層 `specularIntensity` 壓低，避免和透明漆重複反光而褪色
- 車子的打光都在 `sky.js` 的 `Env.car(M)`。three 會把天光加兩次（一次當環境光、一次當反射），那裡先把 `radiance`、`clearcoatRadiance` 歸零再加環境貼圖，並拿掉重複的 `getIBLIrradiance`；非金屬的底色再壓暗一點，因為曝光是照地面調的。three 升級時要重看這幾行有沒有對上（字串沒對上不會報錯，只會褪色）。
- 側板的橫排由 `carkit.js` 的 `rows()` 決定：高度固定、折線附近加密，輪拱挖掉的地方直接收到拱邊。不要改回照每一站的高度平均分，折線會在輪拱上方起皺。
- 地面貼圖（`materials.js`）從三種角度貼：平放、斜 45 度、直立，看坡度選，石頭在坡上才不會被拉長。`GUL` 是順坡往下的溝（近處雨溝、山腹支谷、遠山；手機只做中間那一種）。衛星圖取樣位置用雜訊推開，崩塌地和樹林的邊界才不糊。
- 車內 `js/cabin.js`：只有自己開的那台有，坐進駕駛座才更新。儀表和中控畫在同一張 512×416 的圖（電腦約每秒 11 次、手機 5 次）；後照鏡只重畫 `env.es`（天空加周圍的山），不重畫整個場景，所以鏡子裡看不到朋友的車和路邊的樹。車損會換掉車身幾何，鏡面位置要重找（`seen()`）。
- 泥巴在 `js/carkit.js` 的 `D()`：`'r'` 輪胎（泥塞在溝裡、胎塊頂面乾淨）、`'w'` 輪框、其他是車身（薄灰＋下半部厚泥）。
- `data/` 的檔案存進手機快取後不會重抓：**內容改了一定要換檔名**（`tools/site.mjs` 會擋），改完用 `tools/t/up.mjs` 測「玩過舊版再更新」。
- 樹葉圖集 `leaf2.webp` 三排，第三排是「一整簇枝葉」（`tools/tex.py` 的 `clump`），樹冠都用這排；加新格子要同時改 `veg.js` 的 `cv`（除以 3）和著色器裡的 `vec2(2048.,1536.)`。
- 草與林下植物：`gen.js` 的 `grass()` 一次給出草、蕨（色調 2 開頭）、小灌木（3）、高山箭竹（4）；`veg.js` 的 `grassUp()` 只把有草的收進兩批（14 公尺內每叢 14 片，其餘 6 片）。手機只有 15 公尺內的林下植物、沒有草。
- 暗部在 ACES 之前提亮（`post.js`，低畫質在 `game.js` 的 `CustomToneMapping`），兩邊要一起改。

## 操控、車燈、手機效能
- 觸控轉向四種（`js/hud.js` 的 `STEER`）：滑桿、方向盤、左右鍵、傾斜；可左右對調、調大小。鍵盤按鍵可自訂，在操作說明那頁改（`keysUi()`，`js/input.js` 的 `BIND`，存在 `opt.keys`）
- 手排：觸控＋－、鍵盤 E／Q、N 切換自排手排；換檔時自動收油與補油
- 車燈 `env.lampOn`：null 自動、0 關、1 近燈、2 遠燈
- 手機解析度用像素預算（`js/quality.js` 的 `px`）；影子近遠兩層各自剔除地形與樹；低畫質遠處地形減半面

## 改裝與 RC 模式
- `js/mods.js`：選項清單 `MODS`、預設 `STOCK`/`FULL`、`build(car, kit, rc)`（kit 可為 true/false/改裝物件；`vehicles.js` 只轉出）。只有 `PHY` 內的鍵影響物理，成績用 `modKey` 分開記。
- `js/charm.js`：配件與心情件。`gear` 車外裝備、`rider` 駕駛與副駕（`1` 是舊存檔的小人，不能改）、`live`/`swing` 會晃的小物（掛在車身下的阻尼擺）、`stickers` 貼紙（材質放進 `cg.xm` 一起釋放）、`flag` 旗面。全部包在 `Kit.soft` 裡，不影響碰撞。文字類的列在 `MODS` 寫 `'txt'` 並在第六欄給字數上限。喇叭聲在 `audio.js` 的 `honk`。
- `js/parts.js`：改裝與心情件幾何、輪圈參數 `RIM`、胎壁字與備胎蓋貼圖。彩繪在 `carkit.js` 的 `PNT`（車漆著色器，不加幾何）。
- RC：尺度仍是全尺寸，`toRC()` 換規格，`game.ts=1.45` 加快時間；物理 `s.rc` 分支是轉速控制（油門＝目標轉速）加拖曳煞車。視角 5 為站立者，`post.js` 的 `dof` 是微縮景深。
- 擬真：`materials.js` 的 `under/glow`（車底接地陰影、底盤燈）、岩石裂縫與地衣、`litter.js`（碎石、漂流木、枯枝，不參與物理）、`veg.js` 的 `uCut`（擋住車的枝葉淡掉）。
- 測試：`RC=1 node tools/stuck.mjs`。

## 2026-12-30 回正、找石頭、新車、閃爍
- 回正：`game.recover()` 原地翻正（`flip` 是 0.5 秒動畫，只影響畫面），6 秒內再按、泡水或原地塞不進車就回上一個穩定位置。`#flip` 大按鈕由 `G.tipped` 控制（2 翻車、1 卡住或熄火）；手機主按鍵列也有「回正」。輔助開著時翻車約 4.5 秒後自動回正。
- 找石頭：`game.rocks()` 用 worker 產生附近 tier 0 岩石，找出密集又不陡、不在水裡的地方。去過的 25 m 內不重複。計時路線中不能用。
- 攀爬紀錄：`watch()` 每 0.5 秒量一次，連續兩次才算；最佳存在 `twc.rec`。
- 新車 gclass、d90、lc70、gladiator（共 14 台）。葉片彈簧改看規格的 `leaf`。
- 手排車修正：離合器上限改成引擎最大扭力的 1.5 倍（原本固定 260 Nm，柴油車會滑）；`auto()` 上坡時提高升檔轉速，`pulls()` 確認下一檔拉得動才升。原廠 LC80、Patrol 可爬坡度由 0／25° 變 35°。
- 改裝：輪胎款式四種胎紋（`wheelKit` 的 `tyre`），輪胎項目移到「輪子」分頁，切到該分頁時展示鏡頭拉近輪子。`fits()` 隱藏用不到的項目（沒備胎、原廠已有雙鎖）。`acc` 為 0 時用原廠色。
- 閃爍：陰影半徑固定、解析度調整改在畫之前、貼圖微分移到分支外、法線跟著 LOD 過渡、小石頭依距離淡入淡出、樹葉邊緣用 alpha to coverage。真實顯示卡上未驗證。
- 輪子內側：`wheelKit` 有通風碟、碟帽；`knuckleKit` 是不跟著滾的轉向節、擋塵板、卡鉗、油管（`CarModel.kn`）。
- 操作手冊：電腦版 `guide()`，`O.guide` 記住開關，I 鍵或「?」切換；按鍵照自訂顯示。
- 選單音樂：`js/music.js` 合成 16 小節循環，第一次點選單才開始（瀏覽器限制），開車時淡出；`O.music`。
- 真車引擎聲：`tools/enginesnd.py` 把 ESC-50 裡 CC0／CC BY 的引擎錄音剪成 `data/snd/*.wav`，`marks.json` 是每次點火的位置；`js/engine.js` 的 `bank()` 照汽缸點火角重新排列成五段轉速、鬆油門與重油門。下載失敗時退回 `audio.js` 的合成引擎。出處寫在操作說明裡，換錄音要一起改。
- 連線：`js/net.js`，PeerJS（`js/lib/peerjs.min.js`，MIT）牽線、WebRTC 直連，星狀、房主轉送，最多 4 人。狀態 15 Hz、28 個數字（`pack()`），改格式要把 `VER` 加一。收到的車與房間資料都經 `cleanCar`／`cleanRoom`。朋友的車碰撞：`shell.js` 的 `Block`＝車身實心外形（和自己的車同一套 `Shell`，`shell(true)` 分段算，`net.solid()` 每格最多 3 毫秒）加四顆圓柱輪子（`hubs`、`tyre`、`ring`），放進 `ground.cars`。`physics.js` 的 `meet()` 每影格挑出可能碰到的點（我的車身對他、他的表面對我、我的輪子對他），`solid()` 用相對速度擋：對方衝過來我被推走一半速度，對方壓在上面最多是他的重量。輪子容許壓扁 3.5 公分，踩在對方車上時交給懸吊。剛出現或剛傳送就重疊的是 `p.pass`。往上下推和往旁邊推差不多深時選旁邊（`side`、`hull`），不然會從側面鑽進去。一開始就疊著的 `soft`：只慢慢推開，不進輪胎彈簧。放車（`placeCar`）用 `net.hits()` 避開朋友的車。`REV` 是連線行為的版次，兩邊不同會提醒重新整理。測試 `tools/t/crash.mjs`（模擬 170 毫秒延遲的互撞）。`?room=代碼` 是邀請連結。測試時用 `window.PEER_OPT` 指到本機的 peer 伺服器。

## 2026-12-30 過門提示、撞樹、草木貼地、帶路、寫實塗裝
- 車款 20 台（加 FJ Cruiser、Cherokee XJ、Hummer H1、得利卡、G63 6×6、威利斯攀岩車）。
- `course.js`：下一門有黃色光幕，過了變綠、漏掉變灰並提示。`guide` 是內部模式，由「帶路箭頭」開關觸發，不在 `MODES` 裡。
- `route.js`：路線一定避開樹幹（`dodge` 推開整段線段，擠在樹叢裡就把那叢封掉重找）。改這裡後跑「路線有沒有穿過樹」的檢查。
- `physics.js`：`slabs()`＋`stem()` 把車身當實心箱體對樹幹，不再從取樣點中間穿過去。
- 遠處地形用較粗的網格畫，草木高度改讀 `uGH`（目前實際畫出來的高度），否則會浮空或埋進地裡。`W.ground()` 每次 LOD 更新時重填。
- 塗裝只留寫實選項；舊存檔裡被拿掉的值由 `mods.js` 的 `fix()` 換回預設。
- 畫質多一級 `ultra`；`quality.js` 的 `tier()` 判斷電腦顯示卡、`phone()` 判斷手機晶片。`twc.run` 是中斷旗標：載入或剛開始玩時整頁被系統關掉，下次自動降一級。

## 2026-12-30 實心車身、音量
- `js/shell.js`：`CarModel.shell()` 從車模三角形投影出六張 5 公分深度圖，`depth()` 回傳陷入深度與外法線，`pts` 是約 500 個表面點，`feat(石頭)` 是石頭的稜角。`physics.js` 的 `wide()` 每影格挑候選、`solid()` 每子步驟在速度層面擋住（車身分 12 區）；`V.bumps` 是這一格的接觸（位置、方向、速度、力），車損用得到。
- 後照鏡、擋泥板、底盤零件用 `Kit.soft(標籤, 函式)` 包起來，不算實心車身。底盤仍由 `makePts()` 的 part 0 負責（爬坡手感），外形只補一片平的車底。新增零件若是軟的或會讓開，要包 `soft`。
- `new Vehicle(spec, ground, shell)`；沒給 shell 就用舊的點。實測：石頭最深陷入從 76 公分降到 12 公分以內（60 km/h 倒車撞大石頭那一下），停住後 0–4 公分。卡住率與改之前相當。
- 測試：`tools/t/pen.mjs`（陷入深度，`OLD=1` 對照）、`tools/t/side.mjs`（近照）、`tools/t/node3.mjs`（node 直接載入車模）。
- 音量：`audio.js` 分 `b_eng`／`b_fx`／`b_env`／`mus` 四組，`curve()` 把滑桿換成增益。畫面右上喇叭鈕、手機「更多→音量」、設定、選單左下都開同一組滑桿（`main.js` 的 `volHtml`）；鍵盤 `[`、`]` 調整，`U` 靜音。測試 `tools/t/vol.mjs`。

## 2026-12-30 車損
- `js/damage.js` 的 `Damage`：開始遊戲時把車身長三角形切細（`FINE` 分材質，低 .16／中 .13／高 .09 公尺，三角形約多 35–110%），留原始座標 `p0`、`n0`。`step(V)` 每個物理格吃 `V.bumps`：接近速度 .7 m/s 以上凹、滑動刮、1.7 裂玻璃、3.4 側窗碎、1.8 壞燈、1.4 折後照鏡、6 冒煙。底盤不算，側裙少凹。
- 凹痕是位移場，法線用場的梯度直接改；`SOFT` 是各材質的軟硬。只看附近格子（`index()`、`near()`），平均每格 .06 毫秒以下（這裡的處理器）。
- 刮傷在 `carkit.js` 的 `SCR`（頂點屬性 `dm`）、玻璃裂紋 `CRK`（`uCk`）、壞燈 `uLb`（四個角，`lamp.y` 以上不算）。壞掉的頭燈照地面也變弱（`env.lampK`）。
- 修好：`game.fix()`，由 `recover()`、`teleport()`、`newCourse()` 呼叫。設定「車損」`O.dmg` 預設開。朋友看得到你的車況（下面）。
- 車況同步：訊息 `t:'c'`（舊版會忽略，不用改 `VER`）。`Damage` 記 `gen`（修好就換號）、`log`（每一下有留痕跡的撞擊，最多 160）、`sc`（刮痕，15 公分一格的累積量）；`net.mine()` 每 .4 秒只送有變的，`tell()` 給新加入的人整份，`cond()` 收下，`wear()` 在朋友的車上重做一次同樣的撞擊，所以凹的位置一樣。收到的數字都過 `cleanCond`。
- 方向燈：材質 `turn`（`carkit.js`，`uTn` 分左右），`CarModel.blink(n)` 0 關／1 左／2 右／3 雙閃；`game.signal()` 轉完自動關；鍵盤 `,` `.` `O`，手機在「更多」。連線塞在狀態第 27 個數字（煞車燈＋2×方向燈）。`amber` 只剩車頂警示小燈和行李用。測試 `tools/t/turn.mjs`。
- 車身曲面（`carkit.js` 的 `Body`）：俯視有弧度（`pb`）、葉子板肩部大圓角（`r1`）、引擎蓋起伏（`hp`）、折線（`cr`）、輪拱鼓起（`hau`）、車頭整體彎（`fc`）；車窗用 `cab.wz` 自動排，黑色 B 柱 `bp`，硬頂後半段 `hq`。圓潤零件用 `F.pod`、`F.loft`、`F.eye`，皮卡鋼管架 `sportBar`。改裝絞盤保桿會把車頭下緣收到 `bfb`。`Kit.q`：電腦 1、手機（低、中）.8、朋友的車 .6，三角形數量手機跟改之前差不多（`out/tri` 量過 hilux 157k→166k）。18 台都已逐台對照真車照片細修。車牌（`F.plate`）在車頭彎曲之後才擺，會自動順著保桿轉；從 x=0 開始的面（`Kit.grid`）左右一次織完，避免中線接縫；裝絞盤保桿時輪拱飾條前端剪到 `bfc`。
- 絞盤（`js/winch.js`）：按一次進選點（標記＋滑鼠圈圈，手機點畫面，手把用中間的圈），再按一次自動選，掛著時按是收起。`pick()` 打光線找地面、石頭、樹、朋友的車；`ok()` 管距離 30 公尺和方向。鋼索 `Rope` 依鏡頭距離加粗，不然遠看不見。掛朋友的車時用軟一點的繩子（k 14000、上限 30000 牛頓），拉力用 `w` 訊息傳過去，朋友那邊 `V.tow` → `towed()` 慢慢跟上，延遲 230 毫秒也不會彈。自動煞車由 `V.holds()` 管：掛著朋友的車而且沒踩油門時自己煞住（拉他過來），踩油門就鬆開（拉自己過去）；被拉的車等拉力撐得住坡度才慢慢放煞車，陡坡不會溜走。測試 `tools/t/winch.mjs`、`tow.mjs`、`nwinch.mjs`。
- 方向燈：`O.asig` 開著時跟著方向盤自動亮（>.28 持續 .12 秒亮、回正 .45 秒熄）；雙閃不受影響。
- 連線：`beat()` 發現自己卡住超過 8 秒（載入中、分頁在背景）會重新計時，不會誤判別人斷線。
- 遙控視角（view 5）：`O.walk` 開著時人會走到車後面（差 45 度才開始走，1.5 弧度/秒上限），左右才不會相反；關掉就站在原地。手把右搖桿左右原本做反了，已修。測試 `tools/t/look.mjs`。
- 朋友在地圖上：`hud.friends()`（大地圖：名字、超出畫面時貼邊顯示距離、按名字跳過去）、`hud.mates()`（小地圖）；位置用 `net.where()`，地圖打開時每 .2 秒重畫。
- 測試：`dmg.mjs`（幾何、裂縫、還原，不用瀏覽器）、`dshot.mjs`（近照）、`dfix.mjs`（真的開去撞、回正、傳送、關設定）。

- 拖車：`js/trailer.js`。`trailerSpec()` 依車子算規格（`tl:1`、一根軸、輪胎跟車子同款），`TrailerModel` 是外形（共用車子的材質）。物理是第二台 `Vehicle`，掛在 `V.tr`，`V.hook`＝拖車球在車身的位置；`step()` 每個小步先算車、再算拖車、最後 `link()` 用衝量把球頭接回來（左右 60 度、上下 34 度會頂住）。`place()` 會叫 `tr.follow()` 把拖車排在車後面。地面陰影 `uCt/uCe`、壓草 `uTrP`、胎痕第 7、8 條。連線旗號 2＝有拖車（多 11 個數字），朋友的拖車是另一塊 `Block`（`net.js` 的 `tail()`）。改裝鍵 `trail`（none／cargo／camp），會算進成績的分組。
- 六輪車：軸數看 `s.T.length`（`shell.js` 的 `axles()`、`rest()`、`wbase()`；`physics.js` 的 `nA`、`nW`、`zr`、`wb`）。三軸時 `L`＝前軸到後兩軸中間、`bog`＝後兩軸距離、`bel`＝大樑抬高、`prt`＝門型軸橋殼比輪心高。連線封包 `REV 5`：28 個數字後面接旗號與第三軸兩輪（`size()`、`extra()`）。車身多了 `yc`（輪拱以上固定橫排）、`bev`（貨斗折面）、`D.Lr`（最後一軸）。
- 車身側面的法線改用曲面公式算（`Body.shell` 的 `nf`），反光不再有鋸齒。

## 接下來：四項，設計都想好了，還沒寫程式
順序：石頭不穿車身 → 車損 → 心情件與配件 → 更真實。每做完一項就上線一次。檢查腳本在 `tools/t/`（看那裡的 README）。

### 1. 石頭穿進車身：完成

### 2. 車損：完成

### 3. 心情件與配件：完成

### 4. 更真實（電腦與手機都要）
- 車子外形：使用者說每台看起來都正方形，要更還原原車。每台照原車的側面曲線、車頂弧度、擋風玻璃斜度、車寬收束、燈與水箱罩重做；原本就方的車（G-Class、Defender、Jimny）保留方正，只補圓角與線條。
- 完成：車漆顏色、側板皺褶、坡面貼圖、遠山、樹、草與林下植物、河面白沫、暗部。
- 泥巴、大石頭、車內都做完了。
- 手機的中畫質再往上提，但只加便宜的效果。用 `tools/perf.mjs` 量前後。

### 有空再做
- 帶路途中用地圖傳送或跳到朋友旁邊時，重新找路或結束帶路。
- 現成模型的車身（Defender 90、威利斯攀岩車）：`tools/carpack.mjs 車款 來源.glb`（要 `MESHOPT=`meshoptimizer 的 index.js）把 glb 拆成材質＋標籤，做成 `data/car/d90-1.bin`（改內容要換檔名）；`js/mesh.js` 先載好，`X.d90.pk` 放對齊用的尺寸，沒載到就退回程式畫的車身。儀表台、方向盤、底盤用原本的。裡層鈑金標籤 `lining`，撞凹時切細、多凹一點，才不會從外層戳出來。作者名字寫在操作說明和 README，換模型要一起改。`OLDCAR=1` 讓 node 測試用舊車身。
- 威利斯攀岩車（`willys`）整台都是模型：沒有 `D`，走管架車那條路（車款 `bug: 1`；`own: 1`＝原廠胎用模型自己的胎紋）。檔裡每塊有粗細 `d`：0 一般、1 小螺絲（只有電腦高畫質放）、2 朋友的車用的粗版。懸吊只存右前一組，`js/rig.js` 鏡射到四個角，全部合成五個骨架網格；桿子兩端的接點、彈簧範圍、方向盤軸寫在檔頭（`P.x`）。沒載到檔就先用管架車的外形。
- 車漆材質的 `Vector4` 預設 w 是 1，車損的燈和玻璃裂點要明確給 0，不然還沒進遊戲前右後燈是暗的、玻璃有裂痕。
- 涉水喉（`js/parts.js` 的 `snorkel()`）：出口和前柱上的點都量實際車身外皮，不用車款尺寸，新車不用另外設。檢查：`node tools/t/snork.mjs`。
- 操作說明、設定：標題列有「← 返回」，捲動時留在上面。開車中直接打開（`straight()`）按返回就回到遊戲，從暫停選單打開的回暫停選單。檢查：`node tools/t/back.mjs`。
- 選單車子順序在 `js/order.js`（相似的放一起、由小到大），新車加進去；沒寫的會排在最後。`CARS` 的順序不要動。檢查：`node tools/t/order.mjs`。
- 暫停時換車：`game.swap()`，世界不動，只拆車、組車（`mount()`、`ride()` 跟出發時共用），新車用 `placeCar()` 放在打開換車頁時的位置，放不下就退到剛剛經過的平地。胎壓、四驅檔位帶過去，車損、差速鎖、定速重設。計時中不換（成績是跟著車記的）。連線時送 `myCar` 再補一筆位置。畫面是 `main.js` 的 `carPage()`、`carRun()`。檢查：`swap.mjs`、`padnav.mjs … car`。
- 卡住提示：`game.blocked()` 每半秒看一次，踩著油門、車頭方向幾乎沒速度、又頂著樹（`V.stemF`／`stemB`）2.5 秒，或前面半公尺就是大石頭而且 4 秒沒移動才說。同一個地方只說一次。檢查：`block.mjs`。
- 分享連結的預覽：標籤在 `index.html`，圖是 `tools/site/share.jpg`（地點 0 的遊戲實景加字），`site.mjs` 會複製到網站根目錄。通訊軟體會記住舊圖，要換圖就換檔名。
- 換畫質、換地點：舊的世界、草木、天空、後製用 `game.scrap()` 收，新畫面畫出來之後才還記憶體。新加的東西有自己的貼圖或幾何就要在 `dispose()` 一起收，不然每換一次就多占一份。
- 著色器：`game.warm()` 在載入和暫停時先編好，要跟實際畫的時候用同一個畫布（`post.warm()`），不然編到的是用不到的版本。檢查：`PROG=1 node tools/t/cost.mjs mid 8 tj 60`。
- 不會動的東西 `matrixAutoUpdate=false`，放好位置後自己叫一次 `updateMatrix()`。之後要移動它，也要再叫一次。
- 大地圖：第一次先給 300 點的粗圖，再用 `topo.sheetSoon()` 一小段一小段畫 1500 點的。檢查：`mapslice.mjs`。
- 下載失敗用 `js/again.js` 重試兩次，沒網路就不等。存檔讀進來先過 `main.js` 的 `sane()`，種類不對的欄位換成預設值；加新的設定要寫進那裡的預設值。檢查：`steady.mjs`、`broken.mjs`。
- 上線檔：`tools/slim.mjs` 只拿掉 three 的註解和空白，不改名字；`site.mjs` 把用到的程式全部列成預先載入，`importmap` 一定要排在前面。檢查：`slim.mjs`。
- 新舊版一起玩：連線格式沒動。改 `js/net.js` 之後跑 `mix.mjs <舊版資料夾>`。
- 每秒格數那塊字：`perf.js` 的 `place()` 每半秒看畫面上有哪些東西，自己找不會重疊的地方，靠地名框近的優先；東西都沒動就不重算。小手機又開很多面板時只留一行。新加的面板放在 `#hud` 或 `#touch` 裡就會自動避開。檢查：`fpsbox.mjs`。
- 車輛和改裝是兩頁（`main.js` 的 `pCar()`、`pMod()`），共用 `show` 展示車（`onCar()`）。改完的規格用 `specs()` 跟原廠比。電腦版 `.who`（車名、換頁鍵）和 `.mtab` 都黏在上緣，`.mtab` 的 `top` 是 `.who` 的高 64 減掉內距 20；小畫面 `.who` 不黏，車名改寫在 `#carwho`。檢查：`padnav.mjs … mod`。
- 輪框（`js/wheels.js`）：原廠和改裝共用一份。`cast()` 是一組一組輻條的鋁圈，`disc()` 是沖壓鋼圈（孔真的鏤空），`twin()` 是 Thar 的雙色圈；款式都在 `STYLE`，車款的 `wheel.style` 或改裝的 `RIM` 指到名字就好。側面和孔的深色用 `line`、亮件用 `chrome`，都是輪子本來就有的材質，所以不會多畫幾批。低畫質和朋友的車（`Kit.q < 1`）自動少切幾段。- 現成車身的加工（`js/cardress.js`）：`surf()` 從外面往裡查車身表面，`seam()`／`rib()`／`word()` 把門縫、壓筋、字貼在表面上，`lamp()` 是圓頭燈。車款用 `pkg(..., { dress })` 掛上去，可以有 `mat`（材質換掉，設成 null 就不畫）、`bmat`（保桿）、`lining`（內襯頂點挪位置）、`body`、`fbump`、`rear`、`face`（輪框）。都是程式畫的，不多下載。 `smooth()` 把一片折面多的車身貼回附近最合的平面（腰線靠 `lim` 留住，`flat` 只改法線），`soften()` 只把法線重新平均。 `round()` 把範圍內的面細分磨圓（夾角大於 `deg` 的稜線留著），`flare()` 沿輪拱做整圈輪眉，`slice()` 沿平面把一種材質切成兩種。車款的 `tint` 可以給 `seat`、`inter`、`cage`（下半部另一種顏色）。 `dress.mat` 的值可以是函式（給三角形中心，回傳材質或 null），用來把模型上破掉的小塊換材質或拿掉。`F.beam`／`F.sbeam` 就是 `lamp()`／`square()`，改一個全部老車的燈都會變。- 一鍵風格：`mods.js` 的 `STYLES`（從原廠開始配，`MINE` 那幾項和車色留著），`styleOf()` 看現在剛好是哪一套。管架車沒有。- 塗裝在 `carkit.js` 的 `PNT` 用車身座標畫，高度都是腰線到車底的比例，新車不用對位置；`uDz.z` 是側條往上折的地方。哪台車可以選哪種在 `picks()`；`build()` 會把這台不能用的換成素色。- 車頂燈、引擎蓋小燈照地面：不加新的燈，`sky.js` 的 `lamps()` 把頭燈那盞改寬、改遠（`aux`），頭燈撞壞時 `aux` 那份還亮。檢查：`node tools/t/lamp.mjs`。
- 現成車身的加工（`js/cardress.js`）：`surf()` 從外面往裡查車身表面，`seam()`／`rib()`／`word()` 把門縫、壓筋、字貼在表面上，`lamp()` 是圓頭燈。車款用 `pkg(..., { dress })` 掛上去，可以有 `mat`（材質換掉，設成 null 就不畫）、`bmat`（保桿）、`lining`（內襯頂點挪位置）、`body`、`fbump`、`rear`、`face`（輪框）。都是程式畫的，不多下載。 `smooth()` 把一片折面多的車身貼回附近最合的平面（腰線靠 `lim` 留住，`flat` 只改法線），`soften()` 只把法線重新平均。 `round()` 把範圍內的面細分磨圓（夾角大於 `deg` 的稜線留著），`flare()` 沿輪拱做整圈輪眉，`slice()` 沿平面把一種材質切成兩種。車款的 `tint` 可以給 `seat`、`inter`、`cage`（下半部另一種顏色）。 `dress.mat` 的值可以是函式（給三角形中心，回傳材質或 null），用來把模型上破掉的小塊換材質或拿掉。`F.beam`／`F.sbeam` 就是 `lamp()`／`square()`，改一個全部老車的燈都會變。
- 「低」的地面圖：`data/tex/s/` 是 512 的小圖，`tools/texsmall.py` 從 `data/tex/` 的原圖縮出來（原圖改了要重跑，內容變了要換檔名）。凹凸圖存成直排三張灰階，`materials.js` 的 `small()` 再拼回去，因為 WebP 存彩色會把凹凸糊掉一半。只有「低」會抓；存過大圖的人直接用大圖；中、高、極致一定抓大圖，沒網路時才拿小圖頂著（`W.lowTex`）。檢查：`lowtex.mjs`。
