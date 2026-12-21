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

  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i], delimiter);
    try {
      const name = cells[nameIdx]?.trim();
      if (!name) throw new Error('name');
      const qty = qtyIdx >= 0 && cells[qtyIdx] ? parseQty(cells[qtyIdx]) : 1;
      const discountKop = discountIdx >= 0 && cells[discountIdx] ? parseMoneyToKop(cells[discountIdx]) : 0;
      const unitPriceKop = unitIdx >= 0 && cells[unitIdx] ? parseMoneyToKop(cells[unitIdx]) : null;
      const lineTotalKop =
        totalIdx >= 0 && cells[totalIdx]
          ? parseMoneyToKop(cells[totalIdx])
          : unitPriceKop == null
            ? null
            : Math.round(qty * unitPriceKop) - discountKop;
      if (lineTotalKop == null) throw new Error('price');
      const resolvedUnit = unitPriceKop ?? Math.round((lineTotalKop + discountKop) / qty);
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
    throw new Error(`CSV має помилку в рядку: ${badRows.join(', ')}`);
  }

  return {
    receiptId: null,
    boughtAt: null,
    totalKop: items.reduce((sum, item) => sum + item.lineTotalKop, 0),
    items,
    warning: null,
  };
}
