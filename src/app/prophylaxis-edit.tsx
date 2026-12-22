import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { deleteProphylaxis, getProphylaxis, saveProphylaxis } from '@/db/repo';
import { PROPHYLAXIS_CLASSES, STOP_REASONS } from '@/domain/labels';
import type { Prophylaxis } from '@/domain/types';
import { dayKey, parseDayKey } from '@/lib/dates';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import { Button, Card, Field, Screen, Section, SingleChips, ToggleRow } from '@/ui/components';
import { DateTimeField } from '@/ui/DateTimeField';

type Form = Omit<Prophylaxis, 'id'>;

const empty = (): Form => ({
  name: '',
  drugClass: 'betablocker',
  dose: '',
  startDate: dayKey(new Date()),
  endDate: null,
  stopReason: null,
  sideEffects: '',
  note: '',
});

export default function ProphylaxisEditScreen() {
  const { id: idParam } = useLocalSearchParams<{ id?: string }>();
  const id = idParam ? Number(idParam) : undefined;
  const [f, setF] = useState<Form>(empty());

  useEffect(() => {
    if (!id) return;
    getProphylaxis(id).then((p) => {
      if (p) {
        const { id: _id, ...rest } = p;
        setF(rest);
      }
    });
  }, [id]);

  const [dirty, setDirty] = useState(false);
  const release = useUnsavedGuard(dirty);
  const patch = (p: Partial<Form>) => {
    setDirty(true);
    setF((x) => ({ ...x, ...p }));
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => patch({ [k]: v });

  const save = async () => {
    if (!f.name.trim()) {
      Alert.alert('Name fehlt', 'Bitte den Namen des Medikaments eintragen.');
      return;
    }
    if (f.endDate && f.endDate < f.startDate) {
      Alert.alert('Datum prüfen', 'Das Ende liegt vor dem Beginn.');
      return;
    }
    try {
      await saveProphylaxis({ ...f, name: f.name.trim() }, id);
    } catch (e) {
      Alert.alert('Speichern fehlgeschlagen', e instanceof Error ? e.message : String(e));
      return;
    }
    release();
    router.back();
  };

  const remove = () =>
    id &&
    Alert.alert('Eintrag löschen?', 'Die Dauermedikation wird entfernt. Tipp: Zum Absetzen besser „beendet“ setzen, damit der Verlauf erhalten bleibt.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: async () => {
          await deleteProphylaxis(id);
          release();
          router.back();
        },
      },
    ]);

  return (
    <Screen footer={<Button title="Speichern" icon="check" onPress={save} />}>
      <Stack.Screen options={{ title: id ? 'Dauermedikation bearbeiten' : 'Neue Dauermedikation' }} />
      <Card>
        <Field label="Medikament" value={f.name} onChangeText={(v) => set('name', v)} placeholder="z. B. Metoprolol" />
        <Field label="Dosis / Einnahme" value={f.dose} onChangeText={(v) => set('dose', v)} placeholder="z. B. 47,5 mg abends" />
        <Section title="Wirkstoffgruppe">
          <SingleChips options={PROPHYLAXIS_CLASSES} value={f.drugClass} onChange={(v) => set('drugClass', v)} />
        </Section>
      </Card>

      <Card>
        <DateTimeField label="Beginn" mode="date" value={parseDayKey(f.startDate)} onChange={(d) => set('startDate', dayKey(d))} />
        <ToggleRow
          label="Abgesetzt / beendet"
          value={f.endDate != null}
          onChange={(v) => patch({ endDate: v ? dayKey(new Date()) : null, stopReason: v ? f.stopReason : null })}
        />
        {f.endDate ? (
          <>
            <DateTimeField
              label="Ende"
              mode="date"
              value={parseDayKey(f.endDate)}
              minimumDate={parseDayKey(f.startDate)}
              onChange={(d) => set('endDate', dayKey(d))}
            />
            <Section title="Grund">
              <SingleChips options={STOP_REASONS} value={f.stopReason} onChange={(v) => set('stopReason', v)} />
            </Section>
          </>
        ) : null}
      </Card>

      <Card>
        <Field label="Nebenwirkungen" value={f.sideEffects} onChangeText={(v) => set('sideEffects', v)} placeholder="z. B. Müdigkeit, Schwindel" multiline />
        <Field label="Notiz" value={f.note} onChangeText={(v) => set('note', v)} placeholder="optional" multiline />
      </Card>

      {id ? <Button title="Löschen" variant="ghost" onPress={remove} /> : null}
    </Screen>
  );
}
