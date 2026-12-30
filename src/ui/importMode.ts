import { Alert, Platform } from 'react-native';
import type { ActiveSplit } from '../db/queries';
import { t } from '../i18n/uk';
import type { ReceiptImport } from '../import/types';
import { hasReceipt } from '../split/receiptIds';
import { confirmAction } from './confirm';

/** `append` adds the items to the current split; `replace` starts a new one. */
export type ImportMode = 'replace' | 'append';

/** Asks what to do with an imported receipt when another one is open. */
export function chooseImportMode(
  current: ActiveSplit | null,
  receipt: ReceiptImport,
  onChoose: (mode: ImportMode) => void,
  onCancel?: () => void,
) {
  if (!current || current.items.length === 0) {
    onChoose('replace');
    return;
  }

  // Adding the same receipt twice would double every item.
  if (hasReceipt(current.receiptId, receipt.receiptId)) {
    confirmAction(t.replaceConfirm, t.receiptAlreadyAdded, t.replace, () => onChoose('replace'), onCancel);
    return;
  }

  const message = current.paidIds.length > 0 ? `${t.appendBody}\n\n${t.appendResetsPaid}` : t.appendBody;

  if (Platform.OS === 'web') {
    // window.confirm has only two buttons, so ask in two steps.
    if (typeof window !== 'undefined' && window.confirm(`${t.appendConfirm}\n${message}`)) onChoose('append');
    else confirmAction(t.replaceConfirm, undefined, t.replace, () => onChoose('replace'), onCancel);
    return;
  }

  // Android shows at most three buttons: neutral, negative, positive.
  Alert.alert(t.appendConfirm, message, [
    { text: t.cancel, style: 'cancel', onPress: onCancel },
    { text: t.replace, style: 'destructive', onPress: () => onChoose('replace') },
    { text: t.add, onPress: () => onChoose('append') },
  ]);
}
