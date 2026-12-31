import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../i18n/uk';
import { parseReceiptFile } from '../import/file';
import { parseFiscalQr } from '../import/qr';
import { newItemFields } from '../split/editItem';
import { fuelReceipt, type FuelTrip } from '../split/fuel';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';
import { confirmAction } from '../ui/confirm';
import { chooseImportMode } from '../ui/importMode';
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
    confirmAction(t.replaceConfirm, undefined, t.replace, () => void action());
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
      setError(err instanceof Error ? err.message : t.importFailed);
    } finally {
      setBusy(false);
    }
  };

  const closeImport = () => {
    setFuelOpen(false);
    onClose();
  };

  // Pick and parse first, so cancelling the picker or a bad file never asks to replace the receipt.
  const importFile = async () => {
    setError(null);
    try {
      const picked = await getDocumentAsync({
        type: [
          'text/csv',
          'text/comma-separated-values',
          'text/plain',
          'application/vnd.ms-excel',
          'text/xml',
          'application/xml',
          // Some Android file providers do not know the type of an .xml file.
          'application/octet-stream',
        ],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || picked.assets.length === 0) return;
      const asset = picked.assets[0];
      const { receipt, source } = parseReceiptFile(await new File(asset.uri).bytes(), asset.name);
      chooseImportMode(split, receipt, (mode) => void run(() => importReceipt(receipt, source, mode)));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.fileFailed);
    }
  };

  const splitFuel = (trip: FuelTrip) => {
    const receipt = fuelReceipt(trip);
    chooseImportMode(
      split,
      receipt,
      (mode) =>
        void run(async () => {
          await importReceipt(receipt, 'fuel', mode);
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
          autoCapitalize="none"
          autoCorrect={false}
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
              setError(err instanceof Error ? err.message : t.importFailed);
            }
          }}
          style={[styles.btn, { backgroundColor: colors.accentSoft }]}
        >
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.loadReceipt}</Text>
        </Pressable>
        <Pressable
          disabled={busy}
          onPress={() => setFuelOpen(true)}
          style={[styles.btn, { backgroundColor: colors.accentSoft }]}
        >
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.fuel}</Text>
        </Pressable>
        <Pressable
          disabled={busy}
          onPress={() => void importFile()}
          accessibilityHint={t.fileHint}
          style={[styles.btn, { backgroundColor: colors.accentSoft }]}
        >
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{t.importFile}</Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>{t.fileHint}</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{t.manual}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t.itemName}
          placeholderTextColor={colors.muted}
          autoFocus={false}
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
        />
        <View style={styles.row}>
          <TextInput
            value={qty}
            onChangeText={setQty}
            placeholder={t.itemQty}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder={t.itemPrice}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
          <TextInput
            value={discount}
            onChangeText={setDiscount}
            placeholder={t.itemDiscount}
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            autoFocus={false}
            style={[styles.input, styles.flex, { color: colors.text, borderColor: colors.border }]}
          />
        </View>
        <Pressable
          onPress={() =>
            run(async () => {
              await addItem(newItemFields({ name, qty, price, discount }));
            })
          }
          style={[styles.btn, { backgroundColor: colors.surfaceAlt }]}
        >
          <Text style={{ color: colors.text, fontWeight: '800' }}>{t.addToReceipt}</Text>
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
  // minWidth: 0 lets three inputs share a row on web, where an input has its own minimum width.
  flex: { flex: 1, minWidth: 0 },
});
