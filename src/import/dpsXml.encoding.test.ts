import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeCheckXml, parseCheckXml } from './dpsXml';

function encodeWindows1251(text: string): Buffer {
  const decoder = new TextDecoder('windows-1251');
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code < 128) {
      bytes.push(code);
      continue;
    }
    let found = -1;
    for (let byte = 128; byte < 256; byte += 1) {
      if (decoder.decode(Uint8Array.of(byte)) === char) {
        found = byte;
        break;
      }
    }
    if (found < 0) throw new Error(`No windows-1251 byte for ${char}`);
    bytes.push(found);
  }
  return Buffer.from(bytes);
}

test('decodes windows-1251 fiscal XML from base64', () => {
  const xml =
    '<?xml version="1.0" encoding="windows-1251"?><RQ><DAT TN="M5M89MtorFE"><C T="0"><P N="1" NM="Пакет майка 29х50" QN="2000" PRC="990" SM="1980"/></C><E N="2" SM="1980"/></DAT></RQ>';
  const decoded = decodeCheckXml(encodeWindows1251(xml).toString('base64'));
  const receipt = parseCheckXml(decoded);
  assert.equal(receipt.items[0]?.name, 'Пакет майка 29х50');
  assert.equal(receipt.warning, null);
});

test('applies a fiscal discount row to the matching item', () => {
  const xml = `<RQ><DAT><C T="0">
    <P N="1" NM="Пиво" QN="2000" PRC="7690" SM="15380"/>
    <D N="2" NI="1" SM="5400"/>
  </C><E N="3" SM="9980"/></DAT></RQ>`;
  const receipt = parseCheckXml(xml);
  assert.equal(receipt.items[0]?.discountKop, 5400);
  assert.equal(receipt.items[0]?.lineTotalKop, 9980);
  assert.equal(receipt.warning, null);
});
