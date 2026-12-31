import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReceiptFile } from './file';

const CHECK = `<?xml version="1.0" encoding="UTF-8"?>
<CHECK><CHECKHEAD><ORDERDATE>22122026</ORDERDATE><ORDERTIME>105228</ORDERTIME><ORDERNUM>298240</ORDERNUM>
<CASHREGISTERNUM>4000000001</CASHREGISTERNUM><ORDERTAXNUM></ORDERTAXNUM></CHECKHEAD>
<CHECKTOTAL><SUM>50.77</SUM></CHECKTOTAL>
<CHECKPAY><ROW ROWNUM="1"><PAYSYS><ROW ROWNUM="1"><NAME>VISA</NAME><SUM>50.77</SUM></ROW></PAYSYS></ROW></CHECKPAY>
<CHECKBODY>
<ROW ROWNUM="1"><NAME>Морква ваг</NAME><AMOUNT>0.548</AMOUNT><PRICE>26.99</PRICE><COST>14.79</COST></ROW>
<ROW ROWNUM="2"><NAME>Соломка</NAME><AMOUNT>2.000</AMOUNT><PRICE>17.99</PRICE><COST>35.98</COST></ROW>
</CHECKBODY></CHECK>`;

const utf8 = (text: string) => new TextEncoder().encode(text);

test('imports a DPS XML file with its date and fiscal number', () => {
  const { receipt, source } = parseReceiptFile(utf8(`\uFEFF${CHECK}`), '8512640298 (1).xml');
  assert.equal(source, 'xml');
  assert.deepEqual(
    receipt.items.map((item) => [item.name, item.qty, item.lineTotalKop]),
    [
      ['Морква ваг', 0.548, 1479],
      ['Соломка', 2, 3598],
    ],
  );
  assert.equal(receipt.totalKop, 5077);
  assert.equal(receipt.warning, null);
  assert.equal(receipt.receiptId, '8512640298');
  assert.equal(receipt.boughtAt, '22.12.2026 10:52');
});

test('gives receipts from one register different ids when the file was renamed', () => {
  assert.equal(parseReceiptFile(utf8(CHECK), 'чек.xml').receipt.receiptId, '4000000001-298240');
});

test('decodes every windows-1251 byte like the standard decoder', () => {
  const name = Uint8Array.from({ length: 128 }, (_, i) => i + 128).filter((byte) => byte !== 0x98 && byte !== 0xa0);
  const head = '<?xml version="1.0" encoding="windows-1251"?><RQ><DAT FN="3000" DI="77"><C><P N="1" NM="';
  const tail = '" Q="1000" SM="100"/></C><TS>20261218114516</TS></DAT></RQ>';
  const { receipt } = parseReceiptFile(Uint8Array.from([...utf8(head), ...name, ...utf8(tail)]), 'a.xml');
  assert.equal(receipt.items[0]?.name, new TextDecoder('windows-1251').decode(name));
  assert.equal(receipt.receiptId, '3000-77');
  assert.equal(receipt.boughtAt, '18.12.2026 11:45');
});

test('still imports CSV, whatever the file is called', () => {
  const { receipt, source } = parseReceiptFile(utf8('name;qty;line_total\nСік;1;53,90\n'), 'data.txt');
  assert.equal(source, 'csv');
  assert.equal(receipt.items[0]?.name, 'Сік');
});

test('rejects XML that is not a receipt', () => {
  assert.throws(() => parseReceiptFile(utf8('<svg></svg>'), 'icon.xml'), /не XML фіскального/);
});
