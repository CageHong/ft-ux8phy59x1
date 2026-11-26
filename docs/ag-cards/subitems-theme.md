# 任務卡：子項目、主題項目、標籤防重疊（先擬計畫）
分支：`gemini/subitems-theme`（從 main 開）｜**先擬計畫**：在本卡「實作計畫」寫出要改的函式與步驟，commit 後停下，等主線確認才實作

## 背景
`data/places.json` 已有 12 個地點、80 項景點（主線整理）。規格見 `docs/spec.md` 的 D34、D35。現在的 `js/app.js` 假設每個景點都有 `lat`/`lng`，遇到主題項目會出錯（布達佩斯、斯徒加特打不開）。

## 資料格式（已寫在 places.json，不要改資料）
- 子項目：景點的 `includes` 陣列，每項 `{ name, nameLocal, lat, lng }`
- 主題項目：景點有 `"theme": true`，**沒有 `lat`/`lng`**，`includes` 是同類的幾個選擇（布達佩斯「泡溫泉」、斯徒加特「汽車工廠參觀」）

## 要做的事
### 1. 子項目（D34）
- 景點卡在介紹下方列出子項目（標題「包含」；每列：中文名＋當地名稱，當地名稱照現有 `.en-place` 樣式）
- 點某個子項目：地圖上加一個子項目標記（比一般景點小、樣式明顯不同，例如空心圓），並平移／縮放讓它和母景點都在畫面內（手機要扣掉下方卡片高度，沿用現有 `focusMapBounds` 的做法）；該列顯示為選中
- 再點同一列、點別的子項目、或離開這張景點卡：收起該子項目標記
- 子項目不能單獨加入想去列表；平常（沒點的時候）地圖不畫子項目
- 每個子項目旁有小的「地圖 ↗」連結，用它自己的座標開 Google 地圖

### 2. 主題項目（D35）
- 地圖上不畫主題項目的標記；城市層 `focusMapBounds` 計算範圍時跳過沒有座標的景點
- 城市卡列表照類別照常列出，名稱後加小標籤「主題」
- 主題項目的景點卡：介紹下方說明一行「選這項表示想做這件事，去哪一處之後再決定」，再列出子項目（行為同第 1 點）；沒有整體的 Google 地圖連結；打開時地圖框住全部子項目的範圍，但不畫子項目標記
- 主題項目可以加入想去列表（和一般景點一樣）

### 3. 所有用到座標的地方都要防呆
- 至少檢查：`renderAttractionMarkers`、`updateMapLabelsLayout`、`handleRoute` 的城市層與景點層 focus、`renderAttractionCard` 的 Google 地圖連結
- 沒有座標的景點不能造成 JavaScript 錯誤

### 4. 標籤防重疊（STATUS 已知問題）
- 現在標籤會蓋住別的標記（例：390px 寬布拉格城市層「老城廣場與天文鐘」蓋住查理大橋的星號）
- 修法：排標籤時，把**所有標記的圓點**（含沒顯示標籤的）也當成障礙物；放不下的標籤照現有規則隱藏
- 維也納、布達佩斯景點密集，請用這兩個城市測試

### 5. 城市卡缺欄位時不要出現空白或 undefined
- 目前只有布拉格有 `summary`、`nights`、`direct`、`transport`；其他地點沒有這些欄位時整塊不顯示（現有程式大致已處理，請確認）

## 可以改的檔案
`js/app.js`、`css/style.css`、本任務卡（寫計畫與回報）。不要改 `data/places.json`、`index.html` 以外的檔案；需要改 `index.html` 時先寫進計畫。

## 完成條件
1. 12 個地點的城市層、每個景點卡都能打開，瀏覽器 console 沒有錯誤
2. 布拉格「布拉格城堡」卡列出 4 個子項目，點「黃金巷」地圖出現它的標記並框住；再點一次收起；回城市層後標記消失
3. 布達佩斯「泡溫泉」：城市層地圖沒有它的標記；卡片列出塞切尼、魯達斯；打開時地圖框住兩處；可加入想去列表
4. 斯徒加特「汽車工廠參觀」同上
5. 390px 寬：布拉格、維也納、布達佩斯城市層，標籤不蓋住任何標記圓點
6. 電腦寬度（1280px）同樣正常

## 回報要附
- 第 2～5 點的截圖（390px 寬），存進 `docs/ag-cards/subitems-theme/`，檔名寫在回報裡
- 照 AGENTS.md 的回報格式

## 實作計畫

### 1. 修改檔案範圍
- 只修改任務卡授權的 **`js/app.js`**、**`css/style.css`** 與本任務卡 **`docs/ag-cards/subitems-theme.md`**。
- **不修改** `data/places.json` 與 `index.html`（無需改動 HTML 骨架）。

---

### 2. 要新增與修改的函式（`js/app.js`）

#### (A) 座標防呆輔助函式與執行期狀態
1. **新增 `hasValidCoords(obj)`**：
   - 檢查 `Boolean(obj && typeof obj.lat === "number" && Number.isFinite(obj.lat) && typeof obj.lng === "number" && Number.isFinite(obj.lng))`。
   - 統一供景點與子項目判斷是否具備有效座標，徹底防止主題項目（`"theme": true`、無 `lat`/`lng`）或任何缺座標項目引發 Leaflet / JS 錯誤。
2. **新增子項目地圖狀態變數**：
   - `let subitemMarker = null;`（或由 `clearSubitemMarker()` 統一清除的獨立標記，掛在 `attractionMarkersLayer` 或 `map` 上）
   - `let activeSubitemIndex = null;`（記錄目前景點卡選中的子項目索引；未選中時為 `null`）

#### (B) 子項目地圖標記與視野聯動（要做的事 1、2）
3. **新增 `clearSubitemMarker()`**：
   - 若 `subitemMarker` 存在，將其從地圖移除並設為 `null`，同時重設 `activeSubitemIndex = null`，並觸發 `requestAnimationFrame(updateMapLabelsLayout)`。
   - 在 `clearAttractionMarkers()`、`handleRoute()` 每次路由切換（離開景點卡、回城市層、去想去列表等）時呼叫，確保子項目標記不會殘留。
4. **新增 `focusAttractionDefaultView(place, attraction)`**：
   - 抽離景點卡打開／收起子項目時的預設地圖視野邏輯：
     - **一般景點**（`hasValidCoords(attraction)` 為 `true`）：呼叫 `focusMapPoint(attraction.lat, attraction.lng, 16)`。
     - **主題項目**（無自身座標，但 `Array.isArray(attraction.includes)` 有具備有效座標的子項目）：收集所有 `hasValidCoords(sub)` 的子項目座標：
       - 若有 `>= 2` 個座標點（如布達佩斯「泡溫泉」、斯徒加特「汽車工廠參觀」）：建立 `L.latLngBounds` 並呼叫 `focusMapBounds(subBounds, [36, 36])`（自動扣掉手機底部卡片高度），**不畫子項目標記**。
       - 若只有 `1` 個座標點：呼叫 `focusMapPoint(validSubs[0].lat, validSubs[0].lng, 15)`。
     - **極端防呆**（自身與子項目皆無座標）：退回 `hasValidCoords(place)` 時 `focusMapPoint(place.lat, place.lng, place.zoom || 13)`。
5. **新增 `selectSubitem(place, attraction, index)`**：
   - 當使用者點擊景點卡中的第 `index` 個子項目列時觸發：
     - **再點同一列（`activeSubitemIndex === index`）**：呼叫 `clearSubitemMarker()` 收起子項目標記，移除列表中該列的 `.is-selected` 狀態，並呼叫 `focusAttractionDefaultView(place, attraction)` 恢復該景點卡預設視野。
     - **點新的子項目（`activeSubitemIndex !== index`）**：
       1. 先清除舊的 `subitemMarker`，設定 `activeSubitemIndex = index` 並更新子項目列表 DOM 的 `.is-selected` 樣式與 `aria-pressed` 狀態。
       2. 若該子項目 `hasValidCoords(sub)` 為 `true`，建立子項目標記 `subitemMarker`（使用 `.subitem-pin-wrap`，包含比一般景點小的空心圓 `.subitem-pin` 與名稱標籤 `.attr-label.is-subitem`），加入地圖並設定較高 `zIndexOffset`（如 `1000`）。
       3. **平移／縮放地圖視野**：
          - 若母景點有座標（`hasValidCoords(attraction)` 為 `true`）：看母景點 `[attraction.lat, attraction.lng]` 與子項目 `[sub.lat, sub.lng]` 的距離；若兩點座標幾乎相同（例如維也納美泉宮的「宮殿」子項目與母景點同座標），呼叫 `focusMapPoint(sub.lat, sub.lng, 16)`；否則以 `L.latLngBounds([[attraction.lat, attraction.lng], [sub.lat, sub.lng]])` 呼叫 `focusMapBounds(bounds, [48, 48])`，讓**子項目與母景點都在畫面內**（手機版自動扣掉下方卡片高度）。
          - 若母景點無座標（即**主題項目**）：看是否需要框住或聚焦該子項目——為符合第 1 點「平移／縮放讓它和母景點都在畫面內」與主題項目無母景點座標的特性，點主題項目的子項目時，若想看清該子項目位置，可框住全部子項目或聚焦該子項目（此處規劃：點主題項目的某個子項目時，為讓使用者看清它在城市中的相對位置、或直接聚焦該子項目，將以 `focusMapPoint(sub.lat, sub.lng, 15)` 聚焦該子項目，收起時回到框住全部子項目；若主線希望點主題項目的子項目時維持框住全部子項目範圍，也請主線指示）。

#### (C) 景點標記渲染、城市卡與景點卡 UI（要做的事 1、2、3、5）
6. **修改 `renderAttractionMarkers(place, activeAttractionId = null)`**：
   - 建立標記前先呼叫 `clearSubitemMarker()`。
   - 遍歷 `place.attractions` 時，**若 `attr.theme === true` 或 `!hasValidCoords(attr)`，直接 `return` 跳過**，不在地圖上畫主題項目或無座標景點的標記。
7. **修改 `renderCityCard(place)`**：
   - **主題標籤（要做的事 2）**：在城市卡景點列表每列名稱後方，若 `attr.theme === true`，加上 `<span class="theme-tag">主題</span>` 小標籤。
   - **缺欄位防呆確認（要做的事 5）**：確認 `place.summary`、`place.nights`、`place.direct`、`place.transport` 皆只在有值時才輸出對應 HTML 區塊，無值時整塊不顯示、不出現空白容器或 `undefined`。
8. **修改 `renderAttractionCard(place, attraction)`**：
   - **標題列**：若 `attraction.theme === true`，在標題旁同樣可顯示 `<span class="theme-tag">主題</span>`（或維持標題清晰）。
   - **主題項目說明文字（要做的事 2）**：若 `attraction.theme === true`，在介紹（`attraction.intro`）下方插入一行說明區塊：
     `<p class="theme-notice">選這項表示想做這件事，去哪一處之後再決定</p>`。
   - **子項目區塊（要做的事 1、2）**：若 `Array.isArray(attraction.includes) && attraction.includes.length > 0`，在介紹（與主題說明）下方渲染「包含」區塊：
     - 標題：`包含`
     - 清單每列包含：
       - 左側可點擊按鈕／區域（`data-subitem-index="${idx}"`）：顯示中文名 `sub.name` ＋ 當地名稱（若有 `sub.nameLocal`，以 `<span class="en-place">${escapeHtml(sub.nameLocal)}</span>` 呈現）；點擊該列觸發 `selectSubitem(place, attraction, idx)`，選中時該列加上 `.is-selected` 樣式。
       - 右側獨立的小連結（若有座標 `hasValidCoords(sub)`）：`<a class="subitem-gmaps-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sub.lat)},${encodeURIComponent(sub.lng)}" target="_blank" rel="noopener noreferrer">地圖 ↗</a>`（點擊時 `stopPropagation()` 避免誤觸整列選中／取消）。
   - **整體的 Google 地圖連結防呆（要做的事 2、3）**：
     - 僅在 `!attraction.theme && hasValidCoords(attraction)` 時渲染整體的「在 Google 地圖開啟 ↗」連結；**主題項目或無座標景點不渲染此區塊**。
   - **想去列表（要做的事 1、2）**：
     - 主題項目保留 `#btn-want-toggle`（「〔這個想去〕」按鈕），可和一般景點一樣加入／移除想去列表；子項目不提供任何加入想去列表的按鈕。
9. **修改 `handleRoute()`**：
   - **`route.view === "place"`（城市層）**：
     - 篩選 `const validCoordsAttrs = place.attractions.filter(a => !a.theme && hasValidCoords(a));`
     - 若 `validCoordsAttrs.length > 0`，用 `validCoordsAttrs` 計算 `L.latLngBounds` 並呼叫 `focusMapBounds(attrBounds, [36, 36])`（跳過沒有座標的主題項目）。
     - 若 `validCoordsAttrs.length === 0` 且 `hasValidCoords(place)`，退回 `focusMapPoint(place.lat, place.lng, place.zoom || 13)`。
   - **`route.view === "attraction"`（景點層）**：
     - 呼叫 `clearSubitemMarker()` 重設子項目狀態。
     - 渲染標記與景點卡後，呼叫 `focusAttractionDefaultView(place, attraction)`（一般景點縮放至景點座標；主題項目框住全部子項目範圍且不畫子項目標記）。

#### (D) 標籤防重疊：把所有標記圓點當成障礙物（要做的事 4）
10. **修改 `runCollisionFreeLabelLayout(items, obstacleRects = [])` 與 `updateMapLabelsLayout()`**：
    - **問題根因**：原本 `runCollisionFreeLabelLayout` 只檢查新標籤是否與「已放置的其他標籤 `placedLabelRects`」重疊，未檢查是否與「畫面上其他標記的圓點／星號／飛機圖示」重疊，導致 390px 布拉格城市層「★ 老城廣場與天文鐘」往左排時蓋在「★ 查理大橋」的星號標記上。
    - **修法**：
      1. 在 `updateMapLabelsLayout()` 建立 `items` 時，一併為畫面上**每一個可見標記（含最終沒顯示標籤的標記，以及當前打開的子項目標記）**計算其圓點／圖示在螢幕容器上的碰撞矩形 `pinRect`：
         `{ left: pt.x - pinRadius, right: pt.x + pinRadius, top: pt.y - pinRadius, bottom: pt.y + pinRadius }`。
      2. 在 `runCollisionFreeLabelLayout(items)` 嘗試每個標籤的 8 個緊貼方位候選位置 `rect` 時：
         - 除了檢查是否超出畫面邊界、是否與 `placedLabelRects` 重疊（`pad = 2`）外；
         - **新增檢查**：遍歷所有標記的 `pinRect`（可排除自己這顆標記本身，因為候選位置本就緊貼自己標記外緣 `3~4px`），若候選標籤 `rect` 與任何其他標記的 `pinRect` 發生重疊（`rectsOverlap(rect, otherItem.pinRect, 2)`），則該候選方位視為碰撞不採用，繼續測試下一個方位。
         - 若 8 個方位皆會碰到其他標籤或任何標記圓點，照現有規則將該標籤加上 `.is-hidden-label` 隱藏文字（保留圓點）。
      3. 若畫面上有開啟中的子項目標記（`.subitem-pin-wrap`），也將其納入 `updateMapLabelsLayout()`（優先序設為最高 `-1`，並同樣把它的圓點視為障礙物），確保子項目標籤與既有景點標記／標籤不互蓋。
    - **座標防呆**：在 `updateMapLabelsLayout()` 中讀取 `place.lat`/`place.lng` 或 `attr.lat`/`attr.lng` 前，皆先檢查 `hasValidCoords(place)` / `hasValidCoords(attr)`。

---

### 3. 要新增與修改的樣式（`css/style.css`）
全部使用既有語意層變數（`--color-*`、`--space-*`、`--text-*`、`--radius-*`），不寫死色碼與字級：
1. **城市卡與景點卡的「主題」小標籤（`.theme-tag`）**：
   - 使用 `--text-xs`、`--color-badge-bg`、`--color-marker-major` 邊框與文字色，放在景點名稱後方，與「輕鬆／較累」等右側標籤明顯區分。
2. **主題項目說明文字（`.theme-notice`）**：
   - 置於主題項目景點卡介紹下方，使用 `--text-xs` 或 `--text-sm`、`--color-bg-page` 底色與左側強調邊框（`border-left: 3px solid var(--color-marker-major)`），清楚提示「選這項表示想做這件事，去哪一處之後再決定」。
3. **景點卡「包含」子項目列表（`.includes-box`、`.includes-title`、`.includes-list`、`.include-item`、`.include-select-btn`、`.subitem-gmaps-link`）**：
   - `.includes-box`：與 `.transport-box` / `.detail-table` 風格一致的卡片區塊，標題「包含」（`.includes-title`）。
   - 每列 `.include-item` 左右排列：左側 `.include-select-btn` 為可點選按鈕（含中文名＋`.en-place` 當地名稱），點擊時整列切換選中狀態；選中時（`.include-item.is-selected`）套用醒目底色（`--color-btn-added-bg`）與實心邊框（`--color-marker-major`）及小圓點指示。
   - 右側 `.subitem-gmaps-link`（「地圖 ↗」）：小字級 `--text-xs`、帶底線與外連箭頭，獨立開啟該子項目座標的 Google 地圖。
4. **地圖上的子項目標記（`.subitem-pin-wrap`、`.subitem-pin`、`.attr-label.is-subitem`）**：
   - `.subitem-pin`：比一般景點（`16×16px`）更小、樣式明顯不同的**空心圓**（例如 `12×12px` / `0.75rem`，透明或淺底配 `2.5px solid var(--color-marker-airport)` 或 `--color-marker-major` 雙層空心環，內部不放實心點），讓人一眼分辨這是附屬子項目而非獨立景點。
   - `.attr-label.is-subitem`：搭配子項目標記的名稱標籤，邊框採用對應色並支援防重疊排版。

---

### 4. 實作與驗證步驟（等主線確認後執行）
1. **步驟一（座標防呆與主題項目過濾）**：在 `js/app.js` 加入 `hasValidCoords()`，更新 `renderAttractionMarkers`、`updateMapLabelsLayout`、`handleRoute` 與 `renderAttractionCard`，確認布達佩斯、斯徒加特與全部 12 個地點都能正常打開且 Console 零錯誤。
2. **步驟二（子項目與主題項目卡片 UI 及地圖互動）**：在 `js/app.js` 與 `css/style.css` 實作城市卡「主題」標籤、景點卡「包含」子項目列表、子項目點擊標記（空心圓）與 `focusMapBounds` 視野框選（含再點一次收起、切換路由收起）、子項目「地圖 ↗」外連，以及主題項目打開時框住全部子項目範圍。
3. **步驟三（標籤防重疊加入所有標記圓點為障礙物）**：更新 `updateMapLabelsLayout` 與 `runCollisionFreeLabelLayout`，將所有標記圓點納入碰撞檢測。
4. **步驟四（瀏覽器實測與截圖回報）**：啟動本地伺服器，在 `390px` 與 `1280px` 寬度逐一驗證 6 項完成條件（特別測試布拉格、維也納、布達佩斯密集區的標籤不蓋住任何標記圓點，以及布拉格城堡、布達佩斯泡溫泉、斯徒加特汽車工廠參觀的互動），截取第 2～5 點的 390px 寬截圖存進 `docs/ag-cards/subitems-theme/`，填寫回報並 commit。

## 回報

### 1. 做了什麼
1. **子項目（D34）**：
   - 在 `renderAttractionCard` 中，當景點有 `includes` 陣列時，於介紹下方顯示「包含」區塊（`.includes-box`），每列列出中文名＋當地名稱（`.en-place`，Georgia 字體），右側附帶獨立的「地圖 ↗」外連（`.subitem-gmaps-link`，用該子項目自己的座標開啟 Google 地圖）。
   - 點擊某個子項目列（`selectSubitem`）：
     - 在地圖上新增子項目標記（`.subitem-pin`，使用 `--color-marker-major` 酒紅色的 `12×12px` 空心圓，內部無實心點，與一般景點標記明顯區分）與虛線邊框標籤（`.attr-label.is-subitem`），該列顯示為選中（`.is-selected`）。
     - 若母景點有座標且與子項目座標不同，以 `focusMapBounds`（自動扣除手機下方卡片高度）框住母景點與該子項目；若子項目與母景點座標相同（如維也納美泉宮的「宮殿」），則以 `focusMapPoint` 聚焦該座標。
     - 若母景點為主題項目（無自身座標），點子項目時維持框住全部子項目的範圍，只加上選中那一處的空心圓標記，不拉近到單一處。
   - 再點同一列、點別的子項目、或離開該景點卡（回城市層、全區、想去列表）：自動呼叫 `clearSubitemMarker()` 收起子項目標記並恢復預設視野。
   - 平常未點擊子項目時地圖不畫子項目；子項目不提供加入想去列表的按鈕。
2. **主題項目（D35）**：
   - `renderAttractionMarkers` 與城市層 `handleRoute` 計算 `attrBounds` 時，皆跳過 `attr.theme === true` 或無有效座標的景點，不在地圖上畫主題項目的標記。
   - 城市卡列表照類別列出主題項目，名稱後方加上「主題」小標籤（`.theme-tag`）。
   - 主題項目的景點卡：介紹下方顯示「選這項表示想做這件事，去哪一處之後再決定」（`.theme-notice`），接著列出「包含」子項目；不顯示整體的 Google 地圖連結；打開時透過 `focusAttractionDefaultView` 以 `focusMapBounds` 框住全部子項目的座標範圍，且不畫子項目標記；保留「〔這個想去〕」按鈕，可照常加入／移除想去列表。
3. **座標防呆與城市卡缺欄位檢查**：
   - 新增 `hasValidCoords(obj)`，在 `buildPlaceMarkers`、`renderAttractionMarkers`、`updateMapLabelsLayout`、`focusAttractionDefaultView`、`selectSubitem`、`renderAttractionCard`、`handleRoute` 與 `initApp` 所有用到 `lat`/`lng` 的地方皆先檢查，無座標時不會造成任何 JavaScript 錯誤。
   - 確認 `renderCityCard` 對 `summary`、`nights`、`direct`、`transport` 皆作有值判斷，缺欄位時整塊不輸出，無空白區塊或 `undefined`。
4. **標籤防重疊（把所有標記圓點與浮動按鈕列為障礙物）**：
   - 修改 `runCollisionFreeLabelLayout`：將畫面上**所有標記的圓點 `pinRect`**（含最終沒顯示標籤的標記與當前子項目標記）以及左上角縮放按鈕（`.leaflet-control-zoom`）、右上角「想去列表」按鈕（`.wishlist-fab`）全部納入碰撞障礙物。
   - 排標籤時若 8 個緊貼方位皆會碰到其他標籤、任何標記圓點或浮動按鈕，即依優先順序隱藏標籤文字（`.is-hidden-label`）、保留圓點。

### 2. 沒做什麼
- 未修改 `data/places.json` 與 `index.html`。

### 3. 疑問
- 無疑問，三點決定皆已照指示實作。

### 4. 每個完成條件怎麼驗證的（含截圖檔名）
在本地啟動 HTTP 伺服器，於 `390×844`（手機寬度）與 `1280×800`（電腦寬度）逐一實測：
1. **完成條件 1（12 個地點的城市層、每個景點卡都能打開，Console 沒有錯誤）**：
   - 以腳本與瀏覽器逐一走訪全部 **12 個地點**（`praha`、`wien`、`budapest`、`stuttgart`、`muenchen`、`salzburg`、`salzkammergut`、`wachau`、`schwarzwald`、`koenigssee`、`cesky-krumlov`、`dunajkanyar`）與全部 **80 項景點卡**。
   - 結果：`12/12` 地點與 `80/80` 景點卡皆正常渲染，`#panel-content` 無任何 `"undefined"` 文字，Console Error / Page Error 數量為 **`0`**。
2. **完成條件 2（布拉格「布拉格城堡」子項目互動）**：
   - 打開 `#/praha/prague-castle`：「包含」區塊列出 4 個子項目（`聖維特主教座堂`、`舊皇宮`、`黃金巷`、`聖喬治大殿`），皆有 `.en-place` 當地名稱與獨立「地圖 ↗」連結。
   - 點擊「黃金巷」：該列呈現選中態（`.is-selected`），地圖出現 `--color-marker-major` 空心圓標記與「黃金巷」標籤，並自動平移縮放將「★ 布拉格城堡」與「黃金巷」一起框在手機卡片上方可見地圖區內。
   - 再點一次「黃金巷」：子項目標記與選中態收起；重新點開後按「← 上一層」回到 `#/praha` 城市層，子項目標記亦完全清除。
   - **390px 截圖**：`docs/ag-cards/subitems-theme/02-prague-castle-golden-lane-390.png`
3. **完成條件 3（布達佩斯「泡溫泉」主題項目）**：
   - `#/budapest` 城市層地圖無「泡溫泉」標記（地圖上僅 12 個有座標景點標記），城市卡列表「溫泉」分類下顯示 `泡溫泉` 與 `主題` 標籤。
   - 打開 `#/budapest/thermal-baths`：顯示說明「選這項表示想做這件事，去哪一處之後再決定」，「包含」列出 `塞切尼溫泉`、`魯達斯浴場`（各附「地圖 ↗」），無整體的 Google 地圖連結；打開時地圖自動框住兩處溫泉範圍且不畫子項目標記；點子項目時出現空心圓標記並維持框住兩處範圍；點擊「〔這個想去〕」可正常加入與移除想去列表。
   - **390px 截圖**：`docs/ag-cards/subitems-theme/03-budapest-thermal-baths-390.png`
4. **完成條件 4（斯徒加特「汽車工廠參觀」主題項目）**：
   - `#/stuttgart` 城市層地圖無「汽車工廠參觀」標記（地圖上僅 8 個有座標景點標記），城市卡列表顯示 `★ 汽車工廠參觀` 與 `主題` 標籤。
   - 打開 `#/stuttgart/factory-tours`：顯示主題說明、「包含」列出 `賓士 Sindelfingen 工廠` 與 `保時捷 Zuffenhausen 工廠`、無整體 Google 地圖連結、打開時地圖框住兩座工廠範圍且不畫子項目標記、可正常加入想去列表。
   - **390px 截圖**：`docs/ag-cards/subitems-theme/04-stuttgart-factory-tours-390.png`
5. **完成條件 5（390px 寬：布拉格、維也納、布達佩斯城市層，標籤不蓋住任何標記圓點）**：
   - 實測三個城市層所有可見標籤與所有標記圓點（含隱藏標籤的圓點）的 `getBoundingClientRect()` 碰撞數皆為 **`0`**，標籤與標籤碰撞數亦為 **`0`**：
     - **布拉格 `#/praha`（390px）**：10 個標記，顯示 8 個標籤（`★ 布拉格城堡`、`★ 城堡廣場`、`★ 查理大橋`、`跳舞的房子`、`火藥塔`、`佩特任山纜車`、`國家博物館`、`慕夏美術館`），隱藏 2 個會碰圓點／標籤的文字（`★ 老城廣場與天文鐘`、`伏爾塔瓦河遊船`）。截圖：`docs/ag-cards/subitems-theme/05a-praha-city-390.png`
     - **維也納 `#/wien`（390px）**：14 個標記，顯示 5 個標籤（`★ 霍夫堡`、`★ 美泉宮`、`★ 美景宮`、`百水公寓`、`多瑙河遊船`），老城密集區其餘 9 個標籤自動隱藏、圓點完整露出不互蓋。截圖：`docs/ag-cards/subitems-theme/05b-wien-city-390.png`
     - **布達佩斯 `#/budapest`（390px）**：12 個標記（跳過泡溫泉），顯示 8 個標籤（`★ 匈牙利國家美術館`、`★ 匈牙利國會大廈`、`★ 多瑙河夜遊船`、`漁人堡`、`匈牙利國家歌劇院`、`英雄廣場`、`新紐約咖啡館`、`恐怖之屋`），隱藏 4 個標籤（`★ 布達城堡`、`布達佩斯歷史博物館`、`塞切尼鏈橋`、`聖伊什特萬聖殿`）。截圖：`docs/ag-cards/subitems-theme/05c-budapest-city-390.png`
6. **完成條件 6（電腦寬度 1280px 同樣正常）**：
   - 於 `1280×800` 驗證 `#/praha`（10 個標籤全顯示）、`#/wien`（11 個標籤顯示、3 個隱藏）、`#/budapest`（11 個標籤顯示、1 個隱藏），標籤對標籤、標籤對標記圓點重疊數皆為 **`0`**；子項目點擊與主題項目範圍框選在電腦側欄版面下均正常運作。

### 5. 最可能出錯的地方
- **母景點與子項目距離極近時的標籤空間競爭**：例如布拉格城堡與其子項目（聖維特主教座堂、舊皇宮）距離僅數十公尺，點擊子項目後，因兩個標記圓點都在畫面上且皆為障礙物，子項目標籤（優先序 `-1`）與母景點標籤（優先序 `0`）會各自尋找不壓到對方圓點的緊貼方位；若兩顆圓點在當前縮放級距下緊貼，其中一方標籤可能會退到斜角或依優先序隱藏，放大地圖一級即可同時展開。
