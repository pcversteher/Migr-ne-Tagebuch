import { addDays, differenceInCalendarDays, format } from 'date-fns';
import type { Prophylaxis } from '@/domain/types';
import { eachDayKey, parseDayKey } from '@/lib/dates';
import type { DaySummary } from './daily';
import { ACUTE_CLASSES } from './medication';

// Wirksamkeit einer Prophylaxe: Vergleich der Kopfschmerz-/Migränetage pro 30 Tage
// vor Beginn (bis zu 90 Tage, frühestens ab Beginn der Aufzeichnung) mit der Zeit
// unter Therapie nach einer Einstellphase von 4 Wochen (die letzten bis zu 90 Tage).
// Üblich ist: Rückgang der Migränetage um ≥ 50 % = „Responder“. Nur Hinweis, keine Bewertung.

export const BASELINE_MAX_DAYS = 90;
export const MIN_WINDOW_DAYS = 28;
export const LATENCY_DAYS = 28;
export const TREATMENT_MAX_DAYS = 90;

export interface Window {
  from: string;
  to: string;
  days: number;
  headacheDays: number;
  migraineDays: number;
  acuteMedDays: number;
  /** jeweils hochgerechnet auf 30 Tage */
  perMonth: { headache: number; migraine: number; acute: number };
}

export type ProphylaxisStatus = 'ok' | 'noBaseline' | 'tooEarly';

export interface ProphylaxisEvaluation {
  status: ProphylaxisStatus;
  baseline: Window | null;
  treatment: Window | null;
  /** Rückgang in Prozent (positiv = weniger Tage), null wenn nicht berechenbar */
  headacheReduction: number | null;
  migraineReduction: number | null;
  responder: boolean | null;
  /** Ab wann (Tag) eine Bewertung möglich ist, falls noch zu früh */
  evaluableFrom: string;
}

const key = (d: Date) => format(d, 'yyyy-MM-dd');

function window(from: string, to: string, byDate: Map<string, DaySummary>): Window {
  const keys = eachDayKey(from, to);
  let headacheDays = 0;
  let migraineDays = 0;
  let acuteMedDays = 0;
  for (const k of keys) {
    const d = byDate.get(k);
    if (!d) continue; // nicht erfasster Tag gilt als kopfschmerzfrei
    if (d.headache) headacheDays += 1;
    if (d.migraine) migraineDays += 1;
    if (d.medClasses.some((c) => ACUTE_CLASSES.includes(c))) acuteMedDays += 1;
  }
  const n = keys.length;
  const per = (v: number) => (n ? (v / n) * 30 : 0);
  return {
    from,
    to,
    days: n,
    headacheDays,
    migraineDays,
    acuteMedDays,
    perMonth: { headache: per(headacheDays), migraine: per(migraineDays), acute: per(acuteMedDays) },
  };
}

const reduction = (before: number, after: number) => (before > 0 ? ((before - after) / before) * 100 : null);

/** Benötigter Datenbereich (frühester Tag) für die Bewertung einer Prophylaxe. */
export function neededFrom(p: Prophylaxis, firstRecorded: string | null): string {
  const start = key(addDays(parseDayKey(p.startDate), -BASELINE_MAX_DAYS));
  return firstRecorded && firstRecorded > start ? firstRecorded : start;
}

export function evaluateProphylaxis(
  p: Prophylaxis,
  days: DaySummary[],
  firstRecorded: string | null,
  today: string,
): ProphylaxisEvaluation {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const start = parseDayKey(p.startDate);
  const evaluableFrom = key(addDays(start, LATENCY_DAYS + MIN_WINDOW_DAYS - 1));

  // Ausgangslage: bis zu 90 Tage vor Beginn, nicht vor der ersten Aufzeichnung
  const baseTo = key(addDays(start, -1));
  const baseFrom = neededFrom(p, firstRecorded);
  const baseline =
    baseFrom <= baseTo && differenceInCalendarDays(parseDayKey(baseTo), parseDayKey(baseFrom)) + 1 >= MIN_WINDOW_DAYS
      ? window(baseFrom, baseTo, byDate)
      : null;

  // Therapie: nach 4 Wochen Einstellphase bis Ende bzw. heute, davon die letzten bis zu 90 Tage
  const endKey = p.endDate && p.endDate < today ? p.endDate : today;
  const treatFromEarliest = key(addDays(start, LATENCY_DAYS));
  let treatment: Window | null = null;
  if (treatFromEarliest <= endKey) {
    const span = differenceInCalendarDays(parseDayKey(endKey), parseDayKey(treatFromEarliest)) + 1;
    if (span >= MIN_WINDOW_DAYS) {
      const from = span > TREATMENT_MAX_DAYS ? key(addDays(parseDayKey(endKey), -(TREATMENT_MAX_DAYS - 1))) : treatFromEarliest;
      treatment = window(from, endKey, byDate);
    }
  }

  if (!treatment) {
    return { status: 'tooEarly', baseline, treatment: null, headacheReduction: null, migraineReduction: null, responder: null, evaluableFrom };
  }
  if (!baseline) {
    return { status: 'noBaseline', baseline: null, treatment, headacheReduction: null, migraineReduction: null, responder: null, evaluableFrom };
  }
  const headacheReduction = reduction(baseline.perMonth.headache, treatment.perMonth.headache);
  const migraineReduction = reduction(baseline.perMonth.migraine, treatment.perMonth.migraine);
  const basis = baseline.perMonth.migraine > 0 ? migraineReduction : headacheReduction;
  return {
    status: 'ok',
    baseline,
    treatment,
    headacheReduction,
    migraineReduction,
    responder: basis == null ? null : basis >= 50,
    evaluableFrom,
  };
}
