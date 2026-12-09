import { useEffect } from 'react';
import { AppState, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClipboardList, Clock3, LayoutDashboard, LayoutGrid, Thermometer } from 'lucide-react-native';
import { useAppStore } from '../../store/state';
import { useSession } from '../../store/session';
import { COLORS } from '../../constants/colors';

const icon = (Icon: typeof LayoutDashboard) =>
  ({ color, focused }: { color: ColorValue | null; focused: boolean }) => (
    <Icon
      size={21}
      color={typeof color === 'string' ? color : COLORS.textMuted}
      strokeWidth={focused ? 2.5 : 1.9}
    />
  );

export default function TabsLayout() {
  const authenticated = useSession((state) => state.authenticated);
  const load = useAppStore((state) => state.load);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!authenticated) return;
    void load(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load(true);
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void load(true);
    }, 60_000);
    return () => {
      subscription.remove();
      clearInterval(interval);
    };
  }, [authenticated, load]);

  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarStyle: {
          height: 58 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          backgroundColor: COLORS.surface,
          elevation: 8,
          shadowColor: COLORS.shadow,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda', tabBarIcon: icon(LayoutDashboard) }} />
      <Tabs.Screen name="absensi" options={{ title: 'Absensi', tabBarIcon: icon(Clock3) }} />
      <Tabs.Screen name="laporan" options={{ title: 'Laporan', tabBarIcon: icon(ClipboardList) }} />
      <Tabs.Screen name="suhu" options={{ title: 'Suhu', tabBarIcon: icon(Thermometer) }} />
      <Tabs.Screen name="pengaturan" options={{ title: 'Menu', tabBarIcon: icon(LayoutGrid) }} />
      <Tabs.Screen name="reimbursement" options={{ href: null }} />
      <Tabs.Screen name="pengajuan" options={{ href: null }} />
      <Tabs.Screen name="internet" options={{ href: null }} />
    </Tabs>
  );
}
