import { useEffect } from 'react';
import { AppState } from 'react-native';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { getDb } from '@/db/database';
import { onEpisodesChanged } from '@/lib/changes';
import {
  configureNotifications,
  getReminderSettings,
  scheduleBackupReminder,
  syncEffectReminders,
} from '@/services/reminders';
import { setupQuickActions } from '@/services/quickActions';
import { checkWeatherWarning, syncWeatherTask } from '@/services/weatherWarning';
import { ensureDayWeather, syncPendingWeather } from '@/services/weather/weatherSync';
import { LockGate } from '@/ui/LockGate';
import { ThemeProvider, useAppTheme } from '@/ui/ThemeProvider';

export default function RootLayout() {
  useEffect(() => {
    const kick = () => {
      getDb()
        .then(() => ensureDayWeather())
        .then(() => syncPendingWeather())
        .catch(() => {});
      // Wetter-Vorwarnung für morgen prüfen (ergänzt die Hintergrundprüfung)
      getReminderSettings()
        .then(async (s) => {
          await syncWeatherTask(s.weatherEnabled);
          await checkWeatherWarning();
        })
        .catch(() => {});
      // Wirkungsabfragen mit den gespeicherten Einnahmen abgleichen
      syncEffectReminders().catch(() => {});
    };
    kick();
    // Beim Zurückkehren in die App offene Wetterabrufe nachholen (z. B. nach Flugmodus)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && kick());
    // Attacke gelöscht, Daten wiederhergestellt …: verwaiste Wirkungsabfragen entfernen
    const off = onEpisodesChanged(() => syncEffectReminders().catch(() => {}));
    return () => {
      sub.remove();
      off();
    };
  }, []);

  // Antippen einer Erinnerung öffnet die passende Seite
  useEffect(() => {
    configureNotifications().catch(() => {});
    setupQuickActions();
    // Fälligkeit der Datensicherung bei jedem Start neu berechnen
    scheduleBackupReminder().catch(() => {});
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url === 'string') {
        router.push(url as never);
        Notifications.clearLastNotificationResponse();
      }
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  return (
    <ThemeProvider>
      <LockGate>
        <RootStack />
      </LockGate>
    </ThemeProvider>
  );
}

function RootStack() {
  const { colors, dark } = useAppTheme();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          headerBackTitle: 'Zurück',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="entry" options={{ title: 'Eintrag', presentation: 'modal' }} />
        <Stack.Screen name="episode/[id]" options={{ title: 'Attacke' }} />
        <Stack.Screen name="day/[date]" options={{ title: 'Tag' }} />
        <Stack.Screen name="medications" options={{ title: 'Medikamente' }} />
        <Stack.Screen name="intake" options={{ title: 'Medikament genommen', presentation: 'modal' }} />
        <Stack.Screen name="questionnaires" options={{ title: 'Fragebögen' }} />
        <Stack.Screen name="questionnaire/[type]" options={{ title: 'Fragebogen' }} />
        <Stack.Screen name="backup" options={{ title: 'Datensicherung' }} />
        <Stack.Screen name="prophylaxis" options={{ title: 'Dauermedikation' }} />
        <Stack.Screen name="prophylaxis-edit" options={{ title: 'Dauermedikation', presentation: 'modal' }} />
        <Stack.Screen name="privacy" options={{ title: 'Datenschutz' }} />
      </Stack>
    </>
  );
}
