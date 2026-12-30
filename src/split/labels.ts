import { t } from '../i18n/uk';
import { receiptIdList } from './receiptIds';

export function splitTitle(split: { receiptId: string | null; title: string | null }): string {
  const ids = receiptIdList(split.receiptId);
  if (ids.length === 0) return split.title ?? t.receipt;
  return ids.length > 1 ? `${t.receiptNo(ids[0])} +${ids.length - 1}` : t.receiptNo(ids[0]);
}

export function itemsTotalKop(items: { lineTotalKop: number }[]): number {
  return items.reduce((sum, item) => sum + item.lineTotalKop, 0);
}
