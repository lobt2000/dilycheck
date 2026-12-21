import { decodeCheckXml, parseCheckXml } from './dpsXml';
import { parseFiscalQr } from './qr';
import type { ReceiptImport } from './types';

type DpsLookupResponse = {
  checkXml?: string;
  check?: string;
  error?: string;
  error_description?: string;
};

export function fiscalCheckUrl(payload: string): string {
  const qr = parseFiscalQr(payload);
  const params = new URLSearchParams({
    id: qr.id,
    date: qr.date,
    time: qr.time.slice(0, 4),
    fn: qr.fn,
    sm: qr.sm,
  });
  if (qr.mac) params.set('mac', qr.mac);
  return `https://cabinet.tax.gov.ua/cashregs/check?${params.toString()}`;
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
  const qr = parseFiscalQr(payload);
  return {
    ...receipt,
    receiptId: qr.id,
    boughtAt: `${qr.date.slice(6, 8)}.${qr.date.slice(4, 6)}.${qr.date.slice(0, 4)} ${qr.time.slice(0, 2)}:${qr.time.slice(2, 4)}`,
  };
}
