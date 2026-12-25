import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Text } from 'react-native';

import { Button, Field, FormScreen } from '@/components/ui';
import { getProduct, isBarcodeTaken, saveProduct } from '@/db/products';
import { centavosToText, parseCount, parsePesos } from '@/money';

const PESO_ERROR = 'Enter an amount in pesos, like 12.50.';

export default function ProductScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id === 'new' ? null : Number(params.id);
  const db = useSQLiteContext();
  const [product] = useState(() => (id === null ? null : getProduct(db, id)));

  const [name, setName] = useState(product?.name ?? '');
  const [barcode, setBarcode] = useState(product?.barcode ?? '');
  const [cost, setCost] = useState(product ? centavosToText(product.pack_cost_centavos) : '');
  const [price, setPrice] = useState(product ? centavosToText(product.piece_price_centavos) : '');
  const [perPack, setPerPack] = useState(String(product?.pieces_per_pack ?? 1));
  const [low, setLow] = useState(String(product?.low_stock_pieces ?? 0));
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  if (id !== null && !product) {
    return (
      <FormScreen>
        <Text>This product was not found.</Text>
      </FormScreen>
    );
  }

  function save() {
    const code = barcode.trim() || null;
    const taken = code !== null && isBarcodeTaken(db, code, id);
    const packCost = parsePesos(cost);
    const piecePrice = parsePesos(price);
    const piecesPerPack = parseCount(perPack);
    const lowStock = parseCount(low);
    setErrors({
      name: name.trim() ? undefined : 'Enter a product name.',
      barcode: taken ? 'Another product has this barcode.' : undefined,
      cost: packCost === null ? PESO_ERROR : undefined,
      price: piecePrice === null ? PESO_ERROR : undefined,
      perPack: piecesPerPack ? undefined : 'Enter a whole number, 1 or more.',
      low: lowStock === null ? 'Enter a whole number, 0 or more.' : undefined,
    });
    if (
      !name.trim() ||
      taken ||
      packCost === null ||
      piecePrice === null ||
      !piecesPerPack ||
      lowStock === null
    ) {
      return;
    }
    saveProduct(db, id, {
      name: name.trim(),
      barcode: code,
      pack_cost_centavos: packCost,
      piece_price_centavos: piecePrice,
      pieces_per_pack: piecesPerPack,
      low_stock_pieces: lowStock,
    });
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: product ? 'Edit product' : 'Add product' }} />
      <Field label="Name" value={name} onChangeText={setName} error={errors.name} />
      <Field
        label="Barcode (optional)"
        value={barcode}
        onChangeText={setBarcode}
        error={errors.barcode}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Field
        label="Pieces per pack"
        value={perPack}
        onChangeText={setPerPack}
        error={errors.perPack}
        keyboardType="number-pad"
      />
      <Field
        label="Cost per pack (₱)"
        value={cost}
        onChangeText={setCost}
        error={errors.cost}
        keyboardType="decimal-pad"
      />
      <Field
        label="Selling price per piece (₱)"
        value={price}
        onChangeText={setPrice}
        error={errors.price}
        keyboardType="decimal-pad"
      />
      <Field
        label="Low stock alert at (pieces)"
        value={low}
        onChangeText={setLow}
        error={errors.low}
        keyboardType="number-pad"
      />
      <Button title="Save product" onPress={save} />
    </FormScreen>
  );
}
