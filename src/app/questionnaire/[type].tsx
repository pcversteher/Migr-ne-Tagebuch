import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { saveQuestionnaire } from '@/db/repo';
import {
  HIT6_ITEMS,
  HIT6_OPTIONS,
  MIDAS_EXTRA,
  MIDAS_ITEMS,
  MIDAS_SOURCE,
  QUESTIONNAIRE_ENABLED,
  QUESTIONNAIRE_INFO,
  scoreHit6,
  scoreMidas,
  type QuestionnaireType,
} from '@/domain/questionnaires';
import { loadRange } from '@/export/report';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import { Body, Button, Card, Chip, Field, Muted, Notice, Screen, Title } from '@/ui/components';

const toNum = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));

export default function QuestionnaireScreen() {
  const { type } = useLocalSearchParams<{ type: QuestionnaireType }>();
  const info = QUESTIONNAIRE_INFO[type] ?? QUESTIONNAIRE_INFO.midas;
  return (
    <Screen>
      <Stack.Screen options={{ title: type === 'hit6' ? 'HIT-6' : 'MIDAS' }} />
      <Card>
        <Title>{info.title}</Title>
        <Muted>Bezugszeitraum: {info.period}</Muted>
      </Card>
      {QUESTIONNAIRE_ENABLED[type] === false ? (
        <Notice>Dieser Fragebogen kann derzeit nicht ausgefüllt werden.</Notice>
      ) : type === 'hit6' ? (
        <Hit6Form />
      ) : (
        <MidasForm />
      )}
      {type !== 'hit6' ? <Muted>{MIDAS_SOURCE}</Muted> : null}
      <Muted>Eigene, nicht validierte Übersetzung. Das Ergebnis ist ein Hinweis für das Arztgespräch, keine Diagnose.</Muted>
    </Screen>
  );
}

function MidasForm() {
  const [values, setValues] = useState<string[]>(['', '', '', '', '', '', '']);
  const [prefilled, setPrefilled] = useState(false);

  // Zusatzfragen A/B aus dem Tagebuch vorschlagen
  useEffect(() => {
    loadRange(90)
      .then(({ summary }) => {
        setValues((v) => {
          const next = [...v];
          if (next[5] === '') next[5] = String(summary.headacheDays);
          if (next[6] === '' && summary.avgIntensity != null) next[6] = String(Math.round(summary.avgIntensity));
          return next;
        });
        setPrefilled(true);
      })
      .catch(() => {});
  }, []);

  const [dirty, setDirty] = useState(false);
  const release = useUnsavedGuard(dirty);
  const set = (i: number, v: string) => {
    setDirty(true);
    setValues((arr) => arr.map((x, j) => (j === i ? v.replace(/[^0-9]/g, '') : x)));
  };

  const save = async () => {
    const nums = values.map(toNum);
    if (nums.slice(0, 5).some((n) => !Number.isFinite(n) || n < 0 || n > 90)) {
      Alert.alert('Angaben prüfen', 'Bitte bei den Fragen 1–5 jeweils 0 bis 90 Tage eintragen.');
      return;
    }
    const answers = nums.map((n) => (Number.isFinite(n) ? n : -1));
    const r = scoreMidas(answers);
    await saveQuestionnaire({ type: 'midas', completedAt: new Date().toISOString(), answers, score: r.score, grade: r.grade });
    release();
    Alert.alert(`MIDAS: ${r.score} Punkte (Grad ${r.grade})`, r.label, [{ text: 'OK', onPress: () => router.back() }]);
  };

  return (
    <>
      {MIDAS_ITEMS.map((q, i) => (
        <Card key={i}>
          <Body>
            {i + 1}. {q}
          </Body>
          <Field accessibilityLabel={q} value={values[i]} onChangeText={(v) => set(i, v)} keyboardType="number-pad" placeholder="Tage (0–90)" maxLength={2} />
        </Card>
      ))}
      <Card>
        <Body>A. {MIDAS_EXTRA.a}</Body>
        <Field accessibilityLabel={MIDAS_EXTRA.a} value={values[5]} onChangeText={(v) => set(5, v)} keyboardType="number-pad" placeholder="Tage" maxLength={2} />
        <Body>B. {MIDAS_EXTRA.b}</Body>
        <Field accessibilityLabel={MIDAS_EXTRA.b} value={values[6]} onChangeText={(v) => set(6, v)} keyboardType="number-pad" placeholder="0–10" maxLength={2} />
        {prefilled ? <Muted>A und B wurden aus deinem Tagebuch der letzten 90 Tage vorgeschlagen und fließen nicht in die Punktzahl ein.</Muted> : null}
      </Card>
      <Button title="Auswerten und speichern" onPress={save} />
    </>
  );
}

function Hit6Form() {
  const [answers, setAnswers] = useState<(number | null)[]>(Array(6).fill(null));
  const release = useUnsavedGuard(answers.some((a) => a != null));
  const complete = answers.every((a) => a != null);

  const save = async () => {
    if (!complete) return;
    const pts = answers as number[];
    const r = scoreHit6(pts);
    await saveQuestionnaire({ type: 'hit6', completedAt: new Date().toISOString(), answers: pts, score: r.score, grade: r.grade });
    release();
    Alert.alert(`HIT-6: ${r.score} Punkte`, r.label, [{ text: 'OK', onPress: () => router.back() }]);
  };

  return (
    <>
      {HIT6_ITEMS.map((q, i) => (
        <Card key={i}>
          <Body>
            {i + 1}. {q}
          </Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {HIT6_OPTIONS.map((o) => (
              <Chip
                key={o.label}
                label={o.label}
                selected={answers[i] === o.points}
                onPress={() => setAnswers((a) => a.map((x, j) => (j === i ? o.points : x)))}
              />
            ))}
          </View>
        </Card>
      ))}
      <Button title="Auswerten und speichern" disabled={!complete} onPress={save} />
    </>
  );
}
