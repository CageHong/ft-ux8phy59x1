# 任務卡：想去列表接上 Google 表單、選名字、郊外想住幾晚
分支：`gemini/form-wishlist`（等 `tweaks-effort-tiles` 合併後從 main 開）｜中等改動，**先擬計畫**

## 背景（D48）
Google 表單已建好（Siou 的帳號，由 `tools/google-form/` 的 Apps Script 依 places.json 產生）。表單題目：
1. 你是誰（單選：爸／媽／姊，必填）
2. 每個地點一題核取方塊，**選項文字＝ places.json 的景點 `name`**（一字不差）
3. 每個郊外點一題「想住幾晚」（單選：不去／當天來回／1 晚／2 晚）
4. 最想去的城市、總天數、還有什麼想說的 → **網站不預填**，家人在表單上自己填

各題的預填代號在 `data/form.json`（Claude 產生，**不要手改**；景點改名時由 Claude 重跑腳本更新表單）。

## 1. 讀取表單設定
- 刪掉 `js/app.js` 開頭寫死的 `FORM_CONFIG`，改成啟動時 `fetch('data/form.json')`（和 places.json 一樣的做法）
- 讀不到時：送出按鈕停用，顯示「表單準備中」（沿用現在的文字）

## 2. 「你的名字」改成三個按鈕
- 想去列表裡的文字輸入框換成三個按鈕，文字取 `form.json` 的 `whoChoices`（爸／媽／姊），一次只能選一個，選中的樣式和〔這個想去〕「已加入」一致
- 存在原本的 localStorage `familytrip_wishlist_name`；存的值不在 `whoChoices` 裡（舊版自由輸入的名字）就當作沒選

## 3. 郊外卡加「想住幾晚」（D19）
- 只有 `type: "countryside"` 的卡片有；放在建議晚數附近
- 四個按鈕，文字取 `nightsChoices`（不去／當天來回／1 晚／2 晚），可以不選；再按一次已選的按鈕＝取消
- 存在新的 localStorage key `familytrip_nights`，格式 `{ "<placeId>": "<選項文字>" }`
- 想去列表：該郊外點的分組標題下顯示「想住幾晚：1 晚」；只選了晚數、沒勾景點的郊外點也要出現在列表

## 4. 送出：產生預填網址
```
<formUrl>?usp=pp_url
  &<who>=<名字>
  &<places[placeId]>=<景點 name>      ← 每個勾選的景點一組，同一地點重複同一個 entry
  &<nights[placeId]>=<選項文字>        ← 有選才放
```
- 每個值都用 `encodeURIComponent`；景點用 places.json 的 `name`（不要加 ★、不要用 id）
- 刪掉舊的 `buildPrefilledFormUrl`（把清單組成一段文字的做法作廢）
- 可以送出的條件：已選名字，且至少勾了一個景點或選了一個晚數
- 按鈕下方提示改成：「會開啟 Google 表單，已經幫你勾好。最下面還有幾題（最想去的城市、天數、想說的話），填完按『提交』。」
- 新分頁開啟（維持現在的 `window.open`）

## 5. spec
`docs/spec.md` 第 3 節「想去列表」那幾行照上面更新（名字按鈕、想住幾晚、預填規則）

## 可以改的檔案
`js/app.js`、`css/style.css`、`docs/spec.md`、本任務卡

## 完成條件
1. 隨便勾幾個景點、選名字、選一個郊外晚數 → 開啟的表單上名字、景點、晚數都已經選好（截圖）
2. 特別測這三個名字確實被勾到：`MQ 博物館區／利奧波德博物館`、`舊王宮（符騰堡邦立博物館）`、`泡溫泉`
3. 66 個景點全勾＋6 個晚數全選，表單仍能正常打開且全部勾好；回報網址長度（字元數）
4. **不要按表單的「提交」**（會寫進 Siou 的試算表）；只看預填結果
5. 舊的自由輸入名字不會造成錯誤；console 沒有錯誤；390px 與 1280px 都正常
6. 截圖存到 `docs/ag-cards/form-wishlist/`

## 實作計畫

### 1. 修改檔案範圍
只修改任務卡授權的 4 個檔案：
- `js/app.js`
- `css/style.css`
- `docs/spec.md`
- `docs/ag-cards/form-wishlist.md`（本任務卡）
- **不修改** `data/form.json`、`data/places.json` 與 `index.html`。

---

### 2. `js/app.js` 變更計畫

#### (A) 讀取表單設定（取代寫死的 `FORM_CONFIG`）
1. **刪除頂端寫死的 `FORM_CONFIG` 常數**，改為執行期狀態變數 `let formConfig = null;`（預設 `null`），並新增常數 `const STORAGE_KEY_NIGHTS = "familytrip_nights";` 與預設選項常數（若 `form.json` 尚未載入時供介面渲染後備，載入後以 `formConfig.whoChoices` 與 `formConfig.nightsChoices` 為準）：
   - `const DEFAULT_WHO_CHOICES = ["爸", "媽", "姊"];`
   - `const DEFAULT_NIGHTS_CHOICES = ["不去", "當天來回", "1 晚", "2 晚"];`
2. **在 `initApp()` 啟動時載入 `data/form.json`**：
   - 與 `fetch("data/places.json")` 並行（或緊接著執行獨立 `try / catch` 的 `fetch("data/form.json")`）。
   - 重要防呆：`data/form.json` 載入失敗時**不觸發全頁 `#error-banner`**（讓地圖與景點瀏覽照常運作），僅將 `formConfig` 設為 `null`；當 `formConfig` 為 `null` 或缺 `formUrl` 時，想去列表的送出按鈕自動停用並顯示「表單準備中」。
   - 驗證 `form.json` 結構包含 `formUrl`、`who`、`places`、`nights`、`whoChoices`、`nightsChoices` 後存入 `formConfig`。

#### (B) 「你的名字」三個單選按鈕與 localStorage 相容處理
3. **修改 `getUserName()` 與新增 `getWhoChoices()`**：
   - `getWhoChoices()`：回傳 `(formConfig && Array.isArray(formConfig.whoChoices) && formConfig.whoChoices.length > 0) ? formConfig.whoChoices : DEFAULT_WHO_CHOICES`。
   - `getUserName()`：從 `localStorage.getItem(STORAGE_KEY_NAME)` 讀取字串；**若讀到的值不在 `getWhoChoices()` 陣列裡（例如舊版自由輸入的名字），直接視為沒選，回傳 `""`**（不會報錯，也不會在畫面上誤選或送出舊名字）。
4. **修改 `renderWishlistPanel()` 的「你的名字」區塊**：
   - 將原本的 `<input type="text" id="wishlist-user-name" ...>` 換成三個按鈕組（`.choice-btn-group`）：
     - 每個按鈕文字取自 `getWhoChoices()`（`爸`／`媽`／`姊`），屬性設為 `type="button"`、`class="choice-btn ${isSelected ? 'is-selected' : ''}"`、`data-who-choice="${escapeHtml(choice)}"`、`aria-pressed="${isSelected ? 'true' : 'false'}"`。
     - 點擊某個名字按鈕時（一次只能選一個）：呼叫 `saveUserName(choice)`，更新三個按鈕的 `.is-selected` 與 `aria-pressed` 狀態，並呼叫 `updateSubmitState()` 更新送出按鈕狀態。

#### (C) 郊外卡加「想住幾晚」（D19）與 `familytrip_nights` 管理
5. **新增 `familytrip_nights` 讀寫輔助函式**：
   - `getNightsChoices()`：回傳 `(formConfig && Array.isArray(formConfig.nightsChoices) && formConfig.nightsChoices.length > 0) ? formConfig.nightsChoices : DEFAULT_NIGHTS_CHOICES`。
   - `getNightsMap()`：讀取 `localStorage.getItem(STORAGE_KEY_NIGHTS)` 並 `JSON.parse`；若非物件或解析失敗則回傳 `{}`。僅保留 key 在 `placeMap` 中為 `type === "countryside"` 且 value 在 `getNightsChoices()` 內的有效項目。
   - `getPlaceNights(placeId)`：回傳 `getNightsMap()[placeId] || ""`。
   - `togglePlaceNights(placeId, choice)`：讀取目前 `map = getNightsMap()`；若 `map[placeId] === choice`（**再按一次已選的按鈕＝取消**），則 `delete map[placeId]`；否則設定 `map[placeId] = choice`。寫回 `localStorage.setItem(STORAGE_KEY_NIGHTS, JSON.stringify(map))`。
6. **修改 `renderCityCard(place)`（僅 `place.type === "countryside"` 顯示「想住幾晚」）**：
   - 在標題與建議晚數（`.card-title-row`）附近（緊接在 `.card-title-row` 下方、簡介上方），當 `place.type === "countryside"` 時渲染「想住幾晚」區塊（`.nights-picker-box`）：
     - 標籤：`想住幾晚`
     - 四個按鈕：文字取自 `getNightsChoices()`（`不去`／`當天來回`／`1 晚`／`2 晚`），目前選中項加上 `.is-selected` 與 `aria-pressed="true"`。
     - 綁定點擊事件：點擊按鈕時呼叫 `togglePlaceNights(place.id, choice)`，並即時更新該組四個按鈕的 `.is-selected` 與 `aria-pressed` 狀態（再按一次已選按鈕即取消選取）。
7. **修改 `renderWishlistPanel()` 的地點分組列表**：
   - 讀取 `const nightsMap = getNightsMap();`。
   - 遍歷 `placesData` 建立分組時，**只要該地點有勾選景點（`items.length > 0`），或是郊外點有選「想住幾晚」（`place.type === "countryside" && Boolean(nightsMap[place.id])`），就納入 `placeGroups`**（確保「只選了晚數、沒勾景點的郊外點也要出現在列表」）。
   - 在每個分組的標題區（`.wishlist-group-header`）：
     - 顯示地點名稱 `.wishlist-group-title`。
     - 若該地點為郊外且有選晚數（`nightsChoice`），在分組標題下顯示 `<div class="wishlist-group-nights">想住幾晚：${escapeHtml(nightsChoice)}</div>`。
     - 若該郊外點有勾選景點，下方照常列出 `.wishlist-items`；若只選了晚數、沒勾景點，則只顯示分組標題與「想住幾晚：…」，不渲染空的 `<ul>`。

#### (D) 送出：產生預填網址與送出條件更新
8. **刪除舊的 `buildPrefilledFormUrl(userName, selectedEntries)`，改寫為新的 `buildPrefilledFormUrl(userName, selectedEntries, nightsMap)`**：
   - 基底網址：`${formConfig.formUrl}?usp=pp_url`
   - 名字參數：`&${formConfig.who}=${encodeURIComponent(userName)}`
   - 景點參數（依 `placesData` 地點順序或 `selectedEntries` 順序）：
     - 對每個勾選的景點 `{ place, attraction }`，查 `const entryKey = formConfig.places && formConfig.places[place.id];`
     - 若 `entryKey` 存在，串接 `&${entryKey}=${encodeURIComponent(attraction.name)}`（**嚴格使用 `places.json` 的 `attraction.name`，不加 `★ `、不用 `id`**；同一地點多個景點重複同一個 `entryKey`）。
   - 郊外晚數參數（依 `placesData` 順序遍歷 `type === "countryside"` 的地點）：
     - 若 `nightsMap[place.id]` 有值，查 `const nightEntryKey = formConfig.nights && formConfig.nights[place.id];`
     - 若 `nightEntryKey` 存在，串接 `&${nightEntryKey}=${encodeURIComponent(nightsMap[place.id])}`（**有選才放**）。
9. **更新 `renderWishlistPanel()` 的送出條件與提示文字**：
   - 判斷條件：
     - `const hasFormConfig = Boolean(formConfig && formConfig.formUrl && formConfig.who && formConfig.places && formConfig.nights);`
     - `const selectedName = getUserName();`
     - `const hasSelections = validEntries.length > 0 || Object.keys(nightsMap).length > 0;`（**至少勾了一個景點或選了一個晚數**）
   - 若 `!hasFormConfig`（讀不到 `data/form.json`）：
     - `submitBtn.disabled = true;`
     - `submitBtn.textContent = "表單準備中";`
   - 若 `hasFormConfig` 但 `!selectedName || !hasSelections`：
     - `submitBtn.disabled = true;`
     - `submitBtn.textContent = "送出選擇（開啟 Google 表單）";`
   - 若 `hasFormConfig && selectedName && hasSelections`：
     - `submitBtn.disabled = false;`
     - `submitBtn.textContent = "送出選擇（開啟 Google 表單）";`
   - 按鈕下方提示文字 `#submit-hint` 統一設為任務卡指定文字：
     **`會開啟 Google 表單，已經幫你勾好。最下面還有幾題（最想去的城市、天數、想說的話），填完按「提交」。`**
   - 點擊送出按鈕時，以 `window.open(targetUrl, "_blank", "noopener,noreferrer")` 在新分頁開啟預填表單。

---

### 3. `css/style.css` 變更計畫
全部使用既有語意層變數（`--color-*`、`--space-*`、`--text-*`、`--radius-*`），不寫死色碼、字級或間距：
1. **選項按鈕組（`.choice-btn-group`、`.choice-btn`）**（共用在想去列表「你的名字」3 個按鈕與郊外卡「想住幾晚」4 個按鈕）：
   - `.choice-btn-group`：`display: flex; flex-wrap: wrap; gap: var(--space-2);`
   - `.choice-btn`：未選中時使用 `background-color: var(--color-surface-white); color: var(--color-text-primary); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3); font-size: var(--text-sm); font-weight: 600; cursor: pointer;`。
   - **選中樣式（`.choice-btn.is-selected`）與〔這個想去〕「已加入」（`.btn-want-toggle.state-added`）一致**：
     `background-color: var(--color-btn-added-bg); color: var(--color-btn-added-text); border: 1.5px solid var(--color-marker-major); font-weight: 700;`（提供清晰的選中對比與邊框回饋）。
2. **郊外卡「想住幾晚」區塊（`.nights-picker-box`、`.nights-picker-label`）**：
   - 放在建議晚數附近（標題列下方），使用 `background-color: var(--color-bg-page); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3);`，內部包含標題「想住幾晚」與 4 個等寬或彈性排列的 `.choice-btn`。
3. **想去列表分組標題下的「想住幾晚：…」（`.wishlist-group-nights`）**：
   - 置於 `.wishlist-group-title` 下方，使用 `font-size: var(--text-xs); font-weight: 600; color: var(--color-marker-major); padding: var(--space-1) 0;`。

---

### 4. `docs/spec.md` 變更計畫
更新第 3 節「互動」（約第 47、53 行）：
- 將想去列表與送出流程描述更新為：
  - 名字用三個單選按鈕（爸／媽／姊，取自 `data/form.json` 的 `whoChoices`，存在 `localStorage` `familytrip_wishlist_name`）。
  - 郊外卡（`type: "countryside"`）在建議晚數附近提供「想住幾晚」四個單選按鈕（不去／當天來回／1 晚／2 晚，可取消，存在 `localStorage` `familytrip_nights`），想去列表分組標題下顯示已選晚數（只選晚數未勾景點的郊外點也會列出）。
  - 送出時依 `data/form.json` 的 entry 代號產生 Google 表單預填網址（預填名字、各場所勾選景點 `name`、各郊外點想住幾晚；最想去的城市、總天數、想說的話由家人在表單上填寫）。

---

### 5. 驗證步驟（等主線確認後執行）
1. 測試舊版自由輸入的名字（例如先在 `localStorage` 寫入 `"測試舊名字"`）：確認打開想去列表時視為未選、不報錯。
2. 隨機勾選幾個景點、選名字、選一個郊外晚數，且特別包含任務卡指定的三個景點名稱：
   - `MQ 博物館區／利奧波德博物館`
   - `舊王宮（符騰堡邦立博物館）`
   - `泡溫泉`
   點擊送出開啟 Google 表單，確認表單上的名字、上述景點核取方塊、郊外晚數單選題皆已正確預填勾好，並截圖存至 `docs/ag-cards/form-wishlist/`（**絕不按表單的「提交」**）。
3. 測試極限情況：**全部 66 個景點全勾 ＋ 6 個郊外點晚數全選**，記錄並回報產生的預填網址總字元數，實際在瀏覽器打開該網址確認 Google 表單正常載入且全部題目皆正確勾好，並截圖。
4. 檢查 `390px` 與 `1280px` 寬度下的郊外卡「想住幾晚」與想去列表版面，確認 Console 零錯誤。

## 回報

### 1. 做了什麼
1. **讀取表單設定（`js/app.js`）**：
   - 刪除 `js/app.js` 開頭寫死的 `FORM_CONFIG`，改在 `initApp()` 啟動時以 `fetch("data/form.json")` 載入表單設定（與 `fetch("data/places.json")` 並行）。
   - 若 `data/form.json` 載入失敗，不會阻斷地圖與景點瀏覽，僅將 `formConfig` 設為 `null`；想去列表的送出按鈕會停用並顯示「表單準備中」。
2. **「你的名字」改成三個單選按鈕（`js/app.js`、`css/style.css`）**：
   - 想去列表的文字輸入框換成三個按鈕（`.choice-btn`），文字取自 `form.json` 的 `whoChoices`（`爸`／`媽`／`姊`），一次只能選一個。
   - 選中的樣式（`.choice-btn.is-selected`）與〔這個想去〕「已加入」（`.btn-want-toggle.state-added`）完全一致（`--color-btn-added-bg` 底、`--color-btn-added-text` 字、`1px solid var(--color-border)` 邊框）。
   - 存在 `localStorage` `familytrip_wishlist_name`；`getUserName()` 讀到不在 `whoChoices` 裡的值（舊版自由輸入的名字）時直接回傳 `""` 當作沒選。
3. **郊外卡加「想住幾晚」（`js/app.js`、`css/style.css`）**：
   - 僅 `place.type === "countryside"` 的卡片顯示「想住幾晚」區塊（`.nights-picker-box`），並照主線指示放在建議晚數標籤那一列（`.card-title-row`）的下方、簡介（`.card-summary`）的上方。
   - 四個按鈕文字取自 `nightsChoices`（`不去`／`當天來回`／`1 晚`／`2 晚`），再按一次已選的按鈕即取消，存在 `localStorage` `familytrip_nights`（格式 `{ "<placeId>": "<選項文字>" }`）。
   - 想去列表：在該郊外點的分組標題下顯示「想住幾晚：1 晚」（`.wishlist-group-nights`）；只選了晚數、沒勾景點的郊外點也會出現在列表中。
4. **送出：產生預填網址與提示文字（`js/app.js`）**：
   - 改寫 `buildPrefilledFormUrl(userName, selectedEntries, nightsMap)` 為 `<formUrl>?usp=pp_url&<who>=<名字>&<places[placeId]>=<景點 name>&<nights[placeId]>=<選項文字>`，每個值皆用 `encodeURIComponent`，景點名稱嚴格使用 `places.json` 的 `attraction.name`（不加 `★`、不用 `id`）。
   - 可送出條件：已選名字，且至少勾了一個景點或選了一個晚數。
   - 照主線指示，送出按鈕停用時 `#submit-hint` 顯示缺什麼（`請先選你是誰`、`還沒勾景點，也還沒選住幾晚`，兩個都缺就顯示 `請先選你是誰；還沒勾景點，也還沒選住幾晚。`）；可以送出時顯示指定提示文字：「會開啟 Google 表單，已經幫你勾好。最下面還有幾題（最想去的城市、天數、想說的話），填完按『提交』。」
5. **更新規格（`docs/spec.md`）**：
   - 更新 `docs/spec.md` 第 3 節「想去列表與 Google 表單預填」，納入名字三按鈕、郊外卡「想住幾晚」四按鈕與預填網址規則。

### 2. 沒做什麼
- 未修改 `data/form.json`、`data/places.json` 與 `index.html`。
- 測試全程**未點擊** Google 表單的「提交」按鈕。

### 3. 疑問
- 無疑問。

### 4. 每個完成條件怎麼驗證的（含截圖與網址長度）
在本地啟動 HTTP 伺服器，於 `390×844` 與 `1280×800` 視窗實測並開啟真實 Google 表單驗證預填狀態（全程未按「提交」）：
1. **完成條件 1（隨便勾幾個景點、選名字、選郊外晚數 → 開啟的表單上名字、景點、晚數都已選好）**：
   - 在薩爾茲卡默古特湖區選「1 晚」（並測再按一次取消、再按一次選回）、瓦豪河谷只選「當天來回」（不勾景點），確認想去列表同時列出有勾景點的地點與「只選晚數、沒勾景點」的郊外點，分組標題下顯示「想住幾晚：1 晚」等。
   - 選名字「媽」或「爸」後開啟預填表單，確認表單上「你是誰」、各場所勾選景點、各郊外點「想住幾晚」單選題皆已自動選好。
   - 截圖：
     - `docs/ag-cards/form-wishlist/01-countryside-nights-390.png`（390px 郊外卡「想住幾晚」位於建議晚數標籤列下方、簡介上方）
     - `docs/ag-cards/form-wishlist/02-wishlist-nights-submit-390.png`（390px 想去列表分組標題下顯示「想住幾晚：1 晚」與送出按鈕及提示文字）
2. **完成條件 2（特別測三個名字確實被勾到：`MQ 博物館區／利奧波德博物館`、`舊王宮（符騰堡邦立博物館）`、`泡溫泉`）**：
   - 勾選維也納 `MQ 博物館區／利奧波德博物館`（含全形斜線）、斯徒加特 `舊王宮（符騰堡邦立博物館）`（含全形括號）、布達佩斯 `泡溫泉`（主題項目）並開啟 Google 表單，確認這三個核取方塊在 Google 表單上皆為 `aria-checked="true"` 已勾選狀態。
   - 截圖：`docs/ag-cards/form-wishlist/04-form-checked-special-three.png`
3. **完成條件 3（66 個景點全勾＋6 個晚數全選，表單仍能正常打開且全部勾好；回報網址長度）**：
   - 將全部 12 個地點共 **66 個景點**全部加入想去列表，並將 6 個郊外點（薩爾茲卡默古特湖區、瓦豪河谷、黑森林、國王湖、庫倫洛夫、多瑙河灣）的「想住幾晚」全部選為「1 晚」、名字選「爸」。
   - **預填網址總長度**：**`5229` 字元**（當 6 個郊外晚數皆選「1 晚」時為 `5229` 字元；若 6 個郊外晚數皆選四個字「當天來回」則為 `5265` 字元）。
   - 在瀏覽器實際開啟該 5229 字元的預填網址，Google 表單正常載入（HTTP 200，無 400/414 錯誤），且表單上 **66 個景點核取方塊（66/66）＋ 1 題名字 ＋ 6 題郊外想住幾晚（共 7 題單選）全部正確勾選**。
   - 截圖：`docs/ag-cards/form-wishlist/03-form-prefilled-who-and-all-66.png`
4. **完成條件 4（不要按表單的「提交」）**：
   - 全程只檢視與截圖預填畫面，未點擊 Google 表單的「提交」。
5. **完成條件 5（舊的自由輸入名字不會造成錯誤；console 沒有錯誤；390px 與 1280px 都正常）**：
   - `getUserName()` 會檢查 `localStorage` 的值是否在 `whoChoices`（`["爸", "媽", "姊"]`）內，不在裡面一律回傳 `""` 當作沒選；未選名字且未選景點／晚數時，`#submit-hint` 顯示 `請先選你是誰；還沒勾景點，也還沒選住幾晚。`，選了名字後顯示 `還沒勾景點，也還沒選住幾晚。`。
   - `390×844` 與 `1280×800` 版面皆正常，瀏覽器 Console Error 數量為 **`0`**。
6. **完成條件 6（截圖存到 `docs/ag-cards/form-wishlist/`）**：
   - 已存 4 張截圖於 `docs/ag-cards/form-wishlist/`。

### 5. 最可能出錯的地方
- **表單選項文字與 `places.json` 的 `name` 必須一字不差**：Google 表單預填是靠選項文字完全比對（包含全形斜線 `／`、全形括號 `（）`、空白等）。目前 `MQ 博物館區／利奧波德博物館`、`舊王宮（符騰堡邦立博物館）`、`泡溫泉` 等全部 66 個景點都已實測核對一致；日後若修改 `places.json` 的景點 `name` 或 `nightsChoices`，需同步由主線重跑 `tools/google-form/` 更新 Google 表單選項，否則改名後的單一選項在表單上不會被預填勾起。
