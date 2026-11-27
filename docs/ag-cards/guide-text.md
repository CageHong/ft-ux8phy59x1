# 任務卡：景點卡與城市卡顯示長介紹（guide）
分支：`gemini/guide-text`（等 `form-extra` 合併後從 main 開）｜小改動，直接做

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
- `trivia`：在段落下方另起一塊，前面是粗體的 label（「小故事」或「冷知識」），後面接內文；做成看得出是「額外的一小段」的樣式（例如淡底色或左側細線），只用既有語意層變數。給 Siou 看截圖再定，可以做 2 個樣式比較
- 文字都用 `escapeHtml`

## 2. spec
`docs/spec.md` 第 2 節景點卡、城市卡欄位加上「長介紹（選填，`guide`，D51／D52）：有的話取代介紹文字」

## 可以改的檔案
`js/app.js`、`css/style.css`、`docs/spec.md`、本任務卡

## 完成條件
1. 布拉格城堡、汽車工廠參觀（主題項目）、戈紹湖的景點卡：顯示 guide 兩段＋最後一則，沒有出現原本的 intro（截圖）
2. 一個沒有 guide 的一般景點（例：佩特任山）：照舊顯示 intro（截圖）
3. 布拉格城市卡顯示 guide；一個郊外卡（例：瓦豪河谷）照舊顯示 summary（截圖）
4. 390px 手機版卡片全開時，長文字可以捲動、不會蓋住按鈕；1280px 正常；console 沒有錯誤
5. 截圖存到 `docs/ag-cards/guide-text/`
