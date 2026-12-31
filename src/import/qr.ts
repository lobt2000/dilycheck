import type { FiscalQr } from './types';

function normalizeTime(raw: string): string | null {
  if (/^\d{4}(\d{2})?$/.test(raw)) return raw;
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/);
  if (!match) return null;
  return `${match[1].padStart(2, '0')}${match[2]}${match[3] ?? ''}`;
}

/** Reads YYYYMMDD, YYYY-MM-DD or DD.MM.YYYY, optionally followed by the time. */
function readDate(raw: string): { date: string; rest: string } | null {
  const iso = raw.match(/^(\d{4})[-.]?(\d{2})[-.]?(\d{2})(?:[T ]?(\d.*))?$/);
  if (iso) return { date: `${iso[1]}${iso[2]}${iso[3]}`, rest: iso[4] ?? '' };
  const local = raw.match(/^(\d{2})[-.](\d{2})[-.](\d{4})(?:[T ](\d.*))?$/);
  if (local) return { date: `${local[3]}${local[2]}${local[1]}`, rest: local[4] ?? '' };
  return null;
}

const PREVIEW_LENGTH = 80;

/** Says what was read, so a wrong QR can be told apart from an unsupported one. */
function notFiscalError(payload: string, missing: string[]): Error {
  const text = payload.trim();
  const preview = text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text;
  const reason =
    missing.length < 5 ? `У QR фіскального чека бракує даних: ${missing.join(', ')}` : 'Це не QR фіскального чека';
  return new Error(preview ? `${reason}. Прочитано: ${preview}` : reason);
}

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

function readParams(payload: string): Map<string, string> {
  const trimmed = payload.trim().replace(/&amp;/gi, '&');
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
  const sm = (params.get('sm') ?? '').replace(',', '.');
  const parsedDate = readDate(params.get('date') ?? '');
  const date = parsedDate?.date;
  const time = normalizeTime(params.get('time') || parsedDate?.rest || '');
  if (!id || !fn || !sm || !date || !time) {
    const fields = Object.entries({ id, fn, sm, date, time });
    throw notFiscalError(
      payload,
      fields.filter(([, value]) => !value).map(([key]) => key),
    );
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
