import type { Dataset, Episode, IntakeWithMed, MedicationClass, SymptomEntry } from '@/domain/types';

/** Lokale Zeit -> ISO, damit Tests unabhängig von der Zeitzone sind. */
export const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString();

let nextId = 1;

export function episode(p: Partial<Episode> & { startAt: string }): Episode {
  return { id: nextId++, endAt: null, headacheType: 'unclear', notes: '', ...p };
}

export function entry(ep: Episode, p: Partial<SymptomEntry> & { recordedAt: string }): SymptomEntry {
  return {
    id: nextId++,
    episodeId: ep.id,
    intensity: 5,
    locations: [],
    qualities: [],
    worseWithActivity: false,
    nausea: false,
    vomiting: false,
    photophobia: false,
    phonophobia: false,
    osmophobia: false,
    aura: [],
    extraSymptoms: [],
    visualHallucination: false,
    visualDetails: [],
    visualNote: '',
    acousticHallucination: false,
    acousticDetails: [],
    acousticNote: '',
    otherSymptoms: [],
    impairment: 'none',
    note: '',
    ...p,
  };
}

export function intake(takenAt: string, medClass: MedicationClass, medicationId = 1, name = 'Med'): IntakeWithMed {
  return { id: nextId++, episodeId: null, medicationId, takenAt, dose: '', effect: null, medName: name, medClass };
}

export const emptyDataset = (): Dataset => ({ episodes: [], entries: [], intakes: [], dayLogs: [], weather: [] });
