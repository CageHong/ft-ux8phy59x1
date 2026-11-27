# 任務卡：景點卡與城市卡顯示長介紹（guide）
分支：`gemini/guide-text`（等 `panel-peek` 合併後從 main 開）｜小改動，直接做

## 背景（D51、D52）
27 個 ★ 景點和 5 個城市（布拉格、維也納、布達佩斯、斯徒加特、薩爾斯堡）在 `data/places.json` 多了 `guide` 欄位（Claude 寫的，**不要手改內容**）：

```json
"guide": {
  "paragraphs": ["第一段……", "第二段……"],
  "trivia": { "label": "冷知識", "text": "……" }
}
```
- `paragraphs`：2～3 段文字，**不加小標**
- `trivia`：最後一則，`label` 只會是「小故事」或「冷知識」；可能為 `null`

## 1. 顯示規則
- 景點卡：有 `guide` 就顯示 guide，**不顯示** `intro`；沒有 `guide` 的景點照舊顯示 `intro`
- 城市卡：有 `guide` 就顯示 guide，**不顯示** `summary`；沒有的照舊顯示 `summary`
- 位置：放在原本 `intro`／`summary` 的位置（`.card-summary` 那裡），其他區塊順序不變
- 每段一個 `<p>`，段落之間留一點間距；字級、行高和現在的 `.card-summary` 一樣（爸媽在手機上讀，不要縮小）
- `trivia`：在段落下方另起一塊，前面是粗體的 label（「小故事」或「冷知識」），後面接內文；做成看得出是「額外的一小段」的樣式，只用既有語意層變數
  - **做 2 種樣式給 Siou 挑**：A＝淡底色圓角框、B＝左側細線（不加底色）；CSS 寫成 `.guide-trivia.style-a`／`.guide-trivia.style-b`，JS 先套 A
  - 兩種都截圖（布拉格城堡，390px），Siou 選定後只留選中的那個、刪掉另一個的 CSS，再 commit
- 文字都用 `escapeHtml`

## 2. 順便修：小螢幕全開時不要蓋住「全區」按鈕（panel-peek 回報）
- 手機卡片全開（`is-full`）目前是 `86dvh`；可視高度較矮的手機（例：360×640、iPhone SE 扣掉網址列約 550px）全開時會蓋住左上角「全區」按鈕
- 改成 `height: min(86dvh, calc(100dvh - <保留高度>))`，保留高度＝縮放鈕＋「全區」按鈕底部再加一點間距（約 7.5rem，實測決定），寫成語意層變數
- `getMobilePanelOcclusionHeight()` 的全開高度要跟著改成同樣的算法，地圖對齊才會準
- 順便：收合高度 JS 寫死 `60`，改成讀 CSS 變數 `--panel-peek-height`（或用同一個常數），不要兩處各寫一次

## 3. spec
`docs/spec.md` 第 2 節景點卡、城市卡欄位加上「長介紹（選填，`guide`，D51／D52）：有的話取代介紹文字」

## 可以改的檔案
`js/app.js`、`css/style.css`、`docs/spec.md`、本任務卡

## 完成條件
1. 布拉格城堡、汽車工廠參觀（主題項目）、戈紹湖的景點卡：顯示 guide 兩段＋最後一則，沒有出現原本的 intro（截圖）
2. 一個沒有 guide 的一般景點（例：佩特任山）：照舊顯示 intro（截圖）
3. 布拉格城市卡顯示 guide；一個郊外卡（例：瓦豪河谷）照舊顯示 summary（截圖）
4. 390px 手機版卡片全開時，長文字可以捲動、不會蓋住按鈕；1280px 正常；console 沒有錯誤
5. trivia 樣式 A、B 各一張截圖（布拉格城堡，390px），回報後停下等 Siou 選
6. 360×640 全開：「全區」按鈕完整可見、可以點（截圖）；390×844 全開高度和現在差不多；全開時地圖目標點落在卡片上方可見區域中間
7. 截圖存到 `docs/ag-cards/guide-text/`

---

## 回報（2026-11-27）

### 1. 做了什麼
1. **景點卡與城市卡顯示長介紹 `guide`（D51、D52）（`js/app.js`、`css/style.css`）**：
   - 新增共用渲染函式 `renderDescriptionHtml(guide, fallbackText)`，套用於城市卡（`renderCityCard(place)`）與景點卡（`renderAttractionCard(place, attraction)`）原本 `.card-summary` 的位置（其他區塊順序不變）：
     - 若有 `guide`（含 `paragraphs` 陣列或 `trivia`）：渲染 `.guide-block`，每段一個 `<p class="card-summary">`，段落之間以 `gap: var(--space-2)` 留間距，字級（`var(--text-sm)`）與行高（`1.55`）與既有 `.card-summary` 完全相同，**不顯示**原本的 `intro`／`summary`。
     - 若 `guide.trivia` 不為 `null` 且有 `text`：在段落下方另起一塊 `.guide-trivia`，前面是粗體的 `<strong class="guide-trivia-label">${escapeHtml(trivia.label)}：</strong>`（顏色 `var(--color-text-primary)`），後面接內文 `<span>${escapeHtml(trivia.text)}</span>`。
     - 若沒有 `guide`：照舊渲染 `<p class="card-summary">${escapeHtml(fallbackText)}</p>`。
     - 所有文字皆經過 `escapeHtml`。
2. **trivia 兩種樣式 A／B（`css/style.css`、`js/app.js`）**：
   - 只使用既有語意層變數實作兩種樣式供 Siou 挑選：
     - **樣式 A（`.guide-trivia.style-a`，淡底色圓角框）**：`background-color: var(--color-bg-page); border: 1px solid var(--color-border-subtle); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3);`
     - **樣式 B（`.guide-trivia.style-b`，左側細線、不加底色）**：`border-left: 2.5px solid var(--color-marker-major); padding-left: var(--space-3);`
   - `js/app.js` 先預設套用 `style-a`，並分別在 `390×844` 布拉格城堡卡拍了 `style-a` 與 `style-b` 兩張比較截圖。
3. **小螢幕全開時不蓋住「全區」按鈕＋收合高度改讀 CSS 變數（`css/style.css`、`js/app.js`）**：
   - 新增語意層尺寸變數 `--panel-full-top-reserve: 7.5rem;`（`120px`，即左上角縮放鈕＋「全區」按鈕底部 `114.55px` 再加一點間距）。
   - `.info-panel.is-full` 的高度改為 `height: min(86dvh, calc(100dvh - var(--panel-full-top-reserve)));`。
   - 新增 `parseCssRemOrPx(varName, fallbackPx)` 從 `:root` computed style 讀取 `--panel-peek-height` 與 `--panel-full-top-reserve`（不再在 JS 寫死 `60`），並將 `getMobilePanelOcclusionHeight()` 的全開高度同步改為 `Math.min(Math.round(vh * 0.86), Math.max(peekPx, vh - reservePx))`，使地圖目標點在 `360×640` 與 `390×844` 全開時都能精準對齊在卡片上方可見區域中間。
4. **規格更新（`docs/spec.md`）**：
   - 第 2 節「欄位」表格的城市卡與景點卡加上「長介紹（選填，`guide`，D51／D52：有的話取代介紹文字）」。

### 2. 沒做什麼
- 未修改 `data/places.json`、`data/form.json` 與 `index.html`。
- 尚未刪除 `.guide-trivia.style-a` 或 `.guide-trivia.style-b` 其中一個（依任務卡指示，兩者都保留並截圖，停下等 Siou 選定後再只留選中的那個）。

### 3. 疑問
- 請問 trivia 樣式要選 **A（淡底色圓角框）** 還是 **B（左側細線）**？

### 4. 每個完成條件怎麼驗證的
1. **完成條件 1（布拉格城堡、汽車工廠參觀、戈紹湖的景點卡：顯示 guide 兩段＋最後一則，沒有出現原本的 intro）**：
   - **布拉格城堡**（`#/praha/prague-castle`）：顯示兩段 guide 文字＋「小故事：黃金巷的小屋一直有人住到 1953 年……」，沒有出現原本的 `intro`（截圖：`docs/ag-cards/guide-text/01a-prague-castle-guide-style-a-390.png`）。
   - **汽車工廠參觀**（`#/stuttgart/factory-tours`，主題項目）：顯示兩段 guide 文字＋「冷知識：辛德芬根工廠 1915 年剛蓋好時……」＋下方主題說明文字，沒有出現原本的 `intro`（截圖：`docs/ag-cards/guide-text/01b-factory-tours-guide-390.png`）。
   - **戈紹湖**（`#/salzkammergut/gosausee`）：顯示兩段 guide 文字＋「冷知識：這座湖 1913 年築了壩……」，沒有出現原本的 `intro`（截圖：`docs/ag-cards/guide-text/01c-gosausee-guide-390.png`）。
2. **完成條件 2（一個沒有 guide 的一般景點：佩特任山纜車，照舊顯示 intro）**：
   - 開啟 `#/praha/petrin-funicular`，確認照舊顯示單段 `.card-summary` 的 `intro`（「1891 年開始營運的登山纜車……」），無 `.guide-block` 與 `.guide-trivia`（截圖：`docs/ag-cards/guide-text/02-petrin-intro-390.png`）。
3. **完成條件 3（布拉格城市卡顯示 guide；瓦豪河谷郊外卡照舊顯示 summary）**：
   - **布拉格城市卡**（`#/praha`）：顯示三段 guide 文字＋「冷知識：『百塔之城』是 19 世紀數學家波查諾數出來的……」，沒有出現原本的一句話 `summary`（截圖：`docs/ag-cards/guide-text/03a-praha-city-guide-390.png`）。
   - **瓦豪河谷郊外卡**（`#/wachau`）：照舊顯示原本的一句話 `summary`（「多瑙河最美的一段……」）（截圖：`docs/ag-cards/guide-text/03b-wachau-summary-390.png`）。
4. **完成條件 4（390px 手機版卡片全開時，長文字可以捲動、不會蓋住按鈕；1280px 正常；console 沒有錯誤）**：
   - `390×844` 布拉格城堡全開時捲動 `#panel-content` 到底部，長文字捲動順暢，底部的「包含」、票價表、外部連結與「〔這個想去〕」按鈕皆完整可點、未被蓋住。
   - `1280×800` 電腦版（截圖：`docs/ag-cards/guide-text/04-prague-castle-desktop-1280.png`）右側 380px 側欄排版正常。
   - 全程瀏覽器 Console Error 為 **`0`**。
5. **完成條件 5（trivia 樣式 A、B 各一張截圖：布拉格城堡，390px）**：
   - **樣式 A（淡底色圓角框）**：`docs/ag-cards/guide-text/01a-prague-castle-guide-style-a-390.png`
   - **樣式 B（左側細線，不加底色）**：`docs/ag-cards/guide-text/05b-prague-castle-guide-style-b-390.png`
6. **完成條件 6（360×640 全開：「全區」按鈕完整可見、可以點；390×844 全開高度和現在差不多；全開時地圖目標點落在卡片上方可見區域中間）**：
   - **`360×640` 全開**（截圖：`docs/ag-cards/guide-text/06-prague-castle-full-360x640.png`）：
     - `#panel` 高度為 `520px`（`640 - 120`），卡片頂端位於 `y = 120px`。
     - 左上角「全區」按鈕外框底部在 `y = 114.55px`（按鈕本身底部 `y = 112.55px < 120px`），**完整可見、完全沒被全開卡片蓋住**，實際點擊可正常回到 `#/` 全區地圖。
     - 地圖上「★ 布拉格城堡」標記中心位於 `y = 60px`，精準落在卡片上方可見區域（`0..120px`）正中央。
   - **`390×844` 全開**：`min(86dvh = 725.84px, 844 - 120 = 724px) = 724px`，與原本 `725.8px` 幾乎完全相同（相差不到 2px）。
7. **完成條件 7（截圖存到 `docs/ag-cards/guide-text/`）**：
   - 共 9 張驗證截圖已存入 `docs/ag-cards/guide-text/`。

### 5. 最可能出錯的地方
- **主題項目的 `guide` 與 `.theme-notice` 並存**：主題項目「汽車工廠參觀」（`#/stuttgart/factory-tours`）的 `guide` 第二段末尾寫了「選這項表示想去看工廠，去哪一家之後再決定。」，而景點卡對 `theme: true` 的項目原本就會在介紹下方渲染 `.theme-notice`（「選這項表示想做這件事，去哪一處之後再決定」），因此在「汽車工廠參觀」卡上這兩句意思相近的提醒會同時出現（見 `01b-factory-tours-guide-390.png`）。目前嚴格遵守「其他區塊順序不變」與「不改 `places.json`」，未更動 `.theme-notice` 顯示邏輯。
- **補充（Siou 選定 trivia 樣式 B）**：已照指示刪掉 `.guide-trivia.style-a`，將樣式 B（左側細線 `border-left: 2.5px solid var(--color-marker-major); padding-left: var(--space-3);`）直接併入 `.guide-trivia`、拿掉 `style-*` class，並重拍布拉格城堡 390px 截圖覆蓋。
