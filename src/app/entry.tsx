import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  alignEpisode,
  closeSupersededEpisodes,
  createEpisode,
  deleteEntry,
  deleteEpisode,
  getEntry,
  getLastEntry,
  getOpenEpisode,
  listEntriesForEpisode,
  listMedications,
  saveEntry,
  updateEpisode,
  type EntryInput,
} from '@/db/repo';
import {
  ACCOMPANYING,
  ACOUSTIC_HALLUCINATIONS,
  AURA_TYPES,
  EXTRA_SYMPTOMS,
  HEADACHE_TYPES,
  VISUAL_HALLUCINATIONS,
  IMPAIRMENTS,
  LOCATIONS,
  OTHER_SYMPTOMS,
  QUALITIES,
} from '@/domain/labels';
import { probablyOver, relationToOpen, type OpenAttack } from '@/domain/attackTime';
import type { HeadacheType } from '@/domain/types';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import { logIntake } from '@/services/intakes';
import { requestWeather } from '@/services/weather/weatherSync';
import {
  Button,
  Card,
  Chip,
  Field,
  Muted,
  MultiChips,
  Notice,
  Screen,
  Section,
  SingleChips,
  ToggleRow,
} from '@/ui/components';
import { DateTimeField } from '@/ui/DateTimeField';
import { IntakeWarnings } from '@/ui/IntakeWarnings';
import { IntensityPicker } from '@/ui/IntensityPicker';
import { SubmenuSymptom } from '@/ui/SubmenuSymptom';

type Params = { episodeId?: string; entryId?: string; date?: string };

const emptyForm = (episodeId: number): EntryInput => ({
  episodeId,
  recordedAt: new Date().toISOString(),
  intensity: -1,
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
  impairment: 'none',
  note: '',
});

function initialTime(date?: string): Date {
  if (!date) return new Date();
  const d = new Date(`${date}T12:00:00`);
  return d > new Date() ? new Date() : d;
}

export default function EntryScreen() {
  const params = useLocalSearchParams<Params>();
  const entryId = params.entryId ? Number(params.entryId) : undefined;
  const existingEpisodeId = params.episodeId ? Number(params.episodeId) : undefined;
  const standalone = !entryId && !existingEpisodeId;

  const [form, setForm] = useState<EntryInput>(emptyForm(existingEpisodeId ?? 0));
  const [time, setTime] = useState<Date>(initialTime(params.date));
  const [headacheType, setHeadacheType] = useState<HeadacheType>('unclear');
  const [openedAt] = useState(() => new Date());
  const [open, setOpen] = useState<(OpenAttack & { id: number }) | null>(null);
  const [joinChoice, setJoinChoice] = useState<'join' | 'new' | null>(null);
  const [overChoice, setOverChoice] = useState<boolean | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  // Lädt auch neu, wenn man vom Anlegen eines Medikaments zurückkommt
  const { data: loadedMeds } = useLoad(() => listMedications());
  const meds = loadedMeds ?? [];
  const [medSel, setMedSel] = useState<number[]>([]);
  const [endEpisode, setEndEpisode] = useState(false);
  const [saving, setSaving] = useState(false);

  const [dirty, setDirty] = useState(false);
  const release = useUnsavedGuard(dirty);

  /** Eingabe übernehmen und als ungespeichert merken */
  const edited =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setDirty(true);
      setter(v);
    };
  const set = <K extends keyof EntryInput>(k: K, v: EntryInput[K]) => {
    setDirty(true);
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Läuft schon eine Attacke, gehört ein neuer Eintrag meist dazu – es soll nur eine laufen
  const relation = standalone ? relationToOpen(open, time) : 'none';
  const canJoin = relation === 'likely' || relation === 'possible';
  const join = canJoin && (joinChoice ?? (relation === 'likely' ? 'join' : 'new')) === 'join';
  const isNewEpisode = standalone && !join;
  // Vor einer schon laufenden Attacke kann nur eine abgeschlossene liegen
  const over = isNewEpisode && (relation === 'before' || (overChoice ?? probablyOver(time, openedAt, params.date)));
  const end = endTime && endTime > time ? endTime : time;

  useEffect(() => {
    (async () => {
      if (entryId) {
        const e = await getEntry(entryId);
        if (e) {
          const { id: _id, ...rest } = e;
          setForm(rest);
          setTime(new Date(e.recordedAt));
        }
      } else if (existingEpisodeId) {
        // Folgeeintrag: Merkmale des letzten Eintrags übernehmen, Stärke neu erfassen
        const last = await getLastEntry(existingEpisodeId);
        if (last) {
          const { id: _id, ...rest } = last;
          setForm({ ...rest, intensity: -1, note: '', recordedAt: new Date().toISOString() });
        }
      } else {
        const ep = await getOpenEpisode();
        const last = ep ? await getLastEntry(ep.id) : null;
        if (ep) setOpen({ id: ep.id, startAt: ep.startAt, lastAt: last?.recordedAt ?? ep.startAt });
      }
    })();
  }, [entryId, existingEpisodeId]);

  const save = async () => {
    if (form.intensity < 0) {
      Alert.alert('Schmerzstärke fehlt', 'Bitte wähle eine Stärke von 0 bis 10.');
      return;
    }
    setSaving(true);
    try {
      const recordedAt = time.toISOString();
      let episodeId = join && open ? open.id : form.episodeId;
      if (isNewEpisode) {
        episodeId = await createEpisode(recordedAt, headacheType, over ? end.toISOString() : null);
      }
      const id = await saveEntry({ ...form, episodeId, recordedAt }, entryId);
      if (!isNewEpisode) await alignEpisode(episodeId, entryId ? form.recordedAt : null, recordedAt);
      for (const medId of medSel) {
        const m = meds.find((x) => x.id === medId);
        await logIntake(
          { episodeId, medicationId: medId, takenAt: recordedAt, dose: m?.defaultDose ?? '', effect: null },
          m?.name ?? 'Medikament',
        );
      }
      if (isNewEpisode) await closeSupersededEpisodes();
      if (endEpisode) {
        // Ein nachgetragener Eintrag kann vor dem letzten liegen – das Ende nie davor setzen
        const last = await getLastEntry(episodeId);
        await updateEpisode(episodeId, { endAt: last && last.recordedAt > recordedAt ? last.recordedAt : recordedAt });
      }
      requestWeather('entry', String(id), recordedAt).catch(() => {});
      release();
      if (standalone) {
        router.replace({ pathname: '/episode/[id]', params: { id: String(episodeId) } });
      } else {
        router.back();
      }
    } catch (e) {
      Alert.alert('Speichern fehlgeschlagen', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!entryId) return;
    const { episodeId, recordedAt } = form;
    // Eine Attacke ohne Einträge hätte keine Aussage mehr – dann die ganze Attacke löschen
    const only = (await listEntriesForEpisode(episodeId)).length <= 1;
    Alert.alert(
      only ? 'Ganze Attacke löschen?' : 'Eintrag löschen?',
      only
        ? 'Das ist der einzige Eintrag dieser Attacke. Die Attacke und ihre Medikamenten-Einnahmen werden mit gelöscht.'
        : 'Der Verlaufseintrag wird entfernt.',
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Löschen',
          style: 'destructive',
          onPress: async () => {
            if (only) {
              await deleteEpisode(episodeId);
            } else {
              await deleteEntry(entryId);
              await alignEpisode(episodeId, recordedAt, null);
            }
            release();
            // Bei gelöschter Attacke auch deren Seite darunter schließen
            if (only) router.dismiss(2);
            else router.back();
          },
        },
      ],
    );
  };

  return (
    <Screen footer={<Button title="Speichern" icon="check" onPress={save} loading={saving} />}>
      <Stack.Screen
        options={{ title: entryId ? 'Eintrag bearbeiten' : isNewEpisode ? 'Neue Attacke' : 'Verlaufseintrag' }}
      />

      <Card>
        <Section title="Wie stark ist der Schmerz?">
          <IntensityPicker value={form.intensity < 0 ? null : form.intensity} onChange={(v) => set('intensity', v)} />
        </Section>
        <DateTimeField label="Zeitpunkt" value={time} onChange={edited(setTime)} />
        {canJoin && open ? (
          <Section title={`Seit ${fmt.dateTime(open.startAt)} Uhr läuft schon eine Attacke`}>
            <SingleChips
              options={[
                { value: 'join', label: 'Gehört dazu' },
                { value: 'new', label: 'Eigene Attacke' },
              ]}
              value={join ? 'join' : 'new'}
              onChange={edited(setJoinChoice)}
            />
            {!join && !over ? <Notice tone="info">Die bisherige Attacke wird mit ihrem letzten Eintrag beendet.</Notice> : null}
          </Section>
        ) : null}
        {isNewEpisode ? (
          <Section title="Art des Kopfschmerzes" hint="Wenn du unsicher bist: „Unklar“. Du kannst das später ändern.">
            <SingleChips options={HEADACHE_TYPES} value={headacheType} onChange={edited(setHeadacheType)} />
          </Section>
        ) : null}
        {isNewEpisode && relation !== 'before' ? (
          <ToggleRow label="Die Attacke ist schon vorbei" value={over} onChange={edited(setOverChoice)} />
        ) : null}
        {over ? (
          <>
            <DateTimeField label="Ende der Attacke" value={end} minimumDate={time} onChange={edited(setEndTime)} />
            {end.getTime() === time.getTime() ? (
              <Muted>Bitte das Ende anpassen. Ohne Angabe gilt die Dauer als unbekannt.</Muted>
            ) : null}
          </>
        ) : null}
      </Card>

      <Card>
        <Section title="Wo?">
          <MultiChips options={LOCATIONS} value={form.locations} onChange={(v) => set('locations', v)} />
        </Section>
        <Section title="Schmerzart">
          <MultiChips options={QUALITIES} value={form.qualities} onChange={(v) => set('qualities', v)} />
        </Section>
        <ToggleRow
          label="Stärker bei körperlicher Aktivität (z. B. Treppensteigen, Bücken)"
          value={form.worseWithActivity}
          onChange={(v) => set('worseWithActivity', v)}
        />
      </Card>

      <Card>
        <Section title="Begleiterscheinungen">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {ACCOMPANYING.map((a) => (
              <Chip key={a.key} label={a.label} selected={form[a.key]} onPress={() => set(a.key, !form[a.key])} />
            ))}
          </View>
          <MultiChips options={EXTRA_SYMPTOMS} value={form.extraSymptoms} onChange={(v) => set('extraSymptoms', v)} />
          {form.extraSymptoms.includes('aiws') ? (
            <Muted>AIWS: veränderte Wahrnehmung von Größe, Form oder Entfernung des eigenen Körpers oder der Umgebung.</Muted>
          ) : null}
          {form.extraSymptoms.includes('allodynia') ? (
            <Muted>Allodynie: normale Berührung (z. B. Haare kämmen, Brille, Kissen) wird als schmerzhaft empfunden.</Muted>
          ) : null}
          <SubmenuSymptom
            label="Visuelle Halluzinationen"
            hint="Was hast du gesehen?"
            active={form.visualHallucination}
            onToggle={(v) => set('visualHallucination', v)}
            options={VISUAL_HALLUCINATIONS}
            details={form.visualDetails}
            onDetails={(v) => set('visualDetails', v)}
            note={form.visualNote}
            onNote={(v) => set('visualNote', v)}
          />
          <SubmenuSymptom
            label="Akustische Halluzinationen"
            hint="Was hast du gehört?"
            active={form.acousticHallucination}
            onToggle={(v) => set('acousticHallucination', v)}
            options={ACOUSTIC_HALLUCINATIONS}
            details={form.acousticDetails}
            onDetails={(v) => set('acousticDetails', v)}
            note={form.acousticNote}
            onNote={(v) => set('acousticNote', v)}
          />
        </Section>
        <Section title="Aura" hint="Neurologische Symptome vor oder während des Kopfschmerzes">
          <MultiChips options={AURA_TYPES} value={form.aura} onChange={(v) => set('aura', v)} />
        </Section>
        <Section title="Weitere Symptome">
          <MultiChips options={OTHER_SYMPTOMS} value={form.otherSymptoms} onChange={(v) => set('otherSymptoms', v)} />
        </Section>
        <Section title="Beeinträchtigung im Alltag">
          <SingleChips options={IMPAIRMENTS} value={form.impairment} onChange={(v) => set('impairment', v)} />
        </Section>
      </Card>

      {!entryId ? (
        <Card>
          <Section title="Akutmedikament jetzt genommen?" hint="Nach 2 Stunden fragt die App auf der Startseite nach der Wirkung – auf Wunsch auch per Benachrichtigung (Einstellungen).">
            {!loadedMeds ? null : meds.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {meds.map((m) => (
                  <Chip
                    key={m.id}
                    label={`${m.name}${m.defaultDose ? ` ${m.defaultDose}` : ''}`}
                    selected={medSel.includes(m.id)}
                    onPress={() => {
                      setDirty(true);
                      setMedSel((s) => (s.includes(m.id) ? s.filter((x) => x !== m.id) : [...s, m.id]));
                    }}
                  />
                ))}
              </View>
            ) : (
              <Button title="Medikamente anlegen" variant="secondary" onPress={() => router.push('/medications')} />
            )}
          </Section>
          <IntakeWarnings meds={meds.filter((m) => medSel.includes(m.id))} at={time} />
        </Card>
      ) : null}

      <Card>
        <Field label="Notiz" value={form.note} onChangeText={(v) => set('note', v)} placeholder="optional" multiline />
        {!entryId && !isNewEpisode ? (
          <ToggleRow label="Attacke mit diesem Eintrag beenden" value={endEpisode} onChange={edited(setEndEpisode)} />
        ) : null}
        {!entryId && !isNewEpisode && form.intensity === 0 && !endEpisode ? (
          <Muted>Tipp: Bei Stärke 0 kannst du die Attacke direkt beenden.</Muted>
        ) : null}
      </Card>

      {entryId ? <Button title="Eintrag löschen" variant="ghost" onPress={remove} /> : null}
    </Screen>
  );
}
