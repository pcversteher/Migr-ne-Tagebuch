import { Platform } from 'react-native';
import { endOfDay, startOfDay } from 'date-fns';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { getDayLog, getOpenEpisode, listEntries, listIntakes } from '@/db/repo';
import { attackHref, widgetStatusLine } from '@/domain/widgetStatus';
import { dayKey } from '@/lib/dates';
import { getLockSettings } from '@/services/appLock';
import { quickWidget, WIDGET_NAME, type QuickWidgetProps } from './QuickWidget';

/** Liest den aktuellen Stand für das Widget. Bei Fehlern nur die Knöpfe, ohne Status. */
export async function loadWidgetProps(now = new Date()): Promise<QuickWidgetProps> {
  try {
    const from = startOfDay(now).toISOString();
    const to = endOfDay(now).toISOString();
    const [lock, open, log, entries, intakes] = await Promise.all([
      getLockSettings(),
      getOpenEpisode(),
      getDayLog(dayKey(now)),
      listEntries(from, to),
      listIntakes(from, to),
    ]);
    const openSince = open?.startAt ?? null;
    const recordedToday = !!log || entries.length > 0 || intakes.length > 0;
    return {
      status: widgetStatusLine({ locked: lock.enabled, openSince, recordedToday }, now),
      attackHref: attackHref(openSince),
    };
  } catch {
    return { status: null, attackHref: '/entry' };
  }
}

export async function renderQuickWidget() {
  return quickWidget(await loadWidgetProps());
}

/** Aktualisiert das Widget, falls es auf dem Startbildschirm liegt (nur Android). */
export async function updateWidget() {
  if (Platform.OS !== 'android') return;
  try {
    await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: renderQuickWidget });
  } catch {
    // Widget ist ein Komfort – die App darf daran nicht scheitern
  }
}
