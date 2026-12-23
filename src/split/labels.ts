import { t } from '../i18n/uk';

export function splitTitle(split: { receiptId: string | null; title: string | null }): string {
  return split.receiptId ? t.receiptNo(split.receiptId) : (split.title ?? t.receipt);
}

export function itemsTotalKop(items: { lineTotalKop: number }[]): number {
  return items.reduce((sum, item) => sum + item.lineTotalKop, 0);
}
