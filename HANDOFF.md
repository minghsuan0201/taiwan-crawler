# 交接說明（2026-12-31）

接手先看這份，細節在 `NOTES.md`，檢查腳本在 `tools/t/README.md`。

## 目前狀態
- 遊戲網址：https://minghsuan0201.github.io/taiwan-crawler/ （GitHub Pages 讀 `docs/`，網址不能變）。
- **線上版是 20 台車**，最後一次上線是新得利卡（commit `18554a7`，12/31），有變的線上檔案比對過，跟 `docs/` 一樣。
- Claude 裡另有一份同樣的遊戲「台灣攀岩車」（私人、沒有連線功能），已更新成同一版。
- **「草懸空」修好了、還沒上線**（`js/veg.js`），等使用者看照片說好。車的清單剩 Patrol（模型來源不清楚，要先查）。

## 上線步驟（下次用）
1. `node tools/t/load.mjs`，每台都要能載入。
2. `node tools/site.mjs docs` 重建線上檔。
3. 看過 `git diff --stat`，commit、推到 main（直接推，不開 PR），等 GitHub Pages 跑完。
4. 用 curl 抓線上有變的檔，跟 `docs/` 比對。
5. 更新 Claude 那份：只換有變的檔（`sw.js` 不用），標題與分享設定不動。
6. 更新這份說明。

## 新的 Gladiator（已上線）
- 模型：ostinez「Jeep Gladiator 2019」，CC BY 4.0，作者自己用 Maya 建的，沒標 NoAI。作者已寫在操作說明與 README。
- 轉檔：`node tools/carpack.mjs gladiator 來源.glb` → `data/car/gladiator-1.bin`（575 KB，已上線，再改內容要換檔名）。模型偏寬，左右另外縮（`sx`）；沒有貼圖，材質照零件名稱分；貨斗內襯、內飾、輪拱裡面是切出來的。對齊尺寸在 `X.gladiator.pk`。
- 跟舊的不同：拿掉貨斗防滾架，輪圈改成銀色，貨斗蓋沒放（要開斗才能放配件）。底盤、車軸、輪胎仍是遊戲自己的。
- 測過：20 台都能載入；其他 19 台外形雜湊不變；車損與還原、石頭穿模、跟 Jimny 互撞、拖貨拖車、每個配件、手機低畫質進遊戲。全車三角形電腦 226k→165k、手機 171k→145k。
- `dfix.mjs` 那次車子剛好沒撞到東西，所以「真的開去撞」沒測到；車損是用 `dmg.mjs`、`dshot.mjs` 直接給撞擊測的。
- 上線前檢查也跑過：兩人連線互看與互撞、RC 石頭穿模、離線開啟、從線上版更新到新版，都沒有錯誤。
- **沒測到**：真的手機與顯示卡、不同網路之間的連線、真的 RC 開一段路。
- 小瑕疵：駕駛座看左前柱，有一條很細的虛線透光。

## 草懸空（修好，等使用者說好才上線）
- 原因：鏡頭和車之間的植物會逐點淡掉（`uCut`），芒草只剩草尖和碎點浮在空中，影子還在。
- 改法：4 公尺以下的植物改成整株往根部縮低（`POSE` 後半段，影子一起縮）；大樹維持逐點淡化。拍照模式不縮。
- 沒測到：真的手機；大樹被淡掉時仍可能只剩一部分樹冠。

## 新的得利卡（已上線）
- 模型：kekomag「Mitsubishi l300 1993 Lowpoly」，CC BY 4.0，沒有 NoAI 標籤，標籤寫 Blender、說明寫歡迎用在自己的專案。作者已寫在操作說明與 README。原本找的 Ilya「Mitsubishi Delica」稜角太多，沒用。
- 轉檔：`node tools/carpack.mjs delica 來源.glb` → `data/car/delica-1.bin`（208 KB）。已上線，再改內容要換檔名。零件對照在 `deli()`。
- 原模型是短軸，兩軸中間拉長到遊戲的 2.43 公尺；規格沒改。原檔車身和一側的燈面朝裡，轉檔時翻正；車頂、車頭、門縫是從車身切出來的（車頂色、引擎蓋色才有作用）。`D.gy` 是新加的，設底盤燈高度。
- 跟舊的不同：沒有側邊飾條、黑色輪眉、後爬梯（改裝的爬梯還能裝）、保桿霧燈；輪圈改銀色。防撞桿和側踏是遊戲自己的，留著。
- 測過：20 台都能載入、其他 19 台外形雜湊不變；車損與還原、石頭穿模（含 RC）、跟 Jimny 互撞、拖貨拖車、每個配件、兩人連線互撞、離線、從線上版更新、手機低畫質進遊戲、真實地形四個地點各 30 秒沒翻沒卡。
- 三角形：電腦 187k→132k，手機 149k→111k。石頭停在車身上最多陷入 5 公分（舊的一樣），RC 7 公分（舊的沒比）。
- **沒測到**：真的手機與顯示卡、不同網路連線；`dfix.mjs` 沒撞到東西，車損是直接給撞擊測的。

## 新 Defender 110（已上線）
- 模型：PROJECT CAR90（samuelcarvalho）「Land Rover Defender - Edition Grasmere Green」，CC BY 4.0，沒有 NoAI 標籤，標籤寫 Blender、說明寫可給遊戲開發用；沒寫是不是全部自己建的。作者已寫在操作說明與 README。
- 轉檔：`node tools/carpack.mjs defender 來源.glb` → `data/car/defender-1.bin`（1.16 MB），已上線，再改內容要換檔名。原檔 68 萬面，小零件在 `R` 那張表逐項減面；零件對照在 `defn()`，沒列到的就丟掉（字樣、廠徽、車牌、座椅、煞車、備胎蓋）。`LIST=零件編號` 可以列出每塊的範圍。
- 規格沒改。座椅與儀表台位置往後移，駕駛座才看得到後照鏡；`int.fz` 是新加的，設車內地板後緣。
- 測過：20 台都能載入、其他 19 台外形雜湊不變；車損與還原、石頭穿模（含 RC）、跟 Jimny 互撞、拖貨拖車、每個配件、兩人連線互看互撞、離線、從線上版更新、手機低畫質進遊戲、真實地形四個地點各 30 秒沒翻沒卡。
- 三角形：電腦 219k→203k，手機 174k→182k（多約 5%）。
- 石頭停在車身上最多陷入 5 公分（舊車 1 公分），行進間最深 7 公分，在其他車的範圍內。
- **沒測到**：真的手機與顯示卡、不同網路連線；`dfix.mjs` 那次沒撞到東西，車損是直接給撞擊測的。
- 水箱罩右邊有一塊空白橢圓，是原本放廠徽的底座。

## 新的四門 Bronco（已上線）
- 模型：neshallads「Bronco Car Animation (Red)」，CC BY 4.0，頁面沒有 NoAI 標籤；頁面沒寫怎麼做的，看不出是不是從別的遊戲拆的。作者已寫在操作說明與 README。
- 轉檔：`node tools/carpack.mjs bronco 來源.glb` → `data/car/bronco-1.bin`（817 KB）。已上線，再改內容要換檔名。零件名稱分不出來，材質照「面數＋位置」分（`bron()`），沒讀貼圖。拿掉引擎、座椅、儀表台、車頂桿、FORD 字樣；內飾是車殼往內縮 1.2 公分做的；左後照鏡外移 1.75 公分才對稱。
- 規格（`js/vehicles.js`）：軸距 2.949、縱向通過角 26（原廠 35 吋胎四門 26.3，接近 43.2、離去 37）。**車重 2230 公斤、車長 4.5、車高 1.86 是估的**：查到的四門原廠車重是 Wildtrak 約 2154 公斤，沒查到 Badlands Sasquatch 的。
- 測過：20 台都能載入、其他 19 台外形雜湊不變；車損與還原、真的開去撞再回正、石頭穿模（含 RC）、跟 Jimny 互撞、拖貨拖車、每個配件、兩人連線互看互撞、離線、從線上版更新、手機低畫質進遊戲。真實地形四個地點各開 40 秒沒翻沒卡（舊兩門版在地點 3 翻兩次）。
- 三角形：電腦 214k→200k，手機 165k→176k（多約 7%）。
- **沒測到**：真的手機與顯示卡、不同網路連線、一人舊版一人新版連線（車身長度會不同）。
- 小瑕疵：車內門板下緣、行李廂內側看得到車身色。

## 威利斯攀岩車做了什麼
- 模型：Rustam T（rust6989）「Willys mountain buggy 1」，CC BY 4.0，作者寫在操作說明與 README。
- 懸吊、連桿、避震、傳動軸跟著輪子動（`js/rig.js`）；車色、車架顏色、泥巴、車損、車燈、儀表、配件、拖車、RC、朋友看到的粗版都接好。
- 順便修好：還沒進遊戲前，每台車右後燈偏暗、玻璃有裂痕。
- 測過：其他 19 台外形雜湊不變、抽三台物理逐格一致；撞石頭、互撞、拖車（含 RC）、每種配件、車損與回正、換車、三人連線看車況、離線開啟、從舊版更新。模擬手機每格中位 16.5 毫秒，管架攀岩車 15 毫秒。
- **沒測到**：真的手機與顯示卡順不順、引擎聲聽起來像不像、不同網路之間的連線。

## 還沒做
一次做一台，做好先拍照給使用者看，說好才上線。使用者說先停，**沒有說要開始前不要動下一台**。每台下載後先查來源與授權。12/31 查過 Sketchfab 頁面：下面每台都標 CC BY 4.0、可下載，標籤沒看到 NoAI；但沒查是不是從別的遊戲拆的。得利卡的標籤有 `nfs`，Patrol 的說明沒寫怎麼做的，這兩台動工前要先查清楚。

換掉現有車身：
| 車 | Sketchfab（前面加 `https://sketchfab.com/`） | 注意 |
|---|---|---|
| Gladiator | `3d-models/jeep-gladiator-2019-3036e734a0944821aca8d4434abf4936` | 完成，已上線 |
| Bronco | `3d-models/bronco-car-animation-red-0f5a7d85d82540ab9436527fb8bbe4f7` | 完成，已上線 |
| 新 Defender | `3d-models/land-rover-defender-edition-grasmere-green-b7596dc0abc749c3b076d1f830715a54` | 完成，已上線 |
| Patrol | `3d-models/nissan-patrol-y60-2443ad8459e144edb02b063510b1a6be` | 來源不清楚，要先查 |
| 得利卡 | `3d-models/mitsubishi-delica-9c23175b6f034fe292c0b5cdfddaa11a` | |
| Hummer H1 | `3d-models/hummer-h1-retry-school-580511d3b2df43f2bd2edda79655428c` | |

新增的車：
| 車 | Sketchfab |
|---|---|
| 二戰 Willys | `3d-models/willy-jeep-b635f6d5a7a045cf9bae3cc71952cd23` |
| 1997 Wrangler | `3d-models/jeep-wrangler-1997-reworked-00e6dba30cdd47eeb37a5a0a4d79d084` |
| FJ40 | `3d-models/toyota-land-cruiser-cbcbd901e8874205b5be294fa3dd3df2` |
| 1983 Hilux | `3d-models/toyota-hilux-1983-d874f5e016fe41bd8461adb0c6d41ede` |
| Land Rover Series III | `3d-models/land-rover-series-iii-ca52577d95004b1db1b0c10861bbf9cd` |
| 1991 Range Rover | `3d-models/range-rover-classic-1991-low-poly-2c87d94df1324140898607df63eda695` |
| Lada Niva | `3d-models/good-old-niva-93fc33be25e34b44b205c5b962d66e61` |
| 1998 Pajero | `3d-models/mitsubishi-pajero-1998-4x4-335c7377813a4ff682a3e5d7a676852a` |

其他：
- 開場會先載完所有車的模型（現在約 2 MB），再多幾台要改成選到才載。
- 連線測試時發現：朋友看到的車色跟自己看到的不同（橘色 Gladiator 變白色，Wrangler 也一樣，所以不是換模型造成的）。看起來是還沒自己挑過車色時沒把預設色送出去，還沒查證、還沒修，從 `js/net.js` 的 `cleanCar` 看起。
- 提過但使用者沒要求：跟朋友比賽、新手引導。
- 小事寫在 `NOTES.md` 最後的「有空再做」。

## 注意事項
- 玩家一直在玩線上版：沒測完不要上線。改 `js/` 不影響線上，跑 `tools/site.mjs docs` 再推才會。
- `data/` 的檔在玩家那邊永久快取，上線後內容有改就要換檔名（例如 `willys-2.bin`）。
- 不要重跑 `tools/resolve.mjs`，會蓋掉手動調過的起點。
- repo 是公開的：不要寫入個人資料、金鑰。不要改 repo 的公開設定。
- 模型只用授權清楚的：從別的遊戲拆出來的、標 NoAI 的都不能用。作者要寫進操作說明與 README。
- Sketchfab 金鑰已經存在雲端環境的網路金鑰設定裡，測過可以下載：`GET https://api.sketchfab.com/v3/models/<編號>/download` 取 `glb.url`，不用自己加標頭，也不要把金鑰寫進任何檔案。
- 模型轉檔：`MESHOPT=<meshoptimizer 的 index.js> node tools/carpack.mjs <d90|willys|gladiator> 來源.glb`。原始 glb 沒放進 repo，要用再下載。
- 塗裝要寫實、不花俏；不要做 GTA 那種角色或空中前後傾；帶路箭頭要能開關；加效果不能讓手機變卡（使用者手機橫著玩，寬約 750）。
- 回覆使用者用繁體中文、白話、簡短。測不到的事要直接說沒測。
- 瀏覽器檢查要先在專案根目錄開 `python3 -m http.server 8137`；連線檢查另開 `tools/t/ps.mjs`；拍照存到 `out/`（不進 git，要先建資料夾）。
