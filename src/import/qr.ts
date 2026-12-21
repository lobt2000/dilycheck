import type { FiscalQr } from './types';

function readParams(payload: string): URLSearchParams {
  const trimmed = payload.trim();
  try {
    const url = new URL(trimmed);
    return url.searchParams;
  } catch {
    const query = trimmed.includes('?') ? trimmed.slice(trimmed.indexOf('?') + 1) : trimmed;
    return new URLSearchParams(query);
  }
}

export function parseFiscalQr(payload: string): FiscalQr {
  const params = readParams(payload);
  const id = params.get('id')?.trim() ?? '';
  const fn = params.get('fn')?.trim() ?? '';
  const sm = params.get('sm')?.trim() ?? '';
  const date = params.get('date')?.trim() ?? '';
  const time = params.get('time')?.trim() ?? '';
  if (!id || !fn || !sm || !/^\d{8}$/.test(date) || !/^\d{4}(\d{2})?$/.test(time)) {
    throw new Error('Це не QR фіскального чека');
  }
  return {
    id,
    fn,
    sm,
    date,
    time,
    mac: params.get('mac'),
  };
}
