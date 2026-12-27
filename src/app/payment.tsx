import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCart } from '@/cart';
import { Amount, Button, Choices, colors, Field, FormScreen, HeaderAmount, Text } from '@/components/ui';
import { cartTotal, recordSale } from '@/db/sales';
import { centavosToText, formatPesos, parsePesos } from '@/money';

const BILLS = [20, 50, 100, 200, 500, 1000];

export default function PaymentScreen() {
  const db = useSQLiteContext();
  const cart = useCart();
  const [received, setReceived] = useState('');
  const [error, setError] = useState<string>();

  const { lines } = cart;
  const total = cartTotal(lines);
  const pieces = lines.reduce((sum, line) => sum + line.pieces, 0);
  const given = parsePesos(received || '0');
  const change = (given ?? 0) - total;
  const bills = BILLS.filter((bill) => bill * 100 > total).slice(0, 3);

  function choose(text: string) {
    setReceived(text);
    setError(undefined);
  }

  function finish() {
    if (given === null || change < 0) {
      setError(`Enter ${formatPesos(total)} or more, like ${centavosToText(total)}.`);
      return;
    }
    recordSale(db, lines, null);
    cart.clear(change > 0 ? `Sale saved. Change: ${formatPesos(change)}` : 'Sale saved.');
    router.dismissTo('/');
  }

  if (lines.length === 0) {
    return (
      <FormScreen title="Take payment">
        <Text>This sale is empty. Go back and add a product.</Text>
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title="Take payment"
      header={
        <HeaderAmount
          label={`Total for ${pieces} ${pieces === 1 ? 'item' : 'items'}`}
          amount={formatPesos(total)}
        />
      }
      footer={
        <>
          <Button title="Finish cash sale" onPress={finish} />
          <Button look="outline" title="Put on utang" onPress={() => router.push('/charge')} />
        </>
      }>
      <Text accessibilityRole="header" weight="bold" size={18}>
        Cash received
      </Text>
      <Choices
        large
        value={received}
        onChange={choose}
        options={[
          { label: 'Exact', value: centavosToText(total) },
          ...bills.map((bill) => ({ label: `₱${bill}`, value: String(bill) })),
        ]}
      />
      <Field
        label="Or type the amount (₱)"
        value={received}
        onChangeText={choose}
        error={error}
        keyboardType="decimal-pad"
      />
      <View accessible accessibilityLiveRegion="polite" style={styles.change}>
        <Text weight="medium" size={18} style={styles.fill}>
          {change < 0 ? 'Still needed' : 'Change'}
        </Text>
        <Amount size={40}>{formatPesos(Math.abs(change))}</Amount>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.pale,
  },
});
