import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCheckXml } from './dpsXml';

test('parses product rows from fiscal XML', () => {
  const xml = `<?xml version="1.0" encoding="windows-1251"?>
<RQ>
  <DAT FN="3000" TN="Чек" DI="77">
    <C T="0" N="12">
      <P N="1" C="123" NM="Пиво Kronenbourg" CD="" SM="9980" QN="2000" PRC="7690" />
      <P N="2" C="124" NM="Сік томатний" CD="" SM="5390" QN="1000" PRC="5390" />
      <D N="3" SM="0" TX="ЗНИЖКА" />
    </C>
    <E N="4" SM="15370" />
  </DAT>
</RQ>`;

  const receipt = parseCheckXml(xml);
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.items[0].name, 'Пиво Kronenbourg');
  assert.equal(receipt.items[0].qty, 2);
  assert.equal(receipt.items[0].unitPriceKop, 7690);
  assert.equal(receipt.items[0].lineTotalKop, 9980);
  assert.equal(receipt.totalKop, 15370);
});

test('rejects XML with no products', () => {
  assert.throws(() => parseCheckXml('<RQ><DAT></DAT></RQ>'), /позиц/i);
});
