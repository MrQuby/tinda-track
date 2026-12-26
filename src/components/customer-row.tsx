import { StyleSheet, View } from 'react-native';

import { colors, Tap, Text } from '@/components/ui';
import { formatDay } from '@/dates';
import type { Customer } from '@/db/customers';
import { formatPesos } from '@/money';

export function CustomerRow({ customer, onPress }: { customer: Customer; onPress: () => void }) {
  const { name, balance, due_date: due, overdue } = customer;
  const status =
    balance === 0
      ? 'Nothing owed'
      : due
        ? `${overdue ? 'Overdue since' : 'Due'} ${formatDay(due)}`
        : 'No due date';
  return (
    <Tap onPress={onPress} style={styles.row}>
      <View style={styles.fill}>
        <Text weight="bold" size={18}>
          {name}
        </Text>
        <Text size={15} weight={overdue ? 'bold' : 'regular'} color={overdue ? colors.red : colors.muted}>
          {status}
        </Text>
      </View>
      <Text weight="bold" size={22}>
        {formatPesos(balance)}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 78,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
});
