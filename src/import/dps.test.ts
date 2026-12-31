import assert from 'node:assert/strict';
import test from 'node:test';
import { fiscalCheckUrl, receiptFromDpsBody, receiptFromQr } from './dps';

test('builds the official DPS check page URL', () => {
  const url = fiscalCheckUrl(
    'https://cabinet.tax.gov.ua/cashregs/check?mac=ABCD&date=20261219&time=160737&id=M5M89MtorFE&sm=1594.78&fn=3000123456',
  );
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'https://cabinet.tax.gov.ua/cashregs/check');
  assert.equal(parsed.searchParams.get('id'), 'M5M89MtorFE');
  assert.equal(parsed.searchParams.get('fn'), '3000123456');
  assert.equal(parsed.searchParams.get('sm'), '1594.78');
  assert.equal(parsed.searchParams.get('date'), '20261219');
  assert.equal(parsed.searchParams.get('time'), '1607');
  assert.equal(parsed.searchParams.get('mac'), 'ABCD');
});

test('builds a DPS check URL from a colon-separated receipt time', () => {
  const url = fiscalCheckUrl(
    'https://cabinet.tax.gov.ua/cashregs/check?date=20250410&fn=4000108847&id=4172916719&sm=63.80&time=09:41:13',
  );
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('id'), '4172916719');
  assert.equal(parsed.searchParams.get('fn'), '4000108847');
  assert.equal(parsed.searchParams.get('sm'), '63.80');
  assert.equal(parsed.searchParams.get('date'), '20250410');
  assert.equal(parsed.searchParams.get('time'), '0941');
});

test('stamps receipt id and time from a colon-separated QR', () => {
  const receipt = receiptFromQr(
    'https://cabinet.tax.gov.ua/cashregs/check?date=20250410&fn=4000108847&id=4172916719&sm=63.80&time=09:41:13',
    { receiptId: null, boughtAt: null, totalKop: 6380, items: [], warning: null },
  );
  assert.equal(receipt.receiptId, '4172916719');
  assert.equal(receipt.boughtAt, '10.04.2025 09:41');
});

test('reads check XML from a DPS lookup response', () => {
  const xml = '<RQ><DAT><C T="0"><P N="1" NM="Хліб" QN="1000" PRC="2500" SM="2500"/></C></DAT></RQ>';
  const receipt = receiptFromDpsBody(JSON.stringify({ checkXml: Buffer.from(xml, 'utf8').toString('base64') }));
  assert.equal(receipt.items[0]?.name, 'Хліб');
  assert.equal(receipt.items[0]?.lineTotalKop, 2500);
});

test('reads product rows from the current DPS CHECK xml payload', () => {
  const xml = `<CHECK>
  <CHECKTOTAL><SUM>15.99</SUM></CHECKTOTAL>
  <CHECKBODY>
    <ROW ROWNUM="1"><NAME>Хліб</NAME><AMOUNT>1.000</AMOUNT><PRICE>15.99</PRICE><COST>15.99</COST></ROW>
  </CHECKBODY>
</CHECK>`;
  const receipt = receiptFromDpsBody(JSON.stringify({ check: 'dGV4dA==', checkXml: Buffer.from(xml, 'utf8').toString('base64') }));
  assert.equal(receipt.items[0]?.name, 'Хліб');
  assert.equal(receipt.items[0]?.lineTotalKop, 1599);
  assert.equal(receipt.totalKop, 1599);
});

test('surfaces the DPS captcha rejection', () => {
  assert.throws(
    () => receiptFromDpsBody('{"error":"Помилка","error_description":"Перевірку CAPTCHA не пройдено."}'),
    /CAPTCHA/,
  );
});

test('opens a scanned PRRO link with a dashed date and colon time', () => {
  assert.equal(
    fiscalCheckUrl(
      'https://cabinet.tax.gov.ua/cashregs/check?id=1234567890&type=3&fn=4000000001&date=2026-12-31&time=09:15:11&sm=1357.2',
    ),
    'https://cabinet.tax.gov.ua/cashregs/check?id=1234567890&date=20261231&time=0915&fn=4000000001&sm=1357.2',
  );
});
