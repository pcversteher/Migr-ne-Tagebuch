# Fragebögen: Lizenzen klären

Stand: 3. Dezember 2026. Dies ist keine Rechtsberatung. Die Angaben zu den Rechteinhabern
bitte vor dem Versand prüfen, denn Zuständigkeiten und Kontaktwege ändern sich.

## Stand in der App

| Fragebogen | In der App | Was fehlt |
|---|---|---|
| HIT-6 | **abgeschaltet** (`QUESTIONNAIRE_ENABLED.hit6 = false` in `src/domain/questionnaires.ts`). Frühere Ergebnisse bleiben sichtbar und im Bericht. | Lizenz für die Nutzung in einer App und die offizielle, validierte deutsche Fassung |
| MIDAS | verfügbar, mit Quellenangabe | Abgleich mit der validierten deutschen Fassung; Bestätigung, dass die Nutzung in einer kostenlosen App erlaubt ist |

Der Fragetext in der App ist bei beiden eine eigene, nicht validierte Übersetzung.
Das steht so auch unter dem Fragebogen.

## HIT-6 wieder einschalten

1. Lizenz und deutsche Fassung erhalten (Anfrage unten).
2. `HIT6_ITEMS` und `HIT6_OPTIONS` in `src/domain/questionnaires.ts` durch den lizenzierten
   Wortlaut ersetzen, ebenso den Copyright-Vermerk, den der Lizenzgeber vorgibt.
3. `QUESTIONNAIRE_ENABLED.hit6` auf `true` setzen und den Test in
   `src/domain/__tests__/questionnaires.test.ts` anpassen.

## Anfrage HIT-6

HIT-6 gehört QualityMetric (heute Teil von Optum). Lizenzen werden in der Regel über die
Website von QualityMetric/Optum („Licensing“, „Request a license“) angefragt. Für viele
Fragebögen läuft die Vergabe auch über Mapi Research Trust (ePROVIDE).

> **Betreff:** License request – HIT-6 (German) in a free, non-commercial migraine diary app
>
> Dear licensing team,
>
> I am developing a free mobile app for people with migraine ("Migräne-Tagebuch", Android and iOS).
> It is a headache diary that runs completely offline. There is no server and no account, and
> no data is sent to me or to third parties. Users would fill in the HIT-6 every four weeks and
> could share the result with their physician as part of a PDF report.
>
> I would like to ask:
> 1. whether a license for this use is available, and under which conditions and fees
>    (the app is free, without advertising or in-app purchases);
> 2. whether you can provide the validated German version (Germany), including the required
>    copyright notice and scoring instructions;
> 3. whether there are requirements for how the questionnaire is displayed on a smartphone.
>
> Kind regards,
> [Name]
> [Address]
> [E-mail]

## Anfrage MIDAS

MIDAS wurde von Stewart und Lipton entwickelt; der Copyright-Vermerk lautet üblicherweise
„© Innovative Medical Research Inc., 1997“. MIDAS gilt für die klinische Nutzung als frei
verfügbar. Ob das auch für eine App gilt, sollte schriftlich bestätigt werden. Eine
validierte deutsche Fassung ist veröffentlicht (u. a. von der Deutschen Migräne- und
Kopfschmerzgesellschaft, DMKG, verbreitet).

> **Betreff:** Nutzung des MIDAS-Fragebogens (deutsche Fassung) in einer kostenlosen App
>
> Sehr geehrte Damen und Herren,
>
> ich entwickle eine kostenlose Kopfschmerztagebuch-App („Migräne-Tagebuch“, Android und iOS).
> Sie speichert alle Daten nur auf dem Gerät; es gibt keinen Server und kein Konto. Nutzerinnen
> und Nutzer sollen den MIDAS-Fragebogen alle drei Monate ausfüllen und das Ergebnis im
> PDF-Bericht für ihre Ärztin oder ihren Arzt teilen können.
>
> Ich möchte fragen,
> 1. ob die Nutzung der deutschen Fassung in dieser Form erlaubt ist und welche Quellenangabe
>    erforderlich ist;
> 2. wo ich den Wortlaut der validierten deutschen Fassung beziehen kann.
>
> Mit freundlichen Grüßen
> [Name]
> [Anschrift]
> [E-Mail]
