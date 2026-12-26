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
  const [dueInDays, setDueInDays] = useState<number | null>(null);
  useFocusEffect(useCallback(() => setCustomers(listCustomers(db)), [db]));

  const { lines } = cart;
  const total = cartTotal(lines);

  function charge(customer: Customer) {
    if (lines.length === 0) return;
    checkLimit(customer, total, () => {
      recordSale(db, lines, { customerId: customer.id, dueInDays });
      cart.clear();
      router.dismissTo('/');
    });
  }

  return (
    <FormScreen
      title="Put on utang"
      header={<HeaderAmount label="Amount" amount={formatPesos(total)} />}>
      <Text accessibilityRole="header" weight="bold" size={18}>
        When is it due?
      </Text>
      <Choices options={dueOptions} value={dueInDays} onChange={setDueInDays} />
      <Text accessibilityRole="header" weight="bold" size={18}>
        Tap the customer to save
      </Text>
      {customers.length === 0 && <Text color={colors.muted}>No customers yet.</Text>}
      {customers.map((customer) => (
        <CustomerRow key={customer.id} customer={customer} onPress={() => charge(customer)} />
      ))}
      <Button outline title="Add customer" onPress={() => router.push('/customer/edit')} />
    </FormScreen>
  );
}
