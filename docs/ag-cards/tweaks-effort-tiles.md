# 任務卡：底圖再淡一點、疲累程度改成圖示、回全區按鈕
分支：`gemini/tweaks-effort-tiles`（等 `airport-website` 合併後從 main 開）｜小改動，不用先擬計畫

## 1. 底圖再淡一點（D40 修訂）
- `--map-tile-filter` 改成 `saturate(0.5) brightness(1.06) contrast(0.92)`（比原本的「重」檔再淡一點）
- 附 390px 布拉格城市層截圖

## 2. 疲累程度改成三格圖示（D45）
- `effort` 的值不變（輕鬆／普通／較累），顯示改成三格：輕鬆 1 格、普通 2 格、較累 3 格，例：`●○○`、`●●○`、`●●●`
- **不要用 ★**：★ 已經代表重點景點
- 城市卡景點列表右側、景點卡「疲累程度」那一列都改；景點卡那列在圖示後保留文字（例：`●●○ 普通`），城市卡列表只顯示圖示
- 實心格用 `--color-marker-major`，空心格用 `--color-text-secondary` 或同色淡化；不要寫死色碼
- 圖示要有 `aria-label`（例：「疲累程度：普通」）

## 3. 回全區按鈕（D46）
- 地圖左上縮放按鈕下方加一個「全區」按鈕（房子圖示＋文字「全區」，樣式和縮放按鈕一致），點了回 `#/`
- 只在城市層、景點層、機場層、想去列表顯示；全區層不顯示
- 手機卡片收起或全開時都要點得到；不要擋到標籤（標籤防重疊要把它當障礙物，和縮放按鈕一樣）

## 可以改的檔案
`js/app.js`、`css/style.css`、本任務卡

## 完成條件
1. 底圖變淡，標記與標籤顏色不受影響
2. 城市卡列表與景點卡都顯示三格圖示，三種程度各找一個景點截圖（390px）
3. console 沒有錯誤；390px 與 1280px 都正常
4. 從布拉格景點卡按「全區」回到全區地圖、卡片也回到全區
5. 截圖存到 `docs/ag-cards/tweaks-effort-tiles/`

## 回報

### 1. 做了什麼
1. **底圖再淡一點（D40 修訂）**：
   - 在 `css/style.css` 的 `:root` 將 `--map-tile-filter` 改為 `saturate(0.5) brightness(1.06) contrast(0.92)`，只套用在 `.leaflet-tile-pane`，不影響標記與標籤顏色。
2. **疲累程度改成三格圖示（D45）**：
   - 在 `js/app.js` 新增 `EFFORT_LEVEL_MAP`（`輕鬆: 1`、`普通: 2`、`較累: 3`）與 `renderEffortHtml(effortStr, showText)`：
     - 使用圓點三格（`●○○`、`●●○`、`●●●`，不使用 `★`），外層容器加上 `role="img" aria-label="疲累程度：<程度>"`。
     - 城市卡景點列表右側呼叫 `renderEffortHtml(attr.effort, false)` 只顯示三格圖示，並在每個分類標題列（`.spot-group-title`）右側對齊加上「疲累度」欄位表頭（`.spot-group-col-label`）；景點卡「疲累程度」列呼叫 `renderEffortHtml(attraction.effort, true)` 在三格圖示後保留文字（如 `●○○ 輕鬆`、`●●○ 普通`、`●●● 較累`）。
     - 在 `css/style.css` 設定實心格 `.effort-cell.is-filled` 使用 `var(--color-marker-major)`、空心格 `.effort-cell.is-empty` 使用 `var(--color-text-secondary)`，無寫死色碼。
3. **回全區按鈕（D46）**：
   - 在 `js/app.js` 新增 `HOME_SVG` 與 `initOverviewControl()`（Leaflet `topleft` 控制項，位於縮放按鈕下方，沿用 `.leaflet-bar` 樣式，內含房子 SVG 圖示＋「全區」文字，連結至 `#/`）。
   - 由 `handleRoute()` 透過 `setOverviewControlVisible()` 控制顯隱：全區層（`#/`）隱藏；城市層、景點層、機場層、想去列表皆顯示。
   - 在 `runCollisionFreeLabelLayout` 將 `.leaflet-control-overview`（當 `!ctrlEl.hidden` 時）納入 `uiControlObstacles`，確保地圖標籤自動避開「全區」按鈕。
   - 控制按鈕間距使「全區」按鈕底端位於 `y ≈ 114.5px`，即使手機卡片切換至全開（`86dvh`，頂端位於 `y ≈ 118.2px`）時，按鈕仍完整露在卡片上方且可直接點擊。

### 2. 沒做什麼
- 未修改 `data/places.json` 與 `index.html`。

### 3. 疑問
- 無疑問。

### 4. 每個完成條件怎麼驗證的（含截圖檔名）
1. **完成條件 1（底圖變淡，標記與標籤顏色不受影響）**：
   - 於 `390×844` 開啟 `#/praha`，確認 `.leaflet-tile-pane` 套用 `saturate(0.5) brightness(1.06) contrast(0.92)`，底圖更柔和且標記與標籤對比清晰。
   - **390px 布拉格城市層截圖**：`docs/ag-cards/tweaks-effort-tiles/praha-city-390.png`
2. **完成條件 2（城市卡列表與景點卡都顯示三格圖示，三種程度各找一個景點截圖 390px）**：
   - **城市卡景點列表三格圖示（390px）**：`docs/ag-cards/tweaks-effort-tiles/praha-list-effort-390.png`（展開布拉格景點列表，右側顯示 `●○○`、`●●○`、`●●●`）
   - **輕鬆（`●○○ 輕鬆`）— 布拉格「查理大橋」景點卡（390px）**：`docs/ag-cards/tweaks-effort-tiles/effort-easy-charles-bridge-390.png`
   - **普通（`●●○ 普通`）— 布拉格「城堡廣場」景點卡（390px）**：`docs/ag-cards/tweaks-effort-tiles/effort-normal-hradcany-square-390.png`
   - **較累（`●●● 較累`）— 布拉格「布拉格城堡」景點卡（390px）**：`docs/ag-cards/tweaks-effort-tiles/effort-hard-prague-castle-390.png`
3. **完成條件 3（Console 沒有錯誤；390px 與 1280px 都正常）**：
   - 於 `390×844` 與 `1280×800` 測試全區、城市層、景點層、機場層與想去列表，Console Error 皆為 **`0`**。
4. **完成條件 4（從布拉格景點卡按「全區」回到全區地圖、卡片也回到全區）**：
   - 在 `#/praha/prague-castle`（分別於卡片半開與全開 `86dvh` 狀態下）點擊左上角「全區」按鈕（`#btn-map-overview`），確認網址回到 `#/`、地圖縮放回全區範圍、「全區」按鈕自動隱藏、手機底部卡片收起（電腦側欄回到全區引導文字）。
5. **完成條件 5（截圖存到 `docs/ag-cards/tweaks-effort-tiles/`）**：
   - 上述 5 張 390px 截圖皆已存入 `docs/ag-cards/tweaks-effort-tiles/`。

### 5. 最可能出錯的地方
- **極矮螢幕手機在卡片全開（`86dvh`）時的左上角空間**：在 `390×844` 標準手機高度下，左上角「`+ / -` 縮放按鈕＋全區按鈕」總高度約 `114.5px`，剛好位於全開卡片頂端（`118.2px`）上方；若遇到螢幕高度小於 `780px` 的舊款小手機且使用者將卡片拉到全開（`86dvh`）時，卡片頂端可能會稍微蓋到「全區」按鈕下半部（半開 `52dvh` 時則在任何手機上都完全不會碰到，且卡片導覽列也有麵包屑「全區」可點）。
