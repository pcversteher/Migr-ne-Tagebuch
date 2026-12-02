// Domänen-Typen des Migräne-Tagebuchs. Zeitpunkte sind ISO-Strings (UTC),
// Kalendertage sind lokale Schlüssel im Format "yyyy-MM-dd".

export type HeadacheType = 'migraine' | 'tension' | 'other' | 'unclear';

export type PainLocation =
  | 'left'
  | 'right'
  | 'bilateral'
  | 'forehead'
  | 'temple'
  | 'occiput'
  | 'eye';

export type PainQuality = 'pulsating' | 'pressing' | 'stabbing' | 'burning';

export type AuraType = 'visual' | 'sensory' | 'speech' | 'motor';

export type OtherSymptom =
  | 'dizziness'
  | 'neckStiffness'
  | 'concentration'
  | 'fatigue'
  | 'nasal'
  | 'tearing';

/** Weitere Begleiterscheinungen, die bei Migräne vereinzelt auftreten können. */
export type ExtraSymptom = 'aiws' | 'diplopia' | 'balance' | 'irritability' | 'allodynia';

export type VisualHallucination =
  | 'flashes'
  | 'zigzag'
  | 'geometric'
  | 'colors'
  | 'palinopsia'
  | 'visualSnow'
  | 'peripheral'
  | 'people'
  | 'animalsObjects'
  | 'other';

export type AcousticHallucination =
  | 'tinnitus'
  | 'buzzing'
  | 'knocking'
  | 'heartbeat'
  | 'distorted'
  | 'music'
  | 'voices'
  | 'other';

export type Impairment = 'none' | 'limited' | 'bedridden';

export type MedicationClass =
  | 'triptan'
  | 'simpleAnalgesic'
  | 'nsaid'
  | 'combination'
  | 'ergotamine'
  | 'opioid'
  | 'antiemetic'
  | 'other';

export type MedicationEffect = 'good' | 'moderate' | 'none';

export type Trigger =
  | 'stress'
  | 'relaxation'
  | 'littleSleep'
  | 'muchSleep'
  | 'skippedMeal'
  | 'alcohol'
  | 'caffeine'
  | 'screen'
  | 'smells'
  | 'noiseLight'
  | 'sport'
  | 'travel'
  | 'weather';

export interface Episode {
  id: number;
  startAt: string;
  endAt: string | null;
  headacheType: HeadacheType;
  notes: string;
}

export interface SymptomEntry {
  id: number;
  episodeId: number;
  recordedAt: string;
  /** 0 = schmerzfrei … 10 = stärkster vorstellbarer Schmerz */
  intensity: number;
  locations: PainLocation[];
  qualities: PainQuality[];
  worseWithActivity: boolean;
  nausea: boolean;
  vomiting: boolean;
  photophobia: boolean;
  phonophobia: boolean;
  osmophobia: boolean;
  aura: AuraType[];
  extraSymptoms: ExtraSymptom[];
  visualHallucination: boolean;
  visualDetails: VisualHallucination[];
  visualNote: string;
  acousticHallucination: boolean;
  acousticDetails: AcousticHallucination[];
  acousticNote: string;
  otherSymptoms: OtherSymptom[];
  impairment: Impairment;
  note: string;
}

export interface Medication {
  id: number;
  name: string;
  medClass: MedicationClass;
  defaultDose: string;
  active: boolean;
  /** Höchstens so viele Einnahmen in 24 Stunden (z. B. laut Beipackzettel); null = keine Grenze hinterlegt */
  maxPerDay: number | null;
}

export interface MedicationIntake {
  id: number;
  episodeId: number | null;
  medicationId: number;
  takenAt: string;
  dose: string;
  effect: MedicationEffect | null;
}

/** Einnahme mit den Stammdaten des Medikaments (für Anzeige und Auswertung). */
export interface IntakeWithMed extends MedicationIntake {
  medName: string;
  medClass: MedicationClass;
}

export type ProphylaxisClass =
  | 'betablocker'
  | 'anticonvulsant'
  | 'antidepressant'
  | 'calciumBlocker'
  | 'cgrpAntibody'
  | 'gepant'
  | 'botox'
  | 'candesartan'
  | 'other';

export type StopReason = 'noEffect' | 'sideEffects' | 'goodEffect' | 'other';

/** Vorbeugende Dauermedikation mit Zeitraum, z. B. Betablocker oder CGRP-Antikörper. */
export interface Prophylaxis {
  id: number;
  name: string;
  drugClass: ProphylaxisClass;
  dose: string;
  /** Kalendertag "yyyy-MM-dd" */
  startDate: string;
  endDate: string | null;
  stopReason: StopReason | null;
  sideEffects: string;
  note: string;
}

export interface DayLog {
  date: string;
  triggers: Trigger[];
  menstruation: boolean;
  sleepHours: number | null;
  /** 0 = kein … 3 = hoher Stress */
  stress: number | null;
  note: string;
}

export type WeatherTargetType = 'entry' | 'day';

export interface WeatherSnapshot {
  id: number;
  targetType: WeatherTargetType;
  /** Eintrags-ID (als String) oder Tagesschlüssel */
  targetRef: string;
  observedAt: string;
  lat: number;
  lon: number;
  status: 'pending' | 'ok' | 'failed';
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  pressureDelta24h: number | null;
  temperatureDelta24h: number | null;
  wind: number | null;
  precipitation: number | null;
  /** DWD-Biowetter „Kopfschmerz- bzw. Migräneanfälligkeit“: -1 positiv, 0 kein Einfluss, 1 gering, 2 hoch */
  bioLevel: number | null;
  bioText: string | null;
  bioZone: string | null;
  /** Eigener Wetterreiz-Index 0–3 (Näherung) */
  stimulusIndex: number | null;
}

/** Alle Daten, die die Auswertung braucht. Reine Daten, keine DB-Abhängigkeit. */
export interface Dataset {
  episodes: Episode[];
  entries: SymptomEntry[];
  intakes: IntakeWithMed[];
  dayLogs: DayLog[];
  weather: WeatherSnapshot[];
}
