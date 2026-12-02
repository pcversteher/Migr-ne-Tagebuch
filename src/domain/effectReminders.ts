// Wirkungsabfrage nach einer Medikamenteneinnahme: welche Benachrichtigungen geplant sein sollten.
// Wird beim App-Start, beim Zurückkehren in die App und nach Änderungen abgeglichen, damit
// gelöschte oder schon bewertete Einnahmen keine Erinnerung mehr auslösen und fehlende
// (z. B. nach dem Einschalten der Option) nachgeplant werden.

export const EFFECT_DELAY_MS = 2 * 3600_000;
/** Erinnerungen, die in weniger als einer Minute fällig wären, werden nicht mehr geplant. */
const MIN_LEAD_MS = 60_000;

export const effectReminderId = (intakeId: number) => `intake-${intakeId}`;
export const isEffectReminderId = (id: string) => id.startsWith('intake-');

export interface PendingIntake {
  id: number;
  takenAt: string;
  effect: string | null;
  medName: string;
}

export interface EffectPlan {
  schedule: { id: string; intakeId: number; medName: string; date: Date }[];
  cancel: string[];
}

/** Zeitpunkt der Abfrage oder null, wenn sie nicht (mehr) geplant werden soll. */
export function effectReminderDate(takenAt: string, now: Date): Date | null {
  const t = new Date(takenAt).getTime();
  if (!Number.isFinite(t)) return null;
  const date = new Date(t + EFFECT_DELAY_MS);
  return date.getTime() > now.getTime() + MIN_LEAD_MS ? date : null;
}

/**
 * Abgleich zwischen den Einnahmen der letzten 2 Stunden und den geplanten Benachrichtigungen.
 * `scheduled` sind die Kennungen aller geplanten Benachrichtigungen (fremde werden ignoriert).
 */
export function planEffectReminders(
  enabled: boolean,
  intakes: PendingIntake[],
  scheduled: string[],
  now: Date,
): EffectPlan {
  const ours = scheduled.filter(isEffectReminderId);
  if (!enabled) return { schedule: [], cancel: ours };
  const wanted = new Map<string, EffectPlan['schedule'][number]>();
  for (const i of intakes) {
    if (i.effect) continue;
    const date = effectReminderDate(i.takenAt, now);
    if (date) wanted.set(effectReminderId(i.id), { id: effectReminderId(i.id), intakeId: i.id, medName: i.medName, date });
  }
  const have = new Set(ours);
  return {
    schedule: [...wanted.values()].filter((w) => !have.has(w.id)),
    cancel: ours.filter((id) => !wanted.has(id)),
  };
}

/** Wann die nächste noch unbewertete Einnahme 2 Stunden alt wird (für das Neuladen der Startseite). */
export function nextEffectDue(intakes: PendingIntake[], now: Date): Date | null {
  let next: number | null = null;
  for (const i of intakes) {
    if (i.effect) continue;
    const due = new Date(i.takenAt).getTime() + EFFECT_DELAY_MS;
    if (due > now.getTime() && (next == null || due < next)) next = due;
  }
  return next == null ? null : new Date(next);
}
