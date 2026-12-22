import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router, useFocusEffect } from 'expo-router';
import { endOfDay, startOfDay } from 'date-fns';
import {
  firstRecordedDay,
  getDayLog,
  getLastEntry,
  getOpenEpisode,
  getWeather,
  listEntries,
  listIntakes,
  listIntakesAwaitingEffect,
  saveEntry,
  updateEpisode,
} from '@/db/repo';
import { isStale, suggestedEnd } from '@/domain/attackTime';
import { backupDue } from '@/domain/backupSchedule';
import { EFFECT_DELAY_MS, isEffectReminderId, nextEffectDue } from '@/domain/effectReminders';
import { labelsOf, TRIGGERS } from '@/domain/labels';
import { dayKey, formatDuration, fmt, minutesBetween } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { getLastBackupAt } from '@/services/reminders';
import { currentConditions, requestWeather } from '@/services/weather/weatherSync';
import { Body, Button, Card, Muted, Notice, Screen, Section, Title } from '@/ui/components';
import { EntryCard } from '@/ui/EntryCard';
import { IntakeList } from '@/ui/IntakeList';
import { IntensityPicker } from '@/ui/IntensityPicker';
import { WeatherCredit } from '@/ui/WeatherCredit';
import { WeatherSummary } from '@/ui/WeatherInfo';

type Conditions = Awaited<ReturnType<typeof currentConditions>>;

export default function TodayScreen() {
  const today = dayKey(new Date());
  const [quick, setQuick] = useState<number | null>(null);
  const [savingQuick, setSavingQuick] = useState(false);
  const [conditions, setConditions] = useState<Conditions | 'error' | undefined>(undefined);

  const { data, reload } = useLoad(async () => {
    const now = new Date();
    const [open, entries, awaiting, recent, dayLog, lastBackupAt, firstDay] = await Promise.all([
      getOpenEpisode(),
      listEntries(startOfDay(now).toISOString(), endOfDay(now).toISOString()),
      listIntakesAwaitingEffect(),
      listIntakes(new Date(now.getTime() - EFFECT_DELAY_MS).toISOString(), now.toISOString()),
      getDayLog(dayKey(now)),
      getLastBackupAt(),
      firstRecordedDay(),
    ]);
    const weather = await Promise.all(entries.map((e) => getWeather('entry', String(e.id))));
    const last = open ? await getLastEntry(open.id) : null;
    return {
      open,
      lastAt: last?.recordedAt ?? open?.startAt ?? null,
      stale: !!open && isStale(last?.recordedAt ?? open.startAt, now),
      entries,
      awaiting,
      nextDue: nextEffectDue(recent, now),
      dayLog,
      weather,
      backup: backupDue(lastBackupAt, firstDay, now),
    };
  });

  // Die Frage nach der Wirkung soll auch erscheinen, wenn die Startseite schon offen ist:
  // beim Zurückkehren in die App, bei eingehender Wirkungs-Erinnerung und sobald eine Einnahme 2 h alt ist.
  useEffect(() => {
    const app = AppState.addEventListener('change', (st) => st === 'active' && reload());
    const note = Notifications.addNotificationReceivedListener((n) => {
      if (isEffectReminderId(n.request.identifier)) reload();
    });
    return () => {
      app.remove();
      note.remove();
    };
  }, [reload]);

  const nextDue = data?.nextDue?.getTime() ?? null;
  useEffect(() => {
    if (nextDue == null) return;
    // setTimeout verträgt höchstens ~24 Tage; hier sind es maximal 2 Stunden
    const t = setTimeout(reload, Math.max(0, nextDue - Date.now()) + 1000);
    return () => clearTimeout(t);
  }, [nextDue, reload]);

  useFocusEffect(
    useCallback(() => {
      currentConditions()
        .then(setConditions)
        .catch(() => setConditions('error'));
    }, []),
  );

  // Schnellerfassung: übernimmt die Merkmale des letzten Eintrags, nur die Stärke ist neu.
  const saveQuick = async () => {
    if (!data?.open || quick == null) return;
    setSavingQuick(true);
    const last = await getLastEntry(data.open.id);
    const recordedAt = new Date().toISOString();
    const base = last
      ? (({ id: _id, ...rest }) => rest)(last)
      : {
          episodeId: data.open.id,
          locations: [],
          qualities: [],
          worseWithActivity: false,
          nausea: false,
          vomiting: false,
          photophobia: false,
          phonophobia: false,
          osmophobia: false,
          aura: [],
          extraSymptoms: [],
          visualHallucination: false,
          visualDetails: [],
          visualNote: '',
          acousticHallucination: false,
          acousticDetails: [],
          acousticNote: '',
          otherSymptoms: [],
          impairment: 'none' as const,
        };
    const id = await saveEntry({ ...base, recordedAt, intensity: quick, note: '' });
    requestWeather('entry', String(id), recordedAt).catch(() => {});
    setQuick(null);
    setSavingQuick(false);
    reload();
  };

  const open = data?.open ?? null;

  const endAttack = () => {
    if (!open || !data?.lastAt) return;
    const lastAt = data.lastAt;
    const now = new Date();
    const suggested = suggestedEnd(lastAt, now).toISOString();
    const end = suggested < lastAt ? lastAt : suggested;
    Alert.alert(
      'Attacke beenden?',
      data.stale
        ? `Als Ende wird der letzte Eintrag vorgeschlagen: ${fmt.dateTime(end)} Uhr.`
        : `Als Ende wird jetzt gespeichert: ${fmt.dateTime(end)} Uhr.`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Andere Uhrzeit',
          onPress: () => router.push({ pathname: '/episode/[id]', params: { id: String(open.id), end: '1' } }),
        },
        {
          text: 'Beenden',
          onPress: async () => {
            await updateEpisode(open.id, { endAt: end });
            setQuick(null);
            reload();
          },
        },
      ],
    );
  };

  return (
    <Screen>
      {open ? (
        <Card>
          <Title>Attacke läuft seit {formatDuration(minutesBetween(open.startAt, new Date().toISOString()))}</Title>
          <Muted>Beginn {fmt.dateTime(open.startAt)} Uhr</Muted>
          {data?.stale ? (
            <Notice tone="info">
              Seit über 24 Stunden gibt es keinen Eintrag. Ist die Attacke schon vorbei? Dann beende sie hier.
            </Notice>
          ) : null}
          <Section title="Wie stark ist der Schmerz jetzt?">
            <IntensityPicker value={quick} onChange={setQuick} />
          </Section>
          <Button title="Stärke speichern" icon="check" disabled={quick == null} loading={savingQuick} onPress={saveQuick} />
          <Button
            title="Medikament genommen"
            icon="pill"
            variant="secondary"
            onPress={() => router.push('/intake')}
          />
          <Button title="Attacke beenden" icon="flag-checkered" variant="secondary" onPress={endAttack} />
          <Button
            title="Ausführlicher Eintrag"
            icon="notebook-edit-outline"
            variant="secondary"
            onPress={() => router.push({ pathname: '/entry', params: { episodeId: String(open.id) } })}
          />
          <Button
            title="Verlauf ansehen"
            variant="ghost"
            onPress={() => router.push({ pathname: '/episode/[id]', params: { id: String(open.id) } })}
          />
        </Card>
      ) : (
        <Card>
          <Title>Wie geht es dir?</Title>
          <Button title="Kopfschmerz eintragen" icon="head-alert-outline" onPress={() => router.push('/entry')} />
          <Button title="Medikament genommen" icon="pill" variant="secondary" onPress={() => router.push('/intake')} />
          <Muted>Du kannst über den Tag beliebig viele Verlaufseinträge hinzufügen.</Muted>
        </Card>
      )}

      {data && data.awaiting.length > 0 ? (
        <Card>
          <Title icon="pill">Wie hat das Medikament gewirkt?</Title>
          <IntakeList intakes={data.awaiting} onChanged={reload} />
        </Card>
      ) : null}

      {data?.backup.due && !open ? (
        <Card>
          <Title icon="shield-lock-outline">Zeit für eine Datensicherung</Title>
          <Muted>
            {data.backup.daysSince != null
              ? `Deine letzte Sicherung ist ${data.backup.daysSince} Tage alt.`
              : 'Du hast noch keine Sicherung erstellt.'}{' '}
            Deine Einträge liegen nur auf diesem Handy – bei Verlust oder Defekt wären sie sonst weg.
          </Muted>
          <Button title="Jetzt sichern" icon="shield-lock-outline" variant="secondary" onPress={() => router.push('/backup')} />
        </Card>
      ) : null}

      <Card>
        <Title icon="calendar-today">Heute</Title>
        {data && data.entries.length > 0 ? (
          data.entries.map((e, i) => (
            <EntryCard
              key={e.id}
              entry={e}
              weather={data.weather[i]}
              onPress={() => router.push({ pathname: '/episode/[id]', params: { id: String(e.episodeId) } })}
            />
          ))
        ) : (
          <Muted>Heute noch keine Kopfschmerz-Einträge.</Muted>
        )}
      </Card>

      <Card>
        <Title icon="notebook-outline">Tagebuch</Title>
        {data?.dayLog ? (
          <Body>
            {data.dayLog.triggers.length ? labelsOf(TRIGGERS, data.dayLog.triggers) : 'Keine Auslöser notiert'}
            {data.dayLog.menstruation ? ' · Menstruation' : ''}
            {data.dayLog.sleepHours != null ? ` · ${data.dayLog.sleepHours} h Schlaf` : ''}
          </Body>
        ) : (
          <Muted>Schlaf, Stress, mögliche Auslöser und Zyklus helfen bei der Auswertung.</Muted>
        )}
        <Button
          title={data?.dayLog ? 'Tagebuch bearbeiten' : 'Tagebuch ausfüllen'}
          icon="notebook-edit-outline"
          variant="secondary"
          onPress={() => router.push({ pathname: '/day/[date]', params: { date: today } })}
        />
      </Card>

      <Card>
        <Title icon="weather-partly-cloudy">Wetter & Biowetter</Title>
        {conditions === undefined ? (
          <Muted>Wird geladen …</Muted>
        ) : conditions === 'error' ? (
          <Muted>Wetter konnte nicht geladen werden (offline?).</Muted>
        ) : conditions === null ? (
          <>
            <Muted>Lege deinen Ort fest, damit Wetter und Biowetter automatisch zu jedem Eintrag gespeichert werden.</Muted>
            <Button title="Ort festlegen" icon="map-marker-outline" variant="secondary" onPress={() => router.push('/settings')} />
          </>
        ) : (
          <>
            <Muted>{conditions.location.name}</Muted>
            {conditions.weather ? (
              <WeatherSummary
                w={{
                  ...conditions.weather,
                  bioLevel: conditions.bio?.level ?? null,
                  bioText: conditions.bio?.text ?? null,
                  stimulusIndex: conditions.stimulus,
                }}
              />
            ) : (
              <Muted>Keine aktuellen Wetterdaten.</Muted>
            )}
            <WeatherCredit />
            {!conditions.location.dwdZone ? <Muted>Für Biowetter bitte in den Einstellungen die DWD-Region wählen.</Muted> : null}
          </>
        )}
      </Card>
    </Screen>
  );
}
