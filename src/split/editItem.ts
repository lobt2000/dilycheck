import { t } from '../i18n/uk';
import { formatKopPlain, parseMoneyToKop, parseQty } from './money';
import type { SplitItem } from './types';

export type ItemEdit = { name: string; qty: string; price: string; discount: string };
export type EditedFields = Pick<SplitItem, 'name' | 'qty' | 'unitPriceKop' | 'discountKop' | 'lineTotalKop'>;

export function itemEditFields(item: SplitItem): ItemEdit {
  return {
    name: item.name,
    qty: String(item.qty).replace('.', ','),
    price: formatKopPlain(item.unitPriceKop),
    discount: formatKopPlain(item.discountKop),
  };
}

/**
 * Validates an edit. The line total is recomputed only when a number changed, so renaming an
 * imported item keeps the exact total printed on the receipt.
 */
export function applyItemEdit(item: SplitItem, edit: ItemEdit): EditedFields {
  const name = edit.name.trim();
  if (!name) throw new Error(t.nameRequired);
  const qty = parseQty(edit.qty);
  if (qty <= 0) throw new Error(`Некоректна кількість: ${edit.qty}`);
  const unitPriceKop = parseMoneyToKop(edit.price);
  const discountKop = edit.discount.trim() ? parseMoneyToKop(edit.discount) : 0;
  if (unitPriceKop < 0 || discountKop < 0) throw new Error(t.negativeAmount);

  const numbersChanged = qty !== item.qty || unitPriceKop !== item.unitPriceKop || discountKop !== item.discountKop;
  const lineTotalKop = numbersChanged ? Math.round(qty * unitPriceKop) - discountKop : item.lineTotalKop;
  if (lineTotalKop < 0) throw new Error(t.discountTooBig);
  return { name, qty, unitPriceKop, discountKop, lineTotalKop };
}

/** Validates an item typed by hand. A negative price is allowed: it is how a discount is added as its own line. */
export function newItemFields(edit: ItemEdit): Omit<EditedFields, 'lineTotalKop'> {
  const name = edit.name.trim();
  if (!name) throw new Error(t.nameRequired);
  const qty = parseQty(edit.qty);
  if (qty <= 0) throw new Error(`Некоректна кількість: ${edit.qty}`);
  const unitPriceKop = parseMoneyToKop(edit.price);
  const discountKop = edit.discount.trim() ? parseMoneyToKop(edit.discount) : 0;
  if (discountKop < 0) throw new Error(t.negativeAmount);
  if (discountKop > 0 && Math.round(qty * unitPriceKop) < discountKop) throw new Error(t.discountTooBig);
  return { name, qty, unitPriceKop, discountKop };
}
