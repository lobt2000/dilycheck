import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { t } from '../i18n/uk';
import { calculateFuelTrip, formatLiters, type FuelTrip } from '../split/fuel';
import { formatKop } from '../split/money';
import { useTheme } from '../state/ThemeContext';
import { radius } from '../theme';
import { KeyboardSheet } from './KeyboardSheet';

export function FuelSheet({
  visible,
  onClose,
  onSplit,
}: {
  visible: boolean;
  onClose: () => void;
  onSplit: (trip: FuelTrip) => void;
}) {
  const { colors } = useTheme();
  const [km, setKm] = useState('');
  const [consumption, setConsumption] = useState('');
  const [price, setPrice] = useState('');
  const trip = calculateFuelTrip(km, consumption, price);
  const inputStyle = [styles.input, { color: colors.text, borderColor: colors.border }];

  return (
    <KeyboardSheet visible={visible} onClose={onClose} backgroundColor={colors.surface} dismissOnBackdrop>
      <Text style={[styles.title, { color: colors.text }]}>{t.fuelTitle}</Text>
      <TextInput
        value={km}
        onChangeText={setKm}
        placeholder={t.fuelKm}
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        style={inputStyle}
      />
      <TextInput
        value={consumption}
        onChangeText={setConsumption}
        placeholder={t.fuelConsumption}
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        style={inputStyle}
      />
      <TextInput
        value={price}
        onChangeText={setPrice}
        placeholder={t.fuelPrice}
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        style={inputStyle}
      />
      {trip ? (
        <>
          <Text style={{ color: colors.muted }}>
            {t.fuelLiters}: {formatLiters(trip.liters)} л
          </Text>
          <Text style={{ color: colors.accent, fontWeight: '800' }}>
            {t.fuelCost}: {formatKop(trip.costKop)}
          </Text>
        </>
      ) : null}
      <Pressable
        disabled={!trip}
        onPress={() => {
          if (trip) onSplit(trip);
        }}
        style={[styles.btn, { backgroundColor: trip ? colors.accent : colors.surfaceAlt }]}
      >
        <Text style={{ color: trip ? colors.onAccent : colors.muted, fontWeight: '800' }}>{t.fuelSplit}</Text>
      </Pressable>
      <Pressable onPress={onClose}>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>{t.cancel}</Text>
      </Pressable>
    </KeyboardSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '800' },
  btn: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10 },
});
