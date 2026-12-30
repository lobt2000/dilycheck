import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { DPS_CAPTURE_SCRIPT } from '../import/dpsCapture';
import { fiscalCheckUrlFromQr, receiptFromDpsBody, receiptFromParsedQr } from '../import/dps';
import { parseFiscalQr } from '../import/qr';
import { t } from '../i18n/uk';
import { enterSplitWorkspace } from '../navigation';
import { useSplit } from '../state/SplitContext';
import { useTheme } from '../state/ThemeContext';
import { chooseImportMode, type ImportMode } from '../ui/importMode';
import { radius, spacing } from '../theme';

export function LookupScreen({
  route,
  navigation,
}: {
  route: { params: { payload: string } };
  navigation: {
    goBack: () => void;
    reset: (state: { index: number; routes: { name: 'Home' | 'Split' }[] }) => void;
  };
}) {
  const { colors } = useTheme();
  const { importReceipt, split } = useSplit();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);
  const payload = route.params.payload;
  const parsed = useMemo(() => {
    try {
      const qr = parseFiscalQr(payload);
      return { qr, url: fiscalCheckUrlFromQr(qr), parseError: null };
    } catch (err) {
      return {
        qr: null,
        url: null,
        parseError: err instanceof Error ? err.message : 'Це не QR фіскального чека',
      };
    }
  }, [payload]);
  const source = useMemo(() => (parsed.url ? { uri: parsed.url } : null), [parsed.url]);

  const finish = (body: string) => {
    if (handled.current || !parsed.qr) return;
    handled.current = true;
    setBusy(true);
    setError(null);
    const release = () => {
      handled.current = false;
      setBusy(false);
    };
    const fail = (err: unknown) => {
      release();
      setError(err instanceof Error ? err.message : 'Не вдалося прочитати чек');
    };
    try {
      const receipt = receiptFromParsedQr(parsed.qr, receiptFromDpsBody(body));
      const apply = async (mode: ImportMode) => {
        try {
          await importReceipt(receipt, 'qr', mode);
          enterSplitWorkspace(navigation);
        } catch (err) {
          fail(err);
        }
      };
      chooseImportMode(split, receipt, (mode) => void apply(mode), release);
    } catch (err) {
      fail(err);
    }
  };

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { body?: string };
      if (message.body) finish(message.body);
    } catch {
      setError('Не вдалося прочитати відповідь ДПС');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Text style={[styles.hint, { color: colors.text }]}>{t.captchaHint}</Text>
      {parsed.parseError || error ? (
        <Text style={[styles.error, { color: colors.danger }]}>{parsed.parseError || error}</Text>
      ) : null}
      {source ? (
        <WebView
          source={source}
          style={styles.web}
          originWhitelist={['https://*']}
          injectedJavaScriptBeforeContentLoaded={DPS_CAPTURE_SCRIPT}
          injectedJavaScript={DPS_CAPTURE_SCRIPT}
          onMessage={onMessage}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.accent} />
            </View>
          )}
        />
      ) : (
        <View style={styles.web} />
      )}
      {busy ? (
        <View style={[styles.busy, { backgroundColor: colors.surface }]}>
          <ActivityIndicator color={colors.accent} />
          <Text style={{ color: colors.text }}>Завантажую чек…</Text>
        </View>
      ) : null}
      <Pressable onPress={() => navigation.goBack()} style={[styles.cancel, { backgroundColor: colors.surface }]}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{t.cancel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hint: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  error: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  web: { flex: 1 },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  busy: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 72,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cancel: { margin: spacing.lg, alignItems: 'center', paddingVertical: 12, borderRadius: radius.pill },
});
