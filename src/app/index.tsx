import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, colors, Field } from '@/components/ui';
import { formatStock, listProducts, type Product } from '@/db/products';
import { formatPesos } from '@/money';

export default function ProductsScreen() {
  const db = useSQLiteContext();
  const { bottom } = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);

  // Runs again on return from a form, so the list shows what was just saved.
  useFocusEffect(useCallback(() => setProducts(listProducts(db, search)), [db, search]));

  return (
    <View style={styles.screen}>
      <View style={styles.search}>
        <Field
          label="Search"
          placeholder="Name or barcode"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />
      </View>
      <FlatList
        data={products}
        keyExtractor={(product) => String(product.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <ProductRow product={item} />}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {search.trim()
              ? 'No products match your search.'
              : 'No products yet. Add your first one below.'}
          </Text>
        }
      />
      <View style={[styles.footer, { paddingBottom: bottom + 12 }]}>
        <Button title="Add product" onPress={() => router.push('/product/new')} />
      </View>
    </View>
  );
}

function ProductRow({ product }: { product: Product }) {
  const { id, name, stock } = product;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Edits this product"
        onPress={() => router.push(`/product/${id}`)}
        style={styles.details}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.meta}>{formatPesos(product.piece_price_centavos)} per piece</Text>
        <Text style={styles.meta}>{formatStock(stock, product.pieces_per_pack)}</Text>
        {stock <= product.low_stock_pieces && (
          <Text style={styles.low}>{stock <= 0 ? 'Out of stock' : 'Low stock'}</Text>
        )}
      </Pressable>
      <Button
        secondary
        title="Stock"
        label={`Update stock of ${name}`}
        onPress={() => router.push(`/stock/${id}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  search: { padding: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
  details: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  meta: { fontSize: 15, color: colors.muted },
  low: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 14,
    fontWeight: '600',
    color: colors.warningText,
    backgroundColor: colors.warningBackground,
  },
  empty: { padding: 32, fontSize: 16, textAlign: 'center', color: colors.muted },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderColor: colors.divider },
});
