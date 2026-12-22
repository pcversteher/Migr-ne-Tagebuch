import { format } from 'date-fns';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { DATA_TABLES, getDb, SCHEMA_VERSION } from '@/db/database';
import { closeSupersededEpisodes } from '@/db/repo';
import { emitEpisodesChanged } from '@/lib/changes';
import { getReminderSettings, markBackupDone, saveReminderSettings } from '../reminders';
import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BackupError,
  base64ToBytes,
  bytesToBase64,
  countRows,
  KDF_ITERATIONS,
  parseEnvelope,
  parsePayload,
  utf8Decode,
  utf8Encode,
  type BackupEnvelope,
  type BackupPayload,
  type TableRows,
} from './format';

async function deriveKey(password: string, salt: Uint8Array, iterations: number) {
  const bytes = await pbkdf2Async(sha256, utf8Encode(password), salt, { c: iterations, dkLen: 32 });
  return AESEncryptionKey.import(bytes);
}

async function dumpTables(): Promise<TableRows> {
  const db = await getDb();
  const tables: TableRows = {};
  for (const t of DATA_TABLES) {
    tables[t] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}`);
  }
  return tables;
}

/**
 * Erstellt eine verschlüsselte Sicherung aller Daten und öffnet den Teilen-Dialog. Ob die Datei wirklich
 * gespeichert wurde, meldet das System nicht – danach nachfragen und erst dann markBackupDone() aufrufen.
 */
export async function createAndShareBackup(password: string): Promise<{ rows: number; exportedAt: string }> {
  const tables = await dumpTables();
  const payload: BackupPayload = { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables };
  const salt = getRandomBytes(16);
  const key = await deriveKey(password, salt, KDF_ITERATIONS);
  const sealed = await aesEncryptAsync(utf8Encode(JSON.stringify(payload)), key);
  const envelope: BackupEnvelope = {
    app: BACKUP_APP,
    kind: 'backup',
    format: BACKUP_FORMAT,
    createdAt: payload.exportedAt,
    kdf: { name: 'PBKDF2-SHA256', iterations: KDF_ITERATIONS, salt: bytesToBase64(salt) },
    cipher: 'AES-256-GCM',
    data: (await sealed.combined('base64')) as string,
  };

  const file = new File(Paths.cache, `migraene-sicherung-${format(new Date(), 'yyyy-MM-dd')}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(envelope));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Datensicherung speichern',
  });
  return { rows: countRows(tables), exportedAt: payload.exportedAt };
}

export interface PickedBackup {
  name: string;
  envelope: BackupEnvelope;
}

/** Datei auswählen und prüfen, ob es eine Sicherung dieser App ist. null = abgebrochen. */
export async function pickBackup(): Promise<PickedBackup | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled) return null;
  const asset = res.assets[0];
  const text = await new File(asset.uri).text();
  return { name: asset.name, envelope: parseEnvelope(text) };
}

/** Entschlüsselt die Sicherung (ohne etwas zu verändern). */
export async function decryptBackup(envelope: BackupEnvelope, password: string): Promise<BackupPayload> {
  const key = await deriveKey(password, base64ToBytes(envelope.kdf.salt), envelope.kdf.iterations);
  let plain: Uint8Array;
  try {
    const sealed = AESSealedData.fromCombined(envelope.data);
    plain = (await aesDecryptAsync(sealed, key, { output: 'bytes' })) as Uint8Array;
  } catch {
    throw new BackupError('Passwort falsch oder Datei beschädigt.');
  }
  return parsePayload(utf8Decode(plain), SCHEMA_VERSION);
}

/** Ersetzt ALLE Daten auf dem Gerät durch die Sicherung. */
export async function restoreBackup(payload: BackupPayload): Promise<{ rows: number }> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const t of [...DATA_TABLES].reverse()) await db.execAsync(`DELETE FROM ${t}`);
    for (const t of DATA_TABLES) {
      const rows = payload.tables[t] ?? [];
      if (rows.length === 0) continue;
      const cols = new Set(
        (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name),
      );
      for (const row of rows) {
        // Nur Spalten übernehmen, die es (noch) gibt – ältere Sicherungen haben evtl. weniger Spalten
        const keys = Object.keys(row).filter((k) => cols.has(k));
        if (keys.length === 0) continue;
        const values = keys.map((k) => row[k] as string | number | null);
        await db.runAsync(
          `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          ...values,
        );
      }
    }
  });
  await closeSupersededEpisodes().catch(() => {});
  emitEpisodesChanged();
  // Erinnerungen aus den wiederhergestellten Einstellungen neu planen
  try {
    await saveReminderSettings(await getReminderSettings());
  } catch {
    // Berechtigung fehlt – Einstellungen bleiben gespeichert, Erinnerung kann später aktiviert werden
  }
  // Der Stand der Sicherung ist gesichert – als letzte Sicherung merken
  await markBackupDone(payload.exportedAt).catch(() => {});
  return { rows: countRows(payload.tables) };
}
