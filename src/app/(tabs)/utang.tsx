import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { CustomerRow } from '@/components/customer-row';
import { Button, colors, Header, HeaderAmount, Text } from '@/components/ui';
import { listCustomers, type Customer } from '@/db/customers';
import { formatPesos } from '@/money';

export default function UtangScreen() {
  const db = useSQLiteContext();
  const [customers, setCustomers] = useState<Customer[]>([]);
  useFocusEffect(useCallback(() => setCustomers(listCustomers(db)), [db]));

  const owing = customers.filter((customer) => customer.balance > 0);
  const total = owing.reduce((sum, customer) => sum + customer.balance, 0);

  const overdue = owing.filter((customer) => customer.overdue).length;
  const summary = owing.length === 1 ? '1 owes you' : `${owing.length} owe you`;

  return (
    <View style={styles.screen}>
      <Header
        title="Utang"
        right={<Button title="Add customer" onPress={() => router.push('/customer/edit')} />}>
        <HeaderAmount
          label={overdue ? `${summary}, ${overdue} overdue` : summary}
          amount={formatPesos(total)}
        />
      </Header>
      <FlatList
        data={customers}
        keyExtractor={(customer) => String(customer.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <CustomerRow customer={item} onPress={() => router.push({ pathname: '/customer/[id]', params: { id: item.id } })} />
        )}
        ListEmptyComponent={
          <Text color={colors.muted} style={styles.empty}>
            No customers yet. Tap Add customer to start a list.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  list: { paddingHorizontal: 20 },
  empty: { padding: 32, textAlign: 'center' },
});
