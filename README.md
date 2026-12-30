# 台灣攀岩車

在瀏覽器玩的越野攀岩遊戲。地形用內政部 20 公尺數值地形模型、衛星影像與真實河流林道，1:1 還原台灣 27 個越野地點，有 14 台熱門越野車。

- 手機、平板、電腦都能玩；手機請橫拿，iPhone 建議用「加入主畫面」開啟
- **RC 遙控車模式**：站在旁邊的視角、無刷馬達直驅、放油門就煞住、前後軸鎖死；也可以切成真車
- 改裝分性能、輪子、外觀、心情件四類（輪胎、升高、輪圈、彩繪、車頂帳、底盤燈、小鴨、黑熊備胎蓋等）
- 轉向可選滑桿、方向盤、左右鍵、傾斜；自排或手排；關／近燈／遠燈
- 翻車時一鍵回正；「找石頭」會把車帶到附近適合爬的石頭堆；暫停畫面有爬坡與側傾紀錄

## 資料夾
- `docs/`：網站本體（GitHub Pages 提供的就是這裡），由 `node tools/site.mjs docs` 產生
- `js/`、`css/`、`index.html`：原始碼；`data` 指到 `docs/data`
- `tools/`：資料製作與測試工具；開發筆記在 `NOTES.md`

本機執行：在這個資料夾執行 `python3 -m http.server`，再開 `http://localhost:8000`

## 資料來源
內政部 20 公尺網格數值地形模型（經 OsmHackTW/terrain-rgb）；Copernicus Sentinel-2；ESA WorldCover 2021（CC BY 4.0）；© OpenStreetMap contributors；Overture Maps。3D 引擎 three.js（MIT）。

車名與商標屬各原廠所有，本專案為非官方的個人作品。
