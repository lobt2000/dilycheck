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

const discountedCheck = (cost: string, total: string) => `<CHECK>
  <CHECKTOTAL><SUM>${total}</SUM><DISCOUNTSUM>30.90</DISCOUNTSUM></CHECKTOTAL>
  <CHECKBODY>
    <ROW ROWNUM="1"><NAME>Osama набір</NAME><AMOUNT>6</AMOUNT><PRICE>1.00</PRICE><COST>6.00</COST></ROW>
    <ROW ROWNUM="2"><NAME>Сет FUSION</NAME><AMOUNT>1</AMOUNT><PRICE>618.00</PRICE><COST>${cost}</COST><DISCOUNTSUM>30.90</DISCOUNTSUM></ROW>
  </CHECKBODY>
</CHECK>`;

test('takes a CHECK row discount off once, whether COST is before or after it', () => {
  // 593.00 is a cash total rounded from 593.10.
  for (const [cost, total] of [
    ['618.00', '593.10'],
    ['618.00', '593.00'],
    ['587.10', '593.10'],
  ]) {
    const receipt = parseCheckXml(discountedCheck(cost, total));
    assert.equal(receipt.totalKop, 59310);
    assert.equal(receipt.items[1]?.discountKop, 3090);
    assert.equal(receipt.items[1]?.lineTotalKop, 58710);
  }
});

test('reads a whole quantity as units, not thousandths', () => {
  const check = parseCheckXml(discountedCheck('618.00', '593.10'));
  assert.deepEqual(
    check.items.map((item) => item.qty),
    [6, 1],
  );
  const rq = parseCheckXml('<RQ><DAT><C><P N="1" NM="Маргарита" Q="1" PRC="17400" SM="17400"/></C></DAT></RQ>');
  assert.equal(rq.items[0]?.qty, 1);
});

const paidLines = (xml: string) => {
  const receipt = parseCheckXml(xml);
  assert.equal(receipt.warning, null);
  assert.equal(
    receipt.items.every((item) => Math.round(item.qty * item.unitPriceKop) - item.discountKop === item.lineTotalKop),
    true,
  );
  return receipt.items.map((item) => item.lineTotalKop);
};

test('settles a CHECK that mixes sums before and after the discount, or has no total', () => {
  const rows = `<CHECKBODY>
    <ROW><NAME>A</NAME><AMOUNT>1.000</AMOUNT><PRICE>100.00</PRICE><COST>100.00</COST><DISCOUNTSUM>10.00</DISCOUNTSUM></ROW>
    <ROW><NAME>B</NAME><AMOUNT>1.000</AMOUNT><PRICE>200.00</PRICE><COST>150.00</COST><DISCOUNTSUM>50.00</DISCOUNTSUM></ROW>
  </CHECKBODY>`;
  assert.deepEqual(paidLines(`<CHECK><CHECKTOTAL><SUM>240.00</SUM></CHECKTOTAL>${rows}</CHECK>`), [9000, 15000]);
  assert.deepEqual(paidLines(`<CHECK>${rows}</CHECK>`), [9000, 15000]);
});

test('spreads a discount on the whole receipt over its rows', () => {
  assert.deepEqual(
    paidLines(`<CHECK><CHECKTOTAL><SUM>270.00</SUM><DISCOUNTSUM>30.00</DISCOUNTSUM></CHECKTOTAL><CHECKBODY>
      <ROW><NAME>A</NAME><AMOUNT>1.000</AMOUNT><PRICE>100.00</PRICE><COST>100.00</COST></ROW>
      <ROW><NAME>B</NAME><AMOUNT>1.000</AMOUNT><PRICE>200.00</PRICE><COST>200.00</COST></ROW>
    </CHECKBODY></CHECK>`),
    [9000, 18000],
  );
  assert.deepEqual(
    paidLines(`<RQ><DAT><C><P N="1" NM="A" Q="1000" PRC="10000" SM="10000"/><P N="2" NM="B" Q="1000" PRC="20000" SM="20000"/>
      <D N="3" SM="3000"/><E N="4" SM="27000"/></C></DAT></RQ>`),
    [9000, 18000],
  );
});

test('links an RQ discount through nested NI tags', () => {
  assert.deepEqual(
    paidLines(`<RQ><DAT><C><P N="1" NM="Сік >1л" Q="1000" PRC="10000" SM="10000"></P><D N="2" SM="1000"><NI NI="1"/></D>
      <P N="3" NM="B" Q="1000" PRC="20000" SM="20000"></P><E N="4" SM="29000"/></C></DAT></RQ>`),
    [9000, 20000],
  );
});

test('reads CHECK money without kopiykas as hryvnias', () => {
  assert.deepEqual(
    paidLines(
      '<CHECK><CHECKTOTAL><SUM>174</SUM></CHECKTOTAL><CHECKBODY><ROW><NAME>A</NAME><AMOUNT>1</AMOUNT><PRICE>174</PRICE><COST>174</COST></ROW></CHECKBODY></CHECK>',
    ),
    [17400],
  );
});
