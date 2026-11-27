# 任務卡：想去列表加「其他問題」頁，表單題目全部在網站上填
分支：`gemini/form-extra`（等 `active-label` 合併後從 main 開）｜中等改動，**先擬計畫**

## 背景（D53）
Google 表單除了景點和晚數，還有三題：最想去的城市（單選）、總天數（單選）、還有什麼想說的（文字）。目前要家人到 Google 表單上自己填；改成在網站上填好，送出時一起預填，家人在表單上只要按「提交」。
`data/form.json` 已經有這三題的代號 `city`、`days`、`notes`，以及選項 `cityChoices`、`daysChoices`（Claude 產生，**不要手改**）。

## 1. 版面
想去列表面板由上到下：
1. 「你是誰」三個按鈕（從現在的位置移到最上面，兩頁共用）
2. 切換：「想去的景點｜其他問題」兩個分頁按鈕，樣式沿用 `.choice-btn` 一組（選中＝ `is-selected`），文字至少 `--text-sm`
3. 分頁內容
   - 想去的景點：現在的清單（含郊外晚數），內容不變
   - 其他問題：
     - 最想去的城市：`cityChoices` 六個按鈕，單選、再按一次＝取消
     - 總天數：說明「從台灣出發到回到台灣」，`daysChoices` 四個按鈕，單選、再按一次＝取消
     - 還有什麼想說的：多行文字框，placeholder「例如：其他想去的景點、想做的事」
4. 送出按鈕與提示（兩頁都看得到，同一個按鈕）

- 打開想去列表預設在「想去的景點」；切換只是顯示不同內容，不要改網址 hash
- 「其他問題」裡有填東西時，分頁按鈕旁顯示小圓點或數字，提醒那頁有內容（可選，做了要截圖）

## 2. 儲存
- localStorage 新 key `familytrip_extra`，格式 `{ "city": "<選項文字>", "days": "<選項文字>", "notes": "<文字>" }`
- 文字框輸入時就存（不用按儲存）；讀到的 city／days 不在選項清單裡就當作沒選

## 3. 送出
- 預填網址在現有參數後面加：`&<city>=<選項>`、`&<days>=<選項>`、`&<notes>=<文字>`，有填才放，全部 `encodeURIComponent`
- 可以送出的條件不變：已選名字，且至少勾了一個景點或選了一個晚數（其他問題不是必填）
- 提示文字改成：「會開啟 Google 表單，已經幫你填好。確認沒問題後按最下面的『提交』。」

## 4. 順便修：「不去」不算進數字（D50 補充）
- 右上角「想去列表」按鈕和列表標題括號裡的數字：郊外晚數選「不去」的**不計入**；當天來回、1 晚、2 晚照算
- 「不去」在想去列表裡照樣顯示（「想住幾晚：不去」），送出時照樣預填到表單（Siou 需要知道誰不想去）

## 5. spec
`docs/spec.md` 第 3 節想去列表段落照上面更新

## 可以改的檔案
`js/app.js`、`css/style.css`、`docs/spec.md`、本任務卡

## 完成條件
1. 選名字、勾幾個景點、選一個晚數、在其他問題頁選城市「斯徒加特」、天數「11～12 天」、文字框寫一句中文 → 開啟的表單上全部都已填好（截圖）
2. 長文字測試：文字框貼 300 個中文字＋ 66 景點全勾＋ 6 個晚數＋城市＋天數，回報網址長度，確認表單能正常打開且文字完整（截圖）；打不開的話回報，不要自己加字數上限
3. 重新整理頁面後，其他問題的選擇和文字都還在；再按一次已選的城市／天數會取消
4. **不要按表單的「提交」**
5. 選一個郊外「不去」：數字不變，但列表顯示「想住幾晚：不去」，預填網址有帶到
6. 390px 與 1280px 都正常（切換、按鈕換行、文字框不超出畫面）；console 沒有錯誤
7. 截圖存到 `docs/ag-cards/form-extra/`

## 實作計畫

### 1. 修改檔案範圍
只修改任務卡授權的 4 個檔案：
- `js/app.js`
- `css/style.css`
- `docs/spec.md`
- `docs/ag-cards/form-extra.md`（本任務卡）
- **不修改** `data/form.json`、`data/places.json` 與 `index.html`。

---

### 2. `js/app.js` 變更計畫

#### (A) `familytrip_extra` localStorage 管理與預設選項
1. 新增常數：
   - `const STORAGE_KEY_EXTRA = "familytrip_extra";`
   - `const DEFAULT_CITY_CHOICES = ["布拉格", "維也納", "布達佩斯", "斯徒加特", "慕尼黑", "薩爾斯堡"];`
   - `const DEFAULT_DAYS_CHOICES = ["7 天以內", "8～10 天", "11～12 天", "13～14 天"];`
   - 執行期分頁狀態：`let wishlistActiveTab = "spots";`（`"spots"` 或 `"extra"`；每次從其他頁面打開 `#/list` 時重設為 `"spots"`，在想去列表內移除景點重繪時維持當下分頁）。
2. 新增選項與 `familytrip_extra` 讀寫輔助函式：
   - `getCityChoices()`：回傳 `(formConfig && Array.isArray(formConfig.cityChoices) && formConfig.cityChoices.length > 0) ? formConfig.cityChoices : DEFAULT_CITY_CHOICES`。
   - `getDaysChoices()`：回傳 `(formConfig && Array.isArray(formConfig.daysChoices) && formConfig.daysChoices.length > 0) ? formConfig.daysChoices : DEFAULT_DAYS_CHOICES`。
   - `getExtraData()`：讀取 `localStorage.getItem(STORAGE_KEY_EXTRA)` 並 `JSON.parse`；若解析失敗或非物件則回傳 `{ city: "", days: "", notes: "" }`。
     - **驗證規則**：讀到的 `city` 若不在 `getCityChoices()` 清單裡就當作沒選（設為 `""`）；讀到的 `days` 若不在 `getDaysChoices()` 清單裡就當作沒選（設為 `""`）；`notes` 若為字串則保留，否則為 `""`。
   - `saveExtraData(partial)`：將目前 `getExtraData()` 與 `partial` 合併後寫入 `localStorage.setItem(STORAGE_KEY_EXTRA, JSON.stringify({ city, days, notes }))`。
   - `toggleExtraChoice(field, choice)`（用於 `city` 與 `days`）：讀取 `extra = getExtraData()`；若 `extra[field] === choice`（**再按一次已選的按鈕＝取消**），則設為 `""`，否則設為 `choice`，呼叫 `saveExtraData()` 並回傳更新後的值。
   - `countExtraFilled(extra)`：計算「其他問題」已填題數（`Boolean(extra.city)` + `Boolean(extra.days)` + `Boolean(extra.notes && extra.notes.trim() !== "")`，範圍 `0`～`3`），供分頁按鈕旁顯示提醒徽章／小圓點。

#### (B) 「不去」不算進數字（D50 補充）
3. 新增共用計數輔助函式 `countPositiveNights(nightsMap)`：
   - `Object.values(nightsMap).filter(val => Boolean(val) && val !== "不去").length`
   - 即郊外晚數選「不去」的**不計入**數字；選「當天來回」、「1 晚」、「2 晚」照算。
4. 更新兩處數字計算：
   - `updateWishlistBadge()`（右上角「想去列表」按鈕括號數字）：改為 `validIds.length + countPositiveNights(getNightsMap())`。
   - `renderWishlistPanel()`（想去列表標題 `想去列表（n）` 括號數字）：改為 `validEntries.length + countPositiveNights(nightsMap)`。
   - **保留顯示與預填**：「不去」在 `renderWishlistPanel()` 的 `placeGroups` 篩選與分組標題下照樣顯示 `想住幾晚：不去`；送出預填網址 `buildPrefilledFormUrl()` 也照樣帶入 `&<nights[placeId]>=不去`（另外在 `updateSubmitState()` 與送出按鈕點擊檢查中，`hasSelections` 仍為 `validEntries.length > 0 || Object.keys(currentNightsMap).length > 0`）。

#### (C) 想去列表版面與「想去的景點｜其他問題」分頁切換
5. 在 `handleRoute()` 進入 `route.view === "list"` 時，將 `wishlistActiveTab = "spots"` 重設為預設的「想去的景點」分頁；切換分頁只切換 DOM 顯示狀態，**不改網址 hash**。
6. 修改 `renderWishlistPanel()` 版面結構（由上到下）：
   1. **標題列**：`想去列表（${countTotal}）`
   2. **「你是誰」三個按鈕**（移到最上面，兩頁共用）：
      - 區塊標籤 `你是誰`（或保留 `.form-label`），三個 `.choice-btn` 按鈕（`爸`／`媽`／`姊`）。
   3. **分頁切換按鈕組**（「想去的景點｜其他問題」）：
      - 使用 `.choice-btn-group.wishlist-tabs` 包覆兩個 `.choice-btn` 按鈕（文字大小 `--text-sm`，選中加 `is-selected`）：
        - `想去的景點`（`data-wishlist-tab="spots"`）
        - `其他問題`（`data-wishlist-tab="extra"`）：當 `countExtraFilled(extra) > 0` 時，在按鈕文字旁顯示提醒圓點／數字徽章 `<span class="tab-filled-dot" id="extra-tab-badge">...</span>`（例如顯示已填題數或小圓點，並在選城市、選天數、輸入文字框時即時更新）。
   4. **分頁內容區**：
      - **分頁 1「想去的景點」**（`#wishlist-tab-spots`）：
        - 現有的景點＋郊外晚數清單（`groupsHtml`），內容不變。
      - **分頁 2「其他問題」**（`#wishlist-tab-extra`）：
        - **最想去的城市**：標題 `最想去的城市`，`getCityChoices()` 六個 `.choice-btn` 按鈕（布拉格、維也納、布達佩斯、斯徒加特、慕尼黑、薩爾斯堡），單選、再按一次已選按鈕＝取消。
        - **總天數**：標題 `總天數`＋說明文字 `從台灣出發到回到台灣`（`.form-subhint`），`getDaysChoices()` 四個 `.choice-btn` 按鈕（7 天以內、8～10 天、11～12 天、13～14 天），單選、再按一次已選按鈕＝取消。
        - **還有什麼想說的**：`<label class="form-label" for="extra-notes-input">還有什麼想說的</label>`＋多行文字框 `<textarea id="extra-notes-input" class="form-textarea" rows="4" placeholder="例如：其他想去的景點、想做的事"></textarea>`，綁定 `input` 事件，輸入時就立即存入 `familytrip_extra`（不用按儲存）並更新分頁按鈕提醒徽章。
   5. **送出按鈕與提示**（`.submit-block`，放在分頁內容下方，兩頁都看得到同一個按鈕）：
      - 可以送出的條件不變：已選名字，且至少勾了一個景點或選了一個晚數（其他問題不是必填）。
      - 可以送出時的提示文字改成：
        **`會開啟 Google 表單，已經幫你填好。確認沒問題後按最下面的「提交」。`**

#### (D) 送出預填網址加上 `city`、`days`、`notes`
7. 修改 `buildPrefilledFormUrl(userName, selectedEntries, nightsMap, extraData)`：
   - 在現有參數（`usp=pp_url`、`who`、`places[placeId]`、`nights[placeId]`）後面依序檢查 `extraData = extraData || getExtraData()`：
     - 若 `formConfig.city && extraData.city`：`params.push(`${formConfig.city}=${encodeURIComponent(extraData.city)}`)`
     - 若 `formConfig.days && extraData.days`：`params.push(`${formConfig.days}=${encodeURIComponent(extraData.days)}`)`
     - 若 `formConfig.notes && extraData.notes && extraData.notes.trim() !== ""`：`params.push(`${formConfig.notes}=${encodeURIComponent(extraData.notes)}`)`（有填才放，保留使用者輸入文字並用 `encodeURIComponent` 編碼）。

---

### 3. `css/style.css` 變更計畫
只使用既有語意層設計變數（`--color-*`、`--space-*`、`--text-*`、`--radius-*`），不寫死色碼、字級或間距：
1. **分頁切換列與提醒小圓點／數字（`.wishlist-tabs`、`.tab-filled-badge`）**：
   - 分頁按鈕直接沿用 `.choice-btn-group` 與 `.choice-btn`（字級 `--text-sm`，選中 `.is-selected`）。
   - `.tab-filled-badge`：在「其他問題」分頁按鈕文字旁以 inline-flex 顯示小圓點或已填題數（例如 `background-color: var(--color-marker-major); color: var(--color-label-major-text); border-radius: var(--radius-pill); font-size: var(--text-2xs); padding: 0 var(--space-1);`），當未填任何其他問題時隱藏（`[hidden]`）。
2. **「其他問題」頁表單元件（`.extra-questions-section`、`.form-subhint`、`.form-textarea`）**：
   - `.extra-questions-section`：`display: flex; flex-direction: column; gap: var(--space-4);`（當加上 `[hidden]` 時 `display: none !important;`）。
   - `.form-subhint`：用於總天數說明「從台灣出發到回到台灣」，`font-size: var(--text-xs); color: var(--color-text-secondary);`。
   - `.form-textarea`：`width: 100%; max-width: 100%; font-family: var(--font-sans); font-size: var(--text-sm); line-height: 1.5; color: var(--color-text-primary); background-color: var(--color-surface-white); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3); resize: vertical;`（聚焦時 `outline: none; border-color: var(--color-marker-major);`），確保在 390px 手機與 1280px 電腦都不超出畫面。

---

### 4. `docs/spec.md` 變更計畫
更新第 3 節「想去列表與 Google 表單預填」段落：
- `localStorage` 加上 `familytrip_extra`（存 `{ city, days, notes }`）。
- 右上角「想去列表」按鈕和列表標題括號裡的數字：有效的勾選景點數＋有選「想住幾晚」且不為「不去」的郊外地點數（「不去」不計入數字，但在想去列表照樣顯示、送出時照樣預填）。
- 想去列表面板由上到下：「你是誰」三個按鈕（兩頁共用）→「想去的景點｜其他問題」分頁切換（預設在想去的景點，不改 hash；其他問題有填時顯示提醒）→ 分頁內容（其他問題含：最想去的城市 6 選 1 可取消、總天數 4 選 1 可取消、還有什麼想說的多行文字框即時儲存）→ 送出按鈕與提示（兩頁共用）。
- 送出預填網址加上 `&<city>=<選項>&<days>=<選項>&<notes>=<文字>`（有填才放）；提示文字更新為「會開啟 Google 表單，已經幫你填好。確認沒問題後按最下面的『提交』。」。

---

### 5. 驗證步驟（等主線確認後執行）
1. **完成條件 1**：選名字、勾幾個景點、選一個晚數、切到「其他問題」頁選城市「斯徒加特」、天數「11～12 天」、文字框寫一句中文 → 確認「其他問題」分頁按鈕旁出現提醒標記，點擊送出開啟 Google 表單，確認表單上全部題目都已預填好並截圖（**不按提交**）。
2. **完成條件 2（長文字測試）**：文字框貼 300 個中文字＋ 66 景點全勾＋ 6 個晚數＋城市＋天數，記錄並回報預填網址長度，實際在瀏覽器打開確認 Google 表單正常載入且 300 字完整無截斷，並截圖。
3. **完成條件 3**：重新整理頁面後，確認「其他問題」的城市、天數與文字都在；再按一次已選的城市／天數會取消；測試在 `localStorage` 放入不在清單內的 `city`／`days` 會當作沒選。
4. **完成條件 5（「不去」不算進數字）**：選一個郊外「不去」，確認右上角與列表標題數字不變，但想去列表顯示「想住幾晚：不去」，且預填網址有帶到該題「不去」。
5. **完成條件 6 & 7**：檢查 `390px` 與 `1280px` 下分頁切換、按鈕換行、文字框不超出畫面，Console 無錯誤，所有截圖存入 `docs/ag-cards/form-extra/`。

## 主線確認（2026-11-27）

1. 文字框字級改成 --text-base（16px）：iPhone Safari 在輸入框字級小於 16px 時，點進去會自動放大整個畫面。
2. 總天數說明「從台灣出發到回到台灣」改用 --text-sm，不要用 --text-xs。
3. 打字時不要重繪整個想去列表：文字框的 input 事件只存 localStorage、更新分頁旁的提醒，不能呼叫 renderWishlistPanel()，否則游標會跳掉、手機鍵盤會收起來。驗證時在 390px 寬度連續打一段字確認。
4. 「不去」不要寫死在計數函式裡，改成一個常數（例如 NIGHTS_NOT_GOING，註明要和 nightsChoices 的第一個選項一致）；提醒標記的 class 名稱 HTML 和 CSS 統一成同一個（計畫裡寫了 .tab-filled-dot 和 .tab-filled-badge 兩種）。

---

## 回報（2026-11-27）

### 1. 做了什麼
1. **想去列表版面與「想去的景點｜其他問題」分頁（`js/app.js`、`css/style.css`）**：
   - 面板由上到下改為：
     1. **「你是誰」三個按鈕**（爸／媽／姊，移到最上面，兩頁共用）。
     2. **「想去的景點｜其他問題」兩個分頁切換按鈕**（`.choice-btn-group.wishlist-tabs` 搭配 `.choice-btn`，選中＝`is-selected`，字級 `--text-sm`；打開想去列表預設在「想去的景點」，切換只改變 DOM 顯隱，不改網址 hash）。
     3. **分頁按鈕旁提醒徽章**：HTML 與 CSS 統一使用 `.tab-filled-badge`（`#extra-tab-badge`），當「其他問題」有填東西時顯示已填題數（`1`～`3`），未填時隱藏。
     4. **分頁內容**：
        - 「想去的景點」：既有清單與郊外想住幾晚，內容不變。
        - 「其他問題」：
          - **最想去的城市**：`cityChoices` 六個 `.choice-btn` 按鈕，單選、再按一次已選按鈕＝取消。
          - **總天數**：說明「從台灣出發到回到台灣」（`.form-subhint`，照主線確認第 2 點使用 `--text-sm`），`daysChoices` 四個 `.choice-btn` 按鈕，單選、再按一次已選按鈕＝取消。
          - **還有什麼想說的**：多行文字框（`.form-textarea`，placeholder「例如：其他想去的景點、想做的事」），照主線確認第 1 點字級設為 `--text-base`（16px），避免 iPhone Safari 點擊時自動放大畫面。
     5. **送出按鈕與提示**（兩頁都看得到同一個按鈕）：提示文字改為「會開啟 Google 表單，已經幫你填好。確認沒問題後按最下面的『提交』。」。
2. **儲存 `familytrip_extra` 與打字不重繪（`js/app.js`）**：
   - 新增 `localStorage` key `familytrip_extra`，格式 `{ "city": "<選項文字>", "days": "<選項文字>", "notes": "<文字>" }`。
   - `getExtraData()` 讀到的 `city`／`days` 若不在 `cityChoices`／`daysChoices` 清單內即當作沒選（回傳 `""`）。
   - 照主線確認第 3 點，文字框 `input` 事件只呼叫 `saveExtraData({ notes: notesInputEl.value })` 與 `updateExtraTabBadge()`，**不呼叫 `renderWishlistPanel()`**，確保連續打字時游標不跳掉、手機鍵盤不收起。
3. **送出預填網址加上 `city`、`days`、`notes`（`js/app.js`）**：
   - `buildPrefilledFormUrl()` 在現有參數後面依序加上 `&<city>=<選項>`、`&<days>=<選項>`、`&<notes>=<文字>`（有填才放，全部 `encodeURIComponent`）。
   - 可送出條件維持不變：已選名字，且至少勾了一個景點或選了一個晚數（其他問題不是必填）。
4. **「不去」不算進數字（D50 補充，主線確認第 4 點）（`js/app.js`）**：
   - 定義常數 `const NIGHTS_NOT_GOING = DEFAULT_NIGHTS_CHOICES[0];`（註明要和 `nightsChoices` 的第一個選項一致）。
   - 新增 `countPositiveNights(nightsMap)` 排除 `val === NIGHTS_NOT_GOING`，套用於右上角「想去列表」按鈕（`updateWishlistBadge()`）與列表標題括號數字（`renderWishlistPanel()`）。
   - 「不去」在想去列表內照樣顯示「想住幾晚：不去」，送出預填網址也照樣帶入 `&<nights[placeId]>=不去`。
5. **規格更新（`docs/spec.md`）**：
   - 更新第 3 節想去列表段落。

### 2. 沒做什麼
- 未修改 `data/form.json`、`data/places.json` 與 `index.html`。
- 驗證全程**未點擊** Google 表單的「提交」按鈕。

### 3. 疑問
- 無疑問。

### 4. 每個完成條件怎麼驗證的
1. **完成條件 1（選名字、勾幾個景點、選晚數、選城市「斯徒加特」、天數「11～12 天」、文字框寫一句中文 → 開啟的表單上全部都已填好）**：
   - 選名字「爸」、勾選布拉格「查理大橋」與斯徒加特「賓士博物館」、薩爾茲卡默古特湖區選「1 晚」、瓦豪河谷選「不去」，切到「其他問題」頁選城市「斯徒加特」、總天數「11～12 天」、文字框輸入「爸爸想看汽車博物館，也想在湖區散步休息。」。
   - 開啟預填 Google 表單，確認表單上名字、景點、郊外晚數、最想去的城市「斯徒加特」、總天數「11～12 天」與「還有什麼想說的」文字框全部已填好（截圖：`docs/ag-cards/form-extra/04-form-prefilled-extra.png`）。
2. **完成條件 2（長文字測試：文字框貼 300 個中文字＋ 66 景點全勾＋ 6 個晚數＋城市＋天數，回報網址長度，確認表單能正常打開且文字完整）**：
   - 將 66 個景點全勾、6 個郊外點全選「1 晚」、名字選「爸」、城市選「斯徒加特」、總天數選「11～12 天」、文字框填入剛好 **300 個中文字**（結尾標註「第300字結尾」）。
   - **預填網址總長度**：**`8018` 字元**。
   - 在瀏覽器實際開啟該 `8018` 字元網址，Google 表單正常開啟（無 400 / 414 錯誤），66 個景點與所有單選題全部勾好，且表單底部文字框完整顯示全部 300 個中文字（確認 `value.length === 300`、結尾為「第300字結尾」，一字未漏；截圖：`docs/ag-cards/form-extra/06-form-prefilled-300chars-all66.png`）。
3. **完成條件 3（重新整理頁面後，其他問題的選擇和文字都還在；再按一次已選的城市／天數會取消）**：
   - 實測點選「斯徒加特」與「11～12 天」後再按一次，確認 `.is-selected` 移除且 `localStorage` 內清空；再按一次選回。
   - 重新整理頁面後切到「其他問題」分頁，確認「斯徒加特」、「11～12 天」、文字框內容與分頁按鈕旁的徽章 `3` 皆完整保留。
4. **完成條件 4（不要按表單的「提交」）**：
   - 全程只檢視與截圖預填結果，未按「提交」。
5. **完成條件 5（選一個郊外「不去」：數字不變，但列表顯示「想住幾晚：不去」，預填網址有帶到）**：
   - 清空狀態下到瓦豪河谷選「不去」，右上角「想去列表（0）」維持 `0`；再加薩爾茲卡默古特湖區「1 晚」＋ 2 個景點，數字為 `3`（不含瓦豪河谷的「不去」），而想去列表內照常列出「瓦豪河谷 - 想住幾晚：不去」（截圖：`docs/ag-cards/form-extra/01-wishlist-spots-not-going-1280.png`），開啟的 Google 表單上「瓦豪河谷：想住幾晚」也確實預填勾中「不去」（截圖：`docs/ag-cards/form-extra/05-form-prefilled-not-going.png`）。
6. **完成條件 6（390px 與 1280px 都正常、連續打字不跳游標、console 沒有錯誤）**：
   - 於 `390×844`（截圖：`docs/ag-cards/form-extra/03-wishlist-extra-390.png`）與 `1280×800`（截圖：`docs/ag-cards/form-extra/02-wishlist-extra-1280.png`）檢查分頁切換、按鈕自動換行、文字框寬度皆未超出畫面；在 `390px` 連續逐字輸入中文時焦點與游標完全穩定；全程 Console Error 為 **`0`**。
7. **完成條件 7（截圖存到 `docs/ag-cards/form-extra/`）**：
   - 共 6 張驗證截圖已存入 `docs/ag-cards/form-extra/`。

### 5. 最可能出錯的地方
- **極長網址的瀏覽器／伺服器上限**：66 景點全勾＋6 個晚數＋城市＋天數＋300 個中文字（UTF-8 `encodeURIComponent` 後每個中文字占 9 字元，300 字約 2700 字元）時，預填網址長度為 `8018` 字元，實測 Google Forms 伺服器可正常開啟並完整預填；若未來家人在文字框貼上超過 1500～2000 個中文字（網址超過 18000～24000 字元），才可能遇到 Google HTTP 伺服器的 URL 長度上限。
- **只選「不去」時的送出條件**：當家人只選了名字並把某個郊外點設為「不去」（未勾其他景點）時，右上角數字顯示 `0`，但列表內看得到「想住幾晚：不去」，且 `Object.keys(currentNightsMap).length > 0` 仍允許送出這筆「不去」的紀錄。
