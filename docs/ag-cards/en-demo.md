# 任務卡：英文 demo（給朋友看的展示版）
分支：`gemini/en-demo`（從 main 開，**不會合併回 main**，審查後由 Siou push 到另一個 repo 發布）｜中等改動，直接做

## 背景（D56、D58）
做一份全英文的展示版給一位朋友看，和家人用的網站分開（另一個網址）。內容和家人版一樣，只是翻成英文；**表單送出關掉**（不能寫進 Siou 的試算表）。只做一次快照，之後家人版改了也不同步。

## 1. 資料（Claude 已翻好，不要手改）
- 把 `/Users/shihsiou/Developer/familytripplan/tools/en-demo/data/places.json`、`form.json` 複製到分支的 `data/`，覆蓋原檔，**當成第一個 commit**
- `places.json`：結構和家人版一樣，文字都是英文；`category`、`effort` 換成英文（見下方對照）
- `form.json`：**只剩四個選項清單**（`whoChoices`、`nightsChoices`、`cityChoices`、`daysChoices`），沒有 `formUrl` 和任何 entry 代號

## 2. 介面文字全部換成英文（`js/app.js`、`index.html`）
- `index.html`：`lang="en"`、`<title>` 改成「2027 Europe Trip Planner (demo)」；`noindex` 保留；按鈕的 `aria-label` 也翻
- `js/app.js` 裡所有顯示給人看的字串（按鈕、標題、提示、麵包屑、空狀態、`aria-label`、主題說明、交通「到X：」的格式、想去列表兩頁、郊外「想住幾晚」等）都換成英文。程式註解可以保留中文
- 用語自己決定，但要一致、簡短，例如：全區 → Overview、上一層 → Back、想去列表 → Wishlist、〔這個想去〕/已加入 → Want to go / Added、看地圖 → Map、你是誰 → Who are you?、想去的景點／其他問題 → Places / More questions、最想去的城市 → Favorite city、總天數 → Trip length（說明：from leaving Taiwan to getting back）、想住幾晚 → How many nights?
- 常數要跟資料對齊：
  - `CATEGORY_ORDER`：Landmarks & squares、Palaces & castles、Churches、Museums、Cars、Nature、Viewpoints、Boat trips、Thermal baths、Old towns & markets、Day trips（順序同中文版）；找不到類別時的「其他」→ Other
  - 疲累程度對應：Easy 1 格、Moderate 2 格、Tiring 3 格
  - `DEFAULT_WHO_CHOICES`／`DEFAULT_NIGHTS_CHOICES`／`DEFAULT_CITY_CHOICES`／`DEFAULT_DAYS_CHOICES` 改成 `form.json` 的英文清單；`NIGHTS_NOT_GOING` 是 `Not going`
  - 機場卡判斷轉機的字串 `需轉機` → `Connection needed`
- trivia 的 label 資料裡是「A story」「Fun fact」，冒號改成英文的「: 」

## 3. 送出關掉
- 送出按鈕一律停用，文字「Sending is off in this demo」，下方提示：「This is an English demo of a family trip planner. In the real version, this button opens a pre-filled Google Form.」
- 想去列表其他功能（勾選、晚數、其他問題、存到瀏覽器）照常可以玩
- `formConfig` 沒有 `formUrl`、`who`、`places` 等欄位時不能報錯；程式裡不能留家人版的表單網址

## 4. localStorage 換 key
兩個網站都在 `cagehong.github.io` 底下，會共用 localStorage。所有 key 改成 `familytrip_en_` 開頭（例：`familytrip_en_wishlist_items`），不要讀到家人版存的中文資料。

## 5. 版面檢查
英文通常比中文長：按鈕（你是誰、晚數、城市、天數、分頁）、收合列標題、麵包屑、地圖上的標籤都要檢查會不會擠爆或蓋到別的東西；需要的話只調 `css/style.css`，用既有變數。

## 可以改的檔案
`data/places.json`、`data/form.json`（只能整檔複製）、`js/app.js`、`index.html`、`css/style.css`、本任務卡。**不改** `docs/spec.md` 和其他文件。

## 完成條件（截圖存到 `docs/ag-cards/en-demo/`）
1. 在 console 對下面每個畫面跑 `document.body.innerText.match(/[一-鿿]/g)`，結果都是 `null`，回報結果：全區、布拉格城市卡、布拉格城堡卡（有長介紹）、佩特任山纜車卡（短介紹）、瓦豪河谷郊外卡（含「How many nights?」）、布達佩斯機場卡（Connection needed）、想去列表兩頁、卡片收合狀態（390px）
2. `js/app.js` 和 `index.html` 裡，註解以外沒有中文字串（回報你怎麼檢查的）
3. 想去列表：選人、勾景點、選晚數、選城市、天數、打字都正常；送出按鈕停用並顯示 demo 說明（截圖）
4. 重新整理後選擇還在；localStorage 只有 `familytrip_en_` 開頭的 key
5. 390px 與 1280px 都正常，英文按鈕沒有擠爆；console 沒有錯誤
6. 截圖至少：布拉格城堡 390px、想去列表 More questions 頁 390px、全區 1280px

## 回報
照 AGENTS.md：做了什麼、沒做什麼、疑問、每個完成條件怎麼驗證的、最可能出錯的地方。
