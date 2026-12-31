# 交接說明（2026-12-31）

接手先看這份，細節在 `NOTES.md`，檢查腳本在 `tools/t/README.md`。

## 目前狀態
- 遊戲網址：https://minghsuan0201.github.io/taiwan-crawler/ （GitHub Pages 讀 `docs/`，網址不能變）。
- **線上版是 19 台車**，最後一次上線是新的 Defender 90（commit `0f5b18c`）。
- **威利斯攀岩車（第 20 台，`willys`）做好、測完了，但還沒上線。** 原始碼在 main（commit `d4b55e5`），`docs/js` 沒重建，所以玩家還看不到。使用者已經要求直接上線、不用再等照片確認；上線指令被工具的自動權限檢查擋下，要使用者放行才能執行。
- Claude 裡另有一份同樣的遊戲「台灣攀岩車」（私人、沒有連線功能），也還停在 19 台。

## 下一步：把威利斯攀岩車上線
1. `node tools/t/load.mjs`，要看到 20 台都能載入。
2. `node tools/site.mjs docs` 重建線上檔。
3. 看過 `git diff --stat`，commit、推到 main（直接推，不開 PR），等 GitHub Pages 跑完。
4. 用 curl 抓線上的 `js/*.js` 與 `data/car/willys-1.bin`，跟 `docs/` 比對。
5. 更新 Claude 那份：只換有變的檔，標題與分享設定不動；`js/rig.js`、`data/car/willys-1.bin` 是新檔。
6. 更新這份說明。

## 威利斯攀岩車做了什麼
- 模型：Rustam T（rust6989）「Willys mountain buggy 1」，CC BY 4.0，作者寫在操作說明與 README。
- 懸吊、連桿、避震、傳動軸跟著輪子動（`js/rig.js`）；車色、車架顏色、泥巴、車損、車燈、儀表、配件、拖車、RC、朋友看到的粗版都接好。
- 順便修好：還沒進遊戲前，每台車右後燈偏暗、玻璃有裂痕。
- 測過：其他 19 台外形雜湊不變、抽三台物理逐格一致；撞石頭、互撞、拖車（含 RC）、每種配件、車損與回正、換車、三人連線看車況、離線開啟、從舊版更新。模擬手機每格中位 16.5 毫秒，管架攀岩車 15 毫秒。
- **沒測到**：真的手機與顯示卡順不順、引擎聲聽起來像不像、不同網路之間的連線。

## 還沒做
一次做一台，做好先拍照給使用者看，說好才上線。使用者說先停，**沒有說要開始前不要動下一台**。每台下載後先查來源與授權。

換掉現有車身：
| 車 | Sketchfab（前面加 `https://sketchfab.com/`） | 注意 |
|---|---|---|
| Gladiator | `3d-models/jeep-gladiator-2019-3036e734a0944821aca8d4434abf4936` | |
| Bronco | `3d-models/bronco-car-animation-red-0f5a7d85d82540ab9436527fb8bbe4f7` | 模型是四門，我們的是兩門 |
| 新 Defender | `3d-models/land-rover-defender-edition-grasmere-green-b7596dc0abc749c3b076d1f830715a54` | |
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
- 提過但使用者沒要求：跟朋友比賽、新手引導。
- 小事寫在 `NOTES.md` 最後的「有空再做」。

## 注意事項
- 玩家一直在玩線上版：沒測完不要上線。改 `js/` 不影響線上，跑 `tools/site.mjs docs` 再推才會。
- `data/` 的檔在玩家那邊永久快取，上線後內容有改就要換檔名（例如 `willys-2.bin`）。
- 不要重跑 `tools/resolve.mjs`，會蓋掉手動調過的起點。
- repo 是公開的：不要寫入個人資料、金鑰。不要改 repo 的公開設定。
- 模型只用授權清楚的：從別的遊戲拆出來的、標 NoAI 的都不能用。作者要寫進操作說明與 README。
- Sketchfab 金鑰已經存在雲端環境的網路金鑰設定裡，測過可以下載：`GET https://api.sketchfab.com/v3/models/<編號>/download` 取 `glb.url`，不用自己加標頭，也不要把金鑰寫進任何檔案。
- 模型轉檔：`MESHOPT=<meshoptimizer 的 index.js> node tools/carpack.mjs <d90|willys> 來源.glb`。原始 glb 沒放進 repo，要用再下載。
- 塗裝要寫實、不花俏；不要做 GTA 那種角色或空中前後傾；帶路箭頭要能開關；加效果不能讓手機變卡（使用者手機橫著玩，寬約 750）。
- 回覆使用者用繁體中文、白話、簡短。測不到的事要直接說沒測。
- 瀏覽器檢查要先在專案根目錄開 `python3 -m http.server 8137`；連線檢查另開 `tools/t/ps.mjs`；拍照存到 `out/`（不進 git，要先建資料夾）。
