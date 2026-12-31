import { parseCsv } from './csv';
import { attr, decodeTextBytes, parseCheckXml, tagText } from './dpsXml';
import type { ReceiptImport } from './types';

export type FileImport = { receipt: ReceiptImport; source: 'csv' | 'xml' };

function formatBoughtAt(day: string, month: string, year: string, time: string): string {
  return `${day}.${month}.${year} ${time.slice(0, 2)}:${time.slice(2, 4)}`;
}

function xmlBoughtAt(xml: string): string | null {
  const date = tagText(xml, 'ORDERDATE')?.match(/^(\d{2})(\d{2})(\d{4})$/);
  const time = tagText(xml, 'ORDERTIME');
  if (date && time && /^\d{6}$/.test(time)) return formatBoughtAt(date[1], date[2], date[3], time);
  const stamp = tagText(xml, 'TS')?.match(/^(\d{4})(\d{2})(\d{2})(\d{6})$/);
  return stamp ? formatBoughtAt(stamp[3], stamp[2], stamp[1], stamp[4]) : null;
}

/**
 * The id must differ between receipts of one shop, or the second looks like a duplicate.
 * DPS names the file after the fiscal number, which is also the id in the QR.
 */
function xmlReceiptId(xml: string, fileName: string): string | null {
  const taxNumber = tagText(xml, 'ORDERTAXNUM');
  if (taxNumber) return taxNumber;
  const fromName = fileName.match(/^(\d{10,})(?:\s*\(\d+\))?\.xml$/i)?.[1];
  if (fromName) return fromName;
  const dat = xml.match(/<DAT\b[^>]*>/i)?.[0] ?? '';
  const register = tagText(xml, 'CASHREGISTERNUM') ?? attr(dat, 'FN');
  const number = tagText(xml, 'ORDERNUM') ?? attr(dat, 'DI');
  return register && number ? `${register}-${number}` : null;
}

/** Reads a picked file. The content decides the format: Android often reports a wrong type. */
export function parseReceiptFile(bytes: Uint8Array, fileName: string): FileImport {
  const text = decodeTextBytes(bytes).replace(/^\uFEFF/, '').trimStart();
  if (!text.startsWith('<')) return { receipt: parseCsv(text), source: 'csv' };
  if (!/<(?:CHECK|RQ|DAT)[\s>]/i.test(text)) {
    throw new Error('Це не XML фіскального чека');
  }
  return {
    receipt: { ...parseCheckXml(text), receiptId: xmlReceiptId(text, fileName), boughtAt: xmlBoughtAt(text) },
    source: 'xml',
  };
}
