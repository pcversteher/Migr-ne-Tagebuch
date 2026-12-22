import { emitEpisodesChanged } from '@/lib/changes';
import { getDb } from './database';
import type { QuestionnaireResult, QuestionnaireType } from '@/domain/questionnaires';
import type {
  Dataset,
  DayLog,
  Episode,
  HeadacheType,
  IntakeWithMed,
  Medication,
  MedicationEffect,
  MedicationIntake,
  Prophylaxis,
  SymptomEntry,
  WeatherSnapshot,
  WeatherTargetType,
} from '@/domain/types';

// ---------- Hilfsfunktionen für Zeilen <-> Objekte ----------

type Row = Record<string, any>;

const json = <T>(v: unknown, fallback: T): T => {
  if (typeof v !== 'string') return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
};
const bool = (v: unknown) => v === 1 || v === true;
const int = (b: boolean) => (b ? 1 : 0);

const toEpisode = (r: Row): Episode => ({
  id: r.id,
  startAt: r.start_at,
  endAt: r.end_at ?? null,
  headacheType: r.headache_type,
  notes: r.notes ?? '',
});

const toEntry = (r: Row): SymptomEntry => ({
  id: r.id,
  episodeId: r.episode_id,
  recordedAt: r.recorded_at,
  intensity: r.intensity,
  locations: json(r.locations, []),
  qualities: json(r.qualities, []),
  worseWithActivity: bool(r.worse_with_activity),
  nausea: bool(r.nausea),
  vomiting: bool(r.vomiting),
  photophobia: bool(r.photophobia),
  phonophobia: bool(r.phonophobia),
  osmophobia: bool(r.osmophobia),
  aura: json(r.aura, []),
  extraSymptoms: json(r.extra_symptoms, []),
  visualHallucination: bool(r.visual_hallucination),
  visualDetails: json(r.visual_details, []),
  visualNote: r.visual_note ?? '',
  acousticHallucination: bool(r.acoustic_hallucination),
  acousticDetails: json(r.acoustic_details, []),
  acousticNote: r.acoustic_note ?? '',
  otherSymptoms: json(r.other_symptoms, []),
  impairment: r.impairment,
  note: r.note ?? '',
});

const toMedication = (r: Row): Medication => ({
  id: r.id,
  name: r.name,
  medClass: r.med_class,
  defaultDose: r.default_dose ?? '',
  active: bool(r.active),
  maxPerDay: r.max_per_day ?? null,
});

const toIntake = (r: Row): IntakeWithMed => ({
  id: r.id,
  episodeId: r.episode_id ?? null,
  medicationId: r.medication_id,
  takenAt: r.taken_at,
  dose: r.dose ?? '',
  effect: r.effect ?? null,
  medName: r.med_name,
  medClass: r.med_class,
});

const toDayLog = (r: Row): DayLog => ({
  date: r.date,
  triggers: json(r.triggers, []),
  menstruation: bool(r.menstruation),
  sleepHours: r.sleep_hours ?? null,
  stress: r.stress ?? null,
  note: r.note ?? '',
});

const toWeather = (r: Row): WeatherSnapshot => ({
  id: r.id,
  targetType: r.target_type,
  targetRef: r.target_ref,
  observedAt: r.observed_at,
  lat: r.lat,
  lon: r.lon,
  status: r.status,
  temperature: r.temperature,
  humidity: r.humidity,
  pressure: r.pressure,
  pressureDelta24h: r.pressure_delta_24h,
  temperatureDelta24h: r.temperature_delta_24h,
  wind: r.wind,
  precipitation: r.precipitation,
  bioLevel: r.bio_level,
  bioText: r.bio_text,
  bioZone: r.bio_zone,
  stimulusIndex: r.stimulus_index,
});

const INTAKE_SELECT = `
  SELECT i.*, m.name AS med_name, m.med_class AS med_class
  FROM medication_intakes i JOIN medications m ON m.id = i.medication_id`;

// ---------- Episoden ----------

export async function createEpisode(
  startAt: string,
  headacheType: HeadacheType,
  endAt: string | null = null,
): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO episodes (start_at, headache_type, end_at) VALUES (?, ?, ?)',
    startAt,
    headacheType,
    endAt,
  );
  emitEpisodesChanged();
  return r.lastInsertRowId;
}

export async function updateEpisode(
  id: number,
  patch: Partial<Pick<Episode, 'startAt' | 'endAt' | 'headacheType' | 'notes'>>,
) {
  const db = await getDb();
  const cur = await getEpisode(id);
  if (!cur) return;
  const next = { ...cur, ...patch };
  await db.runAsync(
    'UPDATE episodes SET start_at = ?, end_at = ?, headache_type = ?, notes = ? WHERE id = ?',
    next.startAt,
    next.endAt,
    next.headacheType,
    next.notes,
    id,
  );
  emitEpisodesChanged();
}

export async function deleteEpisode(id: number) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const entries = await db.getAllAsync<Row>('SELECT id FROM symptom_entries WHERE episode_id = ?', id);
    for (const e of entries) {
      await db.runAsync("DELETE FROM weather_snapshots WHERE target_type = 'entry' AND target_ref = ?", String(e.id));
    }
    await db.runAsync('DELETE FROM symptom_entries WHERE episode_id = ?', id);
    await db.runAsync('DELETE FROM medication_intakes WHERE episode_id = ?', id);
    await db.runAsync('DELETE FROM episodes WHERE id = ?', id);
  });
  emitEpisodesChanged();
}

export async function getEpisode(id: number): Promise<Episode | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM episodes WHERE id = ?', id);
  return r ? toEpisode(r) : null;
}

export async function getOpenEpisode(): Promise<Episode | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM episodes WHERE end_at IS NULL ORDER BY start_at DESC, id DESC LIMIT 1');
  return r ? toEpisode(r) : null;
}

/**
 * Es soll höchstens eine Attacke laufen: Ältere offene Attacken, die von einer neueren verdeckt
 * werden, enden mit ihrem letzten Eintrag. Liefert die Anzahl der beendeten Attacken.
 */
export async function closeSupersededEpisodes(): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    `UPDATE episodes SET end_at = MAX(start_at,
       COALESCE((SELECT MAX(recorded_at) FROM symptom_entries s WHERE s.episode_id = episodes.id), start_at))
     WHERE end_at IS NULL
       AND id <> (SELECT id FROM episodes WHERE end_at IS NULL ORDER BY start_at DESC, id DESC LIMIT 1)`,
  );
  if (r.changes > 0) emitEpisodesChanged();
  return r.changes;
}

/** Episoden, die den Zeitraum [fromIso, toIso] berühren. */
export async function listEpisodes(fromIso: string, toIso: string): Promise<Episode[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT e.* FROM episodes e
     WHERE e.start_at <= ?
       AND COALESCE(e.end_at, (SELECT MAX(recorded_at) FROM symptom_entries s WHERE s.episode_id = e.id), e.start_at) >= ?
        OR (e.end_at IS NULL AND e.start_at <= ?)
     ORDER BY e.start_at`,
    toIso,
    fromIso,
    toIso,
  );
  return rows.map(toEpisode);
}

// ---------- Verlaufseinträge ----------

export type EntryInput = Omit<SymptomEntry, 'id'>;

export async function saveEntry(input: EntryInput, id?: number): Promise<number> {
  const db = await getDb();
  const params = [
    input.episodeId,
    input.recordedAt,
    input.intensity,
    JSON.stringify(input.locations),
    JSON.stringify(input.qualities),
    int(input.worseWithActivity),
    int(input.nausea),
    int(input.vomiting),
    int(input.photophobia),
    int(input.phonophobia),
    int(input.osmophobia),
    JSON.stringify(input.aura),
    JSON.stringify(input.otherSymptoms),
    input.impairment,
    input.note,
    JSON.stringify(input.extraSymptoms),
    int(input.visualHallucination),
    JSON.stringify(input.visualHallucination ? input.visualDetails : []),
    input.visualHallucination ? input.visualNote : '',
    int(input.acousticHallucination),
    JSON.stringify(input.acousticHallucination ? input.acousticDetails : []),
    input.acousticHallucination ? input.acousticNote : '',
  ];
  if (id) {
    await db.runAsync(
      `UPDATE symptom_entries SET episode_id=?, recorded_at=?, intensity=?, locations=?, qualities=?,
        worse_with_activity=?, nausea=?, vomiting=?, photophobia=?, phonophobia=?, osmophobia=?,
        aura=?, other_symptoms=?, impairment=?, note=?, extra_symptoms=?, visual_hallucination=?,
        visual_details=?, visual_note=?, acoustic_hallucination=?, acoustic_details=?, acoustic_note=?
       WHERE id=?`,
      ...params,
      id,
    );
    return id;
  }
  const r = await db.runAsync(
    `INSERT INTO symptom_entries (episode_id, recorded_at, intensity, locations, qualities,
      worse_with_activity, nausea, vomiting, photophobia, phonophobia, osmophobia,
      aura, other_symptoms, impairment, note, extra_symptoms, visual_hallucination,
      visual_details, visual_note, acoustic_hallucination, acoustic_details, acoustic_note)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ...params,
  );
  return r.lastInsertRowId;
}

/**
 * Beginn und Ende einer Attacke nach dem Verschieben (`to`) oder Löschen (`to` = null) eines Eintrags
 * nachziehen: War der Eintrag der Beginn, gilt jetzt der früheste Eintrag; das Ende liegt nie davor.
 */
export async function alignEpisode(episodeId: number, from: string | null, to: string | null) {
  const [ep, entries] = [await getEpisode(episodeId), await listEntriesForEpisode(episodeId)];
  if (!ep || entries.length === 0) return;
  const first = entries[0].recordedAt;
  const last = entries[entries.length - 1].recordedAt;
  const startAt = ep.startAt === from || first < ep.startAt ? first : ep.startAt;
  // Endete die Attacke mit genau diesem Eintrag, wandert das Ende mit ihm mit
  let endAt = ep.endAt !== null && ep.endAt === from && to !== null ? to : ep.endAt;
  if (endAt !== null && endAt < last) endAt = last;
  if (startAt !== ep.startAt || endAt !== ep.endAt) await updateEpisode(episodeId, { startAt, endAt });
}

export async function deleteEntry(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM symptom_entries WHERE id = ?', id);
  await db.runAsync("DELETE FROM weather_snapshots WHERE target_type = 'entry' AND target_ref = ?", String(id));
}

export async function getEntry(id: number): Promise<SymptomEntry | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM symptom_entries WHERE id = ?', id);
  return r ? toEntry(r) : null;
}

export async function listEntriesForEpisode(episodeId: number): Promise<SymptomEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM symptom_entries WHERE episode_id = ? ORDER BY recorded_at',
    episodeId,
  );
  return rows.map(toEntry);
}

export async function listEntries(fromIso: string, toIso: string): Promise<SymptomEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM symptom_entries WHERE recorded_at BETWEEN ? AND ? ORDER BY recorded_at',
    fromIso,
    toIso,
  );
  return rows.map(toEntry);
}

export async function getLastEntry(episodeId: number): Promise<SymptomEntry | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>(
    'SELECT * FROM symptom_entries WHERE episode_id = ? ORDER BY recorded_at DESC LIMIT 1',
    episodeId,
  );
  return r ? toEntry(r) : null;
}

// ---------- Medikamente ----------

export async function listMedications(includeInactive = false): Promise<Medication[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM medications ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY name COLLATE NOCASE`,
  );
  return rows.map(toMedication);
}

export type MedicationInput = Omit<Medication, 'id' | 'maxPerDay'> & { maxPerDay?: number | null };

export async function saveMedication(m: MedicationInput, id?: number): Promise<number> {
  const db = await getDb();
  const maxPerDay = m.maxPerDay ?? null;
  if (id) {
    await db.runAsync(
      'UPDATE medications SET name=?, med_class=?, default_dose=?, active=?, max_per_day=? WHERE id=?',
      m.name,
      m.medClass,
      m.defaultDose,
      int(m.active),
      maxPerDay,
      id,
    );
    return id;
  }
  const r = await db.runAsync(
    'INSERT INTO medications (name, med_class, default_dose, active, max_per_day) VALUES (?,?,?,?,?)',
    m.name,
    m.medClass,
    m.defaultDose,
    int(m.active),
    maxPerDay,
  );
  return r.lastInsertRowId;
}

/** Löscht ein Medikament nur, wenn es nie eingenommen wurde; sonst wird es deaktiviert. */
export async function removeMedication(id: number): Promise<'deleted' | 'deactivated'> {
  const db = await getDb();
  const used = await db.getFirstAsync<Row>('SELECT COUNT(*) AS n FROM medication_intakes WHERE medication_id = ?', id);
  if ((used?.n ?? 0) > 0) {
    await db.runAsync('UPDATE medications SET active = 0 WHERE id = ?', id);
    return 'deactivated';
  }
  await db.runAsync('DELETE FROM medications WHERE id = ?', id);
  return 'deleted';
}

export async function addIntake(i: Omit<MedicationIntake, 'id'>): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO medication_intakes (episode_id, medication_id, taken_at, dose, effect) VALUES (?,?,?,?,?)',
    i.episodeId,
    i.medicationId,
    i.takenAt,
    i.dose,
    i.effect,
  );
  return r.lastInsertRowId;
}

export async function setIntakeEffect(id: number, effect: MedicationEffect | null) {
  const db = await getDb();
  await db.runAsync('UPDATE medication_intakes SET effect = ? WHERE id = ?', effect, id);
}

export async function deleteIntake(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM medication_intakes WHERE id = ?', id);
}

export async function listIntakesForEpisode(episodeId: number): Promise<IntakeWithMed[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`${INTAKE_SELECT} WHERE i.episode_id = ? ORDER BY i.taken_at`, episodeId);
  return rows.map(toIntake);
}

export async function listIntakes(fromIso: string, toIso: string): Promise<IntakeWithMed[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `${INTAKE_SELECT} WHERE i.taken_at BETWEEN ? AND ? ORDER BY i.taken_at`,
    fromIso,
    toIso,
  );
  return rows.map(toIntake);
}

/** Einnahmen, die älter als 2 Stunden sind und noch keine Wirkungsbewertung haben. */
export async function listIntakesAwaitingEffect(): Promise<IntakeWithMed[]> {
  const db = await getDb();
  const twoHoursAgo = new Date(Date.now() - 2 * 3600_000).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
  const rows = await db.getAllAsync<Row>(
    `${INTAKE_SELECT} WHERE i.effect IS NULL AND i.taken_at BETWEEN ? AND ? ORDER BY i.taken_at`,
    weekAgo,
    twoHoursAgo,
  );
  return rows.map(toIntake);
}

// ---------- Tagebuch (Auslöser etc.) ----------

export async function getDayLog(date: string): Promise<DayLog | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM day_logs WHERE date = ?', date);
  return r ? toDayLog(r) : null;
}

export async function saveDayLog(d: DayLog) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO day_logs (date, triggers, menstruation, sleep_hours, stress, note) VALUES (?,?,?,?,?,?)
     ON CONFLICT(date) DO UPDATE SET triggers=excluded.triggers, menstruation=excluded.menstruation,
       sleep_hours=excluded.sleep_hours, stress=excluded.stress, note=excluded.note`,
    d.date,
    JSON.stringify(d.triggers),
    int(d.menstruation),
    d.sleepHours,
    d.stress,
    d.note,
  );
}

export async function listDayLogs(fromDay: string, toDay: string): Promise<DayLog[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM day_logs WHERE date BETWEEN ? AND ? ORDER BY date',
    fromDay,
    toDay,
  );
  return rows.map(toDayLog);
}

// ---------- Wetter ----------

export async function getWeather(targetType: WeatherTargetType, targetRef: string): Promise<WeatherSnapshot | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>(
    'SELECT * FROM weather_snapshots WHERE target_type = ? AND target_ref = ?',
    targetType,
    targetRef,
  );
  return r ? toWeather(r) : null;
}

/**
 * Legt einen (noch leeren) Wetter-Snapshot an bzw. setzt ihn auf „pending“ zurück.
 * Mit keepBio bleibt ein vorhandenes Biowetter stehen (es ist später nicht mehr abrufbar).
 */
export async function queueWeather(
  targetType: WeatherTargetType,
  targetRef: string,
  observedAt: string,
  lat: number,
  lon: number,
  keepBio = false,
) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO weather_snapshots (target_type, target_ref, observed_at, lat, lon, status, attempts)
     VALUES (?,?,?,?,?, 'pending', 0)
     ON CONFLICT(target_type, target_ref) DO UPDATE SET observed_at=excluded.observed_at,
       lat=excluded.lat, lon=excluded.lon, status='pending', attempts=0
       ${keepBio ? '' : ', bio_level=NULL, bio_text=NULL, bio_zone=NULL'}`,
    targetType,
    targetRef,
    observedAt,
    lat,
    lon,
  );
}

export async function listPendingWeather(limit = 20): Promise<WeatherSnapshot[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    "SELECT * FROM weather_snapshots WHERE status = 'pending' ORDER BY observed_at LIMIT ?",
    limit,
  );
  return rows.map(toWeather);
}

export async function completeWeather(id: number, w: Omit<WeatherSnapshot, 'id' | 'targetType' | 'targetRef' | 'observedAt' | 'lat' | 'lon' | 'status'>) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE weather_snapshots SET status='ok', temperature=?, humidity=?, pressure=?, pressure_delta_24h=?,
      temperature_delta_24h=?, wind=?, precipitation=?, bio_level=?, bio_text=?, bio_zone=?, stimulus_index=?
     WHERE id=?`,
    w.temperature,
    w.humidity,
    w.pressure,
    w.pressureDelta24h,
    w.temperatureDelta24h,
    w.wind,
    w.precipitation,
    w.bioLevel,
    w.bioText,
    w.bioZone,
    w.stimulusIndex,
    id,
  );
}

/** Nach so vielen erfolglosen Antworten gilt das Wetter als nicht verfügbar. */
const MAX_WEATHER_ATTEMPTS = 5;

/** Zählt einen Versuch, auf den der Wetterdienst geantwortet hat (fehlendes Netz zählt nicht). */
export async function markWeatherAttempt(id: number, failed: boolean) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE weather_snapshots SET attempts = attempts + 1,
      status = CASE WHEN ? = 1 OR attempts + 1 >= ${MAX_WEATHER_ATTEMPTS} THEN 'failed' ELSE status END WHERE id = ?`,
    int(failed),
    id,
  );
}

export async function listWeather(fromIso: string, toIso: string): Promise<WeatherSnapshot[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM weather_snapshots WHERE observed_at BETWEEN ? AND ? ORDER BY observed_at',
    fromIso,
    toIso,
  );
  return rows.map(toWeather);
}

// ---------- Einstellungen ----------

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT value FROM settings WHERE key = ?', key);
  return r ? json(r.value, fallback) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

// ---------- Gesamtdaten für Auswertung / Export ----------

export async function loadDataset(fromIso: string, toIso: string, fromDay: string, toDay: string): Promise<Dataset> {
  const [episodes, entries, intakes, dayLogs, weather] = await Promise.all([
    listEpisodes(fromIso, toIso),
    listEntries(fromIso, toIso),
    listIntakes(fromIso, toIso),
    listDayLogs(fromDay, toDay),
    listWeather(fromIso, toIso),
  ]);
  return { episodes, entries, intakes, dayLogs, weather };
}

/** Diese Einstellungen enthalten keine persönlichen Daten und bleiben beim Löschen erhalten. */
const KEPT_SETTINGS = ['appearance', 'appLock'];

export async function deleteAllData() {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM symptom_entries; DELETE FROM medication_intakes; DELETE FROM episodes;
    DELETE FROM day_logs; DELETE FROM weather_snapshots; DELETE FROM medications;
    DELETE FROM questionnaires; DELETE FROM prophylaxis;
  `);
  await db.runAsync(`DELETE FROM settings WHERE key NOT IN (${KEPT_SETTINGS.map(() => '?').join(', ')})`, ...KEPT_SETTINGS);
  // Gelöschte Inhalte auch aus der Datenbankdatei entfernen
  await db.execAsync('VACUUM; PRAGMA wal_checkpoint(TRUNCATE);').catch(() => {});
  emitEpisodesChanged();
}

// ---------- Dauermedikation / Prophylaxe ----------

const toProphylaxis = (r: Row): Prophylaxis => ({
  id: r.id,
  name: r.name,
  drugClass: r.drug_class,
  dose: r.dose ?? '',
  startDate: r.start_date,
  endDate: r.end_date ?? null,
  stopReason: r.stop_reason ?? null,
  sideEffects: r.side_effects ?? '',
  note: r.note ?? '',
});

export async function listProphylaxis(): Promise<Prophylaxis[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT * FROM prophylaxis ORDER BY start_date DESC');
  return rows.map(toProphylaxis);
}

export async function getProphylaxis(id: number): Promise<Prophylaxis | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM prophylaxis WHERE id = ?', id);
  return r ? toProphylaxis(r) : null;
}

export async function saveProphylaxis(p: Omit<Prophylaxis, 'id'>, id?: number): Promise<number> {
  const db = await getDb();
  const params = [p.name, p.drugClass, p.dose, p.startDate, p.endDate, p.endDate ? p.stopReason : null, p.sideEffects, p.note];
  if (id) {
    await db.runAsync(
      'UPDATE prophylaxis SET name=?, drug_class=?, dose=?, start_date=?, end_date=?, stop_reason=?, side_effects=?, note=? WHERE id=?',
      ...params,
      id,
    );
    return id;
  }
  const r = await db.runAsync(
    'INSERT INTO prophylaxis (name, drug_class, dose, start_date, end_date, stop_reason, side_effects, note) VALUES (?,?,?,?,?,?,?,?)',
    ...params,
  );
  return r.lastInsertRowId;
}

export async function deleteProphylaxis(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM prophylaxis WHERE id = ?', id);
}

/** Erster Tag, an dem überhaupt etwas erfasst wurde (Beginn der Aufzeichnung). */
export async function firstRecordedDay(): Promise<string | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<{ d: string | null }>(
    `SELECT MIN(d) AS d FROM (
       SELECT MIN(substr(start_at, 1, 10)) AS d FROM episodes
       UNION ALL SELECT MIN(date) FROM day_logs
       UNION ALL SELECT MIN(substr(taken_at, 1, 10)) FROM medication_intakes)`,
  );
  return r?.d ?? null;
}

// ---------- Fragebögen ----------

const toQuestionnaire = (r: Row): QuestionnaireResult => ({
  id: r.id,
  type: r.type,
  completedAt: r.completed_at,
  answers: json(r.answers, []),
  score: r.score,
  grade: r.grade,
});

export async function saveQuestionnaire(q: Omit<QuestionnaireResult, 'id'>): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO questionnaires (type, completed_at, answers, score, grade) VALUES (?,?,?,?,?)',
    q.type,
    q.completedAt,
    JSON.stringify(q.answers),
    q.score,
    q.grade,
  );
  return r.lastInsertRowId;
}

export async function listQuestionnaires(type?: QuestionnaireType): Promise<QuestionnaireResult[]> {
  const db = await getDb();
  const rows = type
    ? await db.getAllAsync<Row>('SELECT * FROM questionnaires WHERE type = ? ORDER BY completed_at DESC', type)
    : await db.getAllAsync<Row>('SELECT * FROM questionnaires ORDER BY completed_at DESC');
  return rows.map(toQuestionnaire);
}

export async function deleteQuestionnaire(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM questionnaires WHERE id = ?', id);
}

export async function latestQuestionnaires(): Promise<Record<QuestionnaireType, QuestionnaireResult | null>> {
  const all = await listQuestionnaires();
  return {
    midas: all.find((q) => q.type === 'midas') ?? null,
    hit6: all.find((q) => q.type === 'hit6') ?? null,
  };
}
