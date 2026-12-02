import { Text, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useAppTheme } from '@/ui/ThemeProvider';

// Einfache Text-Icons, damit keine Icon-Bibliothek nötig ist.
const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.bg },
        headerStyle: { backgroundColor: colors.card },
        headerTitleStyle: { color: colors.text },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Heute', tabBarIcon: icon('◉') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Kalender', tabBarIcon: icon('▦') }} />
      <Tabs.Screen name="stats" options={{ title: 'Auswertung', tabBarIcon: icon('▤') }} />
      <Tabs.Screen name="settings" options={{ title: 'Einstellungen', tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
