import { addDays, endOfMonth, startOfMonth } from 'date-fns';
import { firstRecordedDay, latestQuestionnaires, listIntakes, loadDataset } from '@/db/repo';
import type { QuestionnaireResult, QuestionnaireType } from '@/domain/questionnaires';
import type { Dataset } from '@/domain/types';
import { parseDayKey } from '@/lib/dates';
import { canCompare, lastDays, previousPeriod, type Period } from '@/stats/compare';
import { computeSummary, type Summary } from '@/stats/summary';

export interface RangeData {
  period: Period;
  ds: Dataset;
  summary: Summary;
  /** Auswertung des gleich langen Zeitraums davor (nur wenn dafür schon Daten erfasst waren) */
  previous: Summary | null;
  questionnaires: Record<QuestionnaireType, QuestionnaireResult | null>;
}

/** Zeitraum als Anzahl Tage bis heute oder als Von–Bis. */
export type RangeSpec = number | Period;

export const toPeriod = (r: RangeSpec): Period => (typeof r === 'number' ? lastDays(r) : r);

/** Daten eines Zeitraums; etwas Puffer vorne, damit Attacken über Mitternacht erfasst werden. */
function loadPeriodData(p: Period): Promise<Dataset> {
  const from = parseDayKey(p.fromDay);
  const to = parseDayKey(p.toDay);
  to.setHours(23, 59, 59, 999);
  return loadDataset(addDays(from, -4).toISOString(), to.toISOString(), p.fromDay, p.toDay);
}

/** Lädt Daten, Auswertung (samt Vorzeitraum) und letzte Fragebogen-Ergebnisse für einen Zeitraum. */
export async function loadPeriod(range: RangeSpec): Promise<RangeData> {
  const period = toPeriod(range);
  const [ds, first, questionnaires, monthIntakes] = await Promise.all([
    loadPeriodData(period),
    firstRecordedDay(),
    latestQuestionnaires(),
    // Übergebrauch zählt je Kalendermonat, auch wenn der Zeitraum mitten im Monat beginnt oder endet
    listIntakes(
      startOfMonth(parseDayKey(period.fromDay)).toISOString(),
      endOfMonth(parseDayKey(period.toDay)).toISOString(),
    ),
  ]);
  let previous: Summary | null = null;
  if (canCompare(period, first)) {
    const prev = previousPeriod(period);
    previous = computeSummary(await loadPeriodData(prev), prev.fromDay, prev.toDay);
  }
  return { period, ds, summary: computeSummary(ds, period.fromDay, period.toDay, monthIntakes), previous, questionnaires };
}

/** Die letzten `days` Tage (inkl. heute). */
export function loadRange(days: number): Promise<RangeData> {
  return loadPeriod(days);
}
