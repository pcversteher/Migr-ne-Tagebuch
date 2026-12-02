// Dateiformat der Datensicherung (reine Funktionen, ohne native Module → testbar).
//
// Datei = JSON-Hülle (unverschlüsselt) mit Metadaten + verschlüsseltem Inhalt:
//   { app, kind, format, createdAt, kdf: { name, iterations, salt }, cipher, data }
// data = Base64( IV ‖ Ciphertext ‖ Tag ) von AES-256-GCM über das UTF-8-JSON der Nutzdaten.
// Schlüssel = PBKDF2-HMAC-SHA256(Passwort, Salt, iterations, 32 Byte).

export const BACKUP_APP = 'migraene-tagebuch';
export const BACKUP_FORMAT = 1;
export const KDF_ITERATIONS = 150_000;
export const MIN_PASSWORD_LENGTH = 8;

export type TableRows = Record<string, Record<string, unknown>[]>;

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  tables: TableRows;
}

export interface BackupEnvelope {
  app: typeof BACKUP_APP;
  kind: 'backup';
  format: number;
  createdAt: string;
  kdf: { name: 'PBKDF2-SHA256'; iterations: number; salt: string };
  cipher: 'AES-256-GCM';
  data: string;
}

export class BackupError extends Error {}

export function checkPassword(pw: string, confirm: string): string | null {
  if (pw.length < MIN_PASSWORD_LENGTH) return `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen haben.`;
  if (pw !== confirm) return 'Die Passwörter stimmen nicht überein.';
  return null;
}

export function parseEnvelope(text: string): BackupEnvelope {
  let obj: any;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new BackupError('Die Datei ist keine Datensicherung dieser App.');
  }
  if (obj?.app !== BACKUP_APP || obj?.kind !== 'backup') {
    throw new BackupError('Die Datei ist keine Datensicherung dieser App.');
  }
  if (typeof obj.format !== 'number' || obj.format > BACKUP_FORMAT) {
    throw new BackupError('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  }
  if (obj.cipher !== 'AES-256-GCM' || obj.kdf?.name !== 'PBKDF2-SHA256' || typeof obj.data !== 'string') {
    throw new BackupError('Unbekanntes Verschlüsselungsverfahren.');
  }
  if (!Number.isInteger(obj.kdf.iterations) || obj.kdf.iterations < 10_000 || obj.kdf.iterations > 5_000_000) {
    throw new BackupError('Ungültige Schlüsselparameter in der Sicherung.');
  }
  return obj as BackupEnvelope;
}

export function parsePayload(json: string, currentSchema: number): BackupPayload {
  let obj: any;
  try {
    obj = JSON.parse(json);
  } catch {
    throw new BackupError('Der Inhalt der Sicherung ist beschädigt.');
  }
  if (typeof obj?.schemaVersion !== 'number' || typeof obj?.tables !== 'object' || obj.tables === null) {
    throw new BackupError('Der Inhalt der Sicherung ist beschädigt.');
  }
  if (obj.schemaVersion > currentSchema) {
    throw new BackupError('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  }
  for (const [name, rows] of Object.entries(obj.tables)) {
    if (!/^[a-z_]+$/.test(name) || !Array.isArray(rows)) throw new BackupError('Der Inhalt der Sicherung ist beschädigt.');
  }
  return obj as BackupPayload;
}

export function countRows(tables: TableRows): number {
  return Object.values(tables).reduce((n, rows) => n + rows.length, 0);
}

// ---------- Kodierung ----------

export function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (const ch of s) {
    let c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

export function utf8Decode(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const x = b[i++];
    let c: number;
    if (x < 0x80) c = x;
    else if (x < 0xe0) c = ((x & 31) << 6) | (b[i++] & 63);
    else if (x < 0xf0) c = ((x & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else c = ((x & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(c);
  }
  return s;
}

export function bytesToBase64(b: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) {
    bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

export function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
