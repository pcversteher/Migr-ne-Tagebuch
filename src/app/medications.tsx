import { useState } from 'react';
import { Alert, View } from 'react-native';
import { listMedications, removeMedication, saveMedication } from '@/db/repo';
import { seedDefaultMedications } from '@/db/seed';
import { labelOf, MED_CLASSES } from '@/domain/labels';
import type { MedicationClass } from '@/domain/types';
import { useLoad } from '@/lib/useLoad';
import { Body, Button, Card, Field, Muted, Row, Screen, Section, SingleChips, Title } from '@/ui/components';

export default function MedicationsScreen() {
  const { data: meds, reload } = useLoad(() => listMedications(true));
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [medClass, setMedClass] = useState<MedicationClass | null>(null);

  const add = async () => {
    if (!name.trim() || !medClass) {
      Alert.alert('Angaben fehlen', 'Bitte Name und Wirkstoffklasse angeben.');
      return;
    }
    await saveMedication({ name: name.trim(), medClass, defaultDose: dose.trim(), active: true });
    setName('');
    setDose('');
    setMedClass(null);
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
                {m.active ? '' : ' · ausgeblendet'}
              </Muted>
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
        <Button title="Hinzufügen" onPress={add} />
      </Card>
    </Screen>
  );
}
