import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { labelOf, MED_CLASSES } from '@/domain/labels';
import { shareCsv, sharePdfReport } from '@/export/share';
import { getSetting, setSetting } from '@/db/repo';
import { loadPeriod, type RangeSpec } from '@/export/report';
import { dayKey, fmt, formatDuration, parseDayKey } from '@/lib/dates';
import { num1, pct } from '@/lib/format';
import { useLoad } from '@/lib/useLoad';
import { compareSummaries, formatCompare, periodLength, type Period } from '@/stats/compare';
import type { Bucket } from '@/stats/correlation';
import { HBarList, PainPressureStrip, VBarChart } from '@/ui/Charts';
import { Body, Button, Card, Chip, Muted, Notice, Row, Screen, Section, Stat, Title } from '@/ui/components';
import { DateTimeField } from '@/ui/DateTimeField';
import { WeatherCredit } from '@/ui/WeatherCredit';
import { useAppTheme } from '@/ui/ThemeProvider';

const RANGES = [30, 90, 180, 365];
const CUSTOM_KEY = 'reportPeriod';

const dayLabel = (k: string) => fmt.date(parseDayKey(k));

const OVERUSE_TEXT = {
  tenDay: 'Triptane / Ergotamine / Kombinationspräparate / Opioide',
  fifteenDay: 'Einfache Schmerzmittel / NSAR',
  combined: 'Verschiedene Akutmedikamente zusammen',
} as const;

const rateBars = (buckets: Bucket[]) =>
  buckets
    .filter((b) => b.days > 0)
    .map((b) => ({
      label: `${b.label} (${b.days} T.)`,
      value: b.rate ?? 0,
      display: pct(b.rate),
    }));

export default function StatsScreen() {
  const { colors } = useAppTheme();
  const [range, setRange] = useState<number | 'custom'>(90);
  const [custom, setCustom] = useState<Period>(() => {
    const today = dayKey(new Date());
    return { fromDay: dayKey(new Date(Date.now() - 89 * 86400_000)), toDay: today };
  });
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null);

  // Eigener Zeitraum: Beginn merken (z. B. letzter Arzttermin), Ende ist standardmäßig heute
  useEffect(() => {
    getSetting<{ fromDay?: string } | null>(CUSTOM_KEY, null)
      .then((p) => p?.fromDay && setCustom((c) => ({ ...c, fromDay: p.fromDay! })))
      .catch(() => {});
  }, []);
  const changeCustom = (patch: Partial<Period>) => {
    const next = { ...custom, ...patch };
    if (next.toDay < next.fromDay) next.toDay = next.fromDay;
    setCustom(next);
    setSetting(CUSTOM_KEY, { fromDay: next.fromDay }).catch(() => {});
  };

  const spec: RangeSpec = range === 'custom' ? custom : range;
  const specKey = range === 'custom' ? `${custom.fromDay}_${custom.toDay}` : String(range);
  const { data } = useLoad(() => loadPeriod(spec), [specKey]);
  const s = data?.summary;
  const prev = data?.previous ?? null;
  const days = range === 'custom' ? periodLength(custom) : range;

  const run = async (kind: 'pdf' | 'csv') => {
    setBusy(kind);
    try {
      if (kind === 'pdf') await sharePdfReport(spec);
      else await shareCsv(spec);
    } catch (e) {
      Alert.alert('Export fehlgeschlagen', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Row style={{ flexWrap: 'wrap' }}>
        {RANGES.map((r) => (
          <Chip key={r} label={`${r} Tage`} selected={range === r} onPress={() => setRange(r)} />
        ))}
        <Chip label="Eigener Zeitraum" selected={range === 'custom'} onPress={() => setRange('custom')} />
      </Row>

      {range === 'custom' ? (
        <Card>
          <DateTimeField
            label="Von"
            mode="date"
            value={parseDayKey(custom.fromDay)}
            onChange={(d) => changeCustom({ fromDay: dayKey(d) })}
          />
          <DateTimeField
            label="Bis"
            mode="date"
            value={parseDayKey(custom.toDay)}
            minimumDate={parseDayKey(custom.fromDay)}
            onChange={(d) => changeCustom({ toDay: dayKey(d) })}
          />
          <Muted>
            {periodLength(custom)} Tage. Tipp: Setze „Von“ auf deinen letzten Arzttermin – die App merkt sich das Datum.
          </Muted>
        </Card>
      ) : null}

      {!s ? (
        <Muted>Wird berechnet …</Muted>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Stat
              label="Kopfschmerztage"
              value={String(s.headacheDays)}
              sub={`von ${s.totalDays} Tagen${prev ? ` · davor ${prev.headacheDays}` : ''}`}
            />
            <Stat label="Migränetage" value={String(s.migraineDays)} sub={`${s.migraineLikeDays} mit Migräne-Merkmalen`} />
            <Stat label="Attacken" value={String(s.attacks)} />
            <Stat label="Tage mit Akutmedikation" value={String(s.acuteMedDays)} />
            <Stat label="Ø max. Stärke" value={num1(s.avgIntensity)} sub={`höchste: ${s.maxIntensity}`} />
            <Stat
              label="Ø Dauer"
              value={s.avgDurationMin != null ? formatDuration(s.avgDurationMin) : '–'}
              sub={s.maxDurationMin != null ? `längste: ${formatDuration(s.maxDurationMin)}` : undefined}
            />
            <Stat
              label="Tage beeinträchtigt"
              value={String(s.impairmentDays.limited + s.impairmentDays.bedridden)}
              sub={`davon bettlägerig: ${s.impairmentDays.bedridden}`}
            />
            <Stat label="Stärker bei Aktivität" value={pct(s.activityWorseShare)} sub="der Attacken" />
          </View>

          {s.overuse.length ? (
            <Notice>
              Hinweis auf möglichen Medikamentenübergebrauch:{'\n'}
              {s.overuse.map((w) => `• ${fmt.month(`${w.month}-01`)}: ${OVERUSE_TEXT[w.kind]} an ${w.days} Tagen (Grenze ${w.threshold})`).join('\n')}
              {'\n'}Gezählt wird je ganzem Kalendermonat. Bitte mit deiner Ärztin / deinem Arzt besprechen. Häufige Einnahme von Akutmedikamenten kann selbst Kopfschmerzen
              verursachen.
            </Notice>
          ) : null}

          <Card>
            <Title>Für den Arzttermin</Title>
            <Button title="PDF-Bericht teilen" icon="file-pdf-box" onPress={() => run('pdf')} loading={busy === 'pdf'} />
            <Button title="Rohdaten als CSV" icon="file-delimited-outline" variant="secondary" onPress={() => run('csv')} loading={busy === 'csv'} />
            <Muted>
              {range === 'custom'
                ? `Bericht und Export umfassen ${dayLabel(custom.fromDay)} – ${dayLabel(custom.toDay)}.`
                : `Bericht und Export umfassen die letzten ${days} Tage.`}
              {prev ? ' Der Bericht enthält auch den Vergleich mit dem Zeitraum davor.' : ''}
            </Muted>
          </Card>

          {prev ? (
            <Card>
              <Title>Vergleich mit dem Zeitraum davor</Title>
              <Muted>
                {dayLabel(prev.fromDay)} – {dayLabel(prev.toDay)} → {dayLabel(s.fromDay)} – {dayLabel(s.toDay)}
              </Muted>
              {compareSummaries(s, prev).map((r) => (
                <Row key={r.label} style={{ justifyContent: 'space-between' }}>
                  <Body>{r.label}</Body>
                  <Body
                    style={{
                      fontWeight: '600',
                      color:
                        r.change == null || Math.abs(r.change) < 10
                          ? colors.text
                          : (r.change < 0) === r.lowerIsBetter
                            ? colors.success
                            : colors.danger,
                    }}
                  >
                    {formatCompare(r)}
                  </Body>
                </Row>
              ))}
            </Card>
          ) : null}

          <Card>
            <Title>Pro Monat</Title>
            <VBarChart
              items={s.months.map((m) => ({ label: fmt.month(`${m.month}-01`).slice(0, 3), value: m.headacheDays }))}
            />
            <Muted>Kopfschmerztage je Monat (nur Tage im gewählten Zeitraum)</Muted>
            <HBarList
              items={s.months.map((m) => ({
                label: `${fmt.month(`${m.month}-01`)}: Akutmedikation`,
                value: m.acuteMedDays,
                display: `${m.acuteMedDays} Tage`,
                color: m.acuteMedDays >= 10 ? colors.danger : colors.primary,
              }))}
              max={Math.max(15, ...s.months.map((m) => m.acuteMedDays))}
            />
          </Card>

          <Card>
            <Title>Verlauf & Luftdruck</Title>
            <PainPressureStrip
              days={s.days.slice(-60).map((d) => ({ date: d.date, intensity: d.maxIntensity, pressure: d.weather?.pressure ?? null }))}
            />
          </Card>

          <Card>
            <Title>Schmerzmerkmale (Anteil der Attacken)</Title>
            <Section title="Schmerzart">
              <HBarList items={s.qualities.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
            </Section>
            <Section title="Ort">
              <HBarList items={s.locations.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
            </Section>
            <Section title="Begleiterscheinungen">
              <HBarList items={s.accompanying.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
            </Section>
            {s.visualDetails.length ? (
              <Section title="Visuelle Halluzinationen – Art">
                <HBarList items={s.visualDetails.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
              </Section>
            ) : null}
            {s.acousticDetails.length ? (
              <Section title="Akustische Halluzinationen – Art">
                <HBarList items={s.acousticDetails.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
              </Section>
            ) : null}
            {s.aura.length ? (
              <Section title="Aura">
                <HBarList items={s.aura.map((r) => ({ label: r.label, value: r.share, display: pct(r.share) }))} max={1} />
              </Section>
            ) : null}
          </Card>

          <Card>
            <Title>Medikamente & Wirksamkeit</Title>
            {s.effectiveness.length === 0 ? <Muted>Keine Einnahmen im Zeitraum.</Muted> : null}
            {s.effectiveness.map((m) => {
              const rated = m.good + m.moderate + m.none;
              return (
                <View key={m.name} style={{ gap: 2 }}>
                  <Body style={{ fontWeight: '600' }}>
                    {m.name} · {labelOf(MED_CLASSES, m.medClass)}
                  </Body>
                  <Muted>
                    {m.count}× genommen · gut {m.good} · mäßig {m.moderate} · keine {m.none}
                    {m.unrated ? ` · ohne Angabe ${m.unrated}` : ''}
                    {rated ? ` · Wirksamkeit ${pct(m.good / rated)}` : ''}
                  </Muted>
                </View>
              );
            })}
          </Card>

          <Card>
            <Title>Muster</Title>
            {s.patterns.hints.length ? (
              <Notice tone="info">{s.patterns.hints.map((h) => `• ${h}`).join('\n')}</Notice>
            ) : (
              <Muted>
                {s.patterns.attacks < 6
                  ? 'Für Muster braucht es mindestens 6 Attacken im Zeitraum.'
                  : 'Keine auffällige Häufung nach Wochentag oder Tageszeit.'}
              </Muted>
            )}
            {s.patterns.attacks ? (
              <>
                <Section title="Beginn nach Wochentag">
                  <HBarList
                    items={s.patterns.weekdays.map((r) => ({ label: r.label, value: r.count, display: String(r.count) }))}
                  />
                </Section>
                <Section title="Beginn nach Tageszeit">
                  <HBarList
                    items={s.patterns.timeOfDay.map((r) => ({ label: r.label, value: r.count, display: String(r.count) }))}
                  />
                </Section>
              </>
            ) : null}
            {s.patterns.menstrual ? (
              <Section title="Um die Menstruation (Tag −2 bis +3)">
                <Muted>
                  {s.patterns.menstrual.cyclesWithAttack} von {s.patterns.menstrual.cycles} Zyklen mit Kopfschmerz im Fenster ·
                  Kopfschmerz-Rate im Fenster {pct(s.patterns.menstrual.windowRate)}, sonst {pct(s.patterns.menstrual.otherRate)}
                </Muted>
              </Section>
            ) : null}
          </Card>

          <Card>
            <Title>Auslöser</Title>
            <Muted>Kopfschmerz-Rate an Tagen mit vs. ohne Auslöser (nur Tage mit ausgefülltem Tagebuch).</Muted>
            {s.triggers.length === 0 ? <Muted>Noch keine Tagebuchdaten.</Muted> : null}
            {s.triggers.map((t) => (
              <View key={t.trigger} style={{ gap: 2 }}>
                <Body style={{ fontWeight: '600' }}>
                  {t.label} ({t.with.days} Tage)
                </Body>
                <Muted>
                  mit: {pct(t.with.rate)} · ohne: {pct(t.without.rate)} · am selben/Folgetag: {pct(t.withNextDayRate)}
                </Muted>
              </View>
            ))}
          </Card>

          <Card>
            <Title>Wetter</Title>
            {s.weather.daysWithWeather === 0 ? (
              <Muted>Noch keine Wetterdaten. Lege in den Einstellungen deinen Ort fest.</Muted>
            ) : (
              <>
                <Muted>Kopfschmerz-Rate nach Wetterlage ({s.weather.daysWithWeather} Tage mit Wetterdaten)</Muted>
                <Section title="Luftdruckänderung in 24 h">
                  <HBarList items={rateBars(s.weather.pressure)} max={1} />
                </Section>
                <Section title="Temperatursprung">
                  <HBarList items={rateBars(s.weather.temperatureJump)} max={1} />
                </Section>
                {s.weather.biowetter.length ? (
                  <Section title="DWD-Biowetter (Migräneanfälligkeit)">
                    <HBarList items={rateBars(s.weather.biowetter)} max={1} />
                  </Section>
                ) : null}
                <Section title="Wetterreiz-Index (Näherung)">
                  <HBarList items={rateBars(s.weather.stimulus)} max={1} />
                </Section>
                <WeatherCredit />
                <Muted>Zusammenhänge sind statistisch erst ab vielen Tagen aussagekräftig und kein Ursachennachweis.</Muted>
              </>
            )}
          </Card>

          <Card>
            <Title>Dauermedikation / Prophylaxe</Title>
            <Muted>Vergleich der Kopfschmerz- und Migränetage vor und unter einer vorbeugenden Therapie.</Muted>
            <Button title="Dauermedikation öffnen" icon="pill-multiple" variant="secondary" onPress={() => router.push('/prophylaxis')} />
          </Card>

          <Card>
            <Title>Fragebögen</Title>
            {data?.questionnaires.midas ? (
              <Muted>
                MIDAS {fmt.date(data.questionnaires.midas.completedAt)}: {data.questionnaires.midas.score} Punkte (Grad{' '}
                {data.questionnaires.midas.grade})
              </Muted>
            ) : null}
            {data?.questionnaires.hit6 ? (
              <Muted>
                HIT-6 {fmt.date(data.questionnaires.hit6.completedAt)}: {data.questionnaires.hit6.score} Punkte
              </Muted>
            ) : null}
            <Button title="Fragebögen öffnen" icon="clipboard-list-outline" variant="secondary" onPress={() => router.push('/questionnaires')} />
          </Card>
        </>
      )}
    </Screen>
  );
}
