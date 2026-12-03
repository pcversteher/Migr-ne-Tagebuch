import { useEffect } from 'react';
import type { ColorValue } from 'react-native';
import { router, Tabs } from 'expo-router';
import { getOpenEpisode } from '@/db/repo';
import { listenNotificationTaps } from '@/services/notificationRouting';
import { listenQuickActions } from '@/services/quickActions';
import { Icon, type IconName } from '@/ui/Icon';
import { useAppTheme } from '@/ui/ThemeProvider';

// Ausgefülltes Symbol für den aktiven Tab, Umriss für die anderen
const icon = (active: IconName, inactive: IconName) =>
  function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Icon name={focused ? active : inactive} size={size} color={color} />;
  };

export default function TabsLayout() {
  const { colors } = useAppTheme();

  // App-Kurzbefehle (langes Drücken auf das App-Symbol). Hier statt im Root-Layout,
  // weil erst hier ein Navigator bereitsteht – und erst nach dem Entsperren der App-Sperre.
  useEffect(
    () =>
      listenQuickActions((id, href) => {
        if (id === 'attack') {
          // Läuft schon eine Attacke, ist die Schnellerfassung auf der Startseite der kürzeste Weg
          getOpenEpisode()
            .then((open) => (open ? router.navigate('/') : router.push('/entry')))
            .catch(() => router.push('/entry'));
          return;
        }
        if (href) router.push(href as never);
      }),
    [],
  );

  // Angetippte Erinnerungen (Wirkung, Tagebuch, Sicherung, Wetter) – aus demselben Grund hier.
  useEffect(() => listenNotificationTaps((url) => (url === '/' ? router.navigate('/') : router.push(url as never))), []);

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
      <Tabs.Screen name="index" options={{ title: 'Heute', tabBarIcon: icon('home-variant', 'home-variant-outline') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Kalender', tabBarIcon: icon('calendar-month', 'calendar-month-outline') }} />
      <Tabs.Screen name="stats" options={{ title: 'Auswertung', tabBarIcon: icon('chart-box', 'chart-box-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Einstellungen', tabBarIcon: icon('cog', 'cog-outline') }} />
    </Tabs>
  );
}
