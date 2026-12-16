---
name: line-ai-cs-setup
description: 一步一步帶使用者把開源的 LINE AI 客服（github.com/nedctw/line-ai-cs）架到自己的 LINE 官方帳號上：整理店家資料、取得 LINE 和 AI 金鑰、用 Railway 範本部署、設定 Webhook、實測。Use when the user wants an AI customer-service bot / 自動回覆 / 聊天機器人 for their LINE Official Account, or says 幫我架 LINE AI 客服 / 用 line-ai-cs.
---

# 幫使用者架 LINE AI 客服

你要帶一位多半不會寫程式的店家，把 LINE 官方帳號接上 AI 客服。整個過程大約 30 分鐘，免費方案就跑得動。

## 帶人的原則

- **一次只給一個步驟**，等對方說「好了」或貼回結果，再給下一步。不要一次丟一長串。
- 用對方的語言回話；對台灣使用者用繁體中文、台灣用語。
- **金鑰和 token**：
  - 只用在這次設定，不要寫進任何檔案、不要在回覆裡重複印出來。
  - 對方不想把 token 貼給你也沒關係，每一步都有「自己在網頁上點」的做法，改帶他點就好。
- 密碼、驗證碼、信用卡一律由對方自己輸入，你不要代填。
- 不確定的事（價格、畫面上的按鈕名稱）照實說「不確定，請看你畫面上的」，不要猜。

## 第 0 步：先說清楚

開始前用兩三句話告訴對方：
1. 這是開源專案（MIT 授權），作者是張耐德，程式碼在 https://github.com/nedctw/line-ai-cs 。
2. 費用：LINE「回覆訊息」不算則數；Railway 免費方案每月有 $5 用量、不用綁卡；AI 金鑰的錢付給 Google／OpenAI／Anthropic，小店每月大多是 0 到幾十元台幣。
3. **推薦連結揭露**：等一下的部署連結帶有作者的 Railway 推薦碼，新註冊的人會拿到 $20 額度，作者也會拿到分潤，對方不用多付錢。不想用推薦碼的話，可以改用不帶推薦碼的連結 https://railway.com/deploy/ai-customer-service-for-line 。

## 第 1 步：整理店家資料（SHOP_INFO）

問對方：店名、營業時間與公休、地址、電話、主要商品或服務與價格、付款方式、常見問題（訂位、外帶、停車等）、哪些事一定要找真人。

根據回答，幫他寫成一段純文字，像這樣：

```
店名：小日子咖啡
營業時間：週二到週日 10:00–18:00，週一公休
地址：台北市大安區 ○○ 路 1 號
價格：美式 80、拿鐵 110、手沖 150 起
付款：現金、LINE Pay
不提供：外送、包場
```

寫好給他看、讓他改到滿意。**只寫他講過的事，不要自己補價格或優惠。**

## 第 2 步：開 LINE Messaging API，拿兩把鑰匙

1. 到 https://manager.line.biz/ 打開（或建立）官方帳號 →「設定」→「Messaging API」→ 啟用，選或建一個 Provider。
2. 到 https://developers.line.biz/console/ 點進這個 Channel：
   - 「Basic settings」→ **Channel secret**
   - 「Messaging API」分頁最下面 → **Channel access token** 按「Issue」

請他先把兩個值存在自己的記事本，部署時要用。

## 第 3 步：拿 AI 金鑰

推薦 Gemini（有免費額度）：https://aistudio.google.com/apikey → Create API key。
提醒：Gemini 免費額度的對話內容可能會被 Google 用來改進產品；介意的話在 Google Cloud 綁帳單改用付費層，或改用 OpenAI／Claude。

## 第 4 步：用 Railway 範本部署

請他打開這個連結（會帶作者推薦碼，第 0 步已揭露）：

https://railway.com/deploy/ai-customer-service-for-line?referralCode=0owB7f&utm_medium=skill&utm_source=line-ai-cs-setup&utm_campaign=line-ai-cs

1. 用 GitHub 或 Email 註冊或登入 Railway。
2. 依序填入：`LINE_CHANNEL_SECRET`、`LINE_CHANNEL_ACCESS_TOKEN`、`AI_API_KEY`、`SHOP_NAME`（店名）、`SHOP_INFO`（第 1 步寫好的整段）。`AI_PROVIDER` 用 Gemini 就保持 `gemini`；用 OpenAI 填 `openai`、Claude 填 `anthropic`。
3. `OWNER_USER_IDS` 先留空，第 7 步再補。
4. 按 Deploy，等狀態變成綠色 Active（約 1–2 分鐘）。
5. 點服務 →「Settings」→「Networking」，複製 Railway 產生的網址（像 `https://xxx.up.railway.app`）貼給你。

拿到網址後，你可以自己檢查：用 `curl` 或瀏覽器打開網址，應該看到「LINE AI 客服運作中」。看到 404 就請他等一分鐘再試。

## 第 5 步：接上 Webhook

Webhook URL ＝ 第 4 步的網址後面加 `/webhook`。

**做法 A（對方願意把 Channel access token 給你）**：用 LINE 官方 API 設定並測試，不要把 token 印在回覆裡：

```sh
curl -X PUT https://api.line.me/v2/bot/channel/webhook/endpoint \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"endpoint":"https://xxx.up.railway.app/webhook"}'
curl -X POST https://api.line.me/v2/bot/channel/webhook/test \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}'
```

第二個指令回 `"success":true` 就成功了。

**做法 B（自己點）**：LINE Developers Console →「Messaging API」分頁 → Webhook URL 貼上 → Verify 顯示 Success。

不管哪種做法，都請他在同一頁確認 **「Use webhook」是打開的**。建議也打開「Webhook redelivery」，免費主機剛睡醒時 LINE 會重送。

## 第 6 步：關掉 LINE 內建自動回應，實測

1. LINE Official Account Manager →「設定」→「回應設定」：**關掉「自動回應訊息」**（不然客人會收到兩次回覆）；**「聊天」打開**（轉真人時店家才能在後台回）。
2. 用手機加官方帳號好友，依序傳：
   - 資料裡有的問題（例如「你們週一有開嗎？」）→ 應該照資料回答。
   - 資料裡沒有的問題 → 應該說不確定，請客人輸入「真人」。
   - 「我要找真人」→ 機器人回一句後安靜 30 分鐘。

有任何一步不對，請他到 Railway 服務的「Deployments」→「View logs」截圖給你看，再對照 https://github.com/nedctw/line-ai-cs 的 README 排查。

## 第 7 步（建議）：客人找真人時通知店家

1. LINE Developers Console →「Basic settings」最下面的 **Your user ID**（U 開頭）。
2. 店家自己的 LINE 要先加這個官方帳號好友。
3. Railway 服務 →「Variables」→ 新增 `OWNER_USER_IDS` = 那串 user ID（多人用逗號隔開）→ 自動重新部署。
4. 再傳一次「我要找真人」，店家的 LINE 應該收到 🔔 通知，裡面有客人名字和最近說的話。每則通知用掉 1 則推播額度。

## 收尾

告訴對方：
- 以後改店家資料：Railway →「Variables」改 `SHOP_INFO`，存檔會自動重新部署。也可以把資料放在 Google 文件發布成網頁，改填 `SHOP_INFO_URL`，改完 5 分鐘內生效（做法見 README）。
- 問題回報：https://github.com/nedctw/line-ai-cs/issues
- 完整圖文教學：https://nedc.tw/notes/line-ai-customer-service/

LINE 是 LY Corporation 的商標；本專案與 LY Corporation 無關。
