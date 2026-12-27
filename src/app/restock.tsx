import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, colors, Field, FormScreen, HeaderAmount, Sachet, Text } from '@/components/ui';
import { fitBudget, planRestock, restockAll, type RestockItem } from '@/db/restock';
import { formatPesos, parsePesos } from '@/money';
import { photoUri } from '@/photos';

function reason({ product, daysLeft }: RestockItem) {
  if (product.stock <= 0) return 'Out of stock';
  if (daysLeft === null) return 'Low stock';
  if (daysLeft === 0) return 'May run out today';
  return `Runs out in about ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
}

const packText = (packs: number, perPack: number) =>
  perPack === 1
    ? `${packs} ${packs === 1 ? 'pc' : 'pcs'}`
    : `${packs} ${packs === 1 ? 'pack' : 'packs'} of ${perPack}`;

export default function RestockScreen() {
  const db = useSQLiteContext();
  const [plan] = useState(() => planRestock(db));
  const [budgetText, setBudgetText] = useState('');

  const budget = parsePesos(budgetText);
  const items = fitBudget(plan, budget);
  const total = items.reduce((sum, i) => sum + i.packs * i.product.pack_cost_centavos, 0);
  const badBudget = budgetText.trim() !== '' && budget === null;

  function confirm() {
    Alert.alert('Add these to your stock?', 'Do this after you have bought everything on the list.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Add to stock',
        onPress: () => {
          restockAll(db, items);
          router.back();
        },
      },
    ]);
  }

  return (
    <FormScreen
      title="Restock list"
      header={<HeaderAmount label="Total to buy" amount={formatPesos(total)} />}
      footer={
        items.some((item) => item.packs > 0) &&
        !badBudget && <Button title="Mark as bought" onPress={confirm} />
      }>
      <Text>Enough for the next 7 days, based on what you sold in the last 14 days.</Text>
      <Field
        label="My budget (₱, optional)"
        value={budgetText}
        onChangeText={setBudgetText}
        error={badBudget ? 'Enter an amount in pesos, like 1200.' : undefined}
        keyboardType="decimal-pad"
      />
      {budget !== null && <Text>{formatPesos(budget - total)} left in your budget</Text>}
      {items.length === 0 && <Text weight="bold">Nothing to restock right now.</Text>}
      {items.map((item) => {
        const { product, packs, wanted } = item;
        return (
          <View key={product.id} style={styles.item}>
            <Sachet
              id={product.id}
              name={product.name}
              size={44}
              photo={photoUri(product.photo)}
            />
            <View style={styles.fill}>
              <Text weight="bold" size={17}>
                {product.name}
              </Text>
              <Text size={15} color={colors.muted}>
                {reason(item)}
              </Text>
              <Text weight="medium">
                {packs > 0 ? `Buy ${packText(packs, product.pieces_per_pack)}` : 'Not in your budget'}
              </Text>
              {packs < wanted && (
                <Text size={14} color={colors.muted}>
                  Needs {packText(wanted, product.pieces_per_pack)}
                </Text>
              )}
            </View>
            <Text weight="bold" size={17}>
              {formatPesos(packs * product.pack_cost_centavos)}
            </Text>
          </View>
        );
      })}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
});
