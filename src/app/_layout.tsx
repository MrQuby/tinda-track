import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { CartProvider } from '@/cart';
import { migrate } from '@/db/schema';

export default function RootLayout() {
  const [loaded, error] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold });
  if (!loaded && !error) return null;
  return (
    <SQLiteProvider databaseName="tindatrack.db" onInit={async (db) => migrate(db)}>
      <CartProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }} />
      </CartProvider>
    </SQLiteProvider>
  );
}
