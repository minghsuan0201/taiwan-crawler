# 台灣攀岩車

在瀏覽器玩的越野攀岩遊戲。地形用內政部 20 公尺數值地形模型、衛星影像與真實河流林道，1:1 還原台灣 27 個越野地點，有 20 台熱門越野車。

- 手機、平板、電腦都能玩；手機請橫拿，iPhone 建議用「加入主畫面」開啟
- **RC 遙控車模式**：站在旁邊的視角、無刷馬達直驅、放油門就煞住、前後軸鎖死；也可以切成真車
- 改裝分性能、輪子、外觀、配件、心情件五類（輪胎、升高、輪圈、寫實塗裝、車頂帳、拖車、獨木舟、腳踏車、脫困板、動物駕駛與副駕、搖頭狗、招財貓、後照鏡吊飾、車頭娃娃、車門號碼、五種喇叭聲等）
- 轉向可選滑桿、方向盤、左右鍵、傾斜；自排或手排；關／近燈／遠燈
- 過門、計時路線、自由探索三種玩法，「帶路箭頭」可以隨時開關
- 畫質低、中、高、極致四級，會依顯示卡或手機晶片自動選
- 車身是實心的，石頭和樹都會擋住；音量可分引擎、碰撞、環境、音樂調整（喇叭鈕，或鍵盤 `[` `]`，`U` 靜音）
- 車損：會凹、會刮花，玻璃會裂、燈會壞；按回正全部修好，設定裡可以關
- 翻車時一鍵回正；「找石頭」會把車帶到附近適合爬的石頭堆；暫停畫面有爬坡與側傾紀錄

## 資料夾
- `docs/`：網站本體（GitHub Pages 提供的就是這裡），由 `node tools/site.mjs docs` 產生
- `js/`、`css/`、`index.html`：原始碼；`data` 指到 `docs/data`
- `tools/`：資料製作與測試工具；開發筆記在 `NOTES.md`

本機執行：在這個資料夾執行 `python3 -m http.server`，再開 `http://localhost:8000`

## 資料來源
內政部 20 公尺網格數值地形模型（經 OsmHackTW/terrain-rgb）；Copernicus Sentinel-2；ESA WorldCover 2021（CC BY 4.0）；© OpenStreetMap contributors；Overture Maps。3D 引擎 three.js（MIT）。Defender 90 車身模型：「Land Rover Defender 90 Lowpoly」，作者 [kekomag](https://sketchfab.com/3d-models/land-rover-defender-90-lowpoly-88e5f30687ec4d508cebafa876e014d6)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，有修改（拆件、換材質、減面）。 Jeep Gladiator 車身模型：「Jeep Gladiator 2019」，作者 [ostinez](https://sketchfab.com/3d-models/jeep-gladiator-2019-3036e734a0944821aca8d4434abf4936)，CC BY 4.0，有修改（拆件、換材質、調整寬度）。 Ford Bronco 車身模型：「Bronco Car Animation (Red)」，作者 [neshallads](https://sketchfab.com/3d-models/bronco-car-animation-red-0f5a7d85d82540ab9436527fb8bbe4f7)，CC BY 4.0，有修改（拆件、換材質、去掉引擎內裝）。 Land Rover Defender 110 車身模型：「Land Rover Defender - Edition Grasmere Green」，作者 [PROJECT CAR90（samuelcarvalho）](https://sketchfab.com/3d-models/land-rover-defender-edition-grasmere-green-b7596dc0abc749c3b076d1f830715a54)，CC BY 4.0，有修改（拆件、換材質、減面、去掉內裝與字樣）。 中華得利卡車身模型：「Mitsubishi l300 1993 Lowpoly」，作者 [kekomag](https://sketchfab.com/3d-models/mitsubishi-l300-1993-lowpoly-238d45dfd1db4fb6bf5af6e53106875b)，CC BY 4.0，有修改（拆件、換材質、軸距加長、去掉內裝）。 Nissan Patrol 車身模型：「KAM60 Trail — Off-Road SUV (Nissan Safari Y60)」，作者 [SamopalMan](https://sketchfab.com/3d-models/8aa8996faca240bea62bde98e0cb7832)，CC BY 4.0，有修改（拆件、換材質、去掉字樣）。 Hummer H1 車身模型：「Hummer H1 (Retry School)」，作者 [voxel_cg](https://sketchfab.com/3d-models/hummer-h1-retry-school-580511d3b2df43f2bd2edda79655428c)，CC BY 4.0，有修改（拆件、換材質、減面）。 Ford Ranger Raptor 車身模型：「Ford ranger raptor」，作者 [haraldina](https://sketchfab.com/3d-models/ford-ranger-raptor-fffd6f07668a467095718c5e062348e2)，CC BY 4.0，有修改（拆件、換材質、調整比例）。 Land Rover 三代 車身模型：「Land Rover Series III」，作者 [m8mazay](https://sketchfab.com/3d-models/land-rover-series-iii-ca52577d95004b1db1b0c10861bbf9cd)，CC BY 4.0，有修改（拆件、換材質、加備胎和燈）。 Jeep Wrangler TJ 車身模型：「Jeep wrangler 1997 "Reworked"」，作者 [MojoLeeDa（moco80）](https://sketchfab.com/3d-models/jeep-wrangler-1997-reworked-00e6dba30cdd47eeb37a5a0a4d79d084)，CC BY 4.0，有修改（拆件、換材質、減面）。 Mitsubishi Pajero 車身模型：「Mitsubishi pajero 1998 4x4」，作者 [haraldina](https://sketchfab.com/3d-models/mitsubishi-pajero-1998-4x4-335c7377813a4ff682a3e5d7a676852a)，CC BY 4.0，有修改（拆件、換材質、調整比例）。 Lada Niva 車身模型：「Good Old Niva」，作者 [Ivaskiv Grigory（Livagof）](https://sketchfab.com/3d-models/good-old-niva-93fc33be25e34b44b205c5b962d66e61)，CC BY 4.0，有修改（拆件、換材質、調整比例）。 威利斯攀岩車模型：「Willys mountain buggy 1」，作者 Rustam T（rust6989），CC BY 4.0，https://sketchfab.com/3d-models/willys-mountain-buggy-1-f536a233a3d84735ab4b967f90e212db （拆件、換材質、減面，懸吊改成會動的）。

車名與商標屬各原廠所有，本專案為非官方的個人作品。
