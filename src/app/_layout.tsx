import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';

import { migrate } from '@/db/schema';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="tindatrack.db" onInit={async (db) => migrate(db)}>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Products' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
        <Stack.Screen name="stock/[id]" options={{ title: 'Stock' }} />
      </Stack>
    </SQLiteProvider>
  );
}
