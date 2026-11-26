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
（AG 填寫，commit 後停下等主線確認）

## 回報
（AG 填寫，照 AGENTS.md 格式）
