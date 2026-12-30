# LINE 官方帳號ID

@408gyhkz

# 電影片單 LINE 機器人

# 資料來源

TMDB API（只有電影，不含影集，中文片名）。
https://www.themoviedb.org

# 使用說明

聊天室下方的圖文選單有三個按鈕：**本週熱門**、**最新上映**、**隨機推薦**。
按下熱門或最新後，機器人會回傳可以左右滑動的海報卡片（Flex Message 輪播），每張卡片有海報、片名、上映日期、評分、簡介，以及「看預告片」（YouTube 搜尋）按鈕。

- **本週熱門**：TMDB 本週全球熱門電影榜（不限平台）
- **最新上映**：台灣目前院線上映中的電影，依上映日由新到舊
- **隨機推薦**：先選類型（動作、喜劇、恐怖…共 12 種，或不限類型），再從「台灣有訂閱制串流可看、評分 6 分以上」的電影裡隨機抽一部。卡片會列出可以看的串流平台（Netflix、Disney+ 等，資料來自 JustWatch），以及租借／購買管道，並有「再抽一部」「預告片」「換個類型」按鈕

## 檔案說明

| 檔案                | 用途                                    |
| ------------------- | --------------------------------------- |
| `index.js`          | 機器人主程式（Webhook、處理按鈕和文字） |
| `tmdb.js`           | 從 TMDB 取得片單，內建 30 分鐘快取      |
| `flex.js`           | 把片單做成輪播卡片                      |
| `setup-richmenu.js` | 建立下方圖文選單（只要跑一次）          |
| `richmenu.png`      | 圖文選單的圖片（2500×843，三個按鈕）    |
| `.env.example`      | 環境變數範本                            |

## 設定步驟

1. **安裝套件**（需要 Node.js 18 以上）

   ```bash
   npm install
   ```

2. **申請金鑰**
   - LINE Developers Console → 建立 Messaging API Channel → 取得 `Channel secret` 和 `Channel access token`
   - TMDB（themoviedb.org）註冊 → 設定 → API → 取得 `API Read Access Token`

3. **建立 `.env`**：複製 `.env.example` 成 `.env`，填入上面三個值。

4. **建立圖文選單**（只要執行一次）

   ```bash
   npm run setup-richmenu
   ```

5. **啟動機器人**

   ```bash
   npm start
   ```

   本機測試時可以用 `ngrok http 3000` 取得 HTTPS 網址。

6. **設定 Webhook**：到 LINE Developers Console，把 Webhook URL 設成 `https://你的網址/webhook`，開啟 **Use webhook**。

7. **關閉自動回應**：到 LINE Official Account Manager → 回應設定，關閉「自動回應訊息」，否則它會跟機器人搶著回覆。

## 使用方式

- 點下方選單的「本週熱門」、「最新上映」或「隨機推薦」
- 或直接輸入「熱門」、「最新」、「推薦」
- 輸入「推薦恐怖片」這種有講類型的，會直接抽那個類型
- 卡片往左滑可以看更多片（最多 10 部）

## 注意事項

- 「最新上映」依作品的**原始上映日**排序，有些片在台灣上映的日期會比這個晚。
- 「本週熱門」是 TMDB 的全站趨勢榜（依瀏覽、評分等計算），不是票房排行。
- 想調整卡片數量，修改 `index.js` 裡 `getList(mode, 10)` 的 10 即可（LINE 輪播最多 12 張）。
- 想改選單圖片，替換 `richmenu.png`（尺寸維持 2500×843），再執行一次 `npm run setup-richmenu`。
