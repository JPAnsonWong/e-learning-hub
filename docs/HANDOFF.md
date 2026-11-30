# E_learning Hub 交接文件

給任何接手的 AI（Claude、Cursor 或其他）或人。**這個倉庫是公開的**：本文件不含密鑰、個人資料或 Notion 頁面 ID；需要的本機資訊在使用者電腦上的 `HANDOFF-LOCAL.md`（已被 .gitignore 忽略，不在倉庫裡）。

## 1. 這是什麼
一位家長（以下稱「爸爸」）為兩個孩子（在系統裡只叫「女兒」「兒子」）做的個人學習網站：
- **教材**：AI 製作的單頁 HTML，按學生、科目、階段分類，網站記錄學習時間、每題對錯、積分。
- **每日打卡**：任務由爸爸在 Notion 維護，孩子在網站打卡，爸爸只在 Notion 糾正。
- **家庭看板**（65 寸觸控大屏）、**獎勵兌換**、**推薦學習**、**倒數日**。
- 語言：繁體中文（香港）。主要螢幕是 65 寸 4K 觸控屏，其次平板、電腦、手機。

## 2. 與爸爸合作的方式（重要）
- 他不是工程師：說明要**簡單、具體、一步一步**，能給指令就給指令；不確定的事直接問，不要猜。
- **大功能先溝通、確認再開發**（他會用選擇題或逐題回答）；小修改可以直接做。給建議時要有明確的推薦答案，不要列一堆選項。
- **只開 Pull Request，絕不自己合併**，也不要直接推到 main（main 有保護：必須通過 `validate` 檢查）。他說「統一上傳」就是把多項修改合成一個 PR，減少合併次數。
- **誠實回報**：測試沒過、沒測到的部分、自己的疏忽都要明說，不要美化。上線前用「像真資料」的形態驗證（過去兩次事故都是測試太理想）。
- 會寫入他的 Notion 或刪除東西之前：先預覽、先備份、再執行；破壞性操作要他明確同意。
- **隱私**：倉庫、PR、GitHub Actions 日誌都是公開的，不得出現孩子真實姓名、學校、老師、電郵、token、Notion 頁面 ID。Notion 內容（任務標題等）只存在 Notion 和私有的 Firebase，日誌只印「數量」。

## 3. 架構
```
Notion ⇄ GitHub Actions（定時同步）⇄ Firebase Firestore ⇄ 靜態網站（GitHub Pages）
```
- **網站**：純 HTML、Vanilla JS、Bootstrap 5（放在倉庫裡，不用 CDN）；Firebase SDK 10.14.1 從 gstatic 載入。網址：`https://JPAnsonWong.github.io/e-learning-hub/`，`main` 有新提交時由 `deploy.yml` 自動部署。
- **登入**：整個網站共用**一個家庭帳號**（Firebase Auth 電郵密碼，電郵見 `config/firebase.json` 的 `familyEmail`，密碼只有爸爸知道）。第一次打開每部裝置要輸入一次。
- **本機快取**：`localStorage`（進度、積分、場次、推薦、同步資料）；Firestore 開了離線快取。
- **Firebase 專案**：`projectId = ansonfirebase`（主控台名稱 AnsonFirebase，Spark 免費方案）。爸爸有多個 Google 帳號，操作主控台時要確認在這個專案。
- **帳號與密鑰位置**：GitHub 帳號 `JPAnsonWong`（`gh` 必須登入這個帳號，這台電腦上還有另一個帳號，推送前先 `gh auth status`）。GitHub Secrets（只列名稱）：`FIREBASE_SERVICE_ACCOUNT`、`NOTION_TOKEN`、`NOTION_PARENT_PAGE_ID`（e-Learning Hub 頁面）、`NOTION_DAILY_PARENT_ID`（每日打卡資料庫所在頁面）。Notion 整合是 Internal Integration；本機測試用的 token 放在 `.env.local`。**絕不把這些寫進倉庫、日誌或對話。**

## 4. 檔案地圖
| 位置 | 內容 |
|---|---|
| `index.html` `student.html` `viewer.html` `records.html` | 首頁、學生頁、教材檢視（iframe＋工具列）、學習記錄 |
| `checkin.html` `board.html` `rewards.html` | 今日打卡、家庭看板、獎勵兌換 |
| `assets/js/common.js` | 資料載入、進度與積分（localStorage）、卡片、推薦學習排序 |
| `assets/js/points.js` | **學習積分規則**（網站與 Notion 同步共用） |
| `assets/js/daily-rules.js` | **打卡規則**：日期（香港時間）、確認時間、兌換凍結與每週上限 |
| `assets/js/checkin-core.js` `fx.js` | 打卡共用核心（任務卡片、監聽、時鐘、倒數）、動畫與音效（固定開啟） |
| `assets/js/sync.js` | Firebase 登入與讀寫（含離線寫入佇列） |
| `config/*.json` | 學生與科目、階段、教材類型、積分規則（`points.json`）、連結選單（`links.json`）、Firebase 公開設定 |
| `content/<id>/` | 每份教材：`index.html` ＋ `meta.json`；`catalog.json` 由 Actions 生成（被忽略） |
| `scripts/sync-daily.mjs` + `scripts/lib/daily-*.mjs` | 每日打卡、獎勵、倒數、推薦的 Notion ⇄ Firestore 同步 |
| `scripts/sync-notion.mjs` + `scripts/lib/model.mjs` | 學習記錄 → Notion（學生概況、教材進度、作答記錄、錯題跟進） |
| `scripts/notion-*.mjs` | 本機用：檢查、建立資料庫與欄位、唯讀讀取（需要 `.env.local`） |
| `scripts/tests/` `scripts/dev/` | 測試；瀏覽器實測用的模擬 Firestore 伺服器（見 `scripts/dev/README.md`） |
| `skills/add-material/` | 給 AI 製作與上傳教材的規則（`ai-html-rules.md`、`SKILL.md`） |
| `docs/` | 設定與使用說明：`DAILY-CHECKIN-SETUP.md`、`SETUP-FIREBASE-NOTION.md`、`ADD-LINKS.md` |
| `firestore.rules` | 安全規則；**改了之後必須請爸爸到 Firebase 主控台重新貼上並發布**（我們無法替他發布） |

## 5. Firestore 集合
`students/{孩子}/materials/{教材}`（進度）、`sessions`（作答場次）、`checkins`（打卡任務，網站只能切換 `done/doneAt`）、`countdowns`、`checkin_totals/{孩子}`（起始總分、已確認打卡積分、`recommended` 推薦教材清單）、`rewards`、`redemptions`（孩子只能新增 `pending`，積分必須等於獎勵清單）、`daily_gen`（生成記號，僅 Admin）、`meta`（僅 Admin）。Admin SDK（Actions）不受規則限制。

## 6. Notion 結構
**每日打卡所在頁面**（`NOTION_DAILY_PARENT_ID`）：
- `Routine Items`：任務範本。`Person`（關聯 People，可多選）、`Category`（學習任務／日常習慣／每周任務）、`Frequency`（Daily／Weekly）、`Points`、`Description`（顯示成任務下的淺色小字）、`Active`、`適用星期`（空白＝每天）、`選填`。
- `每日任務`：每天每個孩子每個任務一列（系統生成，爸爸也可手動加）。`打卡`、`打卡時間`（網站寫入）、`積分`（預設＝範本分數，**只有爸爸改，網站不覆蓋**，留空＝待評分）、`備註`、`⚠ 連續快速打卡`、`範本 Key`（完整範本 ID）、`排序`。
- `重要日子`（倒數日）、`獎勵`、`兌換記錄`（爸爸把「狀態」改成已批准／已拒絕）、`People`（`Total Points` 是舊系統的起始總分，已凍結）。標示「棄用」的是舊 TaskReminder 資料庫，**不要動**。

**e-Learning Hub 頁面**（`NOTION_PARENT_PAGE_ID`）：`學生概況`、`教材進度`（每份教材每位孩子一列；`推薦` 勾選欄位由爸爸手動維護，同步**不會覆蓋**）、`作答記錄`、`錯題跟進`（「已跟進」由爸爸勾，同步不覆蓋）。

## 7. 核心規則（完整數值看 `config/points.json`、`assets/js/points.js`、`assets/js/daily-rules.js`）
- **學習積分**：某題第一次答對 +1；之前答錯、之後改對 +2；答完 ≥80% 題目為有效場次，完成獎勵 2/1/1/0（同教材同日一次）；沒有題目的教材按「我學完了」且停留達預計時間一半。`cutover` 之前舊的「點完成」積分凍結保留。同場次先錯後改只看第一次。
- **打卡**：每天（香港時間 00:00 後第一次同步）生成一次當日任務；每周任務每週一生成一列，整週打卡一次。爸爸刪掉的任務不會重生，Notion 讀不到的文件連續 20 分鐘才從網站移除。
- **確認**：某天的打卡積分在「次日 12:00」自動計入總分，確認前是「待確認」；爸爸在 Notion 改積分或取消打卡即更正。每周任務在下週一 12:00 確認。
- **總分** ＝ 學習積分 ＋ 舊總分起始值 ＋ 已確認的打卡積分。
- **獎勵**：申請時先凍結積分（申請中和已批准都佔用），已拒絕或整列刪除就退回；每週上限以週一至週日計。
- **推薦學習**：爸爸在 Notion 勾選；顯示在首頁、學生頁、打卡頁；最近學習過的排最前，沒學過的依教材日期新到舊。

## 8. GitHub Actions
| 工作流程 | 時機 | 說明 |
|---|---|---|
| `deploy.yml` | push 到 main | 驗證並部署 Pages。**新增頁面要把檔名加進裡面的 `cp -r` 清單** |
| `validate.yml` | PR | 目錄檢查 ＋ 4 組測試 |
| `sync-daily.yml` | 約每 15 分鐘 | 每日打卡同步；手動可選 `dry_run`（只讀不寫）、`purge_orphans` |
| `sync-notion.yml` | 約每 30 分鐘 | 學習記錄 → Notion；沒有新活動就略過；手動可選 `force`（完整同步） |
日誌是公開的，只能印數量。GitHub 的定時任務常常延遲數分鐘到半小時。

## 9. 測試與驗證
```
node scripts/build-catalog.mjs --check
node scripts/tests/daily-rules.test.mjs
node scripts/tests/daily-run.test.mjs     # 模擬 Notion 的整合測試
node scripts/tests/model.test.mjs
node scripts/tests/site-recs.test.mjs
```
改頁面請另外用 `scripts/dev/` 的模擬伺服器實測。**寫入真實 Notion 的程式，先用模擬 Notion 測，再用 dry-run，最後才正式跑，並且驗證結果。**

## 10. 踩過的坑（請別再踩）
- Notion 同一批建立的頁面 ID 開頭幾乎一樣：**不要截短 ID 當識別碼**（曾造成 25 個任務撞成 6 份文件）。
- 寫入 Notion 之前欄位必須先存在（曾因少了「排序」欄位失敗）；Notion 查詢沒指定排序時順序不固定；API 不能建立「檢視」；封存＝垃圾桶（可還原）。
- 測試用的假資料要「像真的」：相同前綴的 ID、真實會有的預設欄位；模擬 Notion 要像真的一樣拒絕不存在的欄位。
- 這台電腦上 Git Credential Manager 會卡住：推送用 `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push ...`。Windows 工作目錄是 CRLF，用腳本改文字檔時先統一換行。
- 瀏覽器虛擬時間下不要寫忙等迴圈（見 `scripts/dev/README.md`）。
- 改 `firestore.rules` 後忘記請爸爸發布，網站會顯示「沒有權限」。

## 11. 目前狀態與待辦（2026-11-30 快照）
- 已完成：教材系統、積分、斷點續做、每日打卡（含說明、選填、適用星期）、家庭看板、獎勵兌換、推薦學習、倒數日、Notion 彙整。Firestore 規則已由爸爸發布；兌換流程已實測（網站 → Notion「兌換記錄」→ 爸爸決定）。
- 開啟中的 PR（需要爸爸決定，不要自己合併）：**#15** 版本說明 `Version_Change.md`（規則與 Skill 的版本差異，之後更新規則都要同步）、**#35** 允許教材頁內嵌公開 YouTube、**#36** 新建教材進度列預設勾選「推薦」、**#37** 新教材。#15 與 #35 都改到 `skills/add-material/` 的兩份文件，合併順序建議先 #15 再 #35，並為 #35 補一個版本小節。
- 想過但還沒做：連續打卡天數與本週日曆、全部完成的大慶祝、看板上更緊湊的分類標題（目前每位孩子約 12 項時需要往下捲一小段）。
- 爸爸需自行確認：舊的 Windows TaskReminder 排程已停用（避免重複計分）；Firebase 註冊功能已關閉。

## 12. 新增教材的工作流程
給負責做 HTML 的 AI：`skills/add-material/ai-html-rules.md`（含 65 寸版面、作答回報、斷點續做、積分規則）。給負責上傳的 AI：`skills/add-material/SKILL.md`（建資料夾、`meta.json`、本機驗證、開 PR）。更新這兩份文件時，必須同步維護版本差異說明（見 PR #15 與 `AGENTS.md`）。
