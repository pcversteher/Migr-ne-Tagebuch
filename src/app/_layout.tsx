import { useEffect } from 'react';
import { Alert, AppState, Pressable, ScrollView, Share, Text, useColorScheme, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { installCrashHandler, recordCrash, takeLastCrash } from '@/services/crashLog';
import { getDb } from '@/db/database';
import { closeSupersededEpisodes } from '@/db/repo';
import { clearSharedFiles, KEEP_MS } from '@/export/tempFiles';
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
import { updateWidget } from '@/widget/widgetService';
import { ThemeProvider, useAppTheme } from '@/ui/ThemeProvider';

// So früh wie möglich: schwere JS-Fehler für den nächsten Start protokollieren
installCrashHandler();

/**
 * Fängt Fehler beim Anzeigen ab, statt die App zu beenden, und bietet einen Neuversuch an.
 * Bewusst ohne ThemeProvider/Datenbank, damit diese Anzeige selbst nicht scheitern kann.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const dark = useColorScheme() === 'dark';
  useEffect(() => recordCrash(error, 'Anzeige (abgefangen)'), [error]);
  const fg = dark ? '#F2F2F7' : '#1C1C1E';
  const button = { padding: 14, borderRadius: 10, alignItems: 'center' as const, marginTop: 12 };
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: dark ? '#000' : '#F2F2F7' }}
      contentContainerStyle={{ padding: 24, paddingTop: 80 }}
    >
      <Text style={{ fontSize: 22, fontWeight: '600', color: fg }}>Da ist etwas schiefgegangen</Text>
      <Text style={{ fontSize: 16, color: fg, marginTop: 12 }}>
        Deine Einträge sind nicht betroffen. Versuche es erneut. Wenn der Fehler bleibt, teile bitte den Fehlerbericht – er
        enthält keine Tagebuchdaten.
      </Text>
      <Text selectable style={{ fontSize: 13, color: fg, opacity: 0.7, marginTop: 16 }}>
        {error.name}: {error.message}
      </Text>
      <View style={{ marginTop: 12 }}>
        <Pressable style={[button, { backgroundColor: '#4B4FC4' }]} onPress={retry}>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Erneut versuchen</Text>
        </Pressable>
        <Pressable
          style={[button, { borderWidth: 1, borderColor: '#4B4FC4' }]}
          onPress={() =>
            void Share.share({ message: `${error.name}: ${error.message}\n${error.stack ?? ''}`.slice(0, 4000) }).catch(
              () => {},
            )
          }
        >
          <Text style={{ color: '#4B4FC4', fontSize: 16, fontWeight: '600' }}>Fehlerbericht teilen</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

// Wird ein Screen direkt geöffnet (Widget, Benachrichtigung), liegen die Tabs darunter –
// „Zurück“ führt dann zur Startseite statt aus der App.
export const unstable_settings = { anchor: '(tabs)' };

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
      updateWidget();
    };
    kick();
    // Beim Zurückkehren in die App offene Wetterabrufe nachholen (z. B. nach Flugmodus)
    // Beim Verlassen der App das Widget auf den neuesten Stand bringen (Einträge, App-Sperre)
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? kick() : updateWidget()));
    // Attacke gelöscht, Daten wiederhergestellt …: verwaiste Wirkungsabfragen entfernen
    const off = onEpisodesChanged(() => {
      syncEffectReminders().catch(() => {});
      updateWidget();
    });
    return () => {
      sub.remove();
      off();
    };
  }, []);

  useEffect(() => {
    configureNotifications().catch(() => {});
    setupQuickActions();
    // Ältere, unbemerkt offen gebliebene Attacken beenden (frühere Versionen erlaubten mehrere)
    closeSupersededEpisodes().catch(() => {});
    // Früher geteilte Berichte und Exporte nicht dauerhaft im Zwischenspeicher lassen
    clearSharedFiles(KEEP_MS);
    // Fälligkeit der Datensicherung bei jedem Start neu berechnen
    scheduleBackupReminder().catch(() => {});
    // Das Antippen einer Erinnerung wird im Tab-Layout behandelt – erst dort gibt es einen Navigator.
    const crash = takeLastCrash();
    if (crash) {
      Alert.alert(
        'Die App wurde unerwartet beendet',
        'Beim letzten Mal ist ein Fehler aufgetreten. Du kannst den Fehlerbericht teilen, damit er behoben werden kann. Er enthält keine Tagebuchdaten.',
        [
          { text: 'Schließen', style: 'cancel' },
          { text: 'Bericht teilen', onPress: () => void Share.share({ message: crash }).catch(() => {}) },
        ],
      );
    }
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
