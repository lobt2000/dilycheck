import { Alert, Platform } from 'react-native';
import { t } from '../i18n/uk';

export function confirmAction(
  title: string,
  message: string | undefined,
  confirmLabel: string,
  onConfirm: () => void,
  onCancel?: () => void,
) {
  if (Platform.OS === 'web') {
    const text = message ? `${title}\n${message}` : title;
    if (typeof window !== 'undefined' && window.confirm(text)) onConfirm();
    else onCancel?.();
    return;
  }

  Alert.alert(title, message, [
    { text: t.cancel, style: 'cancel', onPress: onCancel },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
