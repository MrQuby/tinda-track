import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, colors, Field, FormScreen, Sachet, Text } from '@/components/ui';
import { correctCount, getProduct, isBarcodeTaken, pieceProfit, saveProduct } from '@/db/products';
import { centavosToText, formatPesos, parseCount, parsePesos } from '@/money';
import { deletePhoto, keepPhoto, photoUri, pickPhoto } from '@/photos';

const PESO_ERROR = 'Enter an amount in pesos, like 12.50.';

export default function ProductScreen() {
  const params = useLocalSearchParams<{ id: string; barcode?: string }>();
  const id = params.id === 'new' ? null : Number(params.id);
  const db = useSQLiteContext();
  const [product] = useState(() => (id === null ? null : getProduct(db, id)));

  const oldPhoto = product?.photo ?? null;
  const [photo, setPhoto] = useState(() => photoUri(oldPhoto));
  const [name, setName] = useState(product?.name ?? '');
  const [barcode, setBarcode] = useState(product?.barcode ?? params.barcode ?? '');
  const [cost, setCost] = useState(product ? centavosToText(product.pack_cost_centavos) : '');
  const [price, setPrice] = useState(product ? centavosToText(product.piece_price_centavos) : '');
  const [perPack, setPerPack] = useState(String(product?.pieces_per_pack ?? 1));
  const [low, setLow] = useState(String(product?.low_stock_pieces ?? 0));
  const [stock, setStock] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  if (id !== null && !product) {
    return (
      <FormScreen title="Product">
        <Text>This product was not found.</Text>
      </FormScreen>
    );
  }

  const packCost = parsePesos(cost);
  const piecePrice = parsePesos(price);
  const piecesPerPack = parseCount(perPack);
  const profit =
    packCost !== null && piecePrice !== null && piecesPerPack
      ? pieceProfit(packCost, piecePrice, piecesPerPack)
      : null;

  async function choosePhoto(from: 'camera' | 'library') {
    try {
      const picked = await pickPhoto(from);
      if (picked) setPhoto(picked);
      setErrors((current) => ({ ...current, photo: undefined }));
    } catch (error) {
      setErrors((current) => ({ ...current, photo: (error as Error).message }));
    }
  }

  function save() {
    const code = barcode.trim() || null;
    const taken = code !== null && isBarcodeTaken(db, code, id);
    const stockNow = parseCount(stock || '0');
    const lowStock = parseCount(low);
    setErrors({
      name: name.trim() ? undefined : 'Enter a product name.',
      barcode: taken ? 'Another product has this barcode.' : undefined,
      cost: packCost === null ? PESO_ERROR : undefined,
      price: piecePrice === null ? PESO_ERROR : undefined,
      perPack: piecesPerPack ? undefined : 'Enter a whole number, 1 or more.',
      low: lowStock === null ? 'Enter a whole number, 0 or more.' : undefined,
      stock: stockNow === null ? 'Enter a whole number, 0 or more.' : undefined,
    });
    if (
      !name.trim() ||
      taken ||
      packCost === null ||
      piecePrice === null ||
      !piecesPerPack ||
      lowStock === null ||
      stockNow === null
    ) {
      return;
    }
    let photoName = oldPhoto;
    if (photo !== photoUri(oldPhoto)) {
      try {
        photoName = photo && keepPhoto(photo);
      } catch {
        setErrors({ photo: 'The photo could not be saved. Free some space or remove the photo.' });
        return;
      }
    }
    const savedId = saveProduct(db, id, {
      name: name.trim(),
      barcode: code,
      pack_cost_centavos: packCost,
      piece_price_centavos: piecePrice,
      pieces_per_pack: piecesPerPack,
      low_stock_pieces: lowStock,
      photo: photoName,
    });
    if (id === null) correctCount(db, savedId, stockNow);
    if (oldPhoto && oldPhoto !== photoName) deletePhoto(oldPhoto);
    router.back();
  }

  return (
    <FormScreen
      title={product ? 'Edit product' : 'Add product'}
      footer={<Button title="Save product" onPress={save} />}>
      <View style={styles.photo}>
        <Sachet id={id ?? 0} name={name} size={112} photo={photo} />
        <View style={styles.photoButtons}>
          <Button look="outline" title="Take photo" onPress={() => choosePhoto('camera')} />
          <Button look="outline" title="Choose photo" onPress={() => choosePhoto('library')} />
          {photo && <Button look="outline" title="Remove photo" onPress={() => setPhoto(null)} />}
        </View>
      </View>
      {errors.photo && (
        <Text accessibilityLiveRegion="polite" size={14} color={colors.red}>
          {errors.photo}
        </Text>
      )}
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
      {profit !== null && (
        <Text weight="medium" color={profit < 0 ? colors.red : colors.teal}>
          {profit < 0 ? 'You lose' : 'You earn'} {formatPesos(Math.abs(profit))} on each piece.
        </Text>
      )}
      {id === null && (
        <Field
          label="Pieces you have now (optional)"
          value={stock}
          onChangeText={setStock}
          error={errors.stock}
          keyboardType="number-pad"
        />
      )}
      <Field
        label="Low stock alert at (pieces)"
        value={low}
        onChangeText={setLow}
        error={errors.low}
        keyboardType="number-pad"
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  photo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  photoButtons: { flex: 1, gap: 8 },
});
