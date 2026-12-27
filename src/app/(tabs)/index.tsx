import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useCart } from '@/cart';
import { Button, colors, Header, Sachet, SearchBar, Tap, Text } from '@/components/ui';
import { listProducts, type Product } from '@/db/products';
import { cartTotal, type CartLine } from '@/db/sales';
import { formatPesos } from '@/money';
import { photoUri } from '@/photos';

export default function SellScreen() {
  const db = useSQLiteContext();
  const cart = useCart();
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  useFocusEffect(useCallback(() => setProducts(listProducts(db, search)), [db, search]));

  const { lines } = cart;
  const pieces = lines.reduce((sum, line) => sum + line.pieces, 0);
  const counts = new Map(lines.map((line) => [line.product.id, line.pieces]));

  function confirmClear() {
    Alert.alert('Clear this sale?', 'All the items will be removed from it.', [
      { text: 'Keep sale', style: 'cancel' },
      { text: 'Clear sale', style: 'destructive', onPress: () => cart.clear() },
    ]);
  }

  return (
    <View style={styles.screen}>
      <Header title="Sell">
        <SearchBar value={search} onChangeText={setSearch} />
      </Header>
      <FlatList
        data={products}
        numColumns={3}
        columnWrapperStyle={styles.shelf}
        keyExtractor={(product) => String(product.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Tile
            product={item}
            count={counts.get(item.id)}
            onPress={() => cart.change(item.id, 1)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text color={colors.white} style={styles.center}>
              {search.trim()
                ? 'No products match your search.'
                : 'Add your products first, then tap them here to sell.'}
            </Text>
            {!search.trim() && (
              <Button title="Add product" onPress={() => router.push('/product/new')} />
            )}
          </View>
        }
      />
      <View style={styles.cart}>
        {lines.length === 0 ? (
          <View accessibilityLiveRegion="polite" style={styles.idle}>
            {cart.message && (
              <Text weight="bold" size={20} style={styles.center}>
                {cart.message}
              </Text>
            )}
            <Text color={colors.muted} style={styles.center}>
              Tap a product to start a {cart.message ? 'new ' : ''}sale.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.line}>
              <Text weight="bold" size={18} style={styles.fill}>
                This sale, {pieces} {pieces === 1 ? 'item' : 'items'}
              </Text>
              <Tap accessibilityLabel="Clear sale" onPress={confirmClear} style={styles.clear}>
                <Text weight="medium" color={colors.teal}>
                  Clear
                </Text>
              </Tap>
            </View>
            <ScrollView style={styles.lines} keyboardShouldPersistTaps="handled">
              {lines.map((line) => (
                <Line key={line.product.id} line={line} onChange={cart.change} />
              ))}
            </ScrollView>
            <Button
              title={`Take payment: ${formatPesos(cartTotal(lines))}`}
              onPress={() => router.push('/payment')}
            />
          </>
        )}
      </View>
    </View>
  );
}

function Tile({ product, count, onPress }: { product: Product; count?: number; onPress: () => void }) {
  const price = formatPesos(product.piece_price_centavos);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${product.name}, ${price}${product.stock <= 0 ? ', out of stock' : ''}${count ? `, ${count} in this sale` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View style={styles.clip} />
      <Sachet
        id={product.id}
        name={product.name}
        size={72}
        photo={photoUri(product.photo)}
      />
      <Text size={14} color={colors.white} numberOfLines={2} style={styles.center}>
        {product.name}
      </Text>
      <Text weight="bold" size={18} color={colors.white}>
        {price}
      </Text>
      {product.stock <= 0 && (
        <Text weight="bold" size={13} color={colors.warningText} style={styles.out}>
          Out of stock
        </Text>
      )}
      {count !== undefined && (
        <View style={styles.badge}>
          <Text weight="bold" size={15}>
            {count}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function Line({ line, onChange }: { line: CartLine; onChange: (id: number, pieces: number) => void }) {
  const { product, pieces } = line;
  return (
    <View style={styles.line}>
      <View style={styles.fill}>
        <Text>{product.name}</Text>
        {pieces > product.stock && (
          <Text size={13} color={colors.red}>
            Only {Math.max(0, product.stock)} recorded in stock
          </Text>
        )}
      </View>
      <Step sign="−" label={`Remove one ${product.name}`} onPress={() => onChange(product.id, -1)} />
      <Text weight="bold" style={styles.count}>
        {pieces}
      </Text>
      <Step sign="+" label={`Add one ${product.name}`} onPress={() => onChange(product.id, 1)} />
      <Text weight="medium" style={styles.lineTotal}>
        {formatPesos(pieces * product.piece_price_centavos)}
      </Text>
    </View>
  );
}

function Step({ sign, label, onPress }: { sign: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.step}>
      <Text weight="bold" size={24} color={colors.teal}>
        {sign}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.teal },
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
  shelf: { borderTopWidth: 3, borderColor: colors.wood },
  tile: { width: '33.333%', alignItems: 'center', gap: 4, paddingBottom: 18, paddingHorizontal: 4 },
  clip: {
    width: 8,
    height: 16,
    marginBottom: -9,
    borderRadius: 2,
    zIndex: 1,
    backgroundColor: colors.wood,
  },
  badge: {
    position: 'absolute',
    top: 12,
    right: 10,
    minWidth: 28,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.yellow,
  },
  out: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: colors.warning,
  },
  empty: { padding: 32, gap: 16 },
  idle: { paddingVertical: 10, gap: 4 },
  clear: { minHeight: 48, paddingLeft: 24, justifyContent: 'center' },
  cart: { padding: 16, gap: 8, backgroundColor: colors.white },
  lines: { maxHeight: 116, flexGrow: 0 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  step: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 26, textAlign: 'center' },
  lineTotal: { minWidth: 68, textAlign: 'right' },
});
