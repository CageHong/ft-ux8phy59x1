# 任務卡：查看中景點的地圖標籤反白＋想去列表數字修正
分支：`gemini/active-label`（等 `form-wishlist` 合併後從 main 開）｜小改動，直接做

## 1. 查看中景點的標籤反白（D49）
打開景點卡（hash 路由 `view === "attraction"`）時，地圖上這個景點的 `.attr-label` 改成反白：
- 樣式和全區層主要城市標籤 `.place-label.is-major` 完全一樣：`--color-label-major-bg` 底、`--color-label-major-text` 字、邊框同底色、`font-weight: 700`
- 做法：`.attr-pin-wrap.is-active .attr-label` 套上述樣式（只用既有語意層變數，不寫死色碼）；建議和 `.place-label.is-major` 共用同一組規則，不要複製一份
- ★ 景點和一般景點一樣處理，不另外加大字級
- 已加入想去的景點：反白蓋過 `.is-added` 的橘紅框沒關係（圓點光暈和 ✓ 徽章保留）
- 圓點既有的放大 1.22 倍保留
- 查看中景點的 marker 疊在最上層（Leaflet `zIndexOffset` 或 CSS z-index），標籤不能被旁邊的圓點或標籤蓋住
- 回到城市卡、換看另一個景點時，反白要跟著移動或移除（不能留著舊的）

### 子項目（D34）
- 點子項目時：母景點標籤**維持反白**；子項目標籤照現在的虛線框樣式，不改
- 主題項目（泡溫泉、汽車工廠參觀）本身沒有圓點，不需處理；子項目照上一條

## 2. 想去列表按鈕的數字（D50）
`updateWishlistBadge()` 現在只算景點，只選「想住幾晚」時會顯示 0。改成：
- 數字＝有效的勾選景點數＋`getNightsMap()` 裡有值的郊外地點數
- 選晚數、取消晚數時要立刻更新數字（現在只有勾景點時會更新）

## 3. spec
`docs/spec.md`：地圖標示段落加一句「查看中的景點標籤反白（同主要城市）」；想去列表段落註明數字的算法

## 可以改的檔案
`js/app.js`、`css/style.css`、`docs/spec.md`、本任務卡

## 完成條件
1. 布拉格：打開查理大橋（★）與佩特任山（一般景點）各一次，標籤反白、圓點放大；切到另一個景點後舊的反白消失；回城市卡後沒有反白（截圖）
2. 布拉格城堡：點子項目「黃金巷」，城堡標籤仍反白、黃金巷是虛線框（截圖）
3. 找一個已加入想去的景點打開，反白正常、圓點仍有光暈和 ✓（截圖）
4. 標籤擁擠處（布拉格老城廣場附近）打開一個一般景點，反白標籤沒有被藏、沒有被其他圓點蓋住（截圖）
5. 清空想去列表 → 只選一個郊外晚數 → 按鈕顯示 1；再勾 2 個景點 → 3；取消晚數 → 2
6. 390px 與 1280px 都正常；console 沒有錯誤
7. 截圖存到 `docs/ag-cards/active-label/`

---

## 回報（2026-11-27）

### 做了什麼
1. **查看中景點的地圖標籤反白（D49）**（`css/style.css`）：
   - 將 `.attr-pin-wrap.is-active .attr-label` 與 `.place-label.is-major` 共用同一組選擇器規則（`background-color: var(--color-label-major-bg)`、`color: var(--color-label-major-text)`、`border-color: var(--color-label-major-bg)`、`font-weight: 700`），只用語意層設計變數，不複製規則也不寫死色碼。
   - 在 `.attr-label.is-added` 之後補上一條 `.attr-pin-wrap.is-active .attr-label { border-color: var(--color-label-major-bg); }`，確保已加入想去的景點在查看中反白時，邊框與底色一致（蓋過 `.is-added` 的橘紅框），圓點光暈（`.attr-pin.is-added`）與右上角 `✓` 徽章（`.attr-added-badge`）保留。
   - 圓點放大 `transform: scale(1.22)`、查看中 marker 的 `zIndexOffset: 900`（高於一般／已加入景點 500 與 ★ 景點 200）、以及標籤防重疊最高優先序（`priority: 0`、`isImportantPin: true`、`canCoverNormalPins: true`）皆維持並確認正常運作。
   - 點選子項目時，`selectSubitem()` 不會重繪或移除母景點的 `.is-active`，因此母景點標籤維持反白，子項目標籤（`.attr-label.is-subitem`）維持虛線框樣式。
2. **想去列表按鈕的數字修正（D50）**（`js/app.js`）：
   - `updateWishlistBadge()` 改為計算「有效的勾選景點數（`validIds.length`）＋ `getNightsMap()` 裡有值的郊外地點數（`Object.keys(getNightsMap()).length`）」。
   - 在 `togglePlaceNights()` 寫入 `localStorage` 後立刻呼叫 `updateWishlistBadge()`，選取或取消「想住幾晚」時立即更新右上角按鈕數字（同步更新想去列表面板標題括號內的總數）。
3. **規格更新**（`docs/spec.md`）：
   - 第 3 節想去列表段落註明右上角「想去列表」按鈕的數字算法（有效的勾選景點數＋有選「想住幾晚」的郊外地點數，選／取消晚數時立即更新）。
   - 第 4 節地圖標記段落加上「查看中的景點標籤反白（同主要城市）」。

### 沒做什麼
- 沒有修改任務卡「可以改的檔案」以外的任何檔案。
- 沒有變動 ★ 景點或一般景點的標籤字級，也未改動子項目虛線框與主題項目的標記邏輯。

### 疑問
- 無。

### 每個完成條件怎麼驗證的
1. **條件 1（布拉格：查理大橋 ★、佩特任山纜車、切換與回城市卡）**：
   - 開啟 `#/praha/charles-bridge`，確認 `.attr-pin-wrap[data-attr-id="charles-bridge"]` 具 `is-active`，標籤酒紅底白字粗體反白、圓點放大 1.22 倍（截圖：`docs/ag-cards/active-label/01a-charles-bridge-active.png`）。
   - 切換到 `#/praha/petrin-funicular`，確認佩特任山纜車標籤反白、查理大橋反白移除（截圖：`docs/ag-cards/active-label/01b-petrin-active.png`）。
   - 點「上一層」回 `#/praha` 城市卡，確認畫面上 `.attr-pin-wrap.is-active` 數量為 0，無任何殘留反白（截圖：`docs/ag-cards/active-label/01c-praha-city-no-active.png`）。
2. **條件 2（布拉格城堡點子項目「黃金巷」）**：
   - 開啟 `#/praha/prague-castle` 並點選「黃金巷」，確認母景點「★ 布拉格城堡」維持反白，子項目「黃金巷」為虛線框（截圖：`docs/ag-cards/active-label/02-prague-castle-golden-lane.png`）。
3. **條件 3（已加入想去的景點打開）**：
   - 在 `#/praha/charles-bridge` 點擊〔這個想去〕加入想去列表，確認標籤為反白樣式（`★ 查理大橋 ✓`）、橘紅框被反白邊框覆蓋，且圓點仍保有暖橘紅光暈與右上角 `✓` 徽章（截圖：`docs/ag-cards/active-label/03-added-attraction-active.png`）。
4. **條件 4（標籤擁擠處打開一般景點）**：
   - 在布拉格老城廣場與查理大橋附近打開一般景點「伏爾塔瓦河遊船」（`#/praha/vltava-cruise`）並縮小地圖至城市層級擁擠視野，確認反白標籤具有最高優先序與頂層 `zIndexOffset`，未被隱藏也未被旁邊的查理大橋或老城廣場圓點／標籤蓋住（截圖：`docs/ag-cards/active-label/04-crowded-normal-active.png`）。
5. **條件 5（想去列表數字更新）**：
   - 清空想去列表（顯示 `0`）→ 到「薩爾茲卡默古特湖區」點選「1 晚」，右上角「想去列表（1）」立即變為 `1`（截圖：`docs/ag-cards/active-label/05-badge-nights-only.png`）→ 再勾選 2 個景點（查理大橋、佩特任山纜車）後變為 `3` → 回薩爾茲卡默古特湖區再按一次「1 晚」取消晚數，立即變為 `2`。
6. **條件 6（390px 與 1280px 正常、console 無錯誤）**：
   - 於 `1280x800` 與 `390x844`（截圖：`docs/ag-cards/active-label/06-mobile-390px-active.png`）實測所有互動與畫面排版正常，瀏覽器 console 全程 0 錯誤。
7. **條件 7（截圖存放位置）**：
   - 8 張驗證截圖已存入 `docs/ag-cards/active-label/`。

### 最可能出錯的地方
- **CSS 選擇器順序與邊框覆蓋**：`.attr-label.is-added` 原本定義在 `.place-label.is-major` 之後，雖然 `.attr-pin-wrap.is-active .attr-label` 的特異性（0,3,0）高於 `.attr-label.is-added`（0,2,0），但為避免日後調整選擇器時順序影響邊框顏色，已在 `.attr-label.is-added` 之後明確宣告 `.attr-pin-wrap.is-active .attr-label { border-color: var(--color-label-major-bg); }`。
- **擁擠處與 ★ 圓點重疊**：查看中景點在防重疊演算法中 `priority: 0` 且 `canCoverNormalPins: true`，但仍遵守「不蓋住其他 ★ 重點圓點」的規則（會自動從 8 個緊貼方位中挑選不壓到旁邊 ★ 圓點的方位，如 `04-crowded-normal-active.png` 中「伏爾塔瓦河遊船」自動排在圓點下方以避開左上方的查理大橋 ★ 圓點）。
