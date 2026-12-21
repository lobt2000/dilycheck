import type { ImportedItem, ReceiptImport } from './types';

const attrPatterns = new Map<string, RegExp>();

function attr(tag: string, name: string): string | null {
  let pattern = attrPatterns.get(name);
  if (!pattern) {
    pattern = new RegExp(`\\b${name}="([^"]*)"`, 'i');
    attrPatterns.set(name, pattern);
  }
  const match = tag.match(pattern);
  return match ? match[1] : null;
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
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = base64Index(clean[i]);
    const b = base64Index(clean[i + 1]);
    const c = base64Index(clean[i + 2]);
    const d = base64Index(clean[i + 3]);
    const triple = (a << 18) | (b << 12) | ((c & 63) << 6) | (d & 63);
    bytes.push((triple >> 16) & 255);
    if (clean[i + 2] !== '=') bytes.push((triple >> 8) & 255);
    if (clean[i + 3] !== '=') bytes.push(triple & 255);
  }
  return Uint8Array.from(bytes);
}

function decodeXmlBytes(bytes: Uint8Array): string {
  const latin1 = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  if (/encoding\s*=\s*["'](?:windows-1251|cp1251)["']/i.test(latin1)) {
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

export function parseCheckXml(xml: string): ReceiptImport {
  const tags = xml.match(/<P\b[^>]*\/?>/gi) ?? [];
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
    if (!name) continue;
    const qty = parseQtyAttr(attr(tag, 'QN') ?? attr(tag, 'QTY') ?? attr(tag, 'Q'));
    const unitPriceKop = parseKopAttr(attr(tag, 'PRC') ?? attr(tag, 'PRICE'));
    const lineTotalKop = parseKopAttr(attr(tag, 'SM') ?? attr(tag, 'COST'));
    if (lineTotalKop == null && unitPriceKop == null) continue;
    const resolvedUnit = unitPriceKop ?? Math.round((lineTotalKop ?? 0) / qty);
    const gross = lineTotalKop ?? Math.round(qty * resolvedUnit);
    const taggedDiscount = discounts.get(attr(tag, 'N') ?? '') ?? 0;
    items.push({
      name,
      qty,
      unitPriceKop: resolvedUnit,
      discountKop: taggedDiscount,
      lineTotalKop: gross,
    });
  }

  if (items.length === 0) {
    throw new Error('У чеку немає товарних позицій');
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
  const itemSum = items.reduce((sum, item) => sum + item.lineTotalKop, 0);
  const receiptId = attr(xml.match(/<DAT\b[^>]*>/i)?.[0] ?? '', 'TN') ?? attr(xml.match(/<C\b[^>]*>/i)?.[0] ?? '', 'N');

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
