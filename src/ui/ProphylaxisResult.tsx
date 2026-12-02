import { View } from 'react-native';
import type { ProphylaxisEvaluation, Window } from '@/stats/prophylaxis';
import { fmt } from '@/lib/dates';
import { num1 } from '@/lib/format';
import { Body, Muted } from './components';
import { HBarList } from './Charts';
import { useAppTheme } from './ThemeProvider';

const range = (w: Window) => `${fmt.date(new Date(`${w.from}T12:00:00`))} – ${fmt.date(new Date(`${w.to}T12:00:00`))}`;
const signedPct = (v: number | null) => (v == null ? '–' : `${v >= 0 ? '−' : '+'}${Math.abs(Math.round(v))} %`);

/** Vorher-Nachher-Vergleich einer Prophylaxe. */
export function ProphylaxisResult({ e }: { e: ProphylaxisEvaluation }) {
  const { colors } = useAppTheme();
  if (e.status === 'tooEarly') {
    return (
      <Muted>
        Noch zu früh für eine Bewertung: Die Wirkung zeigt sich meist erst nach 4–12 Wochen. Ein erster Vergleich ist ab dem{' '}
        {fmt.date(new Date(`${e.evaluableFrom}T12:00:00`))} möglich.
      </Muted>
    );
  }
  if (e.status === 'noBaseline' || !e.baseline || !e.treatment) {
    return <Muted>Für einen Vergleich fehlen mindestens 4 Wochen Aufzeichnung vor Beginn der Einnahme.</Muted>;
  }
  const b = e.baseline;
  const t = e.treatment;
  const max = Math.max(b.perMonth.headache, t.perMonth.headache, 1);
  return (
    <View style={{ gap: 8 }}>
      <HBarList
        max={max}
        items={[
          { label: `Vorher: Kopfschmerztage / 30 Tage`, value: b.perMonth.headache, display: num1(b.perMonth.headache), color: colors.muted },
          { label: `Unter Therapie: Kopfschmerztage / 30 Tage`, value: t.perMonth.headache, display: num1(t.perMonth.headache) },
          { label: `Vorher: Migränetage / 30 Tage`, value: b.perMonth.migraine, display: num1(b.perMonth.migraine), color: colors.muted },
          { label: `Unter Therapie: Migränetage / 30 Tage`, value: t.perMonth.migraine, display: num1(t.perMonth.migraine) },
          { label: `Vorher: Tage mit Akutmedikation / 30 Tage`, value: b.perMonth.acute, display: num1(b.perMonth.acute), color: colors.muted },
          { label: `Unter Therapie: Tage mit Akutmedikation / 30 Tage`, value: t.perMonth.acute, display: num1(t.perMonth.acute) },
        ]}
      />
      <Body>
        Veränderung: Kopfschmerztage {signedPct(e.headacheReduction)} · Migränetage {signedPct(e.migraineReduction)}
      </Body>
      {e.responder != null ? (
        <Body style={{ fontWeight: '700', color: e.responder ? colors.success : colors.text }}>
          {e.responder ? 'Rückgang um mindestens 50 % (Ansprechen)' : 'Rückgang unter 50 %'}
        </Body>
      ) : null}
      <Muted>
        Vorher: {range(b)} ({b.days} Tage) · Unter Therapie: {range(t)} ({t.days} Tage, nach 4 Wochen Einstellphase). Nicht erfasste
        Tage zählen als kopfschmerzfrei. Nur ein Hinweis für das Arztgespräch.
      </Muted>
    </View>
  );
}
