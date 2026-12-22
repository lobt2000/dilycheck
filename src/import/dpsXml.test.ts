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

test('parses a gas-station fuel sale from a PP row', () => {
  const xml = `<?xml version="1.0" encoding="windows-1251"?>
<RQ V="1">
  <DAT FN="3001138028" TN="ПН 201223903188" ZN="LV0002887" DI="238" V="1">
    <C T="0">
      <PP C="9009" N="1" NM="Бенз.авто А-95-Євро5-Е10" PRC="8090" PRK="1" Q="30000" SM="242700" TX="1" CZD="2710124501"></PP>
      <M N="2" T="2" NM="Visa Credit" SM="242700"></M>
      <E N="3" SM="242700"></E>
    </C>
    <TS>20261218114516</TS>
  </DAT>
</RQ>`;

  const receipt = parseCheckXml(xml);
  assert.equal(receipt.items.length, 1);
  assert.equal(receipt.items[0]?.name, 'Бенз.авто А-95-Євро5-Е10');
  assert.equal(receipt.items[0]?.qty, 30);
  assert.equal(receipt.items[0]?.unitPriceKop, 8090);
  assert.equal(receipt.items[0]?.lineTotalKop, 242700);
  assert.equal(receipt.totalKop, 242700);
  assert.equal(receipt.warning, null);
});

test('keeps fuel and shop rows in receipt order', () => {
  const xml = `<RQ V="1">
  <DAT DI="53" FN="0000000001">
    <C T="0">
      <PP C="1" N="1" NM="ПАЛЬНЕ 1" PRC="10000" PRK="1" Q="1000" SM="10000" TX="1"></PP>
      <P C="2" N="2" NM="Товар 2" PRC="20000" Q="2000" SM="40000" TX="2"></P>
    </C>
    <E N="3" SM="50000"></E>
  </DAT>
</RQ>`;

  const receipt = parseCheckXml(xml);
  assert.deepEqual(
    receipt.items.map((item) => item.name),
    ['ПАЛЬНЕ 1', 'Товар 2'],
  );
  assert.equal(receipt.items[0]?.qty, 1);
  assert.equal(receipt.items[1]?.qty, 2);
  assert.equal(receipt.totalKop, 50000);
});

test('parses product rows from the current DPS CHECK xml', () => {
  const xml = `<?xml version="1.0" encoding="windows-1251"?>
<CHECK>
  <CHECKHEAD>
    <ORDERNUM>298240</ORDERNUM>
    <CASHREGISTERNUM>4000931831</CASHREGISTERNUM>
  </CHECKHEAD>
  <CHECKTOTAL><SUM>15.99</SUM></CHECKTOTAL>
  <CHECKBODY>
    <ROW ROWNUM="1">
      <NAME>Біопакет Майка 220*450 15мкн 1шт</NAME>
      <AMOUNT>1.000</AMOUNT>
      <PRICE>1.20</PRICE>
      <COST>1.20</COST>
    </ROW>
    <ROW ROWNUM="2">
      <NAME>Морква ваг</NAME>
      <AMOUNT>0.548</AMOUNT>
      <PRICE>26.99</PRICE>
      <COST>14.79</COST>
    </ROW>
  </CHECKBODY>
</CHECK>`;
  const receipt = parseCheckXml(xml);
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.items[0]?.name, 'Біопакет Майка 220*450 15мкн 1шт');
  assert.equal(receipt.items[0]?.qty, 1);
  assert.equal(receipt.items[0]?.unitPriceKop, 120);
  assert.equal(receipt.items[0]?.lineTotalKop, 120);
  assert.equal(receipt.items[1]?.name, 'Морква ваг');
  assert.equal(receipt.items[1]?.qty, 0.548);
  assert.equal(receipt.items[1]?.unitPriceKop, 2699);
  assert.equal(receipt.items[1]?.lineTotalKop, 1479);
  assert.equal(receipt.totalKop, 1599);
});
