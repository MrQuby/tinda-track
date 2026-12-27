import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { useCart } from '@/cart';
import { checkLimit, dueOptions } from '@/components/credit';
import { CustomerRow } from '@/components/customer-row';
import { Button, Choices, colors, FormScreen, HeaderAmount, Text } from '@/components/ui';
import { listCustomers, type Customer } from '@/db/customers';
import { cartTotal, recordSale } from '@/db/sales';
import { formatPesos } from '@/money';

export default function ChargeScreen() {
  const db = useSQLiteContext();
  const cart = useCart();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState<number>();
  const [dueInDays, setDueInDays] = useState<number | null>(null);
  useFocusEffect(useCallback(() => setCustomers(listCustomers(db)), [db]));

  const { lines } = cart;
  const total = cartTotal(lines);
  const chosen = customers.find((customer) => customer.id === customerId);

  function charge(customer: Customer) {
    if (lines.length === 0) return;
    checkLimit(customer, total, () => {
      recordSale(db, lines, { customerId: customer.id, dueInDays });
      cart.clear(`${formatPesos(total)} added to ${customer.name}’s utang.`);
      router.dismissTo('/');
    });
  }

  return (
    <FormScreen
      title="Put on utang"
      header={<HeaderAmount label="Amount" amount={formatPesos(total)} />}
      footer={
        chosen ? (
          <Button title={`Save to ${chosen.name}`} onPress={() => charge(chosen)} />
        ) : (
          <Text color={colors.muted}>Choose a customer to continue.</Text>
        )
      }>
      <Text accessibilityRole="header" weight="bold" size={18}>
        When is it due?
      </Text>
      <Choices options={dueOptions} value={dueInDays} onChange={setDueInDays} />
      <Text accessibilityRole="header" weight="bold" size={18}>
        Who is it for?
      </Text>
      {customers.length === 0 && <Text color={colors.muted}>No customers yet.</Text>}
      {customers.map((customer) => (
        <CustomerRow
          key={customer.id}
          customer={customer}
          selected={customer.id === customerId}
          onPress={() => setCustomerId(customer.id)}
        />
      ))}
      <Button look="outline" title="Add customer" onPress={() => router.push('/customer/edit')} />
    </FormScreen>
  );
}
