# 遊戲積分（貪食蛇、記單詞）併入總分：設定步驟

## 運作方式
每 15 分鐘，`sync-daily` 會**唯讀**讀取遊戲的 Firebase（專案 `snakegame-91f56`），把今後新增的分數按比例折算後，加進孩子的 e-learning 總分。兩個遊戲程式完全不用改。
- 第一次同步只記「零點」，不加分；舊分數不計。
- 比例與每日上限在 `config/points.json` 的 `games`（預設：貪食蛇 3 分 = 1 分、記單詞 1 分 = 1 分、拔河每勝一局 +3 分，每個來源每天最多計入 30 分）。
- 已計入的分數不會被扣回；遊戲分數被重置也不影響已計入的部分。
- 沒設定下面兩個 Secret 時，這個功能自動略過，其他同步不受影響。

## 你要做的（GitHub 倉庫 → Settings → Secrets and variables → Actions → New repository secret）
1. `GAMES_FIREBASE_SERVICE_ACCOUNT`：`snakegame-91f56` 專案的服務帳號金鑰 JSON 全文（Firebase 主控台 → 專案設定 → 服務帳戶 → 產生新的私密金鑰；或沿用 Vocabulary 專案根目錄那個金鑰檔的內容）。只貼進 Secret，**不要放進倉庫或對話**。
2. `GAMES_STUDENT_MAP`：孩子與遊戲學生 ID 的對照，格式如下（ID 請向 Claude 要，它會在本機讀出來給你核對）：
```
{"daughter":{"snake":"貪食蛇裡的學生ID","vocab":"記單詞裡的學生ID"（拔河與貪食蛇共用同一個學生ID，不用另外填）},"son":{"snake":"…","vocab":"…"}}
```
設好後到 Actions → Sync daily check-in → Run workflow，先勾「演練模式」看日誌有沒有「遊戲積分設定有誤」，再正式跑一次（記下零點）。

## 注意
- 遊戲資料庫沒有登入保護（規則完全開放），所以用每日上限降低被亂改分的影響。
- 單詞遊戲裡「還沒有 points 的舊單詞」第一次被作答時，會把舊公式的起始分一起寫進去，那一次可能多算幾分（受每日上限約束）。
- 單詞每天做一次完整重讀，其餘只讀有變動的文件，不會用光遊戲專案的免費讀取額度。
