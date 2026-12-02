import { useState } from 'react';
import { Alert, View } from 'react-native';
import { listMedications, removeMedication, saveMedication } from '@/db/repo';
import { seedDefaultMedications } from '@/db/seed';
import { labelOf, MED_CLASSES } from '@/domain/labels';
import type { Medication, MedicationClass } from '@/domain/types';
import { useLoad } from '@/lib/useLoad';
import { Body, Button, Card, Field, Muted, Row, Screen, Section, SingleChips, Title } from '@/ui/components';

type MaxOption = 'none' | '1' | '2' | '3' | '4' | '6';
const MAX_OPTIONS: { value: MaxOption; label: string }[] = [
  { value: 'none', label: 'keine Angabe' },
  { value: '1', label: '1×' },
  { value: '2', label: '2×' },
  { value: '3', label: '3×' },
  { value: '4', label: '4×' },
  { value: '6', label: '6×' },
];
const fromOption = (v: MaxOption) => (v === 'none' ? null : Number(v));
const toOption = (n: number | null): MaxOption =>
  n != null && MAX_OPTIONS.some((o) => o.value === String(n)) ? (String(n) as MaxOption) : 'none';

export default function MedicationsScreen() {
  const { data: meds, reload } = useLoad(() => listMedications(true));
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [medClass, setMedClass] = useState<MedicationClass | null>(null);
  const [maxPerDay, setMaxPerDay] = useState<MaxOption>('none');
  const [editing, setEditing] = useState<number | null>(null);

  const setMax = async (m: Medication, v: MaxOption) => {
    await saveMedication({ ...m, maxPerDay: fromOption(v) }, m.id);
    setEditing(null);
    reload();
  };

  const add = async () => {
    if (!name.trim() || !medClass) {
      Alert.alert('Angaben fehlen', 'Bitte Name und Wirkstoffklasse angeben.');
      return;
    }
    await saveMedication({
      name: name.trim(),
      medClass,
      defaultDose: dose.trim(),
      active: true,
      maxPerDay: fromOption(maxPerDay),
    });
    setName('');
    setDose('');
    setMedClass(null);
    setMaxPerDay('none');
    reload();
  };

  return (
    <Screen>
      <Card>
        <Title>Meine Akutmedikamente</Title>
        {meds && meds.length === 0 ? (
          <>
            <Muted>Noch keine Medikamente angelegt.</Muted>
            <Button
              title="Häufige Medikamente vorschlagen"
              variant="secondary"
              onPress={async () => {
                await seedDefaultMedications();
                reload();
              }}
            />
          </>
        ) : null}
        {meds?.map((m) => (
          <Row key={m.id} style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: '600', opacity: m.active ? 1 : 0.5 }}>
                {m.name} {m.defaultDose ? `· ${m.defaultDose}` : ''}
              </Body>
              <Muted>
                {labelOf(MED_CLASSES, m.medClass)}
                {m.maxPerDay ? ` · höchstens ${m.maxPerDay}× in 24 h` : ''}
                {m.active ? '' : ' · ausgeblendet'}
              </Muted>
              {editing === m.id ? (
                <SingleChips options={MAX_OPTIONS} value={toOption(m.maxPerDay)} onChange={(v) => setMax(m, v)} />
              ) : m.active ? (
                <Button
                  title={m.maxPerDay ? 'Höchstmenge ändern' : 'Höchstmenge festlegen'}
                  variant="ghost"
                  onPress={() => setEditing(m.id)}
                />
              ) : null}
            </View>
            {m.active ? (
              <Button
                title="Entfernen"
                variant="ghost"
                onPress={async () => {
                  const r = await removeMedication(m.id);
                  if (r === 'deactivated') {
                    Alert.alert('Ausgeblendet', 'Das Medikament wurde schon eingenommen und bleibt für die Auswertung erhalten.');
                  }
                  reload();
                }}
              />
            ) : (
              <Button
                title="Einblenden"
                variant="ghost"
                onPress={async () => {
                  await saveMedication({ ...m, active: true }, m.id);
                  reload();
                }}
              />
            )}
          </Row>
        ))}
      </Card>

      <Card>
        <Title>Medikament hinzufügen</Title>
        <Field label="Name" value={name} onChangeText={setName} placeholder="z. B. Sumatriptan" />
        <Field label="Übliche Dosis" value={dose} onChangeText={setDose} placeholder="z. B. 50 mg" />
        <Section title="Wirkstoffklasse" hint="Wichtig für den Hinweis auf Medikamentenübergebrauch (10/15-Tage-Regel).">
          <SingleChips options={MED_CLASSES} value={medClass} onChange={setMedClass} />
        </Section>
        <Section
          title="Höchstens … Einnahmen in 24 Stunden"
          hint="Laut Beipackzettel oder ärztlicher Vorgabe. Die App weist dich beim Eintragen darauf hin."
        >
          <SingleChips options={MAX_OPTIONS} value={maxPerDay} onChange={setMaxPerDay} />
        </Section>
        <Button title="Hinzufügen" onPress={add} />
      </Card>
    </Screen>
  );
}
