import { decodeCheckXml, parseCheckXml } from './dpsXml';
import { fiscalBoughtAt, parseFiscalQr } from './qr';
import type { FiscalQr, ReceiptImport } from './types';

type DpsLookupResponse = {
  checkXml?: string;
  check?: string;
  error?: string;
  error_description?: string;
};

function encodeQuery(entries: [string, string][]): string {
  return entries.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
}

export function fiscalCheckUrlFromQr(qr: FiscalQr): string {
  const entries: [string, string][] = [
    ['id', qr.id],
    ['date', qr.date],
    ['time', qr.time.slice(0, 4)],
    ['fn', qr.fn],
    ['sm', qr.sm],
  ];
  if (qr.mac) entries.push(['mac', qr.mac]);
  return `https://cabinet.tax.gov.ua/cashregs/check?${encodeQuery(entries)}`;
}

export function fiscalCheckUrl(payload: string): string {
  return fiscalCheckUrlFromQr(parseFiscalQr(payload));
}

export function receiptFromDpsBody(body: string): ReceiptImport {
  let json: DpsLookupResponse;
  try {
    json = JSON.parse(body) as DpsLookupResponse;
  } catch {
    throw new Error('ДПС не повернула дані чека');
  }

  if (json.error_description || json.error) {
    throw new Error(json.error_description || json.error || 'ДПС відхилила запит');
  }

  const xmlPayload = json.checkXml || '';
  if (!xmlPayload) {
    throw new Error('ДПС не повернула дані чека');
  }

  return parseCheckXml(decodeCheckXml(xmlPayload));
}

export function receiptFromQr(payload: string, receipt: ReceiptImport): ReceiptImport {
  return receiptFromParsedQr(parseFiscalQr(payload), receipt);
}

export function receiptFromParsedQr(qr: FiscalQr, receipt: ReceiptImport): ReceiptImport {
  return {
    ...receipt,
    receiptId: qr.id,
    boughtAt: fiscalBoughtAt(qr),
  };
}
