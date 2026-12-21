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

test('rejects a non-fiscal payload', () => {
  assert.throws(() => parseFiscalQr('https://example.com'), /фіскальн/i);
});
