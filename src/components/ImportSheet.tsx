import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../i18n/uk';
import { parseFiscalQr } from '../import/qr';
import { fuelReceipt, type FuelTrip } from '../split/fuel';
import { parseMoneyToKop, parseQty } from '../split/money';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';
import { confirmAction } from '../ui/confirm';
import { FuelSheet } from './FuelSheet';
import { KeyboardSheet } from './KeyboardSheet';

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
  const [fuelOpen, setFuelOpen] = useState(false);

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

  const closeImport = () => {
    setFuelOpen(false);
    onClose();
  };

  const splitFuel = (trip: FuelTrip) => {
    confirmReplace(() =>
      run(async () => {
        await importReceipt(fuelReceipt(trip), 'fuel');
        setFuelOpen(false);
      }),
    );
  };

  return (
    <>
      <KeyboardSheet visible={visible} onClose={closeImport} backgroundColor={colors.surface} dismissOnBackdrop>
        <Text style={[styles.title, { color: colors.text }]}>{t.importTitle}</Text>
        <Pressable onPress={onScan} style={[styles.btn, { backgroundColor: colors.accent }]}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>{t.scan}</Text>
        </Pressable>
        <TextInput
          value={payload}
          onChangeText={setPayload}
          placeholder={t.paste}
          placeholderTextColor={colors.muted}
          autoFocus={false}
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
        />
        <Pressable
          disabled={busy}
          onPress={() => {
            try {
              const next = payload.trim();
              parseFiscalQr(next);
              onClose();
              onLookup(next);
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
          onPress={() => setFuelOpen(true)}
          style={[styles.btn, { backgroundColor: colors.accentSoft }]}
        >
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.fuel}</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{t.manual}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Назва"
          placeholderTextColor={colors.muted}
          autoFocus={false}
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
        />
        <View style={styles.row}>
          <TextInput
            value={qty}
            onChangeText={setQty}
            placeholder="К-сть"
            placeholderTextColor={colors.muted}
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder="Ціна"
            placeholderTextColor={colors.muted}
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            value={discount}
            onChangeText={setDiscount}
            placeholder="Знижка"
            placeholderTextColor={colors.muted}
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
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
        <Pressable onPress={closeImport}>
          <Text style={{ color: colors.muted, textAlign: 'center' }}>{t.cancel}</Text>
        </Pressable>
      </KeyboardSheet>
      {fuelOpen ? <FuelSheet visible onClose={() => setFuelOpen(false)} onSplit={splitFuel} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800' },
  btn: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
