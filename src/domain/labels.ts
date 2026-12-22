import type {
  AcousticHallucination,
  AuraType,
  ExtraSymptom,
  HeadacheType,
  Impairment,
  MedicationClass,
  MedicationEffect,
  OtherSymptom,
  PainLocation,
  PainQuality,
  ProphylaxisClass,
  StopReason,
  Trigger,
  VisualHallucination,
} from './types';

export type Option<T extends string> = { value: T; label: string };

export const HEADACHE_TYPES: Option<HeadacheType>[] = [
  { value: 'migraine', label: 'Migräne' },
  { value: 'tension', label: 'Spannungskopfschmerz' },
  { value: 'other', label: 'Anderer Kopfschmerz' },
  { value: 'unclear', label: 'Unklar' },
];

export const LOCATIONS: Option<PainLocation>[] = [
  { value: 'left', label: 'Einseitig links' },
  { value: 'right', label: 'Einseitig rechts' },
  { value: 'bilateral', label: 'Beidseitig' },
  { value: 'forehead', label: 'Stirn' },
  { value: 'temple', label: 'Schläfe' },
  { value: 'eye', label: 'Hinter dem Auge' },
  { value: 'occiput', label: 'Hinterkopf / Nacken' },
];

export const QUALITIES: Option<PainQuality>[] = [
  { value: 'pulsating', label: 'Pulsierend / pochend' },
  { value: 'pressing', label: 'Drückend / ziehend' },
  { value: 'stabbing', label: 'Stechend' },
  { value: 'burning', label: 'Brennend' },
];

export const AURA_TYPES: Option<AuraType>[] = [
  { value: 'visual', label: 'Sehstörung' },
  { value: 'sensory', label: 'Kribbeln / Taubheit' },
  { value: 'speech', label: 'Sprachstörung' },
  { value: 'motor', label: 'Lähmung / Schwäche' },
];

export const OTHER_SYMPTOMS: Option<OtherSymptom>[] = [
  { value: 'dizziness', label: 'Schwindel' },
  { value: 'neckStiffness', label: 'Nackenverspannung' },
  { value: 'concentration', label: 'Konzentrationsstörung' },
  { value: 'fatigue', label: 'Müdigkeit' },
  { value: 'nasal', label: 'Laufende / verstopfte Nase' },
  { value: 'tearing', label: 'Augentränen' },
];

export const EXTRA_SYMPTOMS: Option<ExtraSymptom>[] = [
  { value: 'aiws', label: 'Alice-im-Wunderland-Syndrom (AIWS)' },
  { value: 'diplopia', label: 'Doppelbilder' },
  { value: 'balance', label: 'Gleichgewichtsstörung' },
  { value: 'irritability', label: 'Gereiztheit' },
  { value: 'allodynia', label: 'Allodynie (Berührung schmerzt)' },
];

export const VISUAL_HALLUCINATIONS: Option<VisualHallucination>[] = [
  { value: 'flashes', label: 'Lichtblitze / Funken' },
  { value: 'zigzag', label: 'Zickzacklinien / Flimmern' },
  { value: 'geometric', label: 'Geometrische Muster' },
  { value: 'colors', label: 'Farben / Lichtpunkte' },
  { value: 'palinopsia', label: 'Nachbilder (Palinopsie)' },
  { value: 'visualSnow', label: 'Schneegestöber (Visual Snow)' },
  { value: 'peripheral', label: 'Bewegungen im Augenwinkel' },
  { value: 'people', label: 'Personen / Gesichter' },
  { value: 'animalsObjects', label: 'Tiere / Gegenstände' },
  { value: 'other', label: 'Anderes' },
];

export const ACOUSTIC_HALLUCINATIONS: Option<AcousticHallucination>[] = [
  { value: 'tinnitus', label: 'Pfeifen / Rauschen' },
  { value: 'buzzing', label: 'Summen / Brummen' },
  { value: 'knocking', label: 'Klopfen / Geräusche' },
  { value: 'heartbeat', label: 'Eigener Pulsschlag' },
  { value: 'distorted', label: 'Verzerrte Geräusche / Echo' },
  { value: 'music', label: 'Musik' },
  { value: 'voices', label: 'Stimmen' },
  { value: 'other', label: 'Anderes' },
];

export const IMPAIRMENTS: Option<Impairment>[] = [
  { value: 'none', label: 'Nicht beeinträchtigt' },
  { value: 'limited', label: 'Eingeschränkt' },
  { value: 'bedridden', label: 'Bettlägerig / arbeitsunfähig' },
];

export const MED_CLASSES: Option<MedicationClass>[] = [
  { value: 'triptan', label: 'Triptan' },
  { value: 'simpleAnalgesic', label: 'Einfaches Schmerzmittel' },
  { value: 'nsaid', label: 'NSAR (z. B. Ibuprofen)' },
  { value: 'combination', label: 'Kombinationspräparat' },
  { value: 'ergotamine', label: 'Ergotamin' },
  { value: 'opioid', label: 'Opioid' },
  { value: 'antiemetic', label: 'Mittel gegen Übelkeit' },
  { value: 'other', label: 'Sonstiges' },
];

export const PROPHYLAXIS_CLASSES: Option<ProphylaxisClass>[] = [
  { value: 'betablocker', label: 'Betablocker (z. B. Metoprolol, Propranolol)' },
  { value: 'anticonvulsant', label: 'Antiepileptikum (z. B. Topiramat)' },
  { value: 'antidepressant', label: 'Antidepressivum (z. B. Amitriptylin)' },
  { value: 'calciumBlocker', label: 'Calciumantagonist (Flunarizin)' },
  { value: 'candesartan', label: 'Candesartan' },
  { value: 'cgrpAntibody', label: 'CGRP-Antikörper (z. B. Erenumab)' },
  { value: 'gepant', label: 'Gepant (z. B. Atogepant)' },
  { value: 'botox', label: 'Botulinumtoxin' },
  { value: 'other', label: 'Sonstiges / Nahrungsergänzung' },
];

export const STOP_REASONS: Option<StopReason>[] = [
  { value: 'noEffect', label: 'Keine ausreichende Wirkung' },
  { value: 'sideEffects', label: 'Nebenwirkungen' },
  { value: 'goodEffect', label: 'Planmäßig beendet (gute Wirkung)' },
  { value: 'other', label: 'Anderer Grund' },
];

export const MED_EFFECTS: Option<MedicationEffect>[] = [
  { value: 'good', label: 'Gut' },
  { value: 'moderate', label: 'Mäßig' },
  { value: 'none', label: 'Keine' },
];

export const TRIGGERS: Option<Trigger>[] = [
  { value: 'stress', label: 'Stress' },
  { value: 'relaxation', label: 'Entspannung nach Stress' },
  { value: 'littleSleep', label: 'Wenig Schlaf' },
  { value: 'muchSleep', label: 'Viel Schlaf' },
  { value: 'skippedMeal', label: 'Mahlzeit ausgelassen' },
  { value: 'alcohol', label: 'Alkohol' },
  { value: 'caffeine', label: 'Koffein (mehr/weniger)' },
  { value: 'screen', label: 'Bildschirmarbeit' },
  { value: 'smells', label: 'Gerüche' },
  { value: 'noiseLight', label: 'Lärm / grelles Licht' },
  { value: 'sport', label: 'Sport / Anstrengung' },
  { value: 'travel', label: 'Reise' },
  { value: 'weather', label: 'Wetterwechsel (gefühlt)' },
];

export const ACCOMPANYING = [
  { key: 'nausea', label: 'Übelkeit' },
  { key: 'vomiting', label: 'Erbrechen' },
  { key: 'photophobia', label: 'Lichtempfindlichkeit' },
  { key: 'phonophobia', label: 'Lärmempfindlichkeit' },
  { key: 'osmophobia', label: 'Geruchsempfindlichkeit' },
] as const;

export type AccompanyingKey = (typeof ACCOMPANYING)[number]['key'];

/** Text für Halluzinationen eines Eintrags, z. B. „Visuelle Halluzinationen: Lichtblitze / Funken – flackerte links“. */
export function hallucinationLines(e: {
  visualHallucination: boolean;
  visualDetails: VisualHallucination[];
  visualNote: string;
  acousticHallucination: boolean;
  acousticDetails: AcousticHallucination[];
  acousticNote: string;
}): string[] {
  const line = (title: string, details: string, note: string) =>
    [title, [details, note.trim()].filter(Boolean).join(' – ')].filter(Boolean).join(': ');
  const out: string[] = [];
  if (e.visualHallucination) {
    out.push(line('Visuelle Halluzinationen', labelsOf(VISUAL_HALLUCINATIONS, e.visualDetails), e.visualNote));
  }
  if (e.acousticHallucination) {
    out.push(line('Akustische Halluzinationen', labelsOf(ACOUSTIC_HALLUCINATIONS, e.acousticDetails), e.acousticNote));
  }
  return out;
}

export function labelOf<T extends string>(options: Option<T>[], value: T): string {
  return options.find((o) => o.value === value)?.label ?? value;
}

export function labelsOf<T extends string>(options: Option<T>[], values: T[]): string {
  return values.map((v) => labelOf(options, v)).join(', ');
}

/**
 * Einheitliche Stufen der Schmerzstärke für Text, Farben, Kalender und Arztbericht:
 * 0 schmerzfrei · 1–3 leicht · 4–6 mittel · 7–8 stark · 9–10 sehr stark.
 */
export function intensityLevel(intensity: number): 0 | 1 | 2 | 3 | 4 {
  if (intensity <= 0) return 0;
  if (intensity <= 3) return 1;
  if (intensity <= 6) return 2;
  if (intensity <= 8) return 3;
  return 4;
}

export const INTENSITY_LEVELS = [
  { label: 'schmerzfrei', range: '0' },
  { label: 'leicht', range: '1–3' },
  { label: 'mittel', range: '4–6' },
  { label: 'stark', range: '7–8' },
  { label: 'sehr stark', range: '9–10' },
] as const;

export function intensityLabel(intensity: number): string {
  return INTENSITY_LEVELS[intensityLevel(intensity)].label;
}
