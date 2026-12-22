import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { endOfDay } from 'date-fns';
import { getDayLog, getWeather, listEntries, listIntakes, saveDayLog } from '@/db/repo';
import { TRIGGERS } from '@/domain/labels';
import type { DayLog } from '@/domain/types';
import { dayKey, fmt, parseDayKey } from '@/lib/dates';
import { useDraft } from '@/lib/useDraft';
import { useLoad } from '@/lib/useLoad';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import { ensureDayWeather } from '@/services/weather/weatherSync';
import { Button, Card, Chip, Field, Muted, MultiChips, Row, Screen, Section, Title, ToggleRow } from '@/ui/components';
import { EntryCard } from '@/ui/EntryCard';
import { IntakeList } from '@/ui/IntakeList';
import { WeatherLine } from '@/ui/WeatherInfo';

const STRESS = ['kein', 'wenig', 'mittel', 'hoch'];
const SLEEP = [4, 5, 6, 7, 8, 9, 10];

export default function DayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  // „today“ kommt aus der täglichen Erinnerung (Datum steht beim Planen noch nicht fest)
  const day = !date || date === 'today' ? dayKey(new Date()) : date;
  const [saved, setSaved] = useState(false);

  const { data, reload } = useLoad(async () => {
    const start = parseDayKey(day);
    const end = endOfDay(start);
    const [entries, intakes, dayWeather, existing] = await Promise.all([
      listEntries(start.toISOString(), end.toISOString()),
      listIntakes(start.toISOString(), end.toISOString()),
      getWeather('day', day),
      getDayLog(day),
    ]);
    const weather = await Promise.all(entries.map((e) => getWeather('entry', String(e.id))));
    return { entries, intakes, dayWeather, existing, weather };
  }, [day]);

  // Neu geladene Angaben überschreiben keine ungespeicherten Eingaben
  const { draft: log, dirty, edit, setDirty } = useDraft<DayLog>(
    { date: day, triggers: [], menstruation: false, sleepHours: null, stress: null, note: '' },
    data?.existing ?? null,
  );

  useEffect(() => {
    ensureDayWeather(day).then(reload).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  const set = <K extends keyof DayLog>(k: K, v: DayLog[K]) => {
    setSaved(false);
    edit({ [k]: v });
  };

  useUnsavedGuard(dirty);
  const save = async () => {
    setDirty(false);
    try {
      await saveDayLog({ ...log, date: day });
      setSaved(true);
    } catch (e) {
      setDirty(true);
      Alert.alert('Speichern fehlgeschlagen', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen
      footer={
        dirty ? (
          <Button title="Tagebuch speichern" icon="check" onPress={save} />
        ) : saved ? (
          <Muted style={{ textAlign: 'center', paddingVertical: 12 }}>Tagebuch gespeichert ✓</Muted>
        ) : null
      }
    >
      <Stack.Screen options={{ title: fmt.dayShort(day) }} />
      <Card>
        <Title>{fmt.dayLong(day)}</Title>
        <WeatherLine snapshot={data?.dayWeather ?? null} />
      </Card>

      <Card>
        <Title>Kopfschmerz</Title>
        {data && data.entries.length ? (
          data.entries.map((e, i) => (
            <EntryCard
              key={e.id}
              entry={e}
              weather={data.weather[i]}
              onPress={() => router.push({ pathname: '/episode/[id]', params: { id: String(e.episodeId) } })}
            />
          ))
        ) : (
          <Muted>Keine Einträge an diesem Tag.</Muted>
        )}
        <Button
          title="Kopfschmerz nachtragen"
          variant="secondary"
          onPress={() => router.push({ pathname: '/entry', params: { date: day } })}
        />
      </Card>

      {data && data.intakes.length ? (
        <Card>
          <Title>Medikamente</Title>
          <IntakeList intakes={data.intakes} onChanged={reload} />
        </Card>
      ) : null}

      <Card>
        <Title>Tagebuch</Title>
        <Section title="Mögliche Auslöser">
          <MultiChips options={TRIGGERS} value={log.triggers} onChange={(v) => set('triggers', v)} />
        </Section>
        <ToggleRow label="Menstruation" value={log.menstruation} onChange={(v) => set('menstruation', v)} />
        <Section title="Schlaf (Stunden)">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SLEEP.map((h) => (
              <Chip
                key={h}
                label={h === 4 ? '≤ 4' : h === 10 ? '≥ 10' : String(h)}
                accessibilityLabel={`${h === 4 ? 'höchstens 4' : h === 10 ? 'mindestens 10' : h} Stunden Schlaf`}
                selected={log.sleepHours === h}
                onPress={() => set('sleepHours', log.sleepHours === h ? null : h)}
              />
            ))}
          </View>
        </Section>
        <Section title="Stress">
          <Row style={{ flexWrap: 'wrap' }}>
            {STRESS.map((s, i) => (
              <Chip key={s} label={s} accessibilityLabel={`Stress: ${s}`} selected={log.stress === i} onPress={() => set('stress', log.stress === i ? null : i)} />
            ))}
          </Row>
        </Section>
        <Field label="Notiz" value={log.note} onChangeText={(v) => set('note', v)} placeholder="optional" multiline />
      </Card>
    </Screen>
  );
}
