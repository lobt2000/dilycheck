import { allocate } from '../split/calculate';
import type { ImportedItem, ReceiptImport } from './types';

const attrPatterns = new Map<string, RegExp>();
const tagPatterns = new Map<string, RegExp>();

export function attr(tag: string, name: string): string | null {
  let pattern = attrPatterns.get(name);
  if (!pattern) {
    pattern = new RegExp(`\\b${name}="([^"]*)"`, 'i');
    attrPatterns.set(name, pattern);
  }
  const match = tag.match(pattern);
  return match ? match[1] : null;
}

export function tagText(xml: string, tag: string): string | null {
  let pattern = tagPatterns.get(tag);
  if (!pattern) {
    pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
    tagPatterns.set(tag, pattern);
  }
  const match = xml.match(pattern);
  return match ? decodeXml(match[1]).trim() : null;
}

function importedItem(
  name: string,
  qty: number,
  unitPriceKop: number | null,
  lineTotalKop: number | null,
  discountKop: number,
): ImportedItem | null {
  if (!name || (lineTotalKop == null && unitPriceKop == null)) return null;
  const resolvedUnit = unitPriceKop ?? Math.round((lineTotalKop ?? 0) / qty);
  const gross = lineTotalKop ?? Math.round(qty * resolvedUnit);
  return {
    name,
    qty,
    unitPriceKop: resolvedUnit,
    discountKop,
    lineTotalKop: gross,
  };
}

function decodeXml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function parseDecimalQty(raw: string | null): number {
  const value = Number((raw ?? '').replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * RQ writes a whole quantity in thousandths, but some registers write plain units. The two readings
 * differ 1000 times, so price and sum tell them apart even when the sum is already discounted.
 */
function parseRqQty(raw: string | null, priceKop: number | null, sumKop: number | null): number {
  const value = parseDecimalQty(raw);
  if (!raw || /[.,]/.test(raw)) return value;
  if (priceKop && sumKop && value * priceKop < sumKop * 30) return value;
  return value / 1000;
}

/** CHECK writes money in hryvnias, with or without kopiykas. */
function parseHryvnias(raw: string | null): number | null {
  if (!raw) return null;
  const value = Number(raw.replace(',', '.'));
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

function parseKopAttr(raw: string | null): number | null {
  if (!raw) return null;
  const normalized = raw.replace(',', '.').trim();
  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;
  if (normalized.includes('.')) return Math.round(value * 100);
  return Math.round(value);
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_INDEX = new Int16Array(128);
BASE64_INDEX.fill(-1);
for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
  BASE64_INDEX[BASE64_ALPHABET.charCodeAt(i)] = i;
}

function base64Index(char: string | undefined): number {
  if (!char || char === '=') return -1;
  const code = char.charCodeAt(0);
  return code < 128 ? BASE64_INDEX[code] : -1;
}

function decodeBase64Bytes(value: string): Uint8Array {
  const clean = value.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes = new Uint8Array(Math.ceil(clean.length / 4) * 3);
  let offset = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = base64Index(clean[i]);
    const b = base64Index(clean[i + 1]);
    const c = base64Index(clean[i + 2]);
    const d = base64Index(clean[i + 3]);
    const triple = (a << 18) | (b << 12) | ((c & 63) << 6) | (d & 63);
    bytes[offset] = (triple >> 16) & 255;
    offset += 1;
    if (clean[i + 2] !== '=') {
      bytes[offset] = (triple >> 8) & 255;
      offset += 1;
    }
    if (clean[i + 3] !== '=') {
      bytes[offset] = triple & 255;
      offset += 1;
    }
  }
  return bytes.subarray(0, offset);
}

function xmlHeader(bytes: Uint8Array): string {
  const limit = Math.min(bytes.length, 160);
  let header = '';
  for (let i = 0; i < limit; i += 1) header += String.fromCharCode(bytes[i]);
  return header;
}

// Bytes 0x80-0xBF; 0xC0-0xFF map straight to А-я. TextDecoder on the phone may lack windows-1251.
const CP1251_HIGH =
  '\u0402\u0403\u201a\u0453\u201e\u2026\u2020\u2021\u20ac\u2030\u0409\u2039\u040a\u040c\u040b\u040f\u0452\u2018\u2019\u201c\u201d\u2022\u2013\u2014\ufffd\u2122\u0459\u203a\u045a\u045c\u045b\u045f' +
  '\u00a0\u040e\u045e\u0408\u00a4\u0490\u00a6\u00a7\u0401\u00a9\u0404\u00ab\u00ac\u00ad\u00ae\u0407\u00b0\u00b1\u0406\u0456\u0491\u00b5\u00b6\u00b7\u0451\u2116\u0454\u00bb\u0458\u0405\u0455\u0457';

function decodeWindows1251(bytes: Uint8Array): string {
  const chars: string[] = [];
  for (const byte of bytes) {
    if (byte < 0x80) chars.push(String.fromCharCode(byte));
    else if (byte < 0xc0) chars.push(CP1251_HIGH[byte - 0x80]);
    else chars.push(String.fromCharCode(0x0410 + byte - 0xc0));
  }
  return chars.join('');
}

/** Decodes UTF-8 or windows-1251 text, trusting an XML header when there is one. */
export function decodeTextBytes(bytes: Uint8Array): string {
  if (/encoding\s*=\s*["'](?:windows-1251|cp1251)["']/i.test(xmlHeader(bytes))) {
    return decodeWindows1251(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return decodeWindows1251(bytes);
  }
}

export function decodeCheckXml(payload: string): string {
  const trimmed = payload.trim();
  if (trimmed.startsWith('<')) return trimmed;
  try {
    const decoded = decodeTextBytes(decodeBase64Bytes(trimmed));
    if (decoded.includes('<')) return decoded;
  } catch {
    // Keep going and fail below.
  }
  throw new Error('ДПС не повернула XML чека');
}

function finishReceipt(items: ImportedItem[], declaredTotal: number | null, receiptId: string | null): ReceiptImport {
  if (items.length === 0) {
    throw new Error('У чеку немає товарних позицій');
  }
  const itemSum = items.reduce((sum, item) => sum + item.lineTotalKop, 0);
  return {
    receiptId,
    boughtAt: null,
    totalKop: itemSum,
    items,
    warning:
      declaredTotal != null && Math.abs(declaredTotal - itemSum) > 1
        ? 'Сума позицій відрізняється від підсумку чека'
        : null,
  };
}

const CASH_ROUNDING_KOP = 50;

/**
 * Sets what was really paid for each row. A row sum may be printed before or after its discount, so
 * try each reading against the receipt total: first the one that price × quantity suggests, then all
 * rows before the discount, then all after it. A discount on the whole receipt is spread over the rows.
 */
function settleDiscounts(items: ImportedItem[], declaredTotal: number | null, receiptDiscountKop: number) {
  const sumOf = (lines: number[]) => lines.reduce((sum, line) => sum + line, 0);
  const gross = (item: ImportedItem) => Math.round(item.qty * item.unitPriceKop);
  const printed = items.map((item) => item.lineTotalKop);
  const reduced = items.map((item) => Math.max(0, item.lineTotalKop - item.discountKop));
  const byPrice = items.map((item, index) => {
    const offBefore = Math.abs(item.lineTotalKop - gross(item));
    const offAfter = Math.abs(item.lineTotalKop - (gross(item) - item.discountKop));
    return offBefore <= offAfter ? reduced[index] : printed[index];
  });

  const readings = [byPrice, reduced, printed];
  const off = (lines: number[]) => (declaredTotal == null ? 0 : Math.abs(sumOf(lines) - declaredTotal));
  const lines =
    readings.find((reading) => off(reading) <= 1) ??
    readings.find((reading) => off(reading) <= CASH_ROUNDING_KOP) ??
    readings.reduce((best, reading) => (off(reading) < off(best) ? reading : best));

  items.forEach((item, index) => {
    const taken = printed[index] - lines[index];
    item.discountKop = taken > 0 ? taken : Math.max(0, gross(item) - lines[index]);
    item.lineTotalKop = lines[index];
  });

  if (declaredTotal == null || receiptDiscountKop <= 0) return;
  const gap = sumOf(lines) - declaredTotal;
  // The stated discount may already include the row discounts.
  const rowDiscounts = items.reduce((sum, item) => sum + item.discountKop, 0);
  const unapplied = [receiptDiscountKop, receiptDiscountKop - rowDiscounts].filter((kop) => kop > 0);
  const spread =
    unapplied.find((kop) => Math.abs(gap - kop) <= 1) ??
    unapplied.find((kop) => Math.abs(gap - kop) <= CASH_ROUNDING_KOP && Math.abs(gap - kop) < Math.abs(gap));
  if (!spread || spread > sumOf(lines)) return;
  allocate(spread, lines).forEach((part, index) => {
    items[index].discountKop += part;
    items[index].lineTotalKop -= part;
  });
}

function parseCheckDocument(xml: string): ReceiptImport {
  const body = xml.match(/<CHECKBODY\b[^>]*>([\s\S]*?)<\/CHECKBODY>/i)?.[1] ?? xml;
  const items: ImportedItem[] = [];
  for (const row of body.match(/<ROW\b[^>]*>[\s\S]*?<\/ROW>/gi) ?? []) {
    const name = tagText(row, 'NAME') ?? '';
    const item = importedItem(
      name,
      parseDecimalQty(tagText(row, 'AMOUNT')),
      parseHryvnias(tagText(row, 'PRICE')),
      parseHryvnias(tagText(row, 'COST')),
      Math.max(0, parseHryvnias(tagText(row, 'DISCOUNTSUM')) ?? 0),
    );
    if (item) items.push(item);
  }
  const totalBlock = xml.match(/<CHECKTOTAL\b[^>]*>[\s\S]*?<\/CHECKTOTAL>/i)?.[0] ?? '';
  const declaredTotal = parseHryvnias(tagText(totalBlock, 'SUM'));
  settleDiscounts(items, declaredTotal, parseHryvnias(tagText(totalBlock, 'DISCOUNTSUM')) ?? 0);
  return finishReceipt(items, declaredTotal, tagText(xml, 'CASHREGISTERNUM'));
}

export function parseCheckXml(xml: string): ReceiptImport {
  if (/<CHECKBODY\b/i.test(xml) || /<CHECK[\s>]/i.test(xml)) {
    return parseCheckDocument(xml);
  }
  // A quoted name may contain ">".
  const tags = xml.match(/<(?:PP|P)\b(?:"[^"]*"|[^">])*>/gi) ?? [];
  const items: ImportedItem[] = [];
  const byNumber = new Map<string, ImportedItem>();

  for (const tag of tags) {
    const name = decodeXml(attr(tag, 'NM') ?? attr(tag, 'NAME') ?? '').trim();
    const price = parseKopAttr(attr(tag, 'PRC') ?? attr(tag, 'PRICE'));
    const sum = parseKopAttr(attr(tag, 'SM') ?? attr(tag, 'COST'));
    const item = importedItem(
      name,
      parseRqQty(attr(tag, 'QN') ?? attr(tag, 'QTY') ?? attr(tag, 'Q'), price, sum),
      price,
      sum,
      0,
    );
    if (!item) continue;
    items.push(item);
    const number = attr(tag, 'N');
    if (number) byNumber.set(number, item);
  }

  // A discount names its rows in NI, as an attribute or in nested tags. Without NI it is for the whole receipt.
  let receiptDiscountKop = 0;
  for (const block of xml.match(/<D\b[^>]*?(?:\/>|>[\s\S]*?<\/D>)/gi) ?? []) {
    const amount = parseKopAttr(attr(block, 'SM'));
    if (amount == null || amount <= 0) continue;
    const targets = [...block.matchAll(/\bNI="([^"]*)"/gi)].flatMap((match) => byNumber.get(match[1]) ?? []);
    const weights = targets.map((item) => item.lineTotalKop);
    if (!weights.some((weight) => weight > 0)) {
      receiptDiscountKop += amount;
      continue;
    }
    allocate(amount, weights).forEach((part, index) => {
      targets[index].discountKop += part;
    });
  }

  const totalTag = xml.match(/<E\b[^>]*\/?>/i)?.[0] ?? '';
  const declaredTotal = parseKopAttr(attr(totalTag, 'SM'));
  settleDiscounts(items, declaredTotal, receiptDiscountKop);
  const receiptId = attr(xml.match(/<DAT\b[^>]*>/i)?.[0] ?? '', 'TN') ?? attr(xml.match(/<C\b[^>]*>/i)?.[0] ?? '', 'N');
  return finishReceipt(items, declaredTotal, receiptId);
}
