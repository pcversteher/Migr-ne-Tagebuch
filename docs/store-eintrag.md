# Store-Eintrag – Migräne-Tagebuch

Stand: 10. Dezember 2026. Texte zum Einfügen in die Google Play Console (Android) und, später, in App Store Connect (iOS). Die Zeichenbegrenzungen der Stores sind jeweils angegeben; alle Texte liegen darunter (Beschreibung: rund 2800 von 4000 Zeichen).

> Platzhalter in eckigen Klammern (z. B. [E-Mail-Adresse]) vor dem Einreichen ersetzen.

## Google Play

### App-Name (max. 30 Zeichen)

```
Migräne-Tagebuch: Kopfschmerz
```

Der Name im Store darf länger sein als der Name unter dem App-Symbol (der bleibt „Migräne-Tagebuch“). Wer es schlicht mag, nimmt nur `Migräne-Tagebuch`.

### Kurzbeschreibung (max. 80 Zeichen)

```
Kopfschmerz & Migräne erfassen, mit Wetter und Arztbericht. Ohne Konto, privat.
```

### Vollständige Beschreibung (max. 4000 Zeichen)

```
Dein Kopfschmerz- und Migränetagebuch – einfach, übersichtlich und privat. Alle Einträge bleiben auf deinem Handy. Kein Konto, keine Werbung, kein Tracking.

SCHNELL EINTRAGEN
• Attacke mit einem Tipp beginnen und während der Attacke nur die aktuelle Stärke antippen
• Schmerzstärke 0–10, Ort, Art des Schmerzes, Übelkeit, Licht- und Lärmempfindlichkeit, Aura und weitere Begleiterscheinungen
• Attacken über Mitternacht und mehrere Einträge pro Tag
• Widget für den Startbildschirm und Kurzbefehle am App-Symbol: Kopfschmerz, Medikament oder Tagebuch direkt eintragen
• Vergessene Tage im Kalender nachtragen

MEDIKAMENTE IM BLICK
• Akutmedikamente mit Dosis und Uhrzeit festhalten
• Nach zwei Stunden fragt die App, wie gut das Mittel gewirkt hat
• Zählt deine Einnahmetage im Monat und erinnert an die von dir hinterlegte Tageshöchstmenge
• Dauermedikation und Prophylaxe mit Beginn, Dosis, Nebenwirkungen und Absetzgrund

WETTER UND BIOWETTER
• Wetter wird automatisch zu jedem Eintrag gespeichert: Temperatur, Luftdruck, Druckänderung und Wind
• Biowetter-Vorhersage des Deutschen Wetterdienstes für deine Region
• Auf Wunsch eine Vorwarnung am Vorabend, wenn ein starker Wetterreiz erwartet wird
• Funktioniert auch offline – das Wetter wird später nachgeladen

AUSWERTUNG
• Kopfschmerz- und Migränetage, Anzahl und Dauer der Attacken, durchschnittliche Stärke
• Kalender mit Farben nach Stärke und Jahresübersicht
• Welche Medikamente bei dir wie gut wirken
• Mögliche Zusammenhänge mit Auslösern, Wetter, Wochentag, Tageszeit und Zyklus
• MIDAS-Fragebogen zur Beeinträchtigung im Alltag, mit Verlauf

FÜR DEN ARZTTERMIN
• Übersichtlicher Bericht als PDF für 30 bis 365 Tage oder einen frei wählbaren Zeitraum, mit Vergleich zum Zeitraum davor
• Export als CSV-Datei, z. B. für Excel
• Du entscheidest selbst, wem du den Bericht schickst

TAGEBUCH
• Mögliche Auslöser, Schlaf, Stress und Menstruation
• Tägliche Erinnerung ans Tagebuch, wenn du möchtest

DEINE DATEN GEHÖREN DIR
• Alle Gesundheitsdaten werden nur auf deinem Gerät gespeichert
• App-Sperre mit Fingerabdruck, Gesichtserkennung oder Geräte-PIN
• Verschlüsselte Datensicherung mit deinem Passwort, z. B. für einen Handywechsel
• Ins Internet gehen nur Wetterabfragen mit einem auf etwa 1 km gerundeten Ort – ohne Angaben zu Kopfschmerzen oder Medikamenten
• Hell, dunkel oder wie das Handy – auf Wunsch automatisch dunkel während einer Attacke

WICHTIGER HINWEIS
Das Migräne-Tagebuch ist eine Dokumentationshilfe. Es ist kein Medizinprodukt, stellt keine Diagnose und ersetzt keine ärztliche Beratung oder Behandlung. Besprich Fragen zu deinen Kopfschmerzen und Medikamenten bitte mit deiner Ärztin oder deinem Arzt. Bei plötzlichen, ungewohnt heftigen Kopfschmerzen ruf den Notruf 112.

Wetterdaten: Open-Meteo.com (CC BY 4.0). Biowetter: Deutscher Wetterdienst.
```

### Neuigkeiten (Versionshinweise, max. 500 Zeichen)

Für die erste Veröffentlichung:

```
Erste Version des Migräne-Tagebuchs: Attacken, Medikamente und Tagebuch erfassen, Wetter und Biowetter automatisch speichern, Auswertung, Arztbericht als PDF, Widget und verschlüsselte Datensicherung. Alle Daten bleiben auf deinem Gerät.
```

### Kategorie, Tags und Kontakt

| Feld | Vorschlag |
|---|---|
| App oder Spiel | App |
| Kategorie | Medizin (Alternative: Gesundheit & Fitness) |
| Tags (bis zu 5) | Gesundheit, Tagebuch, Medizinische Informationen – aus der Liste der Console wählen, was angeboten wird |
| Kostenlos/kostenpflichtig | Kostenlos (lässt sich später nicht mehr auf kostenpflichtig umstellen) |
| E-Mail-Adresse | [E-Mail-Adresse] (Pflicht, wird öffentlich angezeigt) |
| Website | optional |
| Datenschutzerklärung (URL) | Pflicht. `docs/datenschutz.md` muss unter einer öffentlichen Adresse erreichbar sein, z. B. über GitHub Pages. |

### Datensicherheit (Formular „Datensicherheit“)

Grundlage ist die Datenschutzerklärung. Google zählt alles als „erhoben“, was das Gerät verlässt – auch an Dienste Dritter wie Open-Meteo.

| Frage | Antwort |
|---|---|
| Erhebt oder teilt die App Nutzerdaten der erforderlichen Typen? | Ja |
| Werden alle Daten bei der Übertragung verschlüsselt? | Ja (nur HTTPS) |
| Können Nutzer das Löschen ihrer Daten beantragen? | Nicht zutreffend bzw. „Nein“ – es gibt kein Konto und keine Daten beim Anbieter. Löschen geht direkt in der App. |
| **Standort › Ungefährer Standort** | **Erhoben:** ja. **Geteilt:** nein (Open-Meteo verarbeitet die Abfrage nur, um das Wetter zurückzugeben). **Nur flüchtig verarbeitet:** ja. **Erforderlich oder optional:** optional (ohne Heimatort gibt es keine Wetterabfragen). **Zweck:** App-Funktionen. |
| Genauer Standort | Nicht erhoben. Die App fragt auf Android nur den ungefähren Standort an und rundet ihn auf ca. 1 km, nur das wird gesendet. |
| Gesundheit und Fitness | Nicht erhoben (bleibt auf dem Gerät). |
| App-Aktivitäten, App-Infos und -Leistung, Geräte-IDs | Nicht erhoben (keine Analyse, keine Absturzberichte). |
| Alle übrigen Kategorien | Nicht erhoben. |

Hinweis: Die Suche nach einem Ortsnamen geht ebenfalls an Open-Meteo. Dafür gibt es keine eigene Kategorie; sie fällt unter den ungefähren Standort.

### Gesundheits-Apps-Erklärung

Die Play Console verlangt für Apps mit Gesundheitsfunktionen eine Erklärung (App-Inhalte › Gesundheits-Apps). Passend sind voraussichtlich:

- Krankheits- und Symptommanagement (Kopfschmerz- und Migränetagebuch)
- Medikamenten- und Behandlungsmanagement (Einnahmen, Wirkung, Prophylaxe)

Angeben, dass die App **kein** zugelassenes Medizinprodukt ist und keine Diagnose stellt.

### Weitere Angaben unter „App-Inhalte“

| Abschnitt | Antwort |
|---|---|
| Werbung | Enthält keine Werbung |
| App-Zugriff | Alle Funktionen ohne Anmeldung nutzbar. Die App-Sperre ist standardmäßig aus. |
| Einstufung des Inhalts | Fragebogen ausfüllen: keine Gewalt, keine sexuellen Inhalte, keine Nutzerinteraktion, kein Teilen des Standorts mit anderen Nutzern. Erwartet: USK ab 0 / PEGI 3. |
| Zielgruppe | 18 Jahre und älter (verringert Auflagen für Kinder-Apps; Gesundheitsdaten) |
| Nachrichten-App | Nein |
| Behörden-App | Nein |
| Finanzfunktionen | Keine |
| Berechtigung „Standort“ | Nur im Vordergrund, wenn man „Ungefähren Standort ermitteln“ antippt. Kein Hintergrund-Standort. |

### Grafiken

| Element | Anforderung | Vorschlag |
|---|---|---|
| App-Symbol | 512 × 512 px, PNG, max. 1 MB | aus `assets/icon.png` exportieren |
| Vorstellungsgrafik | 1024 × 500 px, PNG oder JPG | App-Symbol links, rechts „Migräne-Tagebuch – privat, einfach, mit Wetter“ auf Markenfarbe #4B4FC4 |
| Screenshots Handy | mind. 2, besser 4–8; Seitenverhältnis bis 2:1, 320–3840 px | siehe Liste unten |

Screenshots in dieser Reihenfolge, jeweils mit Testdaten (Entwicklungsversion: Einstellungen › „Testdaten für 90 Tage laden“) und einer kurzen Überschrift darüber:

1. Startseite mit laufender Attacke – „Attacke mit einem Tipp erfassen“
2. Eintrag mit Stärke und Begleiterscheinungen – „Alles Wichtige in Sekunden“
3. Kalender mit Farben – „Dein Monat auf einen Blick“
4. Auswertung – „Erkenne Muster und Auslöser“
5. Wetter/Biowetter auf der Startseite – „Wetter automatisch dabei“
6. PDF-Bericht – „Bericht für deinen Arzttermin“
7. Widget auf dem Startbildschirm – „Direkt vom Startbildschirm“
8. Einstellungen mit App-Sperre – „Deine Daten bleiben auf deinem Handy“

## Apple App Store (für später)

| Feld | Grenze | Text |
|---|---|---|
| Name | 30 | `Migräne-Tagebuch` |
| Untertitel | 30 | `Kopfschmerz & Wetter erfassen` |
| Werbetext | 170 | `Attacken und Medikamente in Sekunden erfassen, Wetter automatisch dabei, Arztbericht als PDF. Alle Daten bleiben auf deinem iPhone.` |
| Schlüsselwörter | 100, kommagetrennt, ohne Leerzeichen | `Migräne,Kopfschmerz,Tagebuch,Schmerztagebuch,Biowetter,Medikamente,Aura,Arztbericht,Wetterfühlig` |
| Beschreibung | 4000 | wie Google Play; „Widget“ und „Kurzbefehle am App-Symbol“ entfernen, solange es sie auf dem iPhone nicht gibt |
| Kategorie | – | Medizin (Zweitkategorie: Gesundheit und Fitness) |
| Datenschutz-Angaben („Nutzungsangaben“) | – | Ungefährer Standort: erhoben, nicht mit Identität verknüpft, kein Tracking, Zweck App-Funktionalität. Sonst keine Daten. |
| Altersfreigabe | – | 4+ |

## Vor dem Einreichen klären

1. **Platzhalter** in der Datenschutzerklärung und hier ersetzen (Name, Anschrift, E-Mail).
2. **Datenschutzerklärung online stellen** und die URL eintragen.
3. **Quellenangabe für Wetterdaten in der App:** Open-Meteo verlangt eine Namensnennung (CC BY 4.0), der DWD eine Quellenangabe. Bisher stehen beide nur in der Beschreibung oben, nicht in der App selbst.
4. **Medizinprodukt-Frage (EU-MDR):** Die Zählung der Einnahmetage und die Warnung bei Erreichen der eigenen Höchstmenge sind bewusst als Dokumentationshilfe formuliert. Werbetexte sollten keine Aussagen wie „erkennt“, „diagnostiziert“, „verhindert“ oder „behandelt“ enthalten. Im Zweifel rechtlich prüfen lassen.
5. **HIT-6** ist in der App abgeschaltet und wird deshalb in den Texten nicht erwähnt (siehe `docs/fragebogen-lizenzen.md`).
