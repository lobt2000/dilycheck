import { parseMoneyToKop, parseQty } from '../split/money';
import type { ImportedItem, ReceiptImport } from './types';

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function headerIndex(headers: string[], name: string): number {
  return headers.findIndex((header) => header.replace(/^\uFEFF/, '').trim().toLowerCase() === name);
}

export function parseCsv(text: string): ReceiptImport {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('CSV має містити заголовок і хоча б один рядок');
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = splitCsvLine(lines[0], delimiter).map((header) => header.toLowerCase());
  const nameIdx = headerIndex(headers, 'name');
  const qtyIdx = headerIndex(headers, 'qty');
  const unitIdx = headerIndex(headers, 'unit_price');
  const totalIdx = headerIndex(headers, 'line_total');
  const discountIdx = headerIndex(headers, 'discount');
  if (nameIdx < 0 || (unitIdx < 0 && totalIdx < 0)) {
    throw new Error('CSV потребує колонки name і unit_price або line_total');
  }

  const items: ImportedItem[] = [];
  const badRows: number[] = [];
  let extraCells = false;

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i], delimiter);
    try {
      // An unquoted "53,90" in a comma file makes an extra cell; reading on would drop the kopiykas.
      if (cells.slice(headers.length).some(Boolean)) {
        extraCells = true;
        throw new Error('cells');
      }
      const name = cells[nameIdx]?.trim();
      if (!name) throw new Error('name');
      const qty = qtyIdx >= 0 && cells[qtyIdx] ? parseQty(cells[qtyIdx]) : 1;
      if (qty <= 0) throw new Error('qty');
      const statedDiscountKop = discountIdx >= 0 && cells[discountIdx] ? parseMoneyToKop(cells[discountIdx]) : 0;
      const unitPriceKop = unitIdx >= 0 && cells[unitIdx] ? parseMoneyToKop(cells[unitIdx]) : null;
      const givenTotalKop = totalIdx >= 0 && cells[totalIdx] ? parseMoneyToKop(cells[totalIdx]) : null;
      const grossKop = unitPriceKop == null ? givenTotalKop : Math.round(qty * unitPriceKop);
      if (grossKop == null) throw new Error('price');
      // As on a fiscal receipt, line_total is the sum before the discount, unless unit_price shows it is already paid.
      const paidKop = grossKop - statedDiscountKop;
      const alreadyPaid = givenTotalKop != null && Math.abs(givenTotalKop - paidKop) < Math.abs(givenTotalKop - grossKop);
      const lineTotalKop = alreadyPaid ? givenTotalKop : (givenTotalKop ?? grossKop) - statedDiscountKop;
      // A negative line is a discount written as its own row.
      if (statedDiscountKop < 0 || (statedDiscountKop > 0 && lineTotalKop < 0)) throw new Error('discount');
      // A gap bigger than the rounding of unit_price is a discount without its own column.
      const gapKop = grossKop - lineTotalKop;
      const discountKop = statedDiscountKop || (gapKop > Math.max(1, qty / 2) ? gapKop : 0);
      const resolvedUnit = unitPriceKop ?? Math.round(grossKop / qty);
      items.push({
        name,
        qty,
        unitPriceKop: resolvedUnit,
        discountKop,
        lineTotalKop,
      });
    } catch {
      badRows.push(i + 1);
    }
  }

  if (badRows.length) {
    const hint = extraCells ? '. Якщо копійки пишете через кому, розділяйте колонки крапкою з комою' : '';
    throw new Error(`CSV має помилку в рядку: ${badRows.join(', ')}${hint}`);
  }

  return {
    receiptId: null,
    boughtAt: null,
    totalKop: items.reduce((sum, item) => sum + item.lineTotalKop, 0),
    items,
    warning: null,
  };
}
