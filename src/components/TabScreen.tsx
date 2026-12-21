import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation';
import { useTheme } from '../state/ThemeContext';
import { AppHeader } from './AppHeader';
import { ImportSheet } from './ImportSheet';
import { ScanFab } from './ScanFab';
import { ThemeSheet } from './ThemeSheet';

export function TabScreen({
  children,
  withImport = false,
}: {
  children: ReactNode | ((api: { openImport: () => void }) => ReactNode);
  withImport?: boolean;
}) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const [themeOpen, setThemeOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const openImport = () => setImportOpen(true);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <AppHeader
        onHome={() => navigation.navigate('Home')}
        onTheme={() => setThemeOpen(true)}
        onHistory={() => navigation.navigate('History', { from: 'split' })}
      />
      {typeof children === 'function' ? children({ openImport }) : children}
      {withImport ? <ScanFab onPress={openImport} /> : null}
      <ThemeSheet visible={themeOpen} onClose={() => setThemeOpen(false)} />
      {withImport ? (
        <ImportSheet
          visible={importOpen}
          onClose={() => setImportOpen(false)}
          onScan={() => {
            setImportOpen(false);
            navigation.navigate('Scan');
          }}
          onLookup={(payload) => navigation.navigate('Lookup', { payload })}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
