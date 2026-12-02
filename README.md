# Migräne-Tagebuch

Mobile-App (Expo / React Native, iOS + Android) zum Dokumentieren und Auswerten von Kopfschmerz und Migräne. Wetter und DWD-Biowetter werden automatisch zu jedem Eintrag gespeichert. Alle Daten bleiben lokal auf dem Gerät (SQLite), es gibt kein Konto und keinen Server.

## Funktionen

- **Attacken mit Verlauf:** beliebig viele Einträge pro Tag und Attacke, auch über Mitternacht. Erfasst werden Schmerzstärke 0–10, Ort, Schmerzart, „stärker bei körperlicher Aktivität“, Begleiterscheinungen (Übelkeit, Erbrechen, Licht-/Lärm-/Geruchsempfindlichkeit), Aura, weitere Symptome, Beeinträchtigung und Notiz. Die Dauer ergibt sich aus Beginn und Ende der Attacke.
- **Schnellerfassung** während einer laufenden Attacke: nur die aktuelle Stärke antippen.
- **App-Kurzbefehle** (langes Drücken auf das App-Symbol): Kopfschmerz eintragen, Medikament genommen, Tagebuch ausfüllen.
- **Akutmedikamente** mit Dosis und Uhrzeit. Nach 2 Stunden fragt die Startseite die Wirkung ab (gut / mäßig / keine).
- **Warnungen beim Eintragen:** der wievielte Einnahmetag im Monat es wäre (10/15-Tage-Regel) und ob die selbst hinterlegte Höchstmenge pro 24 h erreicht ist.
- **Tagebuch:** Auslöser, Menstruation, Schlaf, Stress.
- **Kalender:** Monatsraster mit Farbe nach Stärke und Markierungen für Medikament, Migräne und Menstruation. Einträge lassen sich nachtragen. Dazu eine Jahresübersicht als Heatmap.
- **Wetter:** Open-Meteo (Temperatur, Luftdruck, Druckänderung in 24 h, Wind). Biowetter vom DWD („Kopfschmerz- bzw. Migräneanfälligkeit“). Dazu ein eigener Wetterreiz-Index als Näherung für nachgetragene Tage. Ohne Netz wird das Wetter später nachgeladen.
- **Auswertung (30–365 Tage):** Kopfschmerz- und Migränetage, Attacken, Ø Stärke und Dauer, Beeinträchtigungstage, Merkmalsverteilungen, Medikamententage pro Monat, Wirksamkeit je Medikament. Außerdem ein **Hinweis auf Medikamentenübergebrauch** (ICHD-3: 10/15-Tage-Regel), Auslöser-Vergleich und Wetter-Korrelation.
- **Muster:** Wochentag und Tageszeit des Attackenbeginns, Häufung um die Menstruation (Tag −2 bis +3).
- **Arztbericht als PDF** und **CSV-Export** (Semikolon, für Excel) für 30–365 Tage oder einen frei wählbaren Zeitraum, mit Vergleich zum Zeitraum davor.
- **Wetter-Vorwarnung** am Vorabend bei starkem Wetterreiz oder hohem DWD-Biowetter (auch im Hintergrund).
- **Darstellung:** hell, dunkel oder wie das Handy; optional automatisch dunkel während einer Attacke.
- **Erinnerungen** (lokal, ohne Server): täglich ans Tagebuch, 2 h nach Einnahme an die Wirkungsbewertung, an die Datensicherung (wenn älter als 30 Tage).
- **Fragebögen MIDAS und HIT-6** mit Punktwert, Einordnung, Verlauf, Fälligkeit und Übernahme in den PDF-Bericht.
- **Verschlüsselte Datensicherung:** Export/Import aller Daten als Datei (AES-256-GCM, Schlüssel per PBKDF2-SHA256 aus einem Passwort).

> **Vor einer Veröffentlichung:** HIT-6™ ist urheberrechtlich geschützt (QualityMetric/Optum) und braucht eine Lizenz sowie die offizielle validierte deutsche Fassung. Auch für MIDAS die validierte deutsche Fassung übernehmen. Die Texte in `src/domain/questionnaires.ts` sind eigene, nicht validierte Übersetzungen.

## Einrichtung

Node.js LTS wird benötigt. Danach Abhängigkeiten installieren (die `.npmrc` setzt `legacy-peer-deps`, weil eine optionale react-dom-Abhängigkeit von expo-router sonst einen Konflikt meldet). Neue Pakete immer mit `npx expo install <paket>` hinzufügen:

```powershell
npm install
```

## Starten

```powershell
npx expo start
```

QR-Code mit der App **Expo Go** (Android/iOS) scannen. In den Einstellungen den Ort festlegen und die DWD-Region prüfen. In der Entwicklungsversion gibt es dort auch „Testdaten für 90 Tage laden“.

## Prüfen

```powershell
npm test
npm run typecheck
```

Die Tests decken die Auswertungslogik ab: Kopfschmerztage, Attacken über Mitternacht, Migräne-Merkmale, 10/15-Tage-Regel, Auslöser, Wetterextraktion, Druckänderung, Biowetter-Parsing.

## Aufbau

```
src/app/              Screens (Expo Router): Tabs Heute/Kalender/Auswertung/Einstellungen,
                      entry (Eintrag), episode/[id] (Attacke), day/[date] (Tag), medications
src/db/               SQLite-Schema + Migrationen (database.ts), Datenzugriff (repo.ts), Testdaten (seed.ts)
src/domain/           Typen und deutsche Bezeichnungen
src/services/weather/ Open-Meteo, DWD-Biowetter, Wetterreiz-Index, Offline-Warteschlange
src/stats/            Reine Auswertungsfunktionen (mit Tests)
src/export/           PDF-Bericht (HTML → expo-print), CSV, Teilen
src/ui/               Komponenten (Stärke-Auswahl, Kalender, Diagramme, …)
```

## Hinweise

- Die App dokumentiert nur. Hinweise wie „Migräne-Merkmale“ oder „Übergebrauch“ sind keine Diagnose.
- Biowetter gibt es nur als Vorhersage (heute bis übermorgen). Deshalb wird es beim Eintrag gespeichert. Für nachgetragene Tage steht nur der Wetterreiz-Index zur Verfügung.
