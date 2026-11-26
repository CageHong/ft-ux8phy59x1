# site（家人歐洲行網站）
旅行規劃本身（路線、預算、決策）在上一層 `../STATUS.md`、`../DECISIONS.md`；這個 repo 只放網站。

## 結構
| 路徑 | 內容 |
|---|---|
| `docs/spec.md` | 網站規格（第一階段），改規格先改這份 |
| `docs/ag-cards/` | Antigravity 任務卡；分支合併後移到 `done/` |
| `prototypes/` | 比較稿、試作，不上線 |
| `AGENTS.md` | 給 Antigravity 的規則 |

## 分工
- Claude：寫規格、整理內容資料、寫任務卡、審查 Antigravity 的分支後合併進 main
- Antigravity：在 worktree `../gemini/site/`（分支 `gemini/<任務名>`）照任務卡實作
- Claude 不直接寫網站程式碼，除非 Siou 要求

## 規則
- 技術：純靜態 HTML／CSS／JS，不用框架、不用建置步驟；地圖用 Leaflet（CDN，固定版本）
- 設計變數分兩層（照 TT）：`--palette-*` 色票、`--color-*` 語意；元件只用語意層，不寫死顏色、間距、字級
- 字型：`"Helvetica Neue", Helvetica, Arial, "PingFang TC", "Microsoft JhengHei", sans-serif`，不載入字型檔；Georgia 只用於英文地名
- 介面文字一律繁體中文
- 網站公開在 GitHub Pages：不放住址、訂位代號、家人個資
- commit 作者：`Siou <134284133+CageHong@users.noreply.github.com>`
- 回覆用繁體中文
