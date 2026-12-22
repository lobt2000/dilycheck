import type { ImportedItem, ReceiptImport } from './types';

const attrPatterns = new Map<string, RegExp>();
const tagPatterns = new Map<string, RegExp>();

function attr(tag: string, name: string): string | null {
  let pattern = attrPatterns.get(name);
  if (!pattern) {
    pattern = new RegExp(`\\b${name}="([^"]*)"`, 'i');
    attrPatterns.set(name, pattern);
  }
  const match = tag.match(pattern);
  return match ? match[1] : null;
}

function tagText(xml: string, tag: string): string | null {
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
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function parseQtyAttr(raw: string | null): number {
  if (!raw) return 1;
  const normalized = raw.replace(',', '.');
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return 1;
  if (normalized.includes('.')) return value;
  return value / 1000;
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

function decodeXmlBytes(bytes: Uint8Array): string {
  if (/encoding\s*=\s*["'](?:windows-1251|cp1251)["']/i.test(xmlHeader(bytes))) {
    return new TextDecoder('windows-1251').decode(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1251').decode(bytes);
  }
}

export function decodeCheckXml(payload: string): string {
  const trimmed = payload.trim();
  if (trimmed.startsWith('<')) return trimmed;
  try {
    const decoded = decodeXmlBytes(decodeBase64Bytes(trimmed));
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

function parseCheckDocument(xml: string): ReceiptImport {
  const body = xml.match(/<CHECKBODY\b[^>]*>([\s\S]*?)<\/CHECKBODY>/i)?.[1] ?? xml;
  const items: ImportedItem[] = [];
  for (const row of body.match(/<ROW\b[^>]*>[\s\S]*?<\/ROW>/gi) ?? []) {
    const name = tagText(row, 'NAME') ?? '';
    const qty = parseQtyAttr(tagText(row, 'AMOUNT'));
    const item = importedItem(name, qty, parseKopAttr(tagText(row, 'PRICE')), parseKopAttr(tagText(row, 'COST')), 0);
    if (!item) continue;
    item.discountKop = Math.max(0, Math.round(item.qty * item.unitPriceKop) - item.lineTotalKop);
    items.push(item);
  }
  const totalBlock = xml.match(/<CHECKTOTAL\b[^>]*>[\s\S]*?<\/CHECKTOTAL>/i)?.[0] ?? '';
  return finishReceipt(items, parseKopAttr(tagText(totalBlock, 'SUM')), tagText(xml, 'CASHREGISTERNUM'));
}

export function parseCheckXml(xml: string): ReceiptImport {
  if (/<CHECKBODY\b/i.test(xml) || /<CHECK[\s>]/i.test(xml)) {
    return parseCheckDocument(xml);
  }
  const tags = xml.match(/<(?:PP|P)\b[^>]*\/?>/gi) ?? [];
  const discounts = new Map<string, number>();
  for (const tag of xml.match(/<D\b[^>]*\/?>/gi) ?? []) {
    const target = attr(tag, 'NI');
    const amount = parseKopAttr(attr(tag, 'SM'));
    if (!target || amount == null || amount <= 0) continue;
    discounts.set(target, (discounts.get(target) ?? 0) + amount);
  }

  const items: ImportedItem[] = [];

  for (const tag of tags) {
    const name = decodeXml(attr(tag, 'NM') ?? attr(tag, 'NAME') ?? '').trim();
    const qty = parseQtyAttr(attr(tag, 'QN') ?? attr(tag, 'QTY') ?? attr(tag, 'Q'));
    const item = importedItem(
      name,
      qty,
      parseKopAttr(attr(tag, 'PRC') ?? attr(tag, 'PRICE')),
      parseKopAttr(attr(tag, 'SM') ?? attr(tag, 'COST')),
      discounts.get(attr(tag, 'N') ?? '') ?? 0,
    );
    if (item) items.push(item);
  }

  const totalTag = xml.match(/<E\b[^>]*\/?>/i)?.[0] ?? '';
  const declaredTotal = parseKopAttr(attr(totalTag, 'SM'));
  const rawSum = items.reduce((sum, item) => sum + item.lineTotalKop, 0);
  const discountedSum = items.reduce((sum, item) => sum + Math.max(0, item.lineTotalKop - item.discountKop), 0);
  const applyTaggedDiscounts =
    discounts.size > 0 &&
    declaredTotal != null &&
    Math.abs(rawSum - declaredTotal) > 1 &&
    Math.abs(discountedSum - declaredTotal) <= 1;
  if (applyTaggedDiscounts) {
    for (const item of items) {
      item.lineTotalKop = Math.max(0, item.lineTotalKop - item.discountKop);
    }
  } else {
    for (const item of items) {
      const priceGross = Math.round(item.qty * item.unitPriceKop);
      item.discountKop = Math.max(0, priceGross - item.lineTotalKop);
    }
  }
  const receiptId = attr(xml.match(/<DAT\b[^>]*>/i)?.[0] ?? '', 'TN') ?? attr(xml.match(/<C\b[^>]*>/i)?.[0] ?? '', 'N');
  return finishReceipt(items, declaredTotal, receiptId);
}
