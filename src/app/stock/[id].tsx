import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';

import { Button, Choices, colors, Field, FormScreen, Text } from '@/components/ui';
import { correctCount, formatStock, getProduct, restock } from '@/db/products';
import { parseCount } from '@/money';

export default function StockScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const [product] = useState(() => getProduct(db, id));
  const [adding, setAdding] = useState(true);
  const [packs, setPacks] = useState('');
  const [pieces, setPieces] = useState('');
  const [counted, setCounted] = useState('');
  const [restockError, setRestockError] = useState<string>();
  const [countError, setCountError] = useState<string>();

  if (!product) {
    return (
      <FormScreen title="Stock">
        <Text>This product was not found.</Text>
      </FormScreen>
    );
  }
  const { name, stock, pieces_per_pack: perPack } = product;

  const packCount = parseCount(packs || '0');
  const pieceCount = parseCount(pieces || '0');
  const added = packCount === null || pieceCount === null ? null : packCount * perPack + pieceCount;

  function addStock() {
    if (!added) {
      setRestockError('Enter how many packs or pieces you are adding, in whole numbers.');
      return;
    }
    restock(db, id, added);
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
    <FormScreen
      title={name}
      footer={
        adding ? (
          <Button title="Add stock" onPress={addStock} />
        ) : (
          <Button title="Save count" onPress={saveCount} />
        )
      }>
      <Text weight="medium" size={18}>
        In stock: {formatStock(stock, perPack)}
        {perPack > 1 && stock >= perPack ? ` (${stock} pcs)` : ''}
      </Text>
      <Choices
        options={[
          { label: 'Add stock', value: true },
          { label: 'Correct count', value: false },
        ]}
        value={adding}
        onChange={setAdding}
      />
      {adding ? (
        <>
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
          {!!added && (
            <Text accessibilityLiveRegion="polite" weight="medium" color={colors.teal}>
              New stock: {formatStock(stock + added, perPack)}
            </Text>
          )}
        </>
      ) : (
        <>
          <Text color={colors.muted}>
            Use this if the stock shown is wrong. Count what you have and enter the total.
          </Text>
          <Field
            label="Actual count (pieces)"
            value={counted}
            onChangeText={setCounted}
            error={countError}
            keyboardType="number-pad"
          />
        </>
      )}
    </FormScreen>
  );
}
