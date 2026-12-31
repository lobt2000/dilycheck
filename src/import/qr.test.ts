import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFiscalQr } from './qr';

test('parses a DPS check URL', () => {
  const qr = parseFiscalQr(
    'https://cabinet.tax.gov.ua/cashregs/check?mac=ABCD&date=20261219&time=1607&id=M5M89MtorFE&sm=1594.78&fn=3000123456',
  );
  assert.equal(qr.id, 'M5M89MtorFE');
  assert.equal(qr.fn, '3000123456');
  assert.equal(qr.sm, '1594.78');
  assert.equal(qr.date, '20261219');
  assert.equal(qr.time, '1607');
});

test('parses a bare query payload', () => {
  const qr = parseFiscalQr('id=45&date=20220904&time=1130&sm=780.00&fn=3000898168');
  assert.equal(qr.id, '45');
  assert.equal(qr.fn, '3000898168');
});

test('parses a DPS check URL with colon time', () => {
  const qr = parseFiscalQr(
    'https://cabinet.tax.gov.ua/cashregs/check?date=20250410&fn=4000108847&id=4172916719&sm=63.80&time=09:41:13',
  );
  assert.equal(qr.id, '4172916719');
  assert.equal(qr.fn, '4000108847');
  assert.equal(qr.sm, '63.80');
  assert.equal(qr.date, '20250410');
  assert.equal(qr.time, '094113');
});

test('parses a URL-encoded colon time from a PRRO QR link', () => {
  const qr = parseFiscalQr(
    'https://cabinet.tax.gov.ua/cashregs/check?id=TEST-ceUBei&date=20250610&time=09%3A52%3A58&fn=TEST005445&sm=100.00&mac=f2171e38df672fd330d5d0be15f907224eb84ff049468cef729cf07d52882099',
  );
  assert.equal(qr.time, '095258');
  assert.equal(qr.mac, 'f2171e38df672fd330d5d0be15f907224eb84ff049468cef729cf07d52882099');
});

test('parses HH:mm time used by some PRRO links', () => {
  const qr = parseFiscalQr(
    'https://cabinet.tax.gov.ua/cashregs/check?id=101234567890123&fn=4000000001&sm=20.00&date=20260528&time=12:34',
  );
  assert.equal(qr.time, '1234');
});

test('keeps MAC values that contain equals signs', () => {
  const qr = parseFiscalQr(
    'https://cabinet.tax.gov.ua/cashregs/check?id=45&date=20220904&time=1130&sm=780.00&fn=3000898168&mac=abc==',
  );
  assert.equal(qr.mac, 'abc==');
});

test('rejects a non-fiscal payload', () => {
  assert.throws(() => parseFiscalQr('https://example.com'), /фіскальн/i);
});

test('accepts separated dates, short hours, decimal comma and escaped ampersands', () => {
  for (const query of [
    'id=45&amp;fn=3000898168&amp;sm=780,00&amp;date=2022-09-04&amp;time=9:30',
    'id=45&fn=3000898168&sm=780.00&date=04.09.2022&time=09:30',
    'id=45&fn=3000898168&sm=780.00&date=20220904T0930',
    'id=45&fn=3000898168&sm=780.00&date=2022-09-04%2009:30',
  ]) {
    const qr = parseFiscalQr(`https://cabinet.tax.gov.ua/cashregs/check?${query}`);
    assert.deepEqual([qr.id, qr.sm, qr.date, qr.time], ['45', '780.00', '20220904', '0930'], query);
  }
});

test('explains what was read and what is missing', () => {
  assert.throws(() => parseFiscalQr('https://example.com/promo'), /не QR фіскального.*example\.com\/promo/);
  assert.throws(() => parseFiscalQr('id=45&fn=3000898168&sm=780.00&date=20220904'), /бракує даних: time/);
});
