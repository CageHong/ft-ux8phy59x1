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
