import type { Episode, SymptomEntry } from '@/domain/types';
import { minutesBetween } from '@/lib/dates';

// Merkmale angelehnt an ICHD-3 (Migräne ohne Aura, Kriterien C und D).
// Dient nur als Hinweis für das Arztgespräch – keine Diagnose.

export interface EpisodeFeatures {
  maxIntensity: number;
  unilateral: boolean;
  pulsating: boolean;
  moderateOrSevere: boolean;
  worseWithActivity: boolean;
  nauseaOrVomiting: boolean;
  photoAndPhono: boolean;
  aura: boolean;
  /** null, solange die Attacke läuft oder wenn das Ende unbekannt ist (Ende = Beginn) */
  durationMin: number | null;
  /** C (≥ 2 von 4 Schmerzmerkmalen) und D (≥ 1 Begleitmerkmal) erfüllt */
  meetsMigraineFeatures: boolean;
}

export function episodeFeatures(episode: Episode, entries: SymptomEntry[]): EpisodeFeatures {
  const es = entries.filter((e) => e.episodeId === episode.id);
  const any = (f: (e: SymptomEntry) => boolean) => es.some(f);
  const maxIntensity = es.reduce((m, e) => Math.max(m, e.intensity), 0);
  const unilateral = any((e) => e.locations.includes('left') || e.locations.includes('right'));
  const pulsating = any((e) => e.qualities.includes('pulsating'));
  const moderateOrSevere = maxIntensity >= 4;
  const worseWithActivity = any((e) => e.worseWithActivity);
  const nauseaOrVomiting = any((e) => e.nausea || e.vomiting);
  const photoAndPhono = any((e) => e.photophobia) && any((e) => e.phonophobia);
  const c = [unilateral, pulsating, moderateOrSevere, worseWithActivity].filter(Boolean).length >= 2;
  const d = nauseaOrVomiting || photoAndPhono;
  return {
    maxIntensity,
    unilateral,
    pulsating,
    moderateOrSevere,
    worseWithActivity,
    nauseaOrVomiting,
    photoAndPhono,
    aura: any((e) => e.aura.length > 0),
    durationMin: episode.endAt ? minutesBetween(episode.startAt, episode.endAt) || null : null,
    meetsMigraineFeatures: maxIntensity > 0 && c && d,
  };
}
