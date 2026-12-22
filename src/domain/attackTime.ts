import { dayKey } from '@/lib/dates';

// Zeitliche Einordnung von Attacken: Nachgetragene Attacken sollen nicht als „läuft“ gelten,
// ein vergessenes Ende nicht als „jetzt“ vorgeschlagen werden und es soll nie mehr als eine
// Attacke gleichzeitig laufen.

/** So lange nach dem letzten Eintrag gilt eine offene Attacke noch als wahrscheinlich laufend. */
export const STALE_MS = 24 * 3600_000;

export interface OpenAttack {
  startAt: string;
  /** Zeitpunkt des letzten Verlaufseintrags (ohne Einträge: Beginn) */
  lastAt: string;
}

/** Liegt der Zeitpunkt so weit zurück, dass die Attacke vermutlich vorbei ist? */
export function probablyOver(time: Date, now: Date, backfillDay?: string): boolean {
  if (backfillDay && backfillDay < dayKey(now)) return true;
  return now.getTime() - time.getTime() > STALE_MS;
}

/** Offene Attacke, zu der es seit über 24 Stunden keinen Eintrag gibt (Beenden vergessen?). */
export function isStale(lastAt: string, now: Date): boolean {
  return now.getTime() - new Date(lastAt).getTime() > STALE_MS;
}

/** Vorschlag für das Ende: jetzt, bei länger zurückliegendem letzten Eintrag dessen Zeitpunkt. */
export function suggestedEnd(lastAt: string, now: Date): Date {
  return isStale(lastAt, now) ? new Date(lastAt) : now;
}

/** Wie ein neuer Eintrag zur bereits laufenden Attacke steht. */
export function relationToOpen(open: OpenAttack | null, time: Date): 'none' | 'before' | 'likely' | 'possible' {
  if (!open) return 'none';
  if (time.getTime() < new Date(open.startAt).getTime()) return 'before';
  return time.getTime() - new Date(open.lastAt).getTime() > STALE_MS ? 'possible' : 'likely';
}
