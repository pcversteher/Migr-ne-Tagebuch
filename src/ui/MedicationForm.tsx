import { useState } from 'react';
import { Alert } from 'react-native';
import type { MedicationInput } from '@/db/repo';
import { MED_CLASSES } from '@/domain/labels';
import type { Medication, MedicationClass } from '@/domain/types';
import { Button, Field, Muted, Section, SingleChips } from './components';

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
const toOption = (n: number | null | undefined): MaxOption =>
  n != null && MAX_OPTIONS.some((o) => o.value === String(n)) ? (String(n) as MaxOption) : 'none';

/** Akutmedikament anlegen oder (mit `initial`) bearbeiten. */
export function MedicationForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Medication;
  onSubmit: (m: MedicationInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [dose, setDose] = useState(initial?.defaultDose ?? '');
  const [medClass, setMedClass] = useState<MedicationClass | null>(initial?.medClass ?? null);
  const [maxPerDay, setMaxPerDay] = useState<MaxOption>(toOption(initial?.maxPerDay));
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim() || !medClass) {
      Alert.alert('Angaben fehlen', 'Bitte Name und Wirkstoffklasse angeben.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        medClass,
        defaultDose: dose.trim(),
        active: initial?.active ?? true,
        maxPerDay: fromOption(maxPerDay),
      });
      if (!initial) {
        setName('');
        setDose('');
        setMedClass(null);
        setMaxPerDay('none');
      }
    } catch (e) {
      Alert.alert('Speichern fehlgeschlagen', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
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
      {initial ? (
        <Muted>
          Name und Klasse gelten auch für bisherige Einnahmen, die neue Dosis nur für künftige. Bei einem anderen Präparat
          lege besser ein neues Medikament an.
        </Muted>
      ) : null}
      <Button title={initial ? 'Änderungen speichern' : 'Hinzufügen'} onPress={submit} loading={saving} />
      {onCancel ? <Button title="Abbrechen" variant="ghost" onPress={onCancel} /> : null}
    </>
  );
}
