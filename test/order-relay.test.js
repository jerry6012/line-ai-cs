'use strict';
// node --test test/order-relay.test.js — no sockets, provider credentials or live data.
const { test } = require('node:test');
const assert = require('node:assert/strict');

function fixture(t, options = {}) {
  const calls = [];
  const logs = [];
  const origin = 'https://fixture.example.workers.dev';
  const env = {
    ORDER_RELAY_ORIGIN: origin, SHOP_INFO: 'fixture', OWNER_USER_IDS: 'fixture-owner',
    REPLY_DELAY_SECONDS: '0', ...options,
  };
  t.mock.method(console, 'log', (...args) => logs.push(args));
  t.mock.method(console, 'warn', (...args) => logs.push(args));
  t.mock.method(console, 'error', (...args) => logs.push(args));
  const route = {
    relay: () => Response.json({ text: 'order reply' }),
    ai: () => Response.json({ candidates: [{ content: { parts: [{ text: 'ai reply' }] } }] }),
  };
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const path = new URL(url).pathname;
    const kind = url === env.SHOP_INFO_URL ? 'info'
      : url === origin + '/api/v1/line-relay' ? 'relay'
      : path.endsWith(':generateContent') ? 'ai'
      : path.endsWith('/reply') ? 'reply'
      : path.endsWith('/push') ? 'push'
      : path.includes('/profile/') ? 'profile'
      : path.endsWith('/loading/start') ? 'loading' : 'unexpected';
    calls.push({ kind, body: init.body && JSON.parse(init.body) });
    return route[kind] ? route[kind]() : Response.json({});
  });
  // Load the real handlers with only synthetic settings. Never start the HTTP server.
  const previous = process.env;
  const file = require.resolve('../server');
  const cached = require.cache[file];
  let handleEvent;
  try {
    process.env = env;
    delete require.cache[file];
    ({ handleEvent } = require(file));
  } finally {
    process.env = previous;
    if (cached) require.cache[file] = cached;
    else delete require.cache[file];
  }
  let next = 0;
  function send(text, extra = {}) {
    const id = 'event-' + ++next;
    return handleEvent({
      type: 'message', mode: 'active', source: { type: 'user', userId: 'fixture-user' },
      message: { type: 'text', text }, replyToken: 'token-' + id,
      timestamp: Date.now(), webhookEventId: id, ...extra,
    });
  }
  const kinds = () => calls.map(c => c.kind);
  const replies = () => calls.filter(c => c.kind === 'reply').map(c => c.body.messages[0].text);
  return { send, calls, kinds, logs, replies, route };
}

const report = '回報匯款 00123 500 2027-01-01 12:30';
const bind = '綁定 ABCDEF2345';

for (const disabled of [false, true]) {
  test('sensitive input stays out of AI, logs, history and owner push, disabled=' + disabled, async t => {
    const f = fixture(t, disabled ? { ORDER_RELAY_ORIGIN: '' } : {});
    for (const s of ['綁定：ABCDEF2345', '綁定ABCDEF2345', 'ABCDEF2345', '００１２３',
      '00123', '00123。', '00123 500 2027-01-01 12:30', '匯款帳號 001-23-4567',
      '末五碼 00123', '回報匯款：00123', '回報匯款 00123456789', '真人 綁定 ABCDEF2345',
      ...(disabled ? [bind, report, '確認訂單'] : [])]) await f.send(s);
    assert.ok(f.kinds().every(k => k === 'reply'));
    if (disabled) assert.deepEqual(f.calls, []);
    await f.send('營業時間？');
    await f.send('真人');
    assert.ok(f.kinds().includes('ai'));
    assert.ok(f.kinds().includes('push'));
    assert.doesNotMatch(JSON.stringify([f.calls, f.logs]), /ABCDEF2345|00123|００１２３/);
  });
}

test('only exact private commands reach relay and no reply token is forwarded', async t => {
  const f = fixture(t, { REPLY_IN_GROUPS: 'true' });
  for (const extra of [{ source: { type: 'group', userId: 'fixture-user' } },
    { mode: 'standby' }, { webhookEventId: '' }, { replyToken: '' }]) await f.send(bind, extra);
  assert.deepEqual(f.calls, []);
  for (const s of [bind, '確認訂單', report, '取消回報', '確認回報']) await f.send(s);
  assert.deepEqual(f.kinds(), Array(5).fill(['relay', 'reply']).flat());
  for (const c of f.calls.filter(c => c.kind === 'relay')) assert.ok(!JSON.stringify(c.body).includes('token-'));
});

test('redelivery claims malformed commands and relay errors before replying', async t => {
  const f = fixture(t);
  f.route.relay = () => { throw Error('offline'); };
  for (const [i, s] of ['綁定 abc', '回報匯款 ' + '0'.repeat(161), '確認訂單'].entries()) {
    const again = () => f.send(s, { webhookEventId: 'retry-' + i });
    await Promise.all([again(), again()]);
    await again();
  }
  assert.deepEqual(f.kinds(), ['reply', 'reply', 'relay', 'reply']);
});

test('human handoff silences both pending and subsequent order replies', async t => {
  const f = fixture(t);
  const started = Promise.withResolvers(), result = Promise.withResolvers();
  f.route.relay = () => { started.resolve(); return result.promise; };
  const order = f.send('確認訂單');
  await started.promise;
  await f.send('真人');
  result.resolve(Response.json({ text: 'order reply' }));
  await order;
  await f.send('確認訂單');
  await f.send('綁定 abc');
  assert.deepEqual(f.kinds(), ['relay', 'reply', 'profile', 'push']);
  assert.match(f.replies()[0], /通知店家/);
});

test('order supersedes delayed AI only for the same user', async t => {
  const f = fixture(t, { REPLY_DELAY_SECONDS: '1' });
  const timers = [];
  t.mock.method(globalThis, 'setTimeout', fn => { timers.push(fn); });
  const stale = f.send('今天有開嗎？');
  const other = f.send('明天有開嗎？', { source: { type: 'user', userId: 'other' } });
  await f.send('確認訂單');
  assert.equal(timers.length, 2);
  timers.forEach(fn => fn());
  await Promise.all([stale, other]);
  assert.deepEqual(f.replies(), ['order reply', 'ai reply']);
  assert.doesNotMatch(JSON.stringify(f.calls), /今天有開/);
});

test('concurrent messages share a slow pause check and keep arrival order', async t => {
  const f = fixture(t, { SHOP_INFO_URL: 'https://example.invalid/info' });
  const first = Promise.withResolvers();
  f.route.info = () => {
    f.route.info = () => new Response('fixture');
    return first.promise;
  };
  const old = f.send('舊問題');
  const order = f.send('確認訂單');
  first.resolve(new Response('fixture'));
  await Promise.all([old, order]);
  assert.deepEqual(f.kinds(), ['info', 'relay', 'reply']);
});

test('duplicate order does not cancel a later, unrelated question', async t => {
  const f = fixture(t);
  const retry = () => f.send('確認訂單', { webhookEventId: 'retry' });
  await retry();
  await Promise.all([f.send('Hello there'), retry()]);
  assert.deepEqual(f.replies(), ['order reply', 'ai reply']);
});

for (const fail of [false, true]) {
  test('in-flight AI completion is discarded after an order, failure=' + fail, async t => {
    const f = fixture(t);
    const started = Promise.withResolvers(), finish = Promise.withResolvers();
    const answer = f.route.ai;
    f.route.ai = () => { started.resolve(); return finish.promise; };
    const stale = f.send('營業時間？');
    await started.promise;
    await f.send('確認訂單');
    finish.resolve(fail ? Response.json({}, { status: 400 }) : answer());
    await stale;
    assert.deepEqual(f.replies(), ['order reply']);
  });
}

test('pause switches, keyword cards, non-text silence and normal AI are preserved', async t => {
  for (const options of [{ AI_ENABLED: 'false' }, { SHOP_INFO: '【AI暫停】' }]) {
    const f = fixture(t, options);
    await f.send('確認訂單');
    await f.send('一般詢問');
    assert.deepEqual(f.calls, []);
  }
  const f = fixture(t);
  await f.send('餐盒');
  await f.send('', { message: { type: 'image' } });
  assert.deepEqual(f.calls, []);
  await f.send('請問 20 個便當多少錢？');
  assert.deepEqual(f.kinds(), ['loading', 'ai', 'reply']);
});

test('lookup hints stay in the private human chat, never identify an order', async t => {
  const f = fixture(t);
  for (const text of ['核身 測試人 123', '測試人＋１２３', '測試人 123', '測試人123']) await f.send(text);
  assert.deepEqual(f.kinds(), Array(4).fill('reply'));
  assert.ok(f.replies().every(line => line === '收到，客服會在這裡協助您核對訂單。'));
  assert.doesNotMatch(JSON.stringify([f.calls,f.logs]), /測試人|123/);
});
