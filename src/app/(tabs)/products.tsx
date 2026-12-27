import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Button, colors, Header, Sachet, SearchBar, Text } from '@/components/ui';
import { formatStock, listProducts, type Product } from '@/db/products';
import { planRestock } from '@/db/restock';
import { formatPesos } from '@/money';
import { photoUri } from '@/photos';

export default function ProductsScreen() {
  const db = useSQLiteContext();
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [toRestock, setToRestock] = useState(0);

  // Both run again on return from a form, so the list shows what was just saved.
  useFocusEffect(useCallback(() => setProducts(listProducts(db, search)), [db, search]));
  useFocusEffect(useCallback(() => setToRestock(planRestock(db).length), [db]));

  return (
    <View style={styles.screen}>
      <Header
        title="Products"
        right={<Button title="Add product" onPress={() => router.push('/product/new')} />}>
        <SearchBar value={search} onChangeText={setSearch} />
      </Header>
      {toRestock > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/restock')}
          style={styles.notice}>
          <Text weight="medium" style={styles.fill}>
            {toRestock === 1 ? '1 item to restock' : `${toRestock} items to restock`}
          </Text>
          <Text weight="bold" style={styles.link}>
            See restock list
          </Text>
        </Pressable>
      )}
      <FlatList
        data={products}
        keyExtractor={(product) => String(product.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <ProductRow product={item} />}
        ListEmptyComponent={
          <Text color={colors.muted} style={styles.empty}>
            {search.trim()
              ? 'No products match your search.'
              : 'No products yet. Tap Add product to start.'}
          </Text>
        }
      />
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
        <Sachet id={id} name={name} size={48} photo={photoUri(product.photo)} />
        <View style={styles.fill}>
          <Text weight="bold" size={17}>
            {name}
          </Text>
          <Text weight="medium">{formatPesos(product.piece_price_centavos)} per piece</Text>
          <Text size={15} color={colors.muted}>
            {formatStock(stock, product.pieces_per_pack)}
          </Text>
          {stock <= product.low_stock_pieces && (
            <Text weight="bold" size={13} color={colors.warningText} style={styles.low}>
              {stock <= 0 ? 'Out of stock' : 'Low stock'}
            </Text>
          )}
        </View>
      </Pressable>
      <Button
        look="outline"
        title="Stock"
        label={`Update stock of ${name}`}
        onPress={() => router.push(`/stock/${id}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    marginTop: 14,
    marginHorizontal: 20,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.warning,
  },
  link: { textDecorationLine: 'underline' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  low: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.warning,
  },
  empty: { padding: 32, textAlign: 'center' },
});
