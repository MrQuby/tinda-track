import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, colors, Field, FormScreen } from '@/components/ui';
import { correctCount, formatStock, getProduct, restock } from '@/db/products';
import { parseCount } from '@/money';

export default function StockScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const [product] = useState(() => getProduct(db, id));
  const [packs, setPacks] = useState('');
  const [pieces, setPieces] = useState('');
  const [counted, setCounted] = useState('');
  const [restockError, setRestockError] = useState<string>();
  const [countError, setCountError] = useState<string>();

  if (!product) {
    return (
      <FormScreen>
        <Text>This product was not found.</Text>
      </FormScreen>
    );
  }
  const { name, stock, pieces_per_pack: perPack } = product;

  function addStock() {
    const packCount = parseCount(packs || '0');
    const pieceCount = parseCount(pieces || '0');
    if (packCount === null || pieceCount === null || packCount + pieceCount === 0) {
      setRestockError('Enter how many packs or pieces you are adding, in whole numbers.');
      return;
    }
    restock(db, id, packCount * perPack + pieceCount);
    router.back();
  }

  function saveCount() {
    const count = parseCount(counted);
    if (count === null) {
      setCountError('Enter a whole number, 0 or more.');
      return;
    }
    correctCount(db, id, count);
    router.back();
  }

  return (
    <FormScreen>
      <View>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.meta}>
          In stock: {formatStock(stock, perPack)}
          {perPack > 1 && stock >= perPack ? ` (${stock} pcs)` : ''}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.heading}>
        Restock
      </Text>
      {perPack > 1 && (
        <Field
          label={`Packs to add (${perPack} pcs each)`}
          value={packs}
          onChangeText={setPacks}
          keyboardType="number-pad"
        />
      )}
      <Field
        label="Pieces to add"
        value={pieces}
        onChangeText={setPieces}
        error={restockError}
        keyboardType="number-pad"
      />
      <Button title="Add stock" onPress={addStock} />

      <Text accessibilityRole="header" style={[styles.heading, styles.section]}>
        Correct count
      </Text>
      <Text style={styles.meta}>
        Use this if the stock shown is wrong. Count what you have and enter the total.
      </Text>
      <Field
        label="Actual count (pieces)"
        value={counted}
        onChangeText={setCounted}
        error={countError}
        keyboardType="number-pad"
      />
      <Button secondary title="Save count" onPress={saveCount} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 20, fontWeight: '700', color: colors.text },
  meta: { fontSize: 15, color: colors.muted },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  section: { marginTop: 8, paddingTop: 24, borderTopWidth: 1, borderColor: colors.divider },
});
