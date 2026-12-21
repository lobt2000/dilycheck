export function parseMoneyToKop(input: string): number {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized || !/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error(`Некоректна сума: ${input}`);
  }
  const sign = normalized.startsWith('-') ? -1 : 1;
  const [whole, frac = ''] = normalized.replace('-', '').split('.');
  const kop = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return sign * kop;
}

export function formatKopPlain(kop: number): string {
  const sign = kop < 0 ? '-' : '';
  const abs = Math.abs(kop);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole},${frac}`;
}

export function formatKop(kop: number): string {
  const plain = formatKopPlain(kop);
  const negative = plain.startsWith('-');
  const [whole, frac] = (negative ? plain.slice(1) : plain).split(',');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${negative ? '-' : ''}${grouped},${frac} ₴`;
}

export function parseQty(input: string): number {
  const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized || !/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error(`Некоректна кількість: ${input}`);
  }
  return Number(normalized);
}
