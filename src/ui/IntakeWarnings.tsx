import { useEffect, useState } from 'react';
import { startOfMonth } from 'date-fns';
import { listIntakes } from '@/db/repo';
import type { Medication } from '@/domain/types';
import { checkIntake, intakeCheckLines } from '@/stats/medicationLimits';
import { Notice } from './components';

/**
 * Hinweis vor dem Speichern einer Einnahme: Tageshöchstmenge und Einnahmetage im Monat
 * (Übergebrauch). Zeigt nichts, solange alles im Rahmen ist.
 */
export function IntakeWarnings({ meds, at }: { meds: Medication[]; at: Date }) {
  const [lines, setLines] = useState<string[]>([]);
  const ids = meds.map((m) => m.id).join(',');
  const time = at.getTime();

  useEffect(() => {
    let alive = true;
    if (meds.length === 0) {
      setLines([]);
      return;
    }
    const when = new Date(time);
    const monthStart = startOfMonth(when).getTime();
    const from = new Date(Math.min(monthStart, time - 24 * 3600_000));
    listIntakes(from.toISOString(), when.toISOString())
      .then((intakes) => alive && setLines(intakeCheckLines(checkIntake(intakes, meds, when))))
      .catch(() => alive && setLines([]));
    return () => {
      alive = false;
    };
    // meds über ids verglichen, damit ein neues Array mit gleichen Medikamenten nicht neu lädt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, time]);

  if (lines.length === 0) return null;
  return (
    <Notice>
      {lines.map((l) => `• ${l}`).join('\n')}
      {'\n'}Nur ein Hinweis – bei Unsicherheit bitte mit Ärztin, Arzt oder Apotheke sprechen.
    </Notice>
  );
}
