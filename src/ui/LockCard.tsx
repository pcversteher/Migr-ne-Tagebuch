import { useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { authenticate, DEFAULT_LOCK, getLockSettings, lockAvailable, saveLockSettings, type LockSettings } from '@/services/appLock';
import { Card, Chip, Muted, Section, Title, ToggleRow } from './components';
import { updateWidget } from '@/widget/widgetService';
import { useLockGate } from './LockGate';

const GRACE = [
  { s: 0, label: 'Sofort' },
  { s: 60, label: 'Nach 1 Minute' },
  { s: 300, label: 'Nach 5 Minuten' },
];

export function LockCard() {
  const [s, setS] = useState<LockSettings>(DEFAULT_LOCK);
  const { refresh } = useLockGate();

  useEffect(() => {
    getLockSettings().then(setS);
  }, []);

  const save = async (next: LockSettings) => {
    setS(next);
    await saveLockSettings(next);
    // Das Widget zeigt bei aktiver Sperre keinen Status mehr
    updateWidget();
    await refresh();
  };

  const toggle = async (enabled: boolean) => {
    if (enabled) {
      const avail = await lockAvailable();
      if (!avail.ok) {
        Alert.alert('Nicht möglich', 'Richte zuerst in den Einstellungen deines Telefons eine Displaysperre (Code, Face ID oder Fingerabdruck) ein.');
        return;
      }
    }
    // Ein- und Ausschalten nur nach erfolgreicher Entsperrung
    const r = await authenticate(enabled ? 'App-Sperre einschalten' : 'App-Sperre ausschalten');
    if (!r.ok) {
      if (r.message) Alert.alert('Entsperren fehlgeschlagen', r.message);
      return;
    }
    await save({ ...s, enabled });
  };

  return (
    <Card>
      <Title>App-Sperre</Title>
      <ToggleRow label="Mit Face ID, Fingerabdruck oder Geräte-Code schützen" value={s.enabled} onChange={toggle} />
      {s.enabled ? (
        <Section title="Wieder sperren, wenn die App im Hintergrund war">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GRACE.map((g) => (
              <Chip key={g.s} label={g.label} selected={s.graceSeconds === g.s} onPress={() => save({ ...s, graceSeconds: g.s })} />
            ))}
          </View>
        </Section>
      ) : null}
      <Muted>
        Die Entsperrung übernimmt dein Telefon, die App speichert dafür nichts.
        {Platform.OS === 'android' ? ' Solange die Sperre eingeschaltet ist, sind Bildschirmfotos der App nicht möglich.' : ''}
      </Muted>
    </Card>
  );
}
