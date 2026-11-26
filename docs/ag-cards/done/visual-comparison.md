# 任務卡：visual-comparison（視覺比較稿）

分支：`gemini/visual-comparison`
狀態：完成（D31：A1、B1、C1、D1＋D2）

## 目的
做一頁靜態比較稿，讓 Siou 看實物挑視覺：底圖、配色、重要景點標記、卡片版型。每個選項標代號（A1、B2…），Siou 會回「A3、B1、C2、D1」這樣的組合。這不是正式網站，不需要互動邏輯。

## 可以改的檔案
- `prototypes/visual-comparison.html`（新增，單一檔案，CSS／JS 寫在裡面）
- 本任務卡底部的「回報」

## 規格
先讀 `CLAUDE.md`、`docs/spec.md`。

### 共通
- Leaflet `1.9.4`，從 unpkg 載入：`https://unpkg.com/leaflet@1.9.4/dist/leaflet.css`、`.../leaflet.js`
- 字型、設計變數兩層結構照 `CLAUDE.md`；每組配色是一組 `--palette-*`，語意層 `--color-*` 指向它
- 頁面本身用 B1 配色；每個區塊有標題與一句說明
- 版面在 390px 與 1280px 寬都要正常
- 每張地圖右下角顯示該底圖要求的來源標示（attribution）

### 標記資料（所有地圖共用）
| 名稱 | 類型 | 緯度 | 經度 |
|---|---|---|---|
| 布拉格 | 主要城市 | 50.0875 | 14.4214 |
| 維也納 | 主要城市 | 48.2082 | 16.3738 |
| 布達佩斯 | 主要城市 | 47.4979 | 19.0402 |
| 斯徒加特 | 次要城市 | 48.7758 | 9.1829 |
| 慕尼黑 | 次要城市 | 48.1351 | 11.5820 |
| 薩爾斯堡 | 次要城市 | 47.8095 | 13.0550 |
| 薩爾茲卡默古特湖區 | 郊外 | 47.5622 | 13.6493 |
| 瓦豪河谷 | 郊外 | 48.3800 | 15.4200 |
| 黑森林 | 郊外 | 48.7606 | 8.2398 |
| 國王湖 | 郊外 | 47.5537 | 12.9845 |
| 庫倫洛夫 | 郊外 | 48.8127 | 14.3175 |
| 多瑙河灣 | 郊外 | 47.7930 | 18.9600 |
| 布拉格機場 | 機場 | 50.1008 | 14.2600 |
| 維也納機場 | 機場 | 48.1103 | 16.5697 |
| 布達佩斯機場 | 機場 | 47.4369 | 19.2556 |
| 慕尼黑機場 | 機場 | 48.3538 | 11.7861 |
| 法蘭克福機場 | 機場 | 50.0379 | 8.5622 |

全區視野：涵蓋上表所有點（`fitBounds`，留邊距）。

### A｜底圖（6 張小地圖，2 欄或 3 欄排列，手機 1 欄）
| 代號 | 底圖 | 濾鏡 |
|---|---|---|
| A1 | OpenStreetMap 標準 `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | 無 |
| A2 | 同 A1 | 暖調低彩度：`grayscale(.5) sepia(.25) brightness(1.05)` 套在圖磚層 |
| A3 | CARTO Positron `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png` | 無 |
| A4 | 同 A3 | `sepia(.3) saturate(.8)` |
| A5 | CARTO Voyager `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png` | 無 |
| A6 | 同 A5 | `grayscale(.4) sepia(.2)` |

每張都放全部標記（用 B1 的標記色），可以縮放拖曳。另外各附一張放大到布拉格市中心（約 zoom 14）的版本，看城市層級的效果（可做成每張地圖下方一顆「看布拉格」按鈕切換視野）。

### B｜配色（3 組，每組畫同一套示意元件）
示意元件：一張布拉格城市卡（標題「布拉格 Praha」、一句簡介、「建議 3 晚」、直飛標籤、主圖用灰色色塊代替並寫「照片」）、一顆〔這個想去〕按鈕的一般與已加入兩種狀態、一排地圖標記圖例（主要城市、次要城市、郊外、機場）。

| 色票 | B1 草案 | B2 酒紅主題 | B3 TT 原樣 |
|---|---|---|---|
| 頁面底色 | #f5f2ea | #f5f2ea | #f5f2ea |
| 卡片底色 | #fbf6ea | #fbf6ea | #eae3d7 |
| 主要文字 | #231f1a | #231f1a | #231f1a |
| 次要文字 | #5f5649 | #5f5649 | #5f5649 |
| 想去按鈕（一般） | #ab452b 底、白字 | #7a3b2b 底、白字 | #ab452b 底、白字 |
| 已加入 | #e2cfc6 底、主要文字色 | #e2c9b4 底、主要文字色 | #e2cfc6 底、主要文字色 |
| 標記：主要城市 | #7a3b2b | #6a3124 | #a92330 |
| 標記：次要城市 | #75675b | #75675b | #7d7468 |
| 標記：郊外 | #6c7a3a | #6c7a3a | #207926 |
| 標記：機場 | #4b4a9e | #4b4a9e | #4b4a9e |

### C｜重要景點標記（4 種，畫在同一份布拉格景點列表上）
列表（★ 為重要）：布拉格城堡★、查理大橋★、舊城廣場與天文鐘★、猶太區、伏爾塔瓦河遊船、佩特任山纜車。分組標題：「宮殿城堡」「地標與廣場」「遊船」「觀景點」照常理分。每列右側有疲累程度小標籤（輕鬆／普通／較累）。
| 代號 | 做法 |
|---|---|
| C1 | 名稱前加星號 |
| C2 | 名稱改用 B1 的主要城市色（酒紅） |
| C3 | 名稱後加小標籤「必看」 |
| C4 | 重要的排在組內最前面並加粗 |

### D｜卡片版型（用 B1、C1）
| 代號 | 做法 |
|---|---|
| D1 | 手機：390×780 的手機外框，上半是地圖（可用 A3），下半是從底部滑出的城市卡，卡片頂端有拖曳把手與「上一層」、麵包屑 |
| D2 | 電腦：1280 寬的畫面縮小示意，左側地圖、右側 380px 側欄放城市卡 |

## 完成條件
- 用 `python3 -m http.server`（在 repo 根目錄）開 `http://localhost:8000/prototypes/visual-comparison.html` 能正常顯示（OpenStreetMap 圖磚在 `file://` 下可能因缺少 Referer 被擋，所以用本機伺服器測）
- 瀏覽器開發者工具 Console 沒有錯誤
- 390px 與 1280px 寬都檢查過
- 查 CARTO 底圖的免費使用條件，寫進回報（附來源網址）

## 回報

### 1. 做了什麼
- 新增單一檔案 `prototypes/visual-comparison.html`（內含完整 HTML／CSS／JS），從 unpkg 載入 Leaflet `1.9.4`。
- 依 `CLAUDE.md` 實作兩層設計變數結構：
  - 色票層 `--palette-*`（定義 B1、B2、B3 三組色票與邊框、佔位輔助色票）與基礎字型、字級、間距、圓角變數。
  - 語意層 `--color-*`（頁面預設指向 B1 色票；B 區透過 `.theme-b1`、`.theme-b2`、`.theme-b3` 切換語意層指向對應色票），所有元件皆只引用語意層與設計變數。
  - 字型採用系統無襯線字型，英文地名（`Praha`）使用 `Georgia, serif`。
- **A｜底圖（A1～A6）**：建立 6 張互動式 Leaflet 地圖（電腦 3 欄、平板 2 欄、手機 1 欄），放入全部 17 個標記（主要城市、次要城市、郊外、機場，使用 B1 標記色）並以 `fitBounds` 涵蓋全區；在圖磚層（`.leaflet-tile-pane`）套用各代號指定的 CSS `filter`；每張地圖下方附「看布拉格（Zoom 14）／回全區視野」切換按鈕，右下角皆顯示對應 attribution。
- **B｜配色（B1～B3）**：並排呈現 B1 草案、B2 酒紅主題、B3 TT 原樣三組色票，每組皆繪製布拉格城市卡（標題「布拉格 Praha」、一句簡介、「建議 3 晚」、「台灣直飛」標籤、灰色「照片」色塊）、〔這個想去〕一般與已加入兩種按鈕狀態，以及 4 類地圖標記圖例。
- **C｜重要景點標記（C1～C4）**：以布拉格 6 個景點依「宮殿城堡」「地標與廣場」「遊船」「觀景點」分組，每列右側加上疲累程度小標籤（輕鬆／普通／較累），分別實作 C1（星號 `★`）、C2（B1 主要城市酒紅色）、C3（「必看」小標籤）、C4（組內排最前並加粗）。
- **D｜卡片版型（D1～D2）**：採用 B1 配色與 C1 星號標記，實作 D1（390×780 手機外框，上半地圖、下半從底部滑出的城市卡，含頂端拖曳把手、麵包屑「全區 › 布拉格」與「← 上一層」按鈕）與 D2（1280×760 電腦畫面等比縮小示意，左側地圖、右側 380px 側欄放城市卡）。因實測發現 CARTO 未帶 API Key 時會回傳佔位警告圖磚，D1 與 D2 的示意地圖改用 A2（OpenStreetMap 暖調低彩度）以確保版型預覽時能看到正常街道底圖。

### 2. 沒做什麼
- 未實作正式網站的跨層級點擊導覽、網址 `#` 狀態同步、`localStorage` 想去列表儲存與 Google 表單預填連結（任務卡明訂本頁為靜態視覺比較稿，不需正式網站互動邏輯）。
- 未修改任務卡「可以改的檔案」以外的任何檔案。

### 3. 疑問
- **CARTO 底圖現在強制要求 API Key**：實測發現 `basemaps.cartocdn.com` 目前對未帶 `?key=YOUR_KEY` 的請求雖然回傳 HTTP 200 PNG，但圖片內容全部是寫著 `"API KEY REQUIRED carto.com/basemaps/apikey"` 的白底斜字警告圖磚（A3～A6 皆會看到此浮水印）。由於 `AGENTS.md` 規定「不放任何金鑰」，且網站將公開於 GitHub Pages，請問主線是否傾向改選 **A1／A2（OpenStreetMap 標準圖磚＋CSS 濾鏡，免金鑰）**，或是要另外註冊免費 CARTO Basemaps API Key（限制網域）？

### 4. 每個完成條件怎麼驗證的
- **`python3 -m http.server` 開啟測試**：在 worktree 根目錄啟動 `python3 -m http.server 8000`，以瀏覽器開啟 `http://localhost:8000/prototypes/visual-comparison.html`，確認 A、B、C、D 四大區塊皆正常渲染，點擊「看布拉格（Zoom 14）」可切換至布拉格市中心（Zoom 14）並切回全區（17 點）。
- **瀏覽器開發者工具 Console 沒有錯誤**：透過瀏覽器檢查 Console Error 數量為 `0`，所有圖磚與 Leaflet 資源皆完成載入。
- **390px 與 1280px 寬度檢查**：
  - 於 `1280×800` 視窗驗證：A 區 3 欄、B 區 3 欄、C 區 4 欄、D 區左右並排（D2 1280px 外框自動等比縮放為約 722px 寬收於卡片內），無水平捲軸溢出。
  - 於 `390×844` 視窗驗證：所有區塊自動轉為單欄堆疊，D1 手機外框與 D2 等比縮小外框皆完整收在容器寬度內，水平滾動測試無偏移、無破版。
- **CARTO 底圖免費使用條件查詢**：已查詢官方條款並整理於下方第 6 點。

### 5. 最可能出錯的地方
- **CARTO 無金鑰佔位圖磚（A3～A6）**：CARTO 已變更政策，未附 API Key 的 `basemaps.cartocdn.com` 請求只會顯示 `API KEY REQUIRED` 浮水印圖磚，無法直接無金鑰看到 Positron／Voyager 街道細節。
- **OpenStreetMap 標準圖磚的使用限制**：OSM 官方 `tile.openstreetmap.org` 免 API Key、適合低流量的家庭內部規劃網站，但需遵守 [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)（瀏覽器需送出正常 Referer、不可大量預載爬蟲、建議加上清楚的 attribution）。
- **D2 等比縮放容器**：D2 使用 `transform: scale(...)` 將 1280×760 畫面縮小放進卡片中，因此內部 Leaflet 地圖在拖曳時的滑鼠位移比例會隨縮放倍率變化（僅影響縮小示意框內的拖曳手感，不影響視覺排版檢視）。

### 6. CARTO 底圖免費使用條件（附來源網址）
根據 CARTO 官方說明文件與法律條款：
1. **必須註冊並附帶 API Key**：現在使用 `basemaps.cartocdn.com`（包含 Positron、Voyager、Dark Matter 的點陣與向量圖磚）必須申請免費的 CARTO Basemaps API Key，並在圖磚網址後加上 `?key=YOUR_API_KEY`；未附金鑰的請求會被擋下或回傳 `"API key required"` 浮水印圖磚。
2. **免費額度（Free Tier，依帳號每月 UTC 累計）**：
   - **非商業用途（Non-Commercial：個人、學術研究、教學、非營利）**：每月免費最高 **500 萬次（5,000,000）** tile requests。本專案為家庭私人旅遊規劃，屬於非商業個人用途，完全在免費額度內。
   - **商業用途（Commercial）**：每月免費最高 **100 萬次（1,000,000）** tile requests；超過需升級付費方案。
3. **強制來源標示（Mandatory Attribution）**：無論免費或付費，地圖右下角必須清楚顯示並連結至 OpenStreetMap 與 CARTO：`© OpenStreetMap contributors, © CARTO`。
4. **來源網址**：
   - CARTO Basemaps 官方說明與免費額度／API Key 規範：<https://docs.carto.com/carto-user-manual/maps/basemaps>
   - CARTO Basemaps GitHub 樣式庫與使用說明：<https://github.com/CartoDB/basemap-styles>
   - CARTO 服務條款（Legal / Terms of Service）：<https://carto.com/legal/>
