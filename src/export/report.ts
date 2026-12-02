import { addDays, format } from 'date-fns';
import { latestQuestionnaires, loadDataset } from '@/db/repo';
import type { QuestionnaireResult, QuestionnaireType } from '@/domain/questionnaires';
import type { Dataset } from '@/domain/types';
import { computeSummary, type Summary } from '@/stats/summary';

export interface RangeData {
  ds: Dataset;
  summary: Summary;
  questionnaires: Record<QuestionnaireType, QuestionnaireResult | null>;
}

/** Lädt Daten, Auswertung und letzte Fragebogen-Ergebnisse für die letzten `days` Tage (inkl. heute). */
export async function loadRange(days: number): Promise<RangeData> {
  const to = new Date();
  const from = addDays(to, -(days - 1));
  from.setHours(0, 0, 0, 0);
  const fromDay = format(from, 'yyyy-MM-dd');
  const toDay = format(to, 'yyyy-MM-dd');
  const [ds, questionnaires] = await Promise.all([
    loadDataset(addDays(from, -4).toISOString(), to.toISOString(), fromDay, toDay),
    latestQuestionnaires(),
  ]);
  return { ds, summary: computeSummary(ds, fromDay, toDay), questionnaires };
}
