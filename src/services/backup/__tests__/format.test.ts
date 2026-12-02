import {
  base64ToBytes,
  bytesToBase64,
  checkPassword,
  parseEnvelope,
  parsePayload,
  utf8Decode,
  utf8Encode,
} from '../format';

describe('Kodierung', () => {
  it('UTF-8 hin und zurück, inkl. Umlaute und Emoji', () => {
    const s = 'Kopfschmerz äöüß – „Notiz“ 🙂';
    const b = utf8Encode(s);
    expect(b).toEqual(new TextEncoder().encode(s));
    expect(utf8Decode(b)).toBe(s);
  });

  it('Base64 hin und zurück, auch für große Daten', () => {
    expect(bytesToBase64(Uint8Array.from([104, 105, 33]))).toBe('aGkh');
    const b = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    expect(base64ToBytes(bytesToBase64(b))).toEqual(b);
  });
});

describe('Passwort', () => {
  it('prüft Länge und Wiederholung', () => {
    expect(checkPassword('kurz', 'kurz')).toMatch(/mindestens/);
    expect(checkPassword('langesPasswort', 'anderes')).toMatch(/nicht überein/);
    expect(checkPassword('langesPasswort', 'langesPasswort')).toBeNull();
  });
});

describe('Hülle und Inhalt', () => {
  const env = {
    app: 'migraene-tagebuch',
    kind: 'backup',
    format: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    kdf: { name: 'PBKDF2-SHA256', iterations: 150000, salt: 'AAAA' },
    cipher: 'AES-256-GCM',
    data: 'abc',
  };

  it('akzeptiert gültige Sicherungen', () => {
    expect(parseEnvelope(JSON.stringify(env)).kdf.iterations).toBe(150000);
  });

  it('lehnt fremde, neuere oder manipulierte Dateien ab', () => {
    expect(() => parseEnvelope('kein json')).toThrow(/keine Datensicherung/);
    expect(() => parseEnvelope(JSON.stringify({ ...env, app: 'andere' }))).toThrow(/keine Datensicherung/);
    expect(() => parseEnvelope(JSON.stringify({ ...env, format: 2 }))).toThrow(/neueren/);
    expect(() => parseEnvelope(JSON.stringify({ ...env, kdf: { ...env.kdf, iterations: 1 } }))).toThrow(/Schlüsselparameter/);
  });

  it('prüft Schema-Version und Tabellennamen', () => {
    const ok = { schemaVersion: 3, exportedAt: 'x', tables: { episodes: [] } };
    expect(parsePayload(JSON.stringify(ok), 3).schemaVersion).toBe(3);
    expect(() => parsePayload(JSON.stringify({ ...ok, schemaVersion: 4 }), 3)).toThrow(/neueren/);
    expect(() => parsePayload(JSON.stringify({ ...ok, tables: { 'x; DROP TABLE': [] } }), 3)).toThrow(/beschädigt/);
  });
});
