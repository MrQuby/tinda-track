import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, colors, FormScreen, Header, HeaderAmount, Text } from '@/components/ui';
import { formatDay } from '@/dates';
import { getCustomer, listEntries } from '@/db/customers';
import { formatPesos } from '@/money';

export default function CustomerScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const { bottom } = useSafeAreaInsets();
  const [customer, setCustomer] = useState(() => getCustomer(db, id));
  const [entries, setEntries] = useState(() => listEntries(db, id));
  useFocusEffect(
    useCallback(() => {
      setCustomer(getCustomer(db, id));
      setEntries(listEntries(db, id));
    }, [db, id])
  );

  if (!customer) {
    return (
      <FormScreen title="Customer">
        <Text>This customer was not found.</Text>
      </FormScreen>
    );
  }
  const { name, contact, balance, due_date: due, overdue, credit_limit_centavos: limit } = customer;
  const dueText = due ? `, ${overdue ? 'overdue since' : 'due'} ${formatDay(due)}` : '';

  return (
    <View style={styles.screen}>
      <Header
        back
        title={name}
        right={
          <Button
            look="dark"
            title="Edit"
            label={`Edit ${name}`}
            onPress={() => router.push({ pathname: '/customer/edit', params: { id } })}
          />
        }>
        <HeaderAmount label={`Balance${dueText}`} amount={formatPesos(balance)} />
        {limit !== null && (
          <>
            <View style={styles.track}>
              <View
                style={[
                  styles.used,
                  { width: `${limit > 0 ? Math.min(100, (balance / limit) * 100) : 100}%` },
                ]}
              />
            </View>
            <Text size={15} color={colors.white}>
              {balance > limit
                ? `${formatPesos(balance - limit)} over the ${formatPesos(limit)} limit`
                : `${formatPesos(limit - balance)} left of ${formatPesos(limit)} limit`}
            </Text>
          </>
        )}
        {contact && (
          <Text size={15} color={colors.white}>
            {contact}
          </Text>
        )}
      </Header>
      <FlatList
        data={entries}
        keyExtractor={(entry) => String(entry.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text color={colors.muted} style={styles.empty}>
            No utang or payments yet.
          </Text>
        }
        renderItem={({ item }) => {
          const payment = item.amount_centavos < 0;
          return (
            <View style={styles.entry}>
              <View style={styles.fill}>
                <Text weight="medium">{payment ? 'Payment' : (item.items ?? 'Utang')}</Text>
                <Text size={14} color={colors.muted}>
                  {formatDay(item.day)}
                </Text>
              </View>
              <View style={styles.right}>
                <Text weight="bold" size={18} color={payment ? colors.teal : colors.red}>
                  {payment ? '' : '+'}
                  {formatPesos(item.amount_centavos)}
                </Text>
                <Text size={14} color={colors.muted}>
                  Balance {formatPesos(item.balance)}
                </Text>
              </View>
            </View>
          );
        }}
      />
      <View style={[styles.actions, { paddingBottom: bottom + 16 }]}>
        {balance > 0 && (
          <View style={styles.fill}>
            <Button
              title="Record payment"
              onPress={() =>
                router.push({ pathname: '/credit/[id]', params: { id, type: 'payment' } })
              }
            />
          </View>
        )}
        <View style={balance <= 0 && styles.fill}>
          <Button
            look="outline"
            title="Add utang"
            onPress={() => router.push({ pathname: '/credit/[id]', params: { id, type: 'utang' } })}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  right: { alignItems: 'flex-end' },
  track: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.tealDark },
  used: { height: 10, backgroundColor: colors.yellow },
  list: { paddingHorizontal: 20 },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 66,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  empty: { padding: 32, textAlign: 'center' },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
