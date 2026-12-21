import assert from 'node:assert/strict';
import test from 'node:test';
import { fiscalCheckUrl, receiptFromDpsBody } from './dps';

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

test('reads check XML from a DPS lookup response', () => {
  const xml = '<RQ><DAT><C T="0"><P N="1" NM="Хліб" QN="1000" PRC="2500" SM="2500"/></C></DAT></RQ>';
  const receipt = receiptFromDpsBody(JSON.stringify({ checkXml: Buffer.from(xml, 'utf8').toString('base64') }));
  assert.equal(receipt.items[0]?.name, 'Хліб');
  assert.equal(receipt.items[0]?.lineTotalKop, 2500);
});

test('surfaces the DPS captcha rejection', () => {
  assert.throws(
    () => receiptFromDpsBody('{"error":"Помилка","error_description":"Перевірку CAPTCHA не пройдено."}'),
    /CAPTCHA/,
  );
});
