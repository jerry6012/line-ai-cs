# Deploy and Host AI Customer Service for LINE on Railway

AI Customer Service for LINE answers your customers on a LINE Official Account, using only the shop facts you write (hours, prices, FAQ). When it doesn't know, it tells the customer to ask for a human, then push-notifies you and stays quiet so you can take over. Built for small shops in Taiwan, Japan and Thailand, where LINE is the main way customers message a business.

## About Hosting AI Customer Service for LINE

This template runs one small Node.js service with zero dependencies. LINE sends each customer message to its `/webhook` endpoint; the service checks LINE's signature, asks the AI model you chose (Google Gemini, OpenAI or Anthropic Claude, with your own API key), and replies through the LINE Messaging API. Replies don't count toward LINE's monthly message quota. There is no database: recent conversation turns live in memory, and message text is never logged. It fits the Railway Free plan; the service sleeps when idle and wakes on the next message.

## Common Use Cases

- A café, salon, clinic or tutoring school answering "Are you open on Monday?", "How much is…?", "Where are you?" around the clock
- Replacing fixed keyword auto-replies with natural answers drawn from one text you can edit anytime
- Handing tricky questions to a human, with a LINE notification that shows who asked and what they said

## Dependencies for AI Customer Service for LINE Hosting

- A LINE Official Account with the Messaging API enabled (free)
- An API key from Google AI Studio, OpenAI or Anthropic

### Deployment Dependencies

- LINE Official Account Manager: https://manager.line.biz/
- LINE Developers Console: https://developers.line.biz/console/
- Google AI Studio API keys: https://aistudio.google.com/apikey
- Source code and full guide (English / 繁體中文): https://github.com/nedctw/line-ai-cs

### Implementation Details

After deploying:

1. Copy the public domain Railway created for the service (Settings → Networking).
2. In LINE Developers Console → Messaging API, set the Webhook URL to `https://<your-domain>/webhook`, click Verify, and turn on "Use webhook".
3. In LINE Official Account Manager → Response settings, turn **off** auto-reply messages and turn **on** chat.
4. Put your shop facts in `SHOP_INFO`, or a public text URL (such as a Google Doc exported as `?format=txt`) in `SHOP_INFO_URL`.
5. Put your own LINE user ID (Basic settings → Your user ID) in `OWNER_USER_IDS` to get hand-off notifications.

## Why Deploy AI Customer Service for LINE on Railway?

The bot needs a public HTTPS URL that is reachable whenever a customer writes. Railway gives you that from a GitHub repo in a few clicks, with variables, logs and redeploys in one place, and the Free plan's monthly usage covers a small shop's traffic.

---

LINE is a trademark of LY Corporation. This template is an independent open-source project and is not affiliated with or endorsed by LY Corporation, Google, OpenAI or Anthropic.
