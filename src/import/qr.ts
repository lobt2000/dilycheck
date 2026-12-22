import type { FiscalQr } from './types';

function normalizeTime(raw: string): string | null {
  if (/^\d{4}(\d{2})?$/.test(raw)) return raw;
  const match = raw.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3] ?? ''}`;
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

function readParams(payload: string): Map<string, string> {
  const trimmed = payload.trim();
  const withoutHash = trimmed.split('#')[0] ?? trimmed;
  const query = withoutHash.includes('?') ? withoutHash.slice(withoutHash.indexOf('?') + 1) : withoutHash;
  const params = new Map<string, string>();
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = decodeParam(eq === -1 ? pair : pair.slice(0, eq)).trim().toLowerCase();
    const value = decodeParam(eq === -1 ? '' : pair.slice(eq + 1)).trim();
    if (key && !params.has(key)) params.set(key, value);
  }
  return params;
}

export function fiscalBoughtAt(qr: FiscalQr): string {
  return `${qr.date.slice(6, 8)}.${qr.date.slice(4, 6)}.${qr.date.slice(0, 4)} ${qr.time.slice(0, 2)}:${qr.time.slice(2, 4)}`;
}

export function parseFiscalQr(payload: string): FiscalQr {
  const params = readParams(payload);
  const id = params.get('id') ?? '';
  const fn = params.get('fn') ?? '';
  const sm = params.get('sm') ?? '';
  const date = params.get('date') ?? '';
  const time = normalizeTime(params.get('time') ?? '');
  if (!id || !fn || !sm || !/^\d{8}$/.test(date) || !time) {
    throw new Error('Це не QR фіскального чека');
  }
  const mac = params.get('mac') ?? '';
  return {
    id,
    fn,
    sm,
    date,
    time,
    mac: mac || null,
  };
}
