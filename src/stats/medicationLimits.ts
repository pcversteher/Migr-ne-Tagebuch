import type { IntakeWithMed, Medication, MedicationClass } from '@/domain/types';
import { dayKey, monthKey } from '@/lib/dates';
import { ACUTE_CLASSES, FIFTEEN_DAY_CLASSES, TEN_DAY_CLASSES } from './medication';

// Warnungen beim Eintragen einer Einnahme – bevor eine Grenze überschritten wird:
// 1. Einnahmetage im Kalendermonat (10/15-Tage-Regel nach ICHD-3, wie in der Auswertung)
// 2. Einnahmen desselben Medikaments in den letzten 24 Stunden (vom Nutzer hinterlegte Höchstmenge)
// Nur Hinweise – die App verhindert nichts.

export type LimitLevel = 'ok' | 'near' | 'reached' | 'over';

export interface MonthLimit {
  /** Kurzbezeichnung der Gruppe, z. B. „Triptane“ */
  group: string;
  /** Einnahmetage im Monat einschließlich der geplanten Einnahme */
  days: number;
  threshold: number;
  level: LimitLevel;
  /** true, wenn die geplante Einnahme einen neuen Einnahmetag ergibt */
  newDay: boolean;
}

export interface DoseLimit {
  medName: string;
  /** Einnahmen in den 24 Stunden vor dem Zeitpunkt, einschließlich der geplanten */
  count: number;
  max: number;
  level: LimitLevel;
}

const CLASS_GROUP: Partial<Record<MedicationClass, string>> = {
  triptan: 'Triptane',
  ergotamine: 'Ergotamine',
  combination: 'Kombinationspräparate',
  opioid: 'Opioide',
};

/** Ab wie vielen Tagen unter der Grenze gewarnt wird. */
export const NEAR_MARGIN = 2;

function level(value: number, limit: number, margin: number): LimitLevel {
  if (value > limit) return 'over';
  if (value === limit) return 'reached';
  if (value >= limit - margin) return 'near';
  return 'ok';
}

const worst = (a: LimitLevel, b: LimitLevel): LimitLevel => {
  const rank: Record<LimitLevel, number> = {
    ok: 0,
    near: 1,
    reached: 2,
    over: 3,
  };
  return rank[a] >= rank[b] ? a : b;
};

function daysWith(intakes: IntakeWithMed[], classes: MedicationClass[], month: string): Set<string> {
  return new Set(
    intakes
      .filter((i) => classes.includes(i.medClass))
      .map((i) => dayKey(i.takenAt))
      .filter((d) => monthKey(d) === month),
  );
}

/**
 * Einnahmetage im Monat des Zeitpunkts, wenn die Medikamente `classes` zum Zeitpunkt `at`
 * genommen werden. Liefert nur Gruppen, die für diese Einnahme relevant sind.
 */
export function monthLimits(intakes: IntakeWithMed[], classes: MedicationClass[], at: Date): MonthLimit[] {
  const day = dayKey(at);
  const month = monthKey(day);
  const out: MonthLimit[] = [];
  const add = (group: string, groupClasses: MedicationClass[], threshold: number) => {
    const set = daysWith(intakes, groupClasses, month);
    const newDay = !set.has(day);
    set.add(day);
    out.push({
      group,
      days: set.size,
      threshold,
      level: level(set.size, threshold, NEAR_MARGIN),
      newDay,
    });
  };

  for (const c of TEN_DAY_CLASSES) {
    if (classes.includes(c)) add(CLASS_GROUP[c] ?? c, [c], 10);
  }
  if (classes.some((c) => FIFTEEN_DAY_CLASSES.includes(c))) {
    add('Einfache Schmerzmittel / NSAR', FIFTEEN_DAY_CLASSES, 15);
  }
  if (classes.some((c) => ACUTE_CLASSES.includes(c))) {
    // Verschiedene Akutmedikamente zusammen – nur relevant, wenn mehr als eine Klasse im Spiel ist
    const used = new Set([
      ...intakes.filter((i) => monthKey(dayKey(i.takenAt)) === month).map((i) => i.medClass),
      ...classes,
    ]);
    if ([...used].filter((c) => ACUTE_CLASSES.includes(c)).length > 1) {
      add('Akutmedikamente zusammen', ACUTE_CLASSES, 10);
    }
  }
  return out;
}

/** Einnahmen desselben Medikaments in den 24 Stunden vor `at` (inklusive der geplanten). */
export function doseLimit(intakes: IntakeWithMed[], med: Medication, at: Date, planned = 1): DoseLimit | null {
  if (!med.maxPerDay || med.maxPerDay < 1) return null;
  const from = at.getTime() - 24 * 3600_000;
  const count =
    intakes.filter((i) => {
      if (i.medicationId !== med.id) return false;
      const t = new Date(i.takenAt).getTime();
      return t > from && t <= at.getTime();
    }).length + planned;
  return {
    medName: med.name,
    count,
    max: med.maxPerDay,
    level: level(count, med.maxPerDay, 0),
  };
}

export interface IntakeCheck {
  month: MonthLimit[];
  dose: DoseLimit[];
  level: LimitLevel;
}

/** Alle Hinweise für eine geplante Einnahme der Medikamente `meds` zum Zeitpunkt `at`. */
export function checkIntake(intakes: IntakeWithMed[], meds: Medication[], at: Date): IntakeCheck {
  const month = monthLimits(
    intakes,
    meds.map((m) => m.medClass),
    at,
  );
  const dose = meds.map((m) => doseLimit(intakes, m, at)).filter((d): d is DoseLimit => d != null);
  const all = [...month.map((m) => m.level), ...dose.map((d) => d.level)];
  return { month, dose, level: all.reduce(worst, 'ok' as LimitLevel) };
}

/** Lesbare Hinweiszeilen; leer, wenn nichts zu beachten ist. */
export function intakeCheckLines(c: IntakeCheck): string[] {
  const lines: string[] = [];
  for (const d of c.dose) {
    if (d.level === 'over')
      lines.push(`${d.medName}: das wäre die ${d.count}. Einnahme in 24 Stunden – deine Höchstmenge ist ${d.max}.`);
    else if (d.level === 'reached')
      lines.push(
        `${d.medName}: das ist die ${d.count}. Einnahme in 24 Stunden – damit ist deine Höchstmenge (${d.max}) erreicht.`,
      );
  }
  for (const m of c.month) {
    if (m.level === 'ok') continue;
    const tag = m.newDay ? `der ${m.days}. Einnahmetag` : `Tag ${m.days} (an diesem Tag schon gezählt)`;
    if (m.level === 'near')
      lines.push(`${m.group}: ${tag} in diesem Monat – Grenze für Übergebrauch: ${m.threshold} Tage.`);
    else if (m.level === 'reached')
      lines.push(`${m.group}: ${tag} in diesem Monat – die Grenze von ${m.threshold} Tagen ist erreicht.`);
    else lines.push(`${m.group}: ${tag} in diesem Monat – über der Grenze von ${m.threshold} Tagen.`);
  }
  return lines;
}
