// Standardisierte Fragebögen zur Beeinträchtigung durch Kopfschmerz.
//
// WICHTIG vor einer Veröffentlichung der App:
// – HIT-6™ ist urheberrechtlich geschützt (QualityMetric / Optum). Die Nutzung in
//   Software braucht eine Lizenz, und es muss die offizielle validierte deutsche Fassung
//   verwendet werden. Die Formulierungen hier sind eine eigene, nicht validierte Übersetzung.
// – MIDAS (Stewart/Lipton) ist für die klinische Nutzung frei verfügbar; auch hier sollte
//   die validierte deutsche Fassung übernommen werden.

export type QuestionnaireType = 'midas' | 'hit6';

/**
 * Welche Fragebögen neu ausgefüllt werden können. HIT-6 bleibt aus, bis eine Lizenz und die
 * validierte deutsche Fassung vorliegen (siehe docs/fragebogen-lizenzen.md). Bereits
 * gespeicherte Ergebnisse bleiben sichtbar und erscheinen weiter im Bericht.
 */
export const QUESTIONNAIRE_ENABLED: Record<QuestionnaireType, boolean> = { midas: true, hit6: false };

/** Quellenangabe für MIDAS (vor Veröffentlichung mit der offiziellen Fassung abgleichen). */
export const MIDAS_SOURCE = 'MIDAS-Fragebogen nach Stewart & Lipton, © Innovative Medical Research Inc., 1997.';

export interface QuestionnaireResult {
  id: number;
  type: QuestionnaireType;
  completedAt: string;
  answers: number[];
  score: number;
  grade: string;
}

// ---------- MIDAS (letzte 3 Monate) ----------

export const MIDAS_ITEMS = [
  'An wie vielen Tagen in den letzten 3 Monaten haben Sie wegen Kopfschmerzen bei der Arbeit oder in der Schule/Ausbildung gefehlt?',
  'An wie vielen Tagen in den letzten 3 Monaten war Ihre Leistungsfähigkeit bei der Arbeit oder in der Schule wegen Kopfschmerzen um die Hälfte oder mehr eingeschränkt? (Tage aus Frage 1 nicht mitzählen)',
  'An wie vielen Tagen in den letzten 3 Monaten konnten Sie wegen Kopfschmerzen keine Hausarbeit erledigen?',
  'An wie vielen Tagen in den letzten 3 Monaten war Ihre Leistungsfähigkeit bei der Hausarbeit wegen Kopfschmerzen um die Hälfte oder mehr eingeschränkt? (Tage aus Frage 3 nicht mitzählen)',
  'An wie vielen Tagen in den letzten 3 Monaten haben Sie wegen Kopfschmerzen an Familien-, sozialen oder Freizeitaktivitäten nicht teilgenommen?',
];

/** Zusatzfragen A und B fließen nicht in den Punktwert ein. */
export const MIDAS_EXTRA = {
  a: 'An wie vielen Tagen in den letzten 3 Monaten hatten Sie Kopfschmerzen?',
  b: 'Wie stark waren diese Kopfschmerzen durchschnittlich? (0 = keine Schmerzen, 10 = stärkste vorstellbare Schmerzen)',
};

export const MIDAS_GRADES = [
  { grade: 'I', max: 5, label: 'keine oder geringe Beeinträchtigung' },
  { grade: 'II', max: 10, label: 'leichte Beeinträchtigung' },
  { grade: 'III', max: 20, label: 'mäßige Beeinträchtigung' },
  { grade: 'IV', max: Infinity, label: 'schwere Beeinträchtigung' },
];

/** answers: [Frage1..Frage5, A, B] – Punktwert = Summe der Fragen 1–5 (je 0–90 Tage). */
export function scoreMidas(answers: number[]): { score: number; grade: string; label: string } {
  const score = answers.slice(0, 5).reduce((s, v) => s + clamp(v, 0, 90), 0);
  const g = MIDAS_GRADES.find((x) => score <= x.max)!;
  return { score, grade: g.grade, label: g.label };
}

// ---------- HIT-6 (6 Fragen) ----------

export const HIT6_ITEMS = [
  'Wenn Sie Kopfschmerzen haben, wie oft sind die Schmerzen stark?',
  'Wie oft schränken Kopfschmerzen Ihre Fähigkeit ein, normale tägliche Aktivitäten auszuführen (z. B. Hausarbeit, Arbeit, Schule, soziale Aktivitäten)?',
  'Wenn Sie Kopfschmerzen haben, wie oft wünschen Sie sich, Sie könnten sich hinlegen?',
  'Wie oft haben Sie sich in den letzten 4 Wochen wegen Ihrer Kopfschmerzen zu müde gefühlt, um zu arbeiten oder Ihren täglichen Aktivitäten nachzugehen?',
  'Wie oft waren Sie in den letzten 4 Wochen wegen Ihrer Kopfschmerzen gereizt oder hatten genug von allem?',
  'Wie oft haben Kopfschmerzen in den letzten 4 Wochen Ihre Konzentrationsfähigkeit bei der Arbeit oder bei täglichen Aktivitäten eingeschränkt?',
];

export const HIT6_OPTIONS = [
  { label: 'Nie', points: 6 },
  { label: 'Selten', points: 8 },
  { label: 'Manchmal', points: 10 },
  { label: 'Sehr oft', points: 11 },
  { label: 'Immer', points: 13 },
];

export const HIT6_GRADES = [
  { grade: '≤ 49', max: 49, label: 'keine oder geringe Beeinträchtigung' },
  { grade: '50–55', max: 55, label: 'einige Beeinträchtigung' },
  { grade: '56–59', max: 59, label: 'deutliche Beeinträchtigung' },
  { grade: '≥ 60', max: Infinity, label: 'schwere Beeinträchtigung' },
];

/** answers: Punktwerte je Frage (6, 8, 10, 11 oder 13). Summe 36–78. */
export function scoreHit6(answers: number[]): { score: number; grade: string; label: string } {
  if (answers.length !== 6) throw new Error('HIT-6 braucht 6 Antworten');
  const valid = new Set(HIT6_OPTIONS.map((o) => o.points));
  if (answers.some((a) => !valid.has(a))) throw new Error('Ungültige HIT-6-Antwort');
  const score = answers.reduce((s, v) => s + v, 0);
  const g = HIT6_GRADES.find((x) => score <= x.max)!;
  return { score, grade: g.grade, label: g.label };
}

export function gradeLabel(type: QuestionnaireType, score: number): string {
  return type === 'midas'
    ? MIDAS_GRADES.find((x) => score <= x.max)!.label
    : HIT6_GRADES.find((x) => score <= x.max)!.label;
}

export const QUESTIONNAIRE_INFO: Record<QuestionnaireType, { title: string; period: string; intervalDays: number }> = {
  midas: { title: 'MIDAS – Beeinträchtigung durch Migräne', period: 'letzte 3 Monate', intervalDays: 90 },
  hit6: { title: 'HIT-6 – Auswirkungen von Kopfschmerzen', period: 'letzte 4 Wochen', intervalDays: 28 },
};

/** Fällig, wenn noch nie ausgefüllt oder das empfohlene Intervall abgelaufen ist. */
export function isDue(type: QuestionnaireType, last: QuestionnaireResult | null, now = new Date()): boolean {
  if (!last) return true;
  const days = (now.getTime() - new Date(last.completedAt).getTime()) / 86400_000;
  return days >= QUESTIONNAIRE_INFO[type].intervalDays;
}

function clamp(v: number, min: number, max: number) {
  if (!Number.isFinite(v)) return 0;
  return Math.min(max, Math.max(min, Math.round(v)));
}
