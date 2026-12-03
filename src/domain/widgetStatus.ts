import { format, isSameDay, subDays } from 'date-fns';

// Inhalt des Startbildschirm-Widgets (Android). Das Widget ist für jeden sichtbar,
// der das Handy in die Hand nimmt – deshalb zeigt es bei aktiver App-Sperre keinen Status.

export interface WidgetState {
  /** App-Sperre eingeschaltet */
  locked: boolean;
  /** Beginn der laufenden Attacke (ISO) oder null */
  openSince: string | null;
  /** Für heute gibt es schon einen Eintrag (Attacke, Medikament oder Tagesangaben) */
  recordedToday: boolean;
}

export function widgetStatusLine(s: WidgetState, now = new Date()): string | null {
  if (s.locked) return null;
  if (s.openSince) {
    const start = new Date(s.openSince);
    if (Number.isNaN(start.getTime())) return 'Attacke läuft';
    const time = format(start, 'HH:mm');
    if (isSameDay(start, now)) return `Attacke läuft seit ${time}`;
    if (isSameDay(start, subDays(now, 1))) return `Attacke läuft seit gestern ${time}`;
    return `Attacke läuft seit ${format(start, 'dd.MM.')} ${time}`;
  }
  return s.recordedToday ? 'Heute schon eingetragen' : 'Heute noch nichts eingetragen';
}

/** Ziel des Knopfs „Kopfschmerz“: läuft schon eine Attacke, ist die Startseite der kürzeste Weg. */
export function attackHref(openSince: string | null): string {
  return openSince ? '/' : '/entry';
}
