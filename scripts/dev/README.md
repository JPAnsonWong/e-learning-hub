# 瀏覽器實測工具（模擬 Firestore）

網站的打卡、看板、獎勵頁都要連 Firebase，沒辦法直接在本機測。這個小伺服器把 `assets/js/sync.js` 換成假的版本（假資料、模擬安全規則），**不連任何真實服務**，可以放心操作。

## 啟動
```
node scripts/dev/fake-firestore-server.cjs          # 預設 http://localhost:8780
PORT=8781 node scripts/dev/fake-firestore-server.cjs
```
可開的頁面：`/index.html`、`/student.html?s=daughter`、`/checkin.html?s=daughter`、`/board.html`、`/rewards.html?s=daughter`、`/records.html?s=daughter`。
網址加 `&fail=perm` 可模擬「沒有權限」。

## 在測試頁裡操作
- 假資料裡有：打卡任務（含說明、選填、待評分、爸爸改過分數、爸爸取消打卡）、倒數日、獎勵清單與兌換記錄、推薦教材、最近學習時間。
- `window.__writes`：網站送出的寫入記錄；`window.__cols`：目前的資料；`window.__approve(id, 'approved'|'rejected')`：模擬爸爸在 Notion 批准或拒絕兌換。

## 用 headless Chrome 截圖或跑腳本
```
chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --virtual-time-budget=9000 --screenshot=out.png "http://localhost:8780/board.html"
```
要自動操作時，寫一個暫時的 `_t.html`（放在專案根目錄，測完刪掉），用 `<iframe src="checkin.html?s=daughter">` 載入頁面，從外層用 `iframe.contentDocument` 點擊、讀取，把結果寫進 `<pre id="o">`，再用 `--dump-dom` 把結果印出來。

## 踩過的坑
- `--virtual-time-budget` 下**時間不會自己前進**：不要寫「忙等」迴圈（會卡死），等待用 `setTimeout`。
- 頁面裡 `const ELH = ...`、`const ELH_SYNC = ...` 不是 `window` 的屬性，從外層要用 `iframe.contentWindow.eval('ELH')`。
- headless Chrome 視窗寬度最小約 500px，想看手機寬度請用 500。
- 數字滾動動畫（`countTo`）在虛擬時間下可能還沒跑完，要驗證數值請讀元素的 `dataset.v`（最終值）。
- 收工後把測試伺服器關掉（Windows：用 PowerShell `Get-CimInstance Win32_Process` 找出命令列含 `fake-firestore-server` 的程序再 `Stop-Process`）。
