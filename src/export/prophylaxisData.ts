import { endOfDay } from 'date-fns';
import { firstRecordedDay, listProphylaxis, loadDataset } from '@/db/repo';
import type { Prophylaxis } from '@/domain/types';
import { dayKey, parseDayKey } from '@/lib/dates';
import { buildDays } from '@/stats/daily';
import { evaluateProphylaxis, neededFrom, type ProphylaxisEvaluation } from '@/stats/prophylaxis';

export interface ProphylaxisWithEval {
  item: Prophylaxis;
  evaluation: ProphylaxisEvaluation;
}

/** Lädt alle Dauermedikationen samt Vorher-Nachher-Bewertung. */
export async function loadProphylaxisEvaluations(): Promise<ProphylaxisWithEval[]> {
  const items = await listProphylaxis();
  if (items.length === 0) return [];
  const first = await firstRecordedDay();
  const today = dayKey(new Date());
  const fromDay = items.map((p) => neededFrom(p, first)).reduce((a, b) => (a < b ? a : b));
  const from = parseDayKey(fromDay);
  const ds = await loadDataset(
    new Date(from.getTime() - 4 * 86400_000).toISOString(),
    endOfDay(new Date()).toISOString(),
    fromDay,
    today,
  );
  const days = buildDays(ds, fromDay, today);
  return items.map((item) => ({ item, evaluation: evaluateProphylaxis(item, days, first, today) }));
}
