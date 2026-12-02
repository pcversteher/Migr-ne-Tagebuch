import { addDays } from 'date-fns';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { getSetting, setSetting } from '@/db/repo';
import { getHomeLocation } from './location';
import { getReminderSettings, REMINDER_CHANNEL } from './reminders';
import { fetchBiowetter } from './weather/dwdBiowetter';
import { forecastStimulus, planWarning, riskLevel, riskReasons, shouldWarn } from './weather/forecastRisk';
import { fetchHourly } from './weather/openMeteo';

// Vorwarnung am Vorabend, wenn morgen ein starker Wetterreiz oder hohes DWD-Biowetter erwartet wird.
// Geprüft wird beim Öffnen der App und – soweit das System es zulässt – im Hintergrund (etwa stündlich).
// Die Benachrichtigung wird für heute zur gewählten Stunde geplant und bei jeder Prüfung
// ersetzt oder zurückgezogen, falls sich die Vorhersage ändert.

const TASK = 'weather-warning-check';
const NOTIFICATION_ID = 'weather-warning';
const STATE_KEY = 'weatherWarning';

interface WarningState {
  forDay: string;
  notifyAt: string;
}

// Muss beim Laden des Moduls (im globalen Bereich) definiert werden, damit das System die Aufgabe findet.
TaskManager.defineTask(TASK, async () => {
  try {
    await checkWeatherWarning();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Meldet die Hintergrundprüfung an oder ab (je nach Einstellung). */
export async function syncWeatherTask(enabled: boolean) {
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(TASK);
    if (enabled && !registered) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 60 });
    if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(TASK);
  } catch {
    // z. B. in Expo Go oder wenn das System Hintergrundaufgaben nicht erlaubt – Prüfung beim Öffnen genügt dann
  }
}

async function cancelPending(state: WarningState | null, now: Date) {
  if (state && new Date(state.notifyAt) > now) {
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_ID).catch(() => {});
    await setSetting(STATE_KEY, null);
  }
}

/** Prüft die Vorhersage für morgen und plant/ersetzt/entfernt die Vorwarnung. */
export async function checkWeatherWarning(now = new Date()) {
  const settings = await getReminderSettings();
  const state = await getSetting<WarningState | null>(STATE_KEY, null);
  if (!settings.weatherEnabled) {
    await cancelPending(state, now);
    return;
  }
  const delivered = state && new Date(state.notifyAt) <= now ? state.forDay : null;
  const plan = planWarning(now, settings.weatherHour, delivered);
  if (!plan) return;

  const loc = await getHomeLocation();
  if (!loc) return;
  const tomorrow = addDays(now, 1);
  tomorrow.setHours(23, 0, 0, 0);
  const data = await fetchHourly(loc.lat, loc.lon, tomorrow);
  const stimulus = forecastStimulus(data, plan.forDay);

  let bioLevel: number | null = null;
  let bioText: string | null = null;
  if (loc.dwdZone) {
    for (const h of [9, 15]) {
      const at = new Date(tomorrow);
      at.setHours(h, 0, 0, 0);
      const bio = await fetchBiowetter(loc.dwdZone, at).catch(() => null);
      if (bio && (bioLevel == null || bio.level > bioLevel)) {
        bioLevel = bio.level;
        bioText = bio.text;
      }
    }
  }

  const level = riskLevel(stimulus.index, bioLevel);
  if (!shouldWarn(level, settings.weatherThreshold)) {
    await cancelPending(state, now);
    return;
  }

  const reasons = riskReasons(stimulus, bioLevel != null && bioLevel >= 1 ? bioText : null);
  await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: NOTIFICATION_ID,
    content: {
      title: level === 'high' ? 'Morgen starker Wetterreiz' : 'Morgen Wetterreiz möglich',
      body: `${reasons.join(' · ') || 'Wetterumschwung erwartet'}. Denk an genug Schlaf, Trinken und deine Akutmedikation.`,
      data: { url: '/' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: plan.notifyAt, channelId: REMINDER_CHANNEL },
  });
  await setSetting(STATE_KEY, { forDay: plan.forDay, notifyAt: plan.notifyAt.toISOString() } satisfies WarningState);
}
