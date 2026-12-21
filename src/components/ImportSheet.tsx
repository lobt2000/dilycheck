import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../i18n/uk';
import { parseCsv } from '../import/csv';
import { parseFiscalQr } from '../import/qr';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { parseMoneyToKop, parseQty } from '../split/money';
import { radius, spacing } from '../theme';
import { confirmAction } from '../ui/confirm';

export function ImportSheet({
  visible,
  onClose,
  onScan,
  onLookup,
  onImported,
}: {
  visible: boolean;
  onClose: () => void;
  onScan: () => void;
  onLookup: (payload: string) => void;
  onImported?: () => void;
}) {
  const { colors } = useTheme();
  const { split, importReceipt, addItem, loadExample } = useSplit();
  const [payload, setPayload] = useState('');
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmReplace = (action: () => Promise<void>) => {
    if ((split?.items.length ?? 0) === 0) {
      void action();
      return;
    }
    confirmAction(t.replaceConfirm, undefined, 'Замінити', () => void action());
  };

  const run = async (action: () => Promise<boolean | void>) => {
    setBusy(true);
    setError(null);
    try {
      const imported = await action();
      if (imported === false) return;
      onClose();
      onImported?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося імпортувати');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t.importTitle}</Text>
          <Pressable onPress={onScan} style={[styles.btn, { backgroundColor: colors.accent }]}>
            <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.scan}</Text>
          </Pressable>
          <TextInput
            value={payload}
            onChangeText={setPayload}
            placeholder={t.paste}
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.text, borderColor: colors.border }]}
          />
          <Pressable
            disabled={busy}
            onPress={() => {
              try {
                parseFiscalQr(payload);
                onClose();
                onLookup(payload);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Не вдалося імпортувати');
              }
            }}
            style={[styles.btn, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={{ color: colors.accent, fontWeight: '800' }}>Завантажити чек</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() =>
              confirmReplace(() =>
                run(async () => {
                  const picked = await DocumentPicker.getDocumentAsync({
                    type: ['text/csv', 'text/comma-separated-values', 'text/plain', '*/*'],
                    copyToCacheDirectory: true,
                  });
                  if (picked.canceled) return false;
                  const text = new File(picked.assets[0].uri).textSync();
                  await importReceipt(parseCsv(text), 'csv');
                }),
              )
            }
            style={[styles.btn, { backgroundColor: colors.accentSoft }]}
          >
            <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.csv}</Text>
          </Pressable>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{t.manual}</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Назва" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.text, borderColor: colors.border }]} />
          <View style={styles.row}>
            <TextInput value={qty} onChangeText={setQty} placeholder="К-сть" placeholderTextColor={colors.muted} style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]} />
            <TextInput value={price} onChangeText={setPrice} placeholder="Ціна" placeholderTextColor={colors.muted} style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]} />
            <TextInput value={discount} onChangeText={setDiscount} placeholder="Знижка" placeholderTextColor={colors.muted} style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]} />
          </View>
          <Pressable
            onPress={() =>
              run(async () => {
                if (!name.trim()) throw new Error('Вкажіть назву');
                await addItem({
                  name: name.trim(),
                  qty: parseQty(qty),
                  unitPriceKop: parseMoneyToKop(price),
                  discountKop: discount.trim() ? parseMoneyToKop(discount) : 0,
                });
              })
            }
            style={[styles.btn, { backgroundColor: colors.surfaceAlt }]}
          >
            <Text style={{ color: colors.text, fontWeight: '800' }}>Додати в чек</Text>
          </Pressable>
          <Pressable onPress={() => confirmReplace(() => run(loadExample))}>
            <Text style={{ color: colors.accent, textAlign: 'center' }}>{t.loadExample}</Text>
          </Pressable>
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          <Pressable onPress={onClose}>
            <Text style={{ color: colors.muted, textAlign: 'center' }}>{t.cancel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, gap: spacing.sm },
  title: { fontSize: 20, fontWeight: '800' },
  btn: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
