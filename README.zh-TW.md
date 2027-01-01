# LINE AI 客服機器人

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/ai-customer-service-for-line?referralCode=0owB7f&utm_medium=integration&utm_source=button&utm_campaign=line-ai-cs)

[English](README.md)

給小店、工作室、診所、補習班用的 LINE AI 客服。你把店家資料（營業時間、價格、常見問題）寫成一段文字，客人在 LINE 上問問題，AI 就照你的資料回答；資料裡沒有的事，它會請客人輸入「真人」，改由你親自回覆。

- **零依賴**：只有一個 `server.js`，不用安裝任何套件。
- **自備 AI 金鑰**：支援 Google Gemini、OpenAI、Anthropic Claude，錢付給 AI 廠商，不經過我們。
- **不亂編**：只根據你的資料回答，價格、庫存、優惠不會自己捏造。
- **轉真人**：客人輸入「真人」「專人」等關鍵字，機器人推播通知你，然後先安靜 30 分鐘，讓你接手。
- **省錢**：LINE 的「回覆訊息」不算在每月免費則數裡；每位客人 10 分鐘最多問 20 次，避免 AI 帳單暴衝。
- **改資料不用重新部署**：資料可以放在一個公開網址（例如 Google 文件發布成網頁），改完 5 分鐘內生效。

## 懶人包：交給你的 AI 幫你架

有 Claude Code、Codex 或其他會讀網頁的 AI 助理的話，直接把下面這句貼給它，它會一步一步帶你做完（整理店家資料、部署、接 Webhook、實測）：

```
請讀 https://nedc.tw/skill/line-ai-cs （原始碼公開在 github.com/nedctw/line-ai-cs），照裡面的步驟一步一步帶我把 LINE AI 客服架到我的 LINE 官方帳號。
```

想裝成技能重複用：把 `skills/line-ai-cs-setup` 整個資料夾複製到 `~/.claude/skills/`（Claude Code）或 `~/.codex/skills/`（Codex）。

## 你需要準備

1. 一個 LINE 官方帳號，並開啟 Messaging API。
2. 一把 AI 金鑰（Gemini、OpenAI 或 Claude 擇一）。
3. 一個能跑 Node.js 的主機。下面用 Railway 示範，免費方案就跑得動。

## 步驟

### 1. 開 LINE 官方帳號的 Messaging API

1. 到 [LINE Official Account Manager](https://manager.line.biz/) 建立（或打開）你的官方帳號。
2. 「設定」→「Messaging API」→ 啟用，選一個 Provider。
3. 到 [LINE Developers Console](https://developers.line.biz/console/) 找到這個 Channel：
   - 「Basic settings」裡的 **Channel secret** → 之後填到 `LINE_CHANNEL_SECRET`
   - 「Messaging API」分頁最下面，按「Issue」產生 **Channel access token** → 填到 `LINE_CHANNEL_ACCESS_TOKEN`

### 2. 拿 AI 金鑰

- Gemini：到 [Google AI Studio](https://aistudio.google.com/apikey) 建立 API key。
- OpenAI：到 [OpenAI Platform](https://platform.openai.com/api-keys)。
- Claude：到 [Claude Console](https://platform.claude.com/)。

### 3. 部署到 Railway

1. 註冊 [Railway](https://railway.com?referralCode=0owB7f)（免費方案每月有 $5 用量，不用綁信用卡）。
2. New Project → Deploy from GitHub repo，選這個 repo（或你 fork 的版本）。
3. 在服務的「Variables」填環境變數（見下表）。
4. 「Settings」→「Networking」→「Generate Domain」，拿到網址，例如 `https://xxx.up.railway.app`。

### 4. 接上 LINE

1. 回到 LINE Developers Console 的「Messaging API」分頁：
   - Webhook URL 填 `https://xxx.up.railway.app/webhook`，按「Verify」應該顯示 Success。
   - 打開「Use webhook」。建議也打開「Webhook redelivery」，主機剛睡醒沒接到時 LINE 會重送。
2. 到 LINE Official Account Manager →「回應設定」：
   - **關掉「自動回應訊息」**，不然客人會收到兩次回覆。
   - 「聊天」要打開，客人要找真人時你才能在後台回覆。
3. 用手機加你的官方帳號好友，傳一句「你們幾點開？」試試看。

## 環境變數

| 名稱 | 必填 | 說明 |
|---|---|---|
| `LINE_CHANNEL_SECRET` | ✅ | LINE Channel secret |
| `LINE_CHANNEL_ACCESS_TOKEN` | ✅ | LINE Channel access token |
| `AI_PROVIDER` | | `gemini`（預設）、`openai`、`anthropic` |
| `AI_API_KEY` | ✅ | 對應廠商的 API 金鑰 |
| `AI_MODEL` | | 不填就用預設：Gemini `gemini-3.1-flash-lite`、OpenAI `gpt-6-luna`、Claude `claude-haiku-5-5` |
| `SHOP_NAME` | | 店名，例如「小花咖啡」 |
| `SHOP_INFO` | ⚠️ | 店家資料全文（和下一項擇一） |
| `SHOP_INFO_URL` | ⚠️ | 店家資料的公開網址，純文字最好，每 5 分鐘重新讀一次 |
| `TONE` | | 說話語氣，預設「親切、簡短、像店員在 LINE 上回覆客人」 |
| `HANDOFF_KEYWORDS` | | 轉真人關鍵字，逗號分隔，預設 `真人,專人,客服人員,找老闆` |
| `OWNER_USER_IDS` | 建議 | 客人要找真人時，推播通知這些 LINE 用戶（店家本人），逗號分隔。見下方「轉真人通知」 |
| `HANDOFF_MESSAGE` | | 轉真人時回客人的話 |
| `HANDOFF_MINUTES` | | 轉真人後機器人安靜幾分鐘，預設 30 |
| `ERROR_MESSAGE` | | AI 出錯時的回覆 |
| `NON_TEXT_MESSAGE` | | 客人傳圖片等非文字時的回覆（貼圖不回） |
| `REPLY_IN_GROUPS` | | 在群組裡也回覆，預設 `false` |
| `HISTORY_TURNS` | | 記住最近幾輪對話，預設 6 |
| `HISTORY_KEEP_DAYS` | | 對話記憶保留天數，預設 7 |
| `HISTORY_MAX_USERS` | | 記憶最多保留幾位客人（LRU 清除），預設 1000 |
| `RATE_LIMIT_PER_10MIN` | | 每位客人 10 分鐘最多幾則，預設 20 |

### 轉真人通知

客人輸入「真人」等關鍵字時，機器人會：

1. 回客人一句「已經幫你通知店家」。
2. 推播一則 LINE 給店家本人，內容有客人的 LINE 名稱和最近說的幾句話。
3. 對這位客人安靜 30 分鐘，讓店家接手。

設定方法：

1. 店家本人用手機 LINE 加這個官方帳號好友（推播只能發給好友）。
2. 到 LINE Developers Console →「Basic settings」最下面，複製 **Your user ID**（U 開頭那串），填到 `OWNER_USER_IDS`。有多位店員就用逗號隔開，但每個人都要是這個 Channel 的管理成員才看得到自己的 ID。
3. 到 LINE Official Account Manager →「回應設定」，把 **「聊天」打開**，店家才能在後台（或手機的 LINE 官方帳號 App）回覆客人。

推播通知會用掉每月免費訊息則數（每次轉真人 1 則），小店通常用不完。沒有設定 `OWNER_USER_IDS` 的話，機器人只會回客人「店家看到訊息後會回覆你」，不會推播。

### 店家資料怎麼寫

越具體越好。例如：

```
店名：小花咖啡
地址：台北市大安區○○路 12 號（捷運大安站 3 號出口走路 5 分鐘）
營業時間：週二到週日 10:00–18:00，週一公休，國定假日照常營業
菜單：美式 90 元、拿鐵 120 元、手沖 150 元起；蛋糕每日不同，以現場為準
訂位：不接受訂位，現場候位
寵物：可帶寵物，需牽繩
付款：現金、LINE Pay、街口
```

用 Google 文件的話：「檔案」→「共用」→「發布到網路」，然後把網址改成 `https://docs.google.com/document/d/<文件ID>/export?format=txt` 填進 `SHOP_INFO_URL`。

## 注意事項

- **對話紀錄只存在記憶體**：服務重啟或休眠後會清空，不會寫進資料庫。程式也不會把客人的訊息內容寫進 log。
- **客人的訊息會送到你選的 AI 廠商**。Gemini 免費方案的資料可能被 Google 拿去改進產品，處理客人個資的話請用付費方案，並在官方帳號的隱私說明裡告知。
- **Railway 免費方案會休眠**：一段時間沒動靜會睡著，第一則訊息可能要等幾秒。要一直醒著可以升級 Hobby（每月 $5）。
- AI 還是可能答錯。重要的事（價格、醫療、法律）請在資料裡寫清楚，或叫客人轉真人。

## AI 費用大概多少

以 2026-12 官方價格（每 100 萬 token）估算：

| 廠商 | 預設模型 | 輸入 | 輸出 | 免費方案 |
|---|---|---|---|---|
| Google Gemini | gemini-3.1-flash-lite | $0.25 | $1.50 | 有（資料可能被用來改進產品） |
| OpenAI | gpt-6-luna | $0.10 | $0.50 | 依帳號而定 |
| Anthropic Claude | claude-haiku-5-5 | $0.10 | $0.50 | 無，最低儲值 $5 |

一則問答大約是幾千 token（店家資料越長越多），所以一千則問答通常是幾十元台幣等級。實際以你的帳單為準。

## 本機測試

```bash
npm test
```

用假的 LINE 和假的 AI 跑 8 項測試，不連外、不花錢。

## 作者

張耐德（Ned）。完整圖文教學在 [nedc.tw](https://nedc.tw/notes/line-ai-customer-service/)，個人網站 [nedc.tw](https://nedc.tw) 也分享其他 AI 自動化工具、實測和教學。

## 授權與聲明

MIT。LINE 是 LY Corporation 的商標。本專案是獨立的開源專案，與 LY Corporation、Google、OpenAI、Anthropic 都沒有合作或背書關係。

