# 教學動畫

女兒和兒子的學習空間各有一塊「教學動畫」，兩邊的影片嚴格分開。網站只讀倉庫裡的 [config/videos.json](../config/videos.json)，瀏覽器不會連到 Notion，也不會看到密鑰。

這不是一份 `content/<id>` 教材，不必改 `config/types.json`。

## 加一部、或改一部

1. 打開 Notion 資料庫「教學動畫」。
2. 新增一列。學生選「女兒」或「兒子」，並填上程度、科目、片種、影片標題。
3. 在「YouTube 網址」貼上**這一部影片**的網址（`youtube.com` 或 `youtube-nocookie.com`）。播放清單網址可以另外填，網站只用它做文字連結，不用它來播放。
4. 「排序」填數字。同一組（程度、科目、片種）裡，數字小的排前面。同一程度裡，科目順序跟學習空間的科目按鈕一樣（女兒是中文、英文、數學）。一組裡有超過一種片種，或片種不是「教學動畫」時，會再顯示片種小標。
5. 勾選「上架」。
6. 等幾分鐘。GitHub Actions 的 **Sync teaching videos** 會把已勾選「上架」的列寫進 `config/videos.json`，然後更新網站。想立刻跑：Actions → **Sync teaching videos** → **Run workflow**。

取消勾選「上架」之後，同樣等幾分鐘，網站就不再顯示那一部。

「備註」會出現在網站上。不要在標題或備註裡寫孩子的姓名、暱稱或學校。

## 第一次設定

- Secret：沿用現有的 **`NOTION_TOKEN`**（和 Sync to Notion 同一個）。不要把 token 寫進網頁或提交到倉庫。
- 資料庫 ID 已寫在 `.github/workflows/sync-videos.yml`。要改時，新增 Repository variable **`NOTION_VIDEOS_DATABASE_ID`**（32 位 ID，可含連字號）。
- 整合必須看得到這個資料庫。上層的 e-Learning Hub 頁面已經連過這個整合的話，通常不用再做一次。
- 沒有 `NOTION_TOKEN` 時，Action 會在日誌寫「略過教學動畫同步」並成功結束。其他檢查照常跑，網站繼續用已經提交的目錄。

這個 Action 每 15 分鐘跑一次（GitHub 的定時任務有時會再晚幾分鐘）。它只在目錄真的有變時，才把 `config/videos.json` 提交到 `main`。提交訊息含 `[skip ci]`，而且這個 workflow 不監聽 push，所以不會一直重複跑。提交之後會另外啟動一次 **Deploy to GitHub Pages**，網站才會換上新目錄。

因此 Actions 需要能寫入倉庫：**Settings → Actions → General → Workflow permissions → Read and write permissions**。如果 `main` 有分支保護，要允許 `github-actions[bot]` 推送 `config/videos.json`。

演練（不寫入、不提交）：Run workflow 時勾選 **dry_run**。日誌只印數量（哪一位、哪個程度和科目有幾部），不印標題、網址或備註。

## 網站上怎麼播

頁內只用官方嵌入 `youtube-nocookie.com`，不會自動開聲音。每一部旁邊都有「在新分頁開啟」。某一部播不起來時，學習空間裡的其他教材仍然可以用。
