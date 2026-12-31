'use strict';
const crypto = require('node:crypto');

// Detect likely private input even when the relay is off. Never turn a typo
// into a valid command: only the original, strictly formatted text can be sent.
// A lookup request is for the human operator in the current chat only.
// Do not authenticate by name or phone suffix, or forward these to the AI.
function contactHint(text) {
  const value = text.normalize('NFKC').replace(/[\s\p{Cf}]/gu, '');
  return /^(?:核身|訂購姓名|訂購人|訂單核對)/u.test(value)
    || /^(?:[\p{L}·.]{1,30})[+,:/-]?(?:手機)?(?:末[三3]碼)?\d{3}$/u.test(value)
    || /^(?:手機)?末[三3]碼\d{3}$/u.test(value);
}

function privateInput(text) {
  const normalized = text.normalize('NFKC').replace(/\p{Cf}/gu, '').trim();
  const compact = normalized.replace(/\s/gu, '');
  return /^(確認訂單|確認回報|取消回報)(?:$|[\p{P}\d])/u.test(compact)
    || /綁定|绑定|回報匯款|匯款回報|驗證碼|末[五5]碼|後[五5]碼/u.test(compact)
    || /^\d{5}(?:\s|\p{P}|$)/u.test(normalized)
    || /^\d{5,}$/u.test(compact)
    || /(?:^|[^A-Za-z0-9])[A-Za-z0-9]{10}(?![A-Za-z0-9])/u.test(normalized)
    || (/匯款|帳號|轉帳|真人|客服/u.test(compact) && /\d{5}/u.test(compact.replace(/-/g, '')));
}

function validCommand(text) {
  return text.length <= 160 && (
    /^(確認訂單|確認回報|取消回報)$/u.test(text)
    || /^綁定\s+[A-Za-z0-9]{10}$/u.test(text)
    || /^回報匯款\s+\d{5}\s+[1-9]\d{0,15}\s+\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}$/u.test(text)
  );
}

// Order traffic is opt-in. Do not log chat messages or forward a LINE
// credential. The trusted receiver obtains the public key from this server
// over HTTPS. Each service instance has its own key; use one replica.
function makeRelay(origin) {
  const active = /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin);
  const keys = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  // The worker deduplicates writes. Also claim local errors and timeouts
  // before the first await. Keep only event IDs, bounded to this process.
  const seen = new Map();
  function claim(id) {
    const now = Date.now();
    for (const [key, expires] of seen) {
      if (expires > now) break;
      seen.delete(key);
    }
    if (seen.has(id)) return false;
    if (seen.size >= 8192) seen.delete(seen.keys().next().value);
    seen.set(id, now + 24 * 60 * 60 * 1000);
    return true;
  }
  // Decide synchronously so an ordinary message can enter its delay queue
  // before a subsequent order in the same webhook cancels it.
  function run(ev, reply, onClaim) {
    if (ev.type !== 'message' || ev.message?.type !== 'text') return false;
    const text = ev.message.text.trim();
    const human = contactHint(text) && !validCommand(text);
    if (!human && !privateInput(text)) return false;
    if (ev.source?.type !== 'user' || !ev.source.userId || !ev.replyToken ||
        (ev.mode !== undefined && ev.mode !== 'active') ||
        typeof ev.webhookEventId !== 'string' || !ev.webhookEventId.trim() ||
        ev.webhookEventId.length > 128 || !claim(ev.webhookEventId)) return true;
    onClaim?.();
    if (!active) return true;
    if (human) return Promise.resolve(reply(ev.replyToken,
      '請等客服回撥原訂購電話核對本人。核對前請勿傳送銀行資料或密碼。')).then(() => true);
    return dispatch(ev, text, reply);
  }
  async function dispatch(ev, text, reply) {
    if (!validCommand(text)) {
      await reply(ev.replyToken, '請傳「確認訂單」查看操作說明，請勿傳完整銀行帳號或密碼。');
      return true;
    }
    const event = { type: 'message', timestamp: ev.timestamp, webhookEventId: ev.webhookEventId,
      source: { type: 'user', userId: ev.source.userId }, message: { type: 'text', text } };
    const body = JSON.stringify({ v: 1, at: Date.now(), aud: origin, event });
    const signature = crypto.sign('sha256', Buffer.from(body), {
      key: keys.privateKey, dsaEncoding: 'ieee-p1363',
    }).toString('base64');
    let result;
    try {
      const res = await fetch(origin + '/api/v1/line-relay', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-order-signature': signature },
        body, redirect: 'error', signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      result = (await res.json()).text;
      if (result !== null && (typeof result !== 'string' || !result || result.length > 5000)) throw Error();
    } catch {
      console.warn('[orders] verification or connection unavailable');
      result = '暫時無法核對，請稍後再查或聯絡客服。若已匯款，請勿重複付款。';
    }
    if (result) await reply(ev.replyToken, result);
    return true;
  }
  return { run, active, publicKey: keys.publicKey.export({ format: 'jwk' }) };
}
module.exports = { makeRelay };
