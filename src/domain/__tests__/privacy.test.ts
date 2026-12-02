import { privacyMarkdown, PRIVACY_SECTIONS } from '../privacy';

// Node-Typen bewusst nicht global einbinden (würden App-Typen wie setTimeout verändern)
declare const require: (m: string) => any;
declare const __dirname: string;
declare const process: { env: Record<string, string | undefined> };
const { readFileSync, writeFileSync } = require('fs');
const { join } = require('path');

const DOC = join(__dirname, '..', '..', '..', 'docs', 'datenschutz.md');

describe('Datenschutzerklärung', () => {
  it('docs/datenschutz.md entspricht dem Text in der App', () => {
    const md = privacyMarkdown();
    if (process.env.WRITE_PRIVACY === '1') writeFileSync(DOC, md, 'utf8');
    expect(readFileSync(DOC, 'utf8')).toBe(md);
  });

  it('nennt alle Datenflüsse ins Netz', () => {
    const text = JSON.stringify(PRIVACY_SECTIONS);
    for (const s of ['Open-Meteo', 'opendata.dwd.de', 'Google', 'Apple', 'Teilen-Menü']) {
      expect(text).toContain(s);
    }
  });
});
