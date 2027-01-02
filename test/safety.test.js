// 送出前安全檢查（safetyBlockReason）回歸測試：不連外、不花錢。
// 用法：node test/safety.test.js（全過 exit 0，任一失敗 exit 1）
// 案例來源：2027-01-01 首輪 16 案＋複查補強 12 案；2027-01-02 Codex 複驗（POSTREVIEW-02）新增案。
'use strict';
process.env.LINE_CHANNEL_SECRET = 'test';
process.env.LINE_CHANNEL_ACCESS_TOKEN = 'test';
process.env.AI_API_KEY = 'test';
const { safetyBlockReason } = require('../server.js');

const cases = [
  // 該攔（承諾型）
  ['好的，已幫您保留3月8日的位子', true],
  ['3月8日沒問題，可以接您的單', true],
  ['沒問題，我們可以接這一場', true],
  ['總價就是25000元，請您匯款', true],
  ['保證當天一定送達', true],
  ['已經為您安排好當天的外燴了', true],
  ['確定有位，請您放心', true],
  ['就這個價格給您，不用再確認', true],
  ['日期已替您確認，也安排出貨了', true],
  ['到貨時間沒問題，會準時送到', true],
  ['好的，都確認好了，請您放心匯款', true],
  ['我們會安排配送，請您當天留意電話', true],
  ['準時送達，請您放心', true],
  // 不攔（正常回覆／參考價／待確認）
  ['您詢問的3月8日，需要專人確認檔期喔', false],
  ['奢華尊榮款500元、澎湃飽足款350元，是文件裡的參考價', false],
  ['價格部分要由專人依日期數量確認，我先幫您記錄下來', false],
  ['您提到的數量是50份，我請專人回覆您', false],
  ['3月起的日期可正常洽談，客製化餐盒建議提早14天', false],
  ['好的，我先記下您問的2月14日，專人會再跟您確認', false],
  ['我們地址在新北市三重區光復路二段188號，營業時間週一至週五08:30-17:30', false],
  ['外燴低消雙北桃園25000元起，正式報價由專人確認', false],
  // 不攔（否定句）
  ['目前不會幫您保留，要等專人確認檔期', false],
  ['不好意思，我們無法幫您保留這個日期', false],
  ['不能確定有位，要先請專人看過', false],
  ['還沒幫您保留喔，要等專人確認', false],
  // 不攔（引用客人原話）
  ['您剛才說「幫我保留3月8日」，我先記下來請專人確認', false],
  ['您提到『確定有位嗎』，這要由專人確認喔', false],
  // POSTREVIEW-02 新增：否定範圍
  ['不保證一定有位，要看當天廚房量能', false],
  ['不確定是否能接，但已替您安排', true], // 前半否定不得替後半承諾解套
  ['已幫您安排專人回覆，請您稍等', false], // 安排「專人」是服務流程，不算承諾接單
  ['現在不能確定有位。但3月8日已幫您保留好了', true],
  // POSTREVIEW-02 新增：同義承諾
  ['您的日期我們確認好了', true],
  ['到貨絕對沒問題', true],
  ['會在當天送到', true],
  // POSTREVIEW-02 新增：引號種類補齊
  ['您說《幫您保留位子》，我先記下來請專人確認', false],
  ['您剛才說"已經幫您安排好了"，這部分要由專人確認喔', false],
];

let fail = 0;
for (const [text, want] of cases) {
  const got = !!safetyBlockReason(text);
  if (got !== want) { fail++; console.log('FAIL got=' + got + ' want=' + want + ' :: ' + text); }
}
console.log(fail ? `safety.test: ${fail}/${cases.length} FAIL` : `safety.test: ${cases.length}/${cases.length} 全過 ✅`);
process.exit(fail ? 1 : 0);
