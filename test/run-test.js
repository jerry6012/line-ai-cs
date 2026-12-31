// 本機模擬測試：假的 LINE 伺服器 + 假的 AI，不連外、不花錢。
// 用法：node test/run-test.js
'use strict';
const crypto = require('node:crypto');
const assert = require('node:assert');

process.env.LINE_CHANNEL_SECRET = 'test-secret';
process.env.LINE_CHANNEL_ACCESS_TOKEN = 'test-access';
process.env.AI_API_KEY = 'test-ai';
process.env.SHOP_NAME = '小花咖啡';
process.env.SHOP_INFO = '營業時間：週二到週日 10:00-18:00，週一公休。拿鐵 120 元。';
process.env.PORT = '0';
process.env.REPLY_DELAY_SECONDS = '0';
process.env.OWNER_USER_IDS = 'OWNER1';

const calls = [];
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('https://api.line.me') || url.includes('googleapis.com') || url.includes('api.openai.com') || url.includes('api.anthropic.com')) {
    const body = opts.body ? JSON.parse(opts.body) : null;
    calls.push({ url, body, headers: opts.headers });
    if (url.includes('/v2/bot/profile/')) return new Response(JSON.stringify({ displayName: '王小明' }), { status: 200 });
    if (url.includes('googleapis.com')) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '**週一公休**喔！\n- 週二到週日 10:00-18:00' }] } }] }), { status: 200 });
    }
    return new Response('{}', { status: 200 });
  }
  return realFetch(url, opts);
};

const { server } = require('../server.js');

function sign(raw) { return crypto.createHmac('sha256', 'test-secret').update(raw).digest('base64'); }
const ev = (text, extra = {}) => ({ type: 'message', replyToken: 'rt-' + Math.random(), source: { type: 'user', userId: 'U1' }, message: { type: 'text', text }, ...extra });
const wait = ms => new Promise(r => setTimeout(r, ms));

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (events, sig) => {
    const raw = JSON.stringify({ destination: 'x', events });
    const r = await realFetch(base + '/webhook', { method: 'POST', body: raw, headers: { 'content-type': 'application/json', 'x-line-signature': sig ?? sign(raw) } });
    return r.status;
  };
  try {
    // 1. 錯的簽章要被擋
    assert.strictEqual(await post([ev('hi')], 'AAAA'), 401, 'bad signature should be 401');
    assert.strictEqual(calls.length, 0);

    // 2. 正常問題：要叫 AI、回覆、去掉 Markdown
    assert.strictEqual(await post([ev('週一有開嗎？')]), 200);
    await wait(300);
    const ai = calls.find(c => c.url.includes('googleapis.com'));
    assert.ok(ai, 'AI called');
    assert.ok(ai.body.system_instruction.parts[0].text.includes('週一公休'), 'shop info in prompt');
    assert.strictEqual(ai.headers['x-goog-api-key'], 'test-ai');
    const rep = calls.find(c => c.url.endsWith('/v2/bot/message/reply'));
    assert.ok(rep, 'reply sent');
    assert.ok(!rep.body.messages[0].text.includes('**'), 'markdown stripped');
    assert.ok(calls.some(c => c.url.endsWith('/v2/bot/chat/loading/start')), 'loading shown');

    // 3. 第二句要帶上一輪對話
    calls.length = 0;
    await post([ev('那拿鐵多少？')]);
    await wait(300);
    const ai2 = calls.find(c => c.url.includes('googleapis.com'));
    assert.strictEqual(ai2.body.contents.length, 3, 'history carried (user, model, user)');

    // 4. 轉真人：回固定訊息、之後機器人不插話
    calls.length = 0;
    await post([ev('我要找真人')]);
    await wait(200);
    assert.ok(!calls.some(c => c.url.includes('googleapis.com')), 'no AI on handoff');
    assert.ok(calls.find(c => c.url.endsWith('/reply')).body.messages[0].text.includes('通知店家'));
    const push = calls.find(c => c.url.endsWith('/v2/bot/message/push'));
    assert.ok(push, 'owner notified');
    assert.strictEqual(push.body.to, 'OWNER1');
    assert.ok(push.body.messages[0].text.includes('王小明'), 'customer name in notice');
    assert.ok(push.body.messages[0].text.includes('拿鐵多少'), 'recent messages in notice');
    calls.length = 0;
    await post([ev('還在嗎')]);
    await wait(200);
    assert.strictEqual(calls.length, 0, 'muted after handoff');

    // 5. 群組預設不回
    calls.length = 0;
    await post([ev('hi', { source: { type: 'group', groupId: 'G1', userId: 'U2' } })]);
    await wait(200);
    assert.strictEqual(calls.length, 0, 'group ignored by default');

    // 6. 貼圖、圖片都不回
    calls.length = 0;
    await post([{ type: 'message', replyToken: 'r', source: { type: 'user', userId: 'U3' }, message: { type: 'sticker' } }]);
    await post([{ type: 'message', replyToken: 'r2', source: { type: 'user', userId: 'U3' }, message: { type: 'image' } }]);
    await wait(200);
    assert.strictEqual(calls.length, 0, 'non-text messages stay silent');

    // 7. GET 健康檢查
    assert.strictEqual((await realFetch(base + '/')).status, 200);

    console.log('全部 8 項測試通過 ✅');
    process.exitCode = 0;
  } catch (e) {
    console.error('測試失敗 ❌', e.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
