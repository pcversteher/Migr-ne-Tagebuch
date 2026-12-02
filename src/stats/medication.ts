import type { IntakeWithMed, MedicationClass } from '@/domain/types';
import { dayKey, monthKey } from '@/lib/dates';

// Hinweis auf möglichen Medikamentenübergebrauch nach ICHD-3 (8.2):
// Triptane, Ergotamine, Kombinationspräparate, Opioide an ≥ 10 Tagen/Monat,
// einfache Schmerzmittel/NSAR an ≥ 15 Tagen/Monat, oder verschiedene Klassen
// zusammen an ≥ 10 Tagen/Monat. Nur Hinweis – bitte mit Ärztin/Arzt besprechen.

export const TEN_DAY_CLASSES: MedicationClass[] = ['triptan', 'ergotamine', 'combination', 'opioid'];
export const FIFTEEN_DAY_CLASSES: MedicationClass[] = ['simpleAnalgesic', 'nsaid'];
export const ACUTE_CLASSES: MedicationClass[] = [...TEN_DAY_CLASSES, ...FIFTEEN_DAY_CLASSES];

export interface OveruseWarning {
  month: string;
  kind: 'tenDay' | 'fifteenDay' | 'combined';
  days: number;
  threshold: number;
  classes: MedicationClass[];
}

export interface MonthMedication {
  month: string;
  acuteDays: number;
  daysByClass: Partial<Record<MedicationClass, number>>;
}

export function medicationByMonth(intakes: IntakeWithMed[]): MonthMedication[] {
  const byMonth = new Map<string, { all: Set<string>; byClass: Map<MedicationClass, Set<string>> }>();
  for (const i of intakes) {
    const day = dayKey(i.takenAt);
    const m = monthKey(day);
    if (!byMonth.has(m)) byMonth.set(m, { all: new Set(), byClass: new Map() });
    const bucket = byMonth.get(m)!;
    if (ACUTE_CLASSES.includes(i.medClass)) bucket.all.add(day);
    if (!bucket.byClass.has(i.medClass)) bucket.byClass.set(i.medClass, new Set());
    bucket.byClass.get(i.medClass)!.add(day);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, b]) => ({
      month,
      acuteDays: b.all.size,
      daysByClass: Object.fromEntries([...b.byClass.entries()].map(([c, s]) => [c, s.size])),
    }));
}

function daysOf(intakes: IntakeWithMed[], classes: MedicationClass[]): Set<string> {
  return new Set(intakes.filter((i) => classes.includes(i.medClass)).map((i) => dayKey(i.takenAt)));
}

export function overuseWarnings(intakes: IntakeWithMed[]): OveruseWarning[] {
  const months = new Map<string, IntakeWithMed[]>();
  for (const i of intakes) {
    const m = monthKey(dayKey(i.takenAt));
    if (!months.has(m)) months.set(m, []);
    months.get(m)!.push(i);
  }
  const out: OveruseWarning[] = [];
  for (const [month, list] of [...months.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    let flagged = false;
    for (const c of TEN_DAY_CLASSES) {
      const n = daysOf(list, [c]).size;
      if (n >= 10) {
        out.push({ month, kind: 'tenDay', days: n, threshold: 10, classes: [c] });
        flagged = true;
      }
    }
    const simple = daysOf(list, FIFTEEN_DAY_CLASSES).size;
    if (simple >= 15) {
      out.push({ month, kind: 'fifteenDay', days: simple, threshold: 15, classes: FIFTEEN_DAY_CLASSES });
      flagged = true;
    }
    if (!flagged) {
      const all = daysOf(list, ACUTE_CLASSES).size;
      if (all >= 10) {
        const used = ACUTE_CLASSES.filter((c) => list.some((i) => i.medClass === c));
        if (used.length > 1) out.push({ month, kind: 'combined', days: all, threshold: 10, classes: used });
      }
    }
  }
  return out;
}

export interface MedEffectiveness {
  name: string;
  medClass: MedicationClass;
  count: number;
  good: number;
  moderate: number;
  none: number;
  unrated: number;
}

export function effectiveness(intakes: IntakeWithMed[]): MedEffectiveness[] {
  const map = new Map<string, MedEffectiveness>();
  for (const i of intakes) {
    const key = `${i.medicationId}`;
    if (!map.has(key)) {
      map.set(key, { name: i.medName, medClass: i.medClass, count: 0, good: 0, moderate: 0, none: 0, unrated: 0 });
    }
    const m = map.get(key)!;
    m.count += 1;
    if (i.effect === 'good') m.good += 1;
    else if (i.effect === 'moderate') m.moderate += 1;
    else if (i.effect === 'none') m.none += 1;
    else m.unrated += 1;
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}
