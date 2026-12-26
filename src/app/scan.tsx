import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCart } from '@/cart';
import { Button, colors, Field, Header, Text } from '@/components/ui';
import { formatStock, getProductByBarcode, type Product } from '@/db/products';
import { formatPesos } from '@/money';

export default function ScanScreen() {
  const db = useSQLiteContext();
  const cart = useCart();
  const focused = useIsFocused();
  const { bottom } = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState<string>();
  const [typed, setTyped] = useState('');
  const [product, setProduct] = useState<Product | null>(null);
  // Runs again on return, so a product added from here shows its price.
  useFocusEffect(
    useCallback(() => setProduct(code ? getProductByBarcode(db, code) : null), [db, code])
  );

  function checkTyped() {
    if (typed.trim()) setCode(typed.trim());
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <Header title="Price check" back />
      <View style={styles.camera}>
        {permission?.granted && focused && !code && (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'] }}
              onBarcodeScanned={({ data }) => setCode(data)}
            />
            <View pointerEvents="none" style={styles.frame} />
          </>
        )}
        {code && (
          <Text size={18} color={colors.white}>
            Barcode {code}
          </Text>
        )}
      </View>
      <View style={[styles.result, { paddingBottom: bottom + 20 }]}>
        {!code ? (
          <>
            {permission && !permission.granted ? (
              <>
                <Text>TindaTrack needs the camera to scan barcodes. No photos are taken.</Text>
                {permission.canAskAgain ? (
                  <Button title="Allow camera" onPress={requestPermission} />
                ) : (
                  <Button title="Open phone settings" onPress={() => Linking.openSettings()} />
                )}
              </>
            ) : (
              <Text>Point the camera at a product barcode.</Text>
            )}
            <Field
              label="Or type the barcode number"
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={checkTyped}
              keyboardType="number-pad"
              returnKeyType="done"
            />
            <Button outline title="Check price" onPress={checkTyped} />
          </>
        ) : product ? (
          <>
            <View accessible accessibilityLiveRegion="polite" style={styles.row}>
              <View style={styles.fill}>
                <Text weight="bold" size={20}>
                  {product.name}
                </Text>
                <Text color={colors.muted}>
                  {formatStock(product.stock, product.pieces_per_pack)} in stock
                </Text>
              </View>
              <View style={styles.price}>
                <Text weight="bold" size={48}>
                  {formatPesos(product.piece_price_centavos)}
                </Text>
                <Text color={colors.muted}>per piece</Text>
              </View>
            </View>
            <Button
              title="Add to sale"
              onPress={() => {
                cart.change(product.id, 1);
                router.dismissTo('/');
              }}
            />
          </>
        ) : (
          <>
            <Text accessibilityLiveRegion="polite" weight="bold" size={18}>
              This product isn’t saved yet.
            </Text>
            <Button
              title="Add product"
              onPress={() =>
                router.push({ pathname: '/product/[id]', params: { id: 'new', barcode: code } })
              }
            />
          </>
        )}
        {code && (
          <Button
            outline
            title="Check another"
            onPress={() => {
              setTyped('');
              setCode(undefined);
            }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  camera: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  frame: {
    width: 270,
    height: 160,
    borderWidth: 4,
    borderRadius: 16,
    borderColor: colors.yellow,
  },
  result: { padding: 20, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { alignItems: 'flex-end' },
});
