import * as SQLite from 'expo-sqlite';

// Schema-Migrationen. Neue Versionen nur anhängen, nie bestehende ändern.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS episodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    start_at TEXT NOT NULL,
    end_at TEXT,
    headache_type TEXT NOT NULL DEFAULT 'unclear',
    notes TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_episodes_start ON episodes(start_at);

  CREATE TABLE IF NOT EXISTS symptom_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    episode_id INTEGER NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
    recorded_at TEXT NOT NULL,
    intensity INTEGER NOT NULL,
    locations TEXT NOT NULL DEFAULT '[]',
    qualities TEXT NOT NULL DEFAULT '[]',
    worse_with_activity INTEGER NOT NULL DEFAULT 0,
    nausea INTEGER NOT NULL DEFAULT 0,
    vomiting INTEGER NOT NULL DEFAULT 0,
    photophobia INTEGER NOT NULL DEFAULT 0,
    phonophobia INTEGER NOT NULL DEFAULT 0,
    osmophobia INTEGER NOT NULL DEFAULT 0,
    aura TEXT NOT NULL DEFAULT '[]',
    other_symptoms TEXT NOT NULL DEFAULT '[]',
    impairment TEXT NOT NULL DEFAULT 'none',
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_entries_episode ON symptom_entries(episode_id);
  CREATE INDEX IF NOT EXISTS idx_entries_recorded ON symptom_entries(recorded_at);

  CREATE TABLE IF NOT EXISTS medications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    med_class TEXT NOT NULL,
    default_dose TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS medication_intakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    episode_id INTEGER REFERENCES episodes(id) ON DELETE SET NULL,
    medication_id INTEGER NOT NULL REFERENCES medications(id),
    taken_at TEXT NOT NULL,
    dose TEXT NOT NULL DEFAULT '',
    effect TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_intakes_taken ON medication_intakes(taken_at);

  CREATE TABLE IF NOT EXISTS day_logs (
    date TEXT PRIMARY KEY,
    triggers TEXT NOT NULL DEFAULT '[]',
    menstruation INTEGER NOT NULL DEFAULT 0,
    sleep_hours REAL,
    stress INTEGER,
    note TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS weather_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_type TEXT NOT NULL,
    target_ref TEXT NOT NULL,
    observed_at TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    temperature REAL,
    humidity REAL,
    pressure REAL,
    pressure_delta_24h REAL,
    temperature_delta_24h REAL,
    wind REAL,
    precipitation REAL,
    bio_level INTEGER,
    bio_text TEXT,
    bio_zone TEXT,
    stimulus_index INTEGER,
    attempts INTEGER NOT NULL DEFAULT 0,
    UNIQUE(target_type, target_ref)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // v2: weitere Begleiterscheinungen und Halluzinationen mit Beschreibung
  `
  ALTER TABLE symptom_entries ADD COLUMN extra_symptoms TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE symptom_entries ADD COLUMN visual_hallucination INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE symptom_entries ADD COLUMN visual_details TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE symptom_entries ADD COLUMN visual_note TEXT NOT NULL DEFAULT '';
  ALTER TABLE symptom_entries ADD COLUMN acoustic_hallucination INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE symptom_entries ADD COLUMN acoustic_details TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE symptom_entries ADD COLUMN acoustic_note TEXT NOT NULL DEFAULT '';
  `,
  // v3: Fragebögen (MIDAS, HIT-6)
  `
  CREATE TABLE IF NOT EXISTS questionnaires (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    answers TEXT NOT NULL,
    score INTEGER NOT NULL,
    grade TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_questionnaires_type ON questionnaires(type, completed_at);
  `,
  // v4: Dauermedikation / Prophylaxe
  `
  CREATE TABLE IF NOT EXISTS prophylaxis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    drug_class TEXT NOT NULL,
    dose TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL,
    end_date TEXT,
    stop_reason TEXT,
    side_effects TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT ''
  );
  `,
  // v5: Tageshöchstmenge je Akutmedikament (Einnahmen in 24 Stunden)
  `
  ALTER TABLE medications ADD COLUMN max_per_day INTEGER;
  `,
];

/** Alle Tabellen mit Nutzerdaten (für Datensicherung / Löschen). */
export const DATA_TABLES = [
  'episodes',
  'symptom_entries',
  'medications',
  'medication_intakes',
  'day_logs',
  'weather_snapshots',
  'settings',
  'questionnaires',
  'prophylaxis',
] as const;

export const SCHEMA_VERSION = MIGRATIONS.length;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('migraene.db');
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
