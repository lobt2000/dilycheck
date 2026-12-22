import { useFocusEffect } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { parseFiscalQr } from '../import/qr';
import { t } from '../i18n/uk';
import { useTheme } from '../state/ThemeContext';
import { radius, spacing } from '../theme';

const SCAN_RETRY_MS = 1200;

export function ScanScreen({
  navigation,
}: {
  navigation: { goBack: () => void; navigate: (name: 'Lookup', params: { payload: string }) => void };
}) {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lockedRef = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setScanLocked = useCallback((next: boolean) => {
    lockedRef.current = next;
    setLocked(next);
  }, []);

  const unlockSoon = useCallback(() => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      setScanLocked(false);
    }, SCAN_RETRY_MS);
  }, [setScanLocked]);

  useFocusEffect(
    useCallback(() => {
      setScanLocked(false);
      setError(null);
      return () => {
        if (retryTimer.current) clearTimeout(retryTimer.current);
        retryTimer.current = null;
      };
    }, [setScanLocked]),
  );

  const onBarcodeScanned = useCallback(
    ({ data, raw }: { data: string; raw?: string }) => {
      if (lockedRef.current) return;
      const payload = (data || raw || '').trim();
      if (!payload) return;
      setScanLocked(true);
      try {
        parseFiscalQr(payload);
        navigation.navigate('Lookup', { payload });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не вдалося прочитати чек');
        unlockSoon();
      }
    },
    [navigation, setScanLocked, unlockSoon],
  );

  if (!permission) return <View style={[styles.center, { backgroundColor: colors.bg }]} />;

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.text, textAlign: 'center', marginBottom: spacing.md }}>{t.cameraDenied}</Text>
        <Pressable onPress={() => void requestPermission()} style={[styles.btn, { backgroundColor: colors.accent }]}>
          <Text style={{ color: colors.onAccent, fontWeight: '800' }}>Дозволити камеру</Text>
        </Pressable>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={{ color: colors.muted, marginTop: spacing.md }}>{t.cancel}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={locked ? undefined : onBarcodeScanned}
      />
      <View style={styles.footer}>
        {error ? <Text style={{ color: '#fff', marginBottom: spacing.sm }}>{error}</Text> : null}
        <Pressable onPress={() => navigation.goBack()} style={[styles.btn, { backgroundColor: colors.surface }]}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{t.cancel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  footer: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.xl },
  btn: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
});
