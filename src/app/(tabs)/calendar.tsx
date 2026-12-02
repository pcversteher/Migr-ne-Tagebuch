import { useState } from 'react';
import { router } from 'expo-router';
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns';
import { loadDataset } from '@/db/repo';
import { fmt } from '@/lib/dates';
import { useLoad } from '@/lib/useLoad';
import { computeSummary } from '@/stats/summary';
import { Button, Card, Muted, Row, Screen, Stat, Title } from '@/ui/components';
import { MonthGrid, MonthLegend } from '@/ui/MonthGrid';
import { View } from 'react-native';

export default function CalendarScreen() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const { data } = useLoad(async () => {
    const from = startOfMonth(month);
    const to = endOfMonth(month);
    const fromDay = format(from, 'yyyy-MM-dd');
    const toDay = format(to, 'yyyy-MM-dd');
    // Etwas Puffer, damit Attacken über den Monatswechsel erfasst werden
    const ds = await loadDataset(
      new Date(from.getTime() - 4 * 86400_000).toISOString(),
      to.toISOString(),
      fromDay,
      toDay,
    );
    return computeSummary(ds, fromDay, toDay);
  }, [month.getTime()]);

  const isCurrent = format(month, 'yyyy-MM') === format(new Date(), 'yyyy-MM');

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Button title="‹" variant="secondary" onPress={() => setMonth((m) => addMonths(m, -1))} />
          <Title>{fmt.month(format(month, 'yyyy-MM-dd'))}</Title>
          <Button title="›" variant="secondary" disabled={isCurrent} onPress={() => setMonth((m) => addMonths(m, 1))} />
        </Row>
        {data ? (
          <MonthGrid
            days={data.days}
            onPressDay={(date) => router.push({ pathname: '/day/[date]', params: { date } })}
          />
        ) : (
          <Muted>Wird geladen …</Muted>
        )}
        <MonthLegend />
      </Card>

      {data ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Stat label="Kopfschmerztage" value={String(data.headacheDays)} />
          <Stat label="Migränetage" value={String(data.migraineDays)} />
          <Stat label="Tage mit Akutmedikation" value={String(data.acuteMedDays)} />
          <Stat label="Attacken" value={String(data.attacks)} />
        </View>
      ) : null}
      <Muted>Tippe auf einen Tag, um Einträge anzusehen, nachzutragen oder das Tagebuch auszufüllen.</Muted>
    </Screen>
  );
}
