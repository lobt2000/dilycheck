const SEPARATOR = ', ';

/** A split can combine several receipts; their fiscal numbers are stored in one field. */
export function receiptIdList(receiptId: string | null | undefined): string[] {
  return (receiptId ?? '')
    .split(SEPARATOR)
    .map((id) => id.trim())
    .filter(Boolean);
}

export function joinReceiptIds(current: string | null, added: string | null): string | null {
  const ids = [...new Set([...receiptIdList(current), ...receiptIdList(added)])];
  return ids.length > 0 ? ids.join(SEPARATOR) : null;
}

/** True when the receipt was already imported into this split. Receipts without a number never match. */
export function hasReceipt(current: string | null | undefined, added: string | null): boolean {
  const ids = receiptIdList(current);
  return receiptIdList(added).some((id) => ids.includes(id));
}

export function joinWarnings(current: string | null, added: string | null): string | null {
  const lines = [...new Set([current, added].filter((line): line is string => !!line))];
  return lines.length > 0 ? lines.join('\n') : null;
}
