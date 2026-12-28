import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GroupSheet } from './src/components/GroupSheet';
import { UndoBar } from './src/components/UndoBar';
import { t } from './src/i18n/uk';
import type { RootStackParamList, RootTabParamList } from './src/navigation';
import { CheckScreen } from './src/screens/CheckScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { PeopleScreen } from './src/screens/PeopleScreen';
import { LookupScreen } from './src/screens/LookupScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { TripScreen } from './src/screens/TripScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { SplitProvider, useSplit } from './src/state/SplitContext';
import { ThemeProvider, useTheme } from './src/state/ThemeContext';

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function Tabs() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { lineHeight: 14, flexShrink: 0 },
          tabBarIcon: ({ color, size, focused }) => {
            const icons = {
              Check: focused ? 'receipt' : 'receipt-outline',
              People: focused ? 'people' : 'people-outline',
              Summary: focused ? 'pie-chart' : 'pie-chart-outline',
            } as const;
            const name = icons[route.name];
            return (
              <View
                style={{
                  minWidth: 56,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? colors.surfaceAlt : 'transparent',
                }}
              >
                <Ionicons name={name} size={size} color={color} />
              </View>
            );
          },
        })}
      >
        <Tab.Screen name="Check" component={CheckScreen} options={{ title: t.tabs.check }} />
        <Tab.Screen name="People" component={PeopleScreen} options={{ title: t.tabs.people }} />
        <Tab.Screen name="Summary" component={SummaryScreen} options={{ title: t.tabs.summary }} />
      </Tab.Navigator>
      <GroupSheet />
    </View>
  );
}

function Root() {
  const { colors, scheme } = useTheme();
  const { ready } = useSplit();
  const navTheme = useMemo(
    () => ({
      ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
      colors: {
        ...(scheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
        background: colors.bg,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        primary: colors.accent,
      },
    }),
    [colors, scheme],
  );

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Split" component={Tabs} options={{ headerShown: false }} />
        <Stack.Screen name="Scan" component={ScanScreen} options={{ title: t.scan }} />
        <Stack.Screen name="Lookup" component={LookupScreen} options={{ title: t.dpsTitle }} />
        <Stack.Screen name="History" component={HistoryScreen} options={{ title: t.history }} />
        <Stack.Screen name="Trip" component={TripScreen} options={{ title: t.tripTitle }} />
      </Stack.Navigator>
      <UndoBar />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SplitProvider>
          <Root />
        </SplitProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
