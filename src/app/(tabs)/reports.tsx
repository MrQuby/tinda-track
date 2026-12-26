import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { colors, Header, HeaderAmount, Text } from '@/components/ui';
import { formatDay } from '@/dates';
import { bestSellersToday, lastSevenDays, todaySummary } from '@/db/reports';
import { formatPesos } from '@/money';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const load = (db: SQLiteDatabase) => ({
  today: todaySummary(db),
  week: lastSevenDays(db),
  best: bestSellersToday(db),
});

export default function ReportsScreen() {
  const db = useSQLiteContext();
  const [{ today, week, best }, setReport] = useState(() => load(db));
  useFocusEffect(useCallback(() => setReport(load(db)), [db]));

  const highest = Math.max(...week.map((day) => day.sales), 1);
  const weekTotal = week.reduce((sum, day) => sum + day.sales, 0);

  return (
    <View style={styles.screen}>
      <Header title={`Today, ${formatDay(week[6].day)}`}>
        <HeaderAmount label="Sales" amount={formatPesos(today.sales)} />
        <View style={styles.row}>
          <Figure label="Est. profit" centavos={today.profit} />
          <Figure label="Cash" centavos={today.sales - today.utang} />
          <Figure label="Utang" centavos={today.utang} />
        </View>
      </Header>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.row}>
          <Text accessibilityRole="header" weight="bold" size={18} style={styles.fill}>
            Last 7 days (₱)
          </Text>
          <Text weight="bold">{formatPesos(weekTotal)} total</Text>
        </View>
        <View style={styles.chart}>
          {week.map(({ day, weekday, sales }, index) => {
            const isToday = index === 6;
            const weight = isToday ? 'bold' : 'regular';
            return (
              <View
                key={day}
                accessible
                accessibilityLabel={`${formatDay(day)}, ${formatPesos(sales)}`}
                style={styles.column}>
                <Text size={12} weight={weight} numberOfLines={1} adjustsFontSizeToFit>
                  {formatPesos(Math.round(sales / 100) * 100).slice(1)}
                </Text>
                <View
                  style={[
                    styles.bar,
                    { height: Math.max(2, (sales / highest) * 130) },
                    isToday && styles.barToday,
                  ]}
                />
                <Text size={14} weight={weight}>
                  {WEEKDAYS[weekday]}
                </Text>
              </View>
            );
          })}
        </View>
        <Text accessibilityRole="header" weight="bold" size={18} style={styles.heading}>
          Best sellers today
        </Text>
        {best.length === 0 && <Text color={colors.muted}>No sales yet today.</Text>}
        {best.map(({ id, name, pieces }) => (
          <View key={id} style={styles.seller}>
            <Text numberOfLines={1} style={styles.sellerName}>
              {name}
            </Text>
            <View style={styles.fill}>
              <View style={[styles.sellerBar, { width: `${(pieces / best[0].pieces) * 100}%` }]} />
            </View>
            <Text weight="bold">{pieces} pcs</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function Figure({ label, centavos }: { label: string; centavos: number }) {
  return (
    <View style={styles.fill}>
      <Text size={15} color={colors.white}>
        {label}
      </Text>
      <Text weight="bold" size={20} color={colors.white} numberOfLines={1} adjustsFontSizeToFit>
        {formatPesos(centavos)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  body: { padding: 20, gap: 10 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, minHeight: 180 },
  column: { flex: 1, alignItems: 'center', gap: 5 },
  bar: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    backgroundColor: colors.tealSoft,
  },
  barToday: { backgroundColor: colors.teal },
  heading: { marginTop: 12 },
  seller: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  sellerName: { width: 112 },
  sellerBar: { height: 14, borderRadius: 4, backgroundColor: colors.yellow },
});
