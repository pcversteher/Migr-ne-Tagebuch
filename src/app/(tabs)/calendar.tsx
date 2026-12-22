import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { addMonths, endOfMonth, endOfYear, format, startOfMonth, startOfYear } from 'date-fns';
import { loadDataset } from '@/db/repo';
import { fmt, parseDayKey } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { computeSummary } from '@/stats/summary';
import { Button, Card, Chip, Muted, Row, Screen, Stat, Title } from '@/ui/components';
import { MonthGrid, MonthLegend } from '@/ui/MonthGrid';
import { YearGrid } from '@/ui/YearGrid';

type Mode = 'month' | 'year';

async function loadSpan(from: Date, to: Date) {
  const fromDay = format(from, 'yyyy-MM-dd');
  const toDay = format(to, 'yyyy-MM-dd');
  // Etwas Puffer, damit Attacken über den Monats-/Jahreswechsel erfasst werden
  const ds = await loadDataset(new Date(from.getTime() - 4 * 86400_000).toISOString(), to.toISOString(), fromDay, toDay);
  return computeSummary(ds, fromDay, toDay);
}

export default function CalendarScreen() {
  const [mode, setMode] = useState<Mode>('month');
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [year, setYear] = useState(() => new Date().getFullYear());

  const { data } = useLoad(async () => {
    if (mode === 'year') {
      const from = startOfYear(new Date(year, 0, 1));
      return loadSpan(from, endOfYear(from));
    }
    return loadSpan(startOfMonth(month), endOfMonth(month));
  }, [mode, month.getTime(), year]);

  const now = new Date();
  const isCurrentMonth = format(month, 'yyyy-MM') === format(now, 'yyyy-MM');
  const isCurrentYear = year === now.getFullYear();
  const ready = data && (mode === 'year' ? data.fromDay.startsWith(String(year)) : data.fromDay === format(month, 'yyyy-MM-dd'));

  return (
    <Screen>
      <Row>
        <Chip label="Monat" selected={mode === 'month'} onPress={() => setMode('month')} />
        <Chip label="Jahr" selected={mode === 'year'} onPress={() => setMode('year')} />
      </Row>

      <Card>
        {mode === 'month' ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Button title="‹" accessibilityLabel="Vorheriger Monat" variant="secondary" onPress={() => setMonth((m) => addMonths(m, -1))} />
            <Title>{fmt.month(format(month, 'yyyy-MM-dd'))}</Title>
            <Button title="›" accessibilityLabel="Nächster Monat" variant="secondary" disabled={isCurrentMonth} onPress={() => setMonth((m) => addMonths(m, 1))} />
          </Row>
        ) : (
          <Row style={{ justifyContent: 'space-between' }}>
            <Button title="‹" accessibilityLabel="Vorheriges Jahr" variant="secondary" onPress={() => setYear((y) => y - 1)} />
            <Title>{String(year)}</Title>
            <Button title="›" accessibilityLabel="Nächstes Jahr" variant="secondary" disabled={isCurrentYear} onPress={() => setYear((y) => y + 1)} />
          </Row>
        )}
        {!ready ? (
          <Muted>Wird geladen …</Muted>
        ) : mode === 'month' ? (
          <MonthGrid days={data.days} onPressDay={(date) => router.push({ pathname: '/day/[date]', params: { date } })} />
        ) : (
          <YearGrid
            days={data.days}
            onPressMonth={(m) => {
              setMonth(startOfMonth(parseDayKey(`${m}-01`)));
              setMode('month');
            }}
          />
        )}
        <MonthLegend />
      </Card>

      {ready ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Stat label="Kopfschmerztage" value={String(data.headacheDays)} />
          <Stat label="Migränetage" value={String(data.migraineDays)} />
          <Stat label="Tage mit Akutmedikation" value={String(data.acuteMedDays)} />
          <Stat label="Attacken" value={String(data.attacks)} />
        </View>
      ) : null}
      <Muted>
        {mode === 'month'
          ? 'Tippe auf einen Tag, um Einträge anzusehen, nachzutragen oder das Tagebuch auszufüllen.'
          : 'Tippe auf einen Monat, um ihn im Detail zu sehen. Die Zahl neben dem Monat sind die Kopfschmerztage.'}
      </Muted>
    </Screen>
  );
}
