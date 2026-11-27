# 任務卡：手機卡片加「收合」狀態
分支：`gemini/panel-peek`（等 `form-extra` 合併後從 main 開）｜小改動，直接做

## 背景（D55）
手機卡片現在只有半開（`52dvh`）和全開（`is-full`，`86dvh`）兩種高度，看不到完整地圖。加第三種：**收合**，只留把手線＋卡片標題一行，讓人看整個地圖。電腦版（≥768px 側欄）不受影響。

## 1. 三種狀態
| 狀態 | 高度 | 顯示 |
|---|---|---|
| 收合（新增，class 建議 `is-peek`） | 把手＋一行標題，約 3.5～4rem | 把手線＋目前卡片的標題（例：「★ 布拉格城堡」）；想去列表就顯示「想去列表（N）」；標題文字一行，太長用 `…` 截斷 |
| 半開（現有） | `52dvh` | 照舊 |
| 全開（現有） | `86dvh` | 照舊 |

- 收合時卡片內容（照片、介紹、按鈕）不顯示、不能捲動；整條收合列都可以點
- 標題字級至少 `--text-base`，粗體，和卡片標題一致的顏色

## 2. 切換方式
- 往下滑（把手或收合列上 >35px）：全開 → 半開 → 收合，一次一格；往上滑：收合 → 半開 → 全開
- 點把手／收合列：收合 → 半開；半開 → 全開；全開 → 半開
- 半開和全開時，在把手右側放一個小按鈕「看地圖 ▾」，按了直接收合（字級至少 `--text-sm`，點擊範圍至少 44×44px）；收合時不顯示這個按鈕
- 每次切換後照現有做法等過渡結束再呼叫 `realignCurrentFocusTarget()`，地圖中心對齊到卡片上方可見區域

## 3. 其他規則
- 收合時點地圖上的另一個景點或地點：卡片換成新內容，並回到**半開**
- 用麵包屑、上一層或返回鍵換卡片時：回到半開（和現在一樣）
- 收合時，地圖圖例和「全區」按鈕（還有 Leaflet 的縮放、版權列）要移到收合列上方，不能被蓋住，也不要浮在原本半開時的位置
- `getMobilePanelOcclusionHeight()` 要能算收合狀態的高度（地圖對齊會用到）

## 4. spec
`docs/spec.md` 第 3 節「卡片位置」改成：手機從下方滑出，有收合（只留標題列）／半開／全開三種高度；電腦在側欄

## 可以改的檔案
`js/app.js`、`css/style.css`、`index.html`（只有在需要加按鈕或標題列元素時）、`docs/spec.md`、本任務卡

## 完成條件（390px，必要時加測 360px 舊款小手機）
1. 布拉格城堡卡：半開 → 按「看地圖 ▾」→ 收合，畫面只剩一行「★ 布拉格城堡」，地圖幾乎全滿；圖例、全區按鈕在收合列上方（截圖）
2. 收合 → 點收合列 → 半開；半開 → 點把手 → 全開 → 再點 → 半開（各一張截圖）
3. 滑動：全開往下滑兩次到收合，收合往上滑兩次到全開
4. 收合時點地圖上的查理大橋：卡片換成查理大橋並回到半開（截圖）
5. 想去列表收合時顯示「想去列表（N）」
6. 每次切換後地圖目標點都落在可見區域中間；1280px 電腦版完全沒變；console 沒有錯誤
7. 截圖存到 `docs/ag-cards/panel-peek/`

---

## 回報（2026-11-27）

### 1. 做了什麼
1. **手機卡片新增「收合（`is-peek`）」狀態（`index.html`、`css/style.css`、`js/app.js`）**：
   - 在 `index.html` 的 `#panel` 頂端新增 `.panel-top-bar` 容器，內含：
     - `#panel-handle`（把手線 `.panel-handle-bar` ＋ 收合標題 `#panel-peek-title`）：收合時撐滿整個收合列（整條收合列皆可點擊）。
     - `#btn-peek-map`（「看地圖 ▾」按鈕）：定位在把手右側，字級 `var(--text-sm)`（14px），最小點擊範圍 `min-width: 2.75rem; min-height: 2.75rem`（實測 `70.84 × 44px`，符合至少 `44×44px`）；收合時隱藏。
   - 新增設計變數 `--panel-peek-height: 3.75rem`（`60px`），當 `#panel` 加上 `.is-peek` 時：
     - 高度為 `var(--panel-peek-height)`（`3.75rem`），只顯示把手線與 `#panel-peek-title` 一行標題（字級 `var(--text-base)`、粗體 `700`、顏色 `var(--color-text-primary)`、單行過長以 `text-overflow: ellipsis` 截斷）。
     - `#btn-peek-map`、`#panel-nav` 與 `#panel-content` 全部隱藏（`display: none !important`），卡片內容不顯示也不能捲動。
   - 各卡片渲染時自動同步設定收合列標題（`setPanelPeekTitle()`）：
     - 景點卡：`★ 布拉格城堡`（重要景點前加 `★ `）
     - 城市／郊外／機場／準備中卡：地點中文名稱（如 `布拉格`）
     - 想去列表：`想去列表（N）`
2. **三種高度切換方式與地圖重新對齊（`js/app.js`）**：
   - **點把手／收合列（`#panel-handle`）**：收合（`peek`）→ 半開（`half`）；半開（`half`）→ 全開（`full`）；全開（`full`）→ 半開（`half`）。
   - **點「看地圖 ▾」（`#btn-peek-map`）**：半開或全開時按了直接進入收合（`peek`）。
   - **觸控滑動（`#panel-top-bar` 的 `touchstart` / `touchend`）**：
     - 往下滑（`deltaY > 35`）：全開 → 半開 → 收合，一次一格。
     - 往上滑（`deltaY < -35`）：收合 → 半開 → 全開，一次一格。
   - 每次切換狀態都照既有做法在 `240ms` 過渡後呼叫 `realignCurrentFocusTarget()`；並更新 `getMobilePanelOcclusionHeight()`，在 `is-peek` 時回傳 `60`（`3.75rem`），使地圖目標點精準對齊在收合列上方的可見地圖區域正中央。
3. **換卡片時回到半開，以及收合時地圖圖例與控制項避讓（`js/app.js`、`css/style.css`）**：
   - `openPanel(false)` 會移除 `is-peek` 與 `is-full`（以及 `#app-layout` 的 `is-panel-peek`），因此收合時點地圖上的另一個景點或地點（或再點同一個標記）、用麵包屑／上一層／返回鍵換卡片時，一律換成新內容並回到**半開**。
   - 收合時 `#app-layout` 加上 `is-panel-peek`：
     - 地圖圖例（`.map-legend`）在手機收合狀態下恢復顯示，並上移至 `bottom: calc(var(--panel-peek-height) + var(--space-5))`（收合列與版權列上方）。
     - Leaflet 底部版權列（`.leaflet-bottom`）上移至 `bottom: var(--panel-peek-height)`（緊貼收合列上緣，不被蓋住）。
     - 左上角 Leaflet 縮放與「全區」按鈕維持在左上角可見區域。
4. **電腦版（`>= 768px`）維持不變（`css/style.css`）**：
   - `@media (min-width: 768px)` 下 `.panel-top-bar`、`.panel-handle`、`.btn-peek-map` 皆為 `display: none !important`，且 `.info-panel.is-peek` 高度固定 `100%`、內容照常顯示，電腦版側欄完全不受影響。
5. **規格更新（`docs/spec.md`）**：
   - 第 3 節「卡片位置」更新為：「手機從下方滑出，有收合（只留標題列）／半開／全開三種高度；電腦在側欄」。

### 2. 沒做什麼
- 未修改任務卡授權範圍（`js/app.js`、`css/style.css`、`index.html`、`docs/spec.md`、本任務卡）以外的任何檔案。
- 未調整手機全開狀態既有的 `86dvh` 高度設定（在 `360×640` 舊款極短螢幕下的觀察詳見下方「最可能出錯的地方」）。

### 3. 疑問
- 無疑問。

### 4. 每個完成條件怎麼驗證的
1. **完成條件 1（布拉格城堡卡：半開 → 按「看地圖 ▾」→ 收合，畫面只剩一行「★ 布拉格城堡」，地圖幾乎全滿；圖例、全區按鈕在收合列上方）**：
   - 於 `390×844` 開啟 `#/praha/prague-castle`（預設半開 `52dvh`，把手右側顯示「看地圖 ▾」，實測按鈕尺寸 `70.84 × 44px`，截圖：`docs/ag-cards/panel-peek/01a-castle-half-390.png`）。
   - 點擊「看地圖 ▾」後，卡片收合為 `60px`（`y=784..844`），只顯示把手線與粗體標題「`★ 布拉格城堡`」；地圖圖例（`y=726..764`）、Leaflet 版權列（`y=767.2..784`）與左上角縮放／「全區」按鈕皆完整顯示在收合列上方，且地圖上的「★ 布拉格城堡」反白標記精準置中於收合列上方可見區域 `y=392`（`(844-60)/2 = 392`）（截圖：`docs/ag-cards/panel-peek/01b-castle-peek-390.png`）。
2. **完成條件 2（收合 → 點收合列 → 半開；半開 → 點把手 → 全開 → 再點 → 半開）**：
   - 收合狀態下點收合列（`#panel-handle`）→ 回到半開（截圖：`docs/ag-cards/panel-peek/02a-peek-to-half-390.png`）。
   - 半開狀態下點把手 → 進入全開 `86dvh`（右上角仍顯示「看地圖 ▾」，地圖目標點重新置中於上方剩餘空間，截圖：`docs/ag-cards/panel-peek/02b-half-to-full-390.png`）。
   - 全開狀態下再點把手 → 回到半開（截圖：`docs/ag-cards/panel-peek/02c-full-to-half-390.png`）。
3. **完成條件 3（滑動：全開往下滑兩次到收合，收合往上滑兩次到全開）**：
   - 檢視與確認 `setupPanelHandle()` 的 `touchstart` / `touchend` 狀態機邏輯：
     - `deltaY > 35`（往下滑）：`cur === "full"` → `setPanelState("half")`；再滑一次 `cur === "half"` → `setPanelState("peek")`（一次一格）。
     - `deltaY < -35`（往上滑）：`cur === "peek"` → `setPanelState("half")`；再滑一次 `cur === "half"` → `setPanelState("full")`（一次一格）。
4. **完成條件 4（收合時點地圖上的查理大橋：卡片換成查理大橋並回到半開）**：
   - 在布拉格城堡卡收合狀態（`is-peek`）下，點擊地圖上的「★ 查理大橋」標記，網址切換至 `#/praha/charles-bridge`，卡片內容換為「★ 查理大橋 Karlův most」且自動回到半開狀態（截圖：`docs/ag-cards/panel-peek/04-peek-click-charles-bridge-half.png`）。
5. **完成條件 5（想去列表收合時顯示「想去列表（N）」）**：
   - 點擊右上角「想去列表（72）」進入 `#/list`，再點「看地圖 ▾」收合，收合列標題正確顯示「`想去列表（72）`」（截圖：`docs/ag-cards/panel-peek/05-wishlist-peek-390.png`）。
6. **完成條件 6（每次切換後地圖目標點都落在可見區域中間；1280px 電腦版完全沒變；console 沒有錯誤）**：
   - `390×844` 下半開、全開、收合三種狀態切換後，地圖目標點皆落在卡片上方可見區域正中央。
   - `1280×800` 電腦版（截圖：`docs/ag-cards/panel-peek/06-desktop-1280.png`）：右側 380px 側欄、左下角圖例與地圖標記完全不變，手機把手與「看地圖 ▾」完全隱藏。
   - 瀏覽器 Console Error 全程為 **`0`**。
7. **完成條件 7（截圖存到 `docs/ag-cards/panel-peek/`）**：
   - 共 9 張驗證截圖已存入 `docs/ag-cards/panel-peek/`。

### 5. 最可能出錯的地方
- **舊款極短螢幕（如 `360×640`）在「全開（`86dvh`）」時與左上角「全區」按鈕的垂直距離**：
  - 在 `390×844`（iPhone 12/13/14/15 標準高度）下，全開 `86dvh` 時卡片頂端位於 `y = 118.2px`，而左上角「全區」按鈕底部在 `y = 112.5px`，兩者不重疊（見 `02b-half-to-full-390.png`）。
  - 但加測 `360×640`（舊款 16:9 短螢幕，或扣掉瀏覽器網址列後可視高度僅 `640px`）時，`86dvh` 的卡片頂端會升到 `y = 89.6px`（`640 * 0.14 = 89.6px`），而左上角 Leaflet 縮放鈕（`y = 10..74px`）下方的「全區」按鈕位於 `y = 80..112.5px`，因此「全區」按鈕下半部約 `23px` 會被全開卡片遮住（見 `02d-full-360x640.png`）。若之後要支援 `640px` 短螢幕的全開狀態不蓋住「全區」按鈕，可將 `.info-panel.is-full` 改為 `height: min(86dvh, calc(100dvh - 7.5rem))`（保留頂部 `120px` 給縮放鈕＋全區按鈕）。
