/**
 * Datenschutzerklärung – einzige Quelle für den Text.
 * Wird in der App angezeigt (src/app/privacy.tsx) und liegt als Markdown in
 * docs/datenschutz.md (z. B. als Link für den Play Store). Ein Test prüft, dass beide
 * übereinstimmen; neu erzeugen mit `npm run privacy`.
 *
 * Ein Abschnitt besteht aus Absätzen (string) und Aufzählungen (string[]).
 */

export const PRIVACY_UPDATED = '22. Dezember 2026';

/** Vor Veröffentlichung ausfüllen. */
export const PRIVACY_CONTROLLER = {
  name: '[Vor- und Nachname]',
  address: '[Straße Hausnummer, PLZ Ort]',
  email: '[E-Mail-Adresse]',
};

export interface PrivacySection {
  title: string;
  body: (string | string[])[];
}

export const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    title: 'Kurz zusammengefasst',
    body: [
      [
        'Deine Gesundheitsdaten bleiben ausschließlich auf deinem Gerät. Es gibt kein Benutzerkonto und keinen Server des Anbieters.',
        'Der Anbieter der App erhält zu keinem Zeitpunkt Einblick in deine Einträge.',
        'Keine Werbung, kein Tracking, keine Nutzungsanalyse und keine automatischen Absturzberichte.',
        'Ins Internet gehen nur Wetterabfragen: der auf etwa 1 km gerundete Ort an Open-Meteo sowie der Abruf der allgemeinen Biowetter-Vorhersage beim Deutschen Wetterdienst. Diese Abfragen enthalten keine Gesundheitsdaten.',
        'Daten verlassen dein Gerät darüber hinaus nur, wenn du selbst einen Bericht, einen Export oder eine Datensicherung teilst.',
      ],
    ],
  },
  {
    title: 'Verantwortlicher',
    body: [
      `Anbieter dieser App und Verantwortlicher im Sinne der Datenschutz-Grundverordnung (DSGVO): ${PRIVACY_CONTROLLER.name}, ${PRIVACY_CONTROLLER.address}, E-Mail: ${PRIVACY_CONTROLLER.email}.`,
      'Weil die App keine Daten an den Anbieter überträgt, verarbeitet der Anbieter selbst keine personenbezogenen Daten von dir. Diese Erklärung beschreibt, was die App auf deinem Gerät speichert und welche Dienste Dritter sie dabei kontaktiert.',
    ],
  },
  {
    title: 'Was auf deinem Gerät gespeichert wird',
    body: [
      'Die App speichert nur, was du selbst einträgst oder einstellst:',
      [
        'Kopfschmerzattacken und Verlaufseinträge: Zeitpunkt, Dauer, Schmerzstärke, Ort und Art des Schmerzes, Begleiterscheinungen (z. B. Übelkeit, Aura, Halluzinationen, Allodynie), Beeinträchtigung und Notizen',
        'Akut- und Dauermedikation: Präparate, Einnahmen, Dosis, Wirkung, Nebenwirkungen und Absetzgründe',
        'Tagesangaben: mögliche Auslöser, Zyklus, Schlaf und Stress',
        'Ergebnisse der Fragebögen MIDAS und HIT-6',
        'Wetter- und Biowetterwerte zu deinen Einträgen',
        'Einstellungen: Heimatort (Ortsname und auf ca. 1 km gerundete Koordinaten), Biowetter-Region, Erinnerungen und App-Sperre',
      ],
      'Dabei handelt es sich um Gesundheitsdaten, also besonders geschützte Daten nach Art. 9 DSGVO. Sie liegen in einer Datenbank im geschützten Speicherbereich der App, auf den andere Apps keinen Zugriff haben. Die Daten dienen allein dazu, dein Kopfschmerztagebuch zu führen und für dich auszuwerten.',
      'Auf Android ist die automatische Systemsicherung in die Google-Cloud für diese App abgeschaltet. Auf dem iPhone kann die Datenbank Teil deiner eigenen Gerätesicherung (iCloud oder Computer) sein, sofern du diese eingerichtet hast. Diese Sicherung steuerst du in den Einstellungen deines Geräts.',
    ],
  },
  {
    title: 'Wetter und Biowetter',
    body: [
      'Wenn du einen Heimatort festlegst, ruft die App beim Anlegen von Einträgen und einmal täglich Wetterdaten ab. Hast du die Wetter-Vorwarnung eingeschaltet, lädt sie zusätzlich die Vorhersage für den Folgetag – beim Öffnen der App und, soweit das Betriebssystem es zulässt, etwa stündlich im Hintergrund. Ohne Heimatort finden keine Wetterabfragen statt.',
      [
        'Open-Meteo (open-meteo.com): Übertragen werden die auf zwei Nachkommastellen gerundeten Koordinaten deines Heimatorts (Genauigkeit etwa 1 km) und der gewünschte Zeitraum. Bei der Ortssuche wird dein Suchbegriff an den Ortssuchdienst von Open-Meteo übertragen.',
        'Deutscher Wetterdienst (opendata.dwd.de): Die App lädt die bundesweite Biowetter-Vorhersage als Gesamtdatei. Dabei werden weder dein Ort noch sonstige Angaben übertragen; deine Region wird erst auf dem Gerät ausgewählt.',
      ],
      'Die Anfragen enthalten keine Angaben zu deinen Kopfschmerzen oder Medikamenten. Technisch bedingt erhalten die Server bei jeder Verbindung deine IP-Adresse sowie allgemeine Geräteinformationen. Für deren Verarbeitung sind die jeweiligen Anbieter verantwortlich; es gelten ihre Datenschutzerklärungen. Rechtsgrundlage für die Abfragen ist das berechtigte Interesse an der Wetterfunktion der App (Art. 6 Abs. 1 lit. f DSGVO).',
    ],
  },
  {
    title: 'Standort',
    body: [
      'Die App greift nur auf deinen Standort zu, wenn du in den Einstellungen „Ungefähren Standort ermitteln“ antippst und die Berechtigung erteilst (Art. 6 Abs. 1 lit. a DSGVO). Auf Android fragt die App nur die Berechtigung für den ungefähren Standort an. Es gibt keine Standortabfrage im Hintergrund.',
      'Der ermittelte Standort wird sofort auf etwa 1 km gerundet und nur so gespeichert. Für den Ortsnamen werden die gerundeten Koordinaten an den Ortsdienst deines Betriebssystems übermittelt (bei Android in der Regel Google, beim iPhone Apple). Die Berechtigung kannst du jederzeit in den Systemeinstellungen widerrufen.',
    ],
  },
  {
    title: 'Erinnerungen',
    body: [
      'Erinnerungen werden ausschließlich auf deinem Gerät geplant und angezeigt. Es wird kein Push-Dienst und kein Server verwendet. Die Benachrichtigungsberechtigung kannst du jederzeit in den Systemeinstellungen entziehen.',
    ],
  },
  {
    title: 'App-Sperre',
    body: [
      'Für die App-Sperre nutzt die App die Entsperrfunktion deines Geräts (Face ID, Fingerabdruck oder Geräte-Code). Die Prüfung übernimmt das Betriebssystem. Die App erhält nur die Information „erfolgreich“ oder „nicht erfolgreich“ und speichert keine biometrischen Daten. Auf Android sind bei eingeschalteter App-Sperre Bildschirmfotos der App und die Vorschau in der App-Übersicht gesperrt.',
    ],
  },
  {
    title: 'Widget (Android)',
    body: [
      'Wenn du das Widget auf dem Startbildschirm hinzufügst, zeigt es an, ob gerade eine Attacke läuft (mit Beginn) oder ob du heute schon etwas eingetragen hast. Diese Angaben sind für jeden sichtbar, der dein Handy sieht. Ist die App-Sperre eingeschaltet, zeigt das Widget keinen Status, sondern nur die Knöpfe. Das Widget liest die Daten nur auf dem Gerät; es wird nichts übertragen.',
    ],
  },
  {
    title: 'Bericht, Export und Datensicherung',
    body: [
      'Den Arztbericht (PDF), den CSV-Export und die Datensicherung erstellt die App nur, wenn du das auslöst. Über das Teilen-Menü deines Geräts bestimmst du selbst, wohin die Datei geht, z. B. per E-Mail an deine Ärztin oder deinen Arzt oder in deinen Cloud-Speicher. Für die weitere Verarbeitung ist dann der gewählte Empfänger bzw. Dienst verantwortlich.',
      'PDF und CSV sind nicht verschlüsselt. Die Datensicherung wird mit deinem Passwort verschlüsselt (AES-256-GCM, Schlüssel per PBKDF2 abgeleitet). Das Passwort wird nirgends gespeichert. Ohne Passwort lässt sich eine Sicherung nicht wiederherstellen, auch nicht durch den Anbieter.',
    ],
  },
  {
    title: 'Keine Weitergabe, kein Tracking',
    body: [
      'Die App enthält keine Werbung, keine Analyse- oder Tracking-Werkzeuge und keine Dienste für Absturzberichte. Deine Daten werden weder verkauft noch an Dritte weitergegeben.',
      'Wird die App durch einen Fehler beendet, merkt sie sich die Fehlermeldung (ohne Tagebuchdaten) lokal auf dem Gerät und zeigt sie beim nächsten Start einmal an. Sie wird danach gelöscht und nur weitergegeben, wenn du sie selbst über „Bericht teilen“ verschickst.',
    ],
  },
  {
    title: 'Speicherdauer und Löschung',
    body: [
      'Deine Daten bleiben gespeichert, bis du sie löschst. Einzelne Einträge kannst du in der App löschen, alle Daten unter Einstellungen › „Alle Daten löschen“ (auch Heimatort und Erinnerungen; nur die Einstellungen zu Ansicht und App-Sperre bleiben). Beim Teilen erstellte Berichte und Exporte entfernt die App aus ihrem Zwischenspeicher, sobald sie bei einem App-Start älter als einen Tag sind. Beim Deinstallieren der App werden alle in der App gespeicherten Daten entfernt. Dateien, die du exportiert oder geteilt hast, bleiben an dem Ort, an dem du sie abgelegt hast.',
    ],
  },
  {
    title: 'Deine Rechte',
    body: [
      'Da nur du Zugriff auf deine Daten hast, kannst du deine Rechte direkt in der App wahrnehmen: Einträge ansehen (Auskunft), ändern (Berichtigung), löschen (Löschung) und als CSV-Datei exportieren (Datenübertragbarkeit).',
      'Zu den Wetterabfragen kannst du dich an Open-Meteo bzw. den Deutschen Wetterdienst wenden. Bei Fragen zu dieser Erklärung erreichst du den Anbieter unter der oben genannten Adresse. Außerdem hast du das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO).',
    ],
  },
  {
    title: 'Änderungen',
    body: [
      'Wenn sich die App so ändert, dass andere Daten verarbeitet werden, wird diese Erklärung angepasst. Es gilt die jeweils in der App angezeigte Fassung.',
    ],
  },
];

/** Die Erklärung als Markdown (für docs/datenschutz.md). */
export function privacyMarkdown(): string {
  const out: string[] = ['# Datenschutzerklärung – Migräne-Tagebuch', '', `Stand: ${PRIVACY_UPDATED}`, ''];
  for (const s of PRIVACY_SECTIONS) {
    out.push(`## ${s.title}`, '');
    for (const block of s.body) {
      if (Array.isArray(block)) out.push(...block.map((b) => `- ${b}`));
      else out.push(block);
      out.push('');
    }
  }
  return out.join('\n');
}
