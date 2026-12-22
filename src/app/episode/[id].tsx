import { useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  deleteEpisode,
  getEpisode,
  getOpenEpisode,
  getWeather,
  listEntriesForEpisode,
  listIntakesForEpisode,
  updateEpisode,
} from '@/db/repo';
import { isStale, suggestedEnd } from '@/domain/attackTime';
import { HEADACHE_TYPES } from '@/domain/labels';
import { formatDuration, fmt, minutesBetween } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { episodeFeatures } from '@/stats/migraineCriteria';
import { Body, Button, Card, Muted, Notice, Screen, Section, SingleChips, Title } from '@/ui/components';
import { DateTimeField } from '@/ui/DateTimeField';
import { EntryCard } from '@/ui/EntryCard';
import { IntakeForm, IntakeList } from '@/ui/IntakeList';

export default function EpisodeScreen() {
  const { id, end } = useLocalSearchParams<{ id: string; end?: string }>();
  const episodeId = Number(id);
  const [showIntake, setShowIntake] = useState(false);
  const [ending, setEnding] = useState(end === '1');
  const [openedAt] = useState(() => new Date());
  const [chosenEnd, setChosenEnd] = useState<Date | null>(null);

  const { data, reload } = useLoad(async () => {
    const episode = await getEpisode(episodeId);
    if (!episode) return { episode: null };
    const entries = await listEntriesForEpisode(episodeId);
    const intakes = await listIntakesForEpisode(episodeId);
    const weather = await Promise.all(entries.map((e) => getWeather('entry', String(e.id))));
    return { episode, entries, intakes, weather, features: episodeFeatures(episode, entries) };
  }, [episodeId]);

  if (!data) {
    return (
      <Screen>
        <Muted>Attacke wird geladen …</Muted>
      </Screen>
    );
  }

  if (!data.episode) {
    return (
      <Screen>
        <Muted>Diese Attacke gibt es nicht mehr.</Muted>
        <Button title="Zurück" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const { episode, entries, intakes, weather, features } = data;
  const lastIso = entries.length ? entries[entries.length - 1].recordedAt : episode.startAt;
  const endTime = chosenEnd ?? suggestedEnd(lastIso, openedAt);
  const duration = minutesBetween(episode.startAt, episode.endAt ?? new Date().toISOString());

  const confirmDelete = () =>
    Alert.alert('Attacke löschen?', 'Alle Verlaufseinträge und Einnahmen dieser Attacke werden gelöscht.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: async () => {
          await deleteEpisode(episodeId);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Card>
        <Title>{episode.endAt ? 'Abgeschlossene Attacke' : 'Attacke läuft'}</Title>
        <Body>Beginn: {fmt.dateTime(episode.startAt)} Uhr</Body>
        <Body>{episode.endAt ? `Ende: ${fmt.dateTime(episode.endAt)} Uhr` : 'Noch nicht beendet'}</Body>
        <Body>
          Dauer: {episode.endAt && duration === 0 ? 'unbekannt' : formatDuration(duration)}
          {episode.endAt ? '' : ' (bisher)'} · max. Stärke {features.maxIntensity}
        </Body>
        <Section title="Art des Kopfschmerzes">
          <SingleChips
            options={HEADACHE_TYPES}
            value={episode.headacheType}
            onChange={async (v) => {
              await updateEpisode(episodeId, { headacheType: v });
              reload();
            }}
          />
        </Section>
        {features.meetsMigraineFeatures && episode.headacheType !== 'migraine' ? (
          <Notice tone="info">
            Die erfassten Merkmale passen zu einer Migräne (u. a. Schmerzcharakter und Begleiterscheinungen). Das ist nur
            ein Hinweis – bitte mit deiner Ärztin oder deinem Arzt besprechen.
          </Notice>
        ) : null}
      </Card>

      <Card>
        <Title>Verlauf ({entries.length})</Title>
        {entries.map((e, i) => (
          <EntryCard
            key={e.id}
            entry={e}
            weather={weather[i]}
            showDate={fmt.date(e.recordedAt) !== fmt.date(episode.startAt)}
            onPress={() => router.push({ pathname: '/entry', params: { entryId: String(e.id) } })}
          />
        ))}
        <Button
          title="Verlaufseintrag hinzufügen"
          onPress={() => router.push({ pathname: '/entry', params: { episodeId: String(episodeId) } })}
        />
      </Card>

      <Card>
        <Title>Akutmedikamente</Title>
        <IntakeList intakes={intakes} onChanged={reload} />
        {showIntake ? (
          <IntakeForm
            episodeId={episodeId}
            onSaved={() => {
              setShowIntake(false);
              reload();
            }}
          />
        ) : (
          <Button title="Einnahme eintragen" variant="secondary" onPress={() => setShowIntake(true)} />
        )}
      </Card>

      <Card>
        {episode.endAt ? (
          <Button
            title="Attacke wieder öffnen"
            variant="secondary"
            onPress={async () => {
              const open = await getOpenEpisode();
              if (open && open.id !== episodeId) {
                Alert.alert('Es läuft schon eine Attacke', 'Beende zuerst die laufende Attacke. Es kann nur eine gleichzeitig laufen.');
                return;
              }
              await updateEpisode(episodeId, { endAt: null });
              reload();
            }}
          />
        ) : ending ? (
          <>
            <DateTimeField label="Ende der Attacke" value={endTime} minimumDate={new Date(lastIso)} onChange={setChosenEnd} />
            {isStale(lastIso, new Date()) ? (
              <Muted>Der letzte Eintrag ist länger her, deshalb ist sein Zeitpunkt vorgeschlagen. Bitte anpassen, wenn die Attacke länger gedauert hat.</Muted>
            ) : null}
            <Button
              title="Attacke beenden"
              onPress={async () => {
                const end = endTime.toISOString() < lastIso ? lastIso : endTime.toISOString();
                await updateEpisode(episodeId, { endAt: end });
                setEnding(false);
                reload();
              }}
            />
          </>
        ) : (
          <Button
            title="Attacke beenden"
            onPress={() => {
              setChosenEnd(suggestedEnd(lastIso, new Date()));
              setEnding(true);
            }}
          />
        )}
        <Button title="Attacke löschen" variant="ghost" onPress={confirmDelete} />
      </Card>
    </Screen>
  );
}
