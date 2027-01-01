# LINE AI Customer-Service Bot

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/ai-customer-service-for-line?referralCode=0owB7f&utm_medium=integration&utm_source=button&utm_campaign=line-ai-cs)

[繁體中文](README.zh-TW.md)

A LINE Official Account chatbot for small shops, studios, clinics and schools. Write your shop's facts (hours, prices, FAQ) as plain text; customers ask on LINE and the AI answers from those facts only. Anything not in your text, it tells the customer to type a hand-off keyword so you can reply yourself.

- **Zero dependencies**: one `server.js`, Node.js 20+.
- **Bring your own AI key**: Google Gemini, OpenAI or Anthropic Claude.
- **No made-up answers**: answers only from your shop info.
- **Human hand-off**: keywords like 「真人」 push-notify the shop owner and mute the bot for that customer for 30 minutes.
- **Cheap to run**: LINE reply messages don't count toward the monthly message quota; per-customer rate limit protects your AI bill.
- **Edit without redeploying**: point `SHOP_INFO_URL` at a public text URL (e.g. a published Google Doc); it's re-read every 5 minutes.


## Lazy mode: let your AI agent set it up

If you use Claude Code, Codex or another agent that can read web pages, paste this and it will walk you through every step:

```
Read https://nedc.tw/skill/line-ai-cs (source on github.com/nedctw/line-ai-cs) and follow it step by step to set up the LINE AI customer-service bot for my LINE Official Account.
```

To install it as a reusable skill, copy `skills/line-ai-cs-setup` into `~/.claude/skills/` (Claude Code) or `~/.codex/skills/` (Codex). The skill is written in Traditional Chinese.

## Setup

1. **LINE**: in [LINE Official Account Manager](https://manager.line.biz/) enable the Messaging API, then in the [LINE Developers Console](https://developers.line.biz/console/) copy the **Channel secret** and issue a **Channel access token**.
2. **AI key**: [Google AI Studio](https://aistudio.google.com/apikey), [OpenAI](https://platform.openai.com/api-keys) or [Claude Console](https://platform.claude.com/).
3. **Deploy** (e.g. [Railway](https://railway.com?referralCode=0owB7f), whose free plan includes $5 of usage a month): deploy this repo, set the variables below, generate a public domain.
4. **Connect**: set the Webhook URL to `https://<your-domain>/webhook`, click Verify, turn on "Use webhook" (and "Webhook redelivery"). In LINE Official Account Manager turn **off** auto-reply messages and turn chat **on** so you can answer hand-offs.

## Environment variables

| Name | Required | Notes |
|---|---|---|
| `LINE_CHANNEL_SECRET` | yes | |
| `LINE_CHANNEL_ACCESS_TOKEN` | yes | |
| `AI_PROVIDER` | | `gemini` (default), `openai`, `anthropic` |
| `AI_API_KEY` | yes | |
| `AI_MODEL` | | defaults: `gemini-3.1-flash-lite`, `gpt-6-luna`, `claude-haiku-5-5` |
| `SHOP_NAME` | | |
| `SHOP_INFO` / `SHOP_INFO_URL` | one of them | shop facts as text, or a public URL to them |
| `TONE` | | speaking style |
| `HANDOFF_KEYWORDS` | | comma-separated, default `真人,專人,客服人員,找老闆` |
| `OWNER_USER_IDS` | recommended | LINE user IDs (comma-separated) to push-notify when a customer asks for a human. Find yours under Basic settings → Your user ID; the owner must have added the account as a friend. Each notice uses 1 message from the monthly quota. |
| `HANDOFF_MESSAGE`, `HANDOFF_MINUTES` | | default 30 minutes |
| `ERROR_MESSAGE`, `NON_TEXT_MESSAGE` | | |
| `REPLY_IN_GROUPS` | | default `false` |
| `HISTORY_TURNS` | | default 6 |
| `HISTORY_KEEP_DAYS` | | days to keep a customer's conversation memory, default 7 |
| `HISTORY_MAX_USERS` | | max customers kept in memory (LRU), default 1000 |
| `RATE_LIMIT_PER_10MIN` | | default 20 |

Replies default to Traditional Chinese (Taiwan) and switch to the customer's language when they write in another one.

## Privacy

Conversation history lives only in memory and is lost on restart; message text is never logged. Customer messages are sent to the AI provider you choose. On Gemini's free tier, Google may use the data to improve its products, so use a paid tier for anything personal.

## Test

```bash
npm test
```

Runs 8 checks against a fake LINE API and a fake AI. No network, no cost.

## Author

Ned Chang. A step-by-step illustrated guide (in Traditional Chinese) is at [nedc.tw](https://nedc.tw/notes/line-ai-customer-service/). More AI automation tools, hands-on tests and tutorials at [nedc.tw](https://nedc.tw).

## License and notices

MIT. LINE is a trademark of LY Corporation. This is an independent open-source project, not affiliated with or endorsed by LY Corporation, Google, OpenAI or Anthropic.

