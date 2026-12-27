import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, Icon } from '@/components/ui';

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: colors.pale,
        tabBarItemStyle: { margin: 4, borderRadius: 12, overflow: 'hidden' },
        tabBarStyle: { height: 68 + bottom },
        tabBarLabelStyle: { fontFamily: 'Rubik_500Medium', fontSize: 13, lineHeight: 18 },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Sell', tabBarIcon: ({ color }) => <Icon name="sell" color={color} /> }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Products',
          tabBarIcon: ({ color }) => <Icon name="products" color={color} />,
        }}
      />
      <Tabs.Screen
        name="utang"
        options={{ title: 'Utang', tabBarIcon: ({ color }) => <Icon name="utang" color={color} /> }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color }) => <Icon name="reports" color={color} />,
        }}
      />
    </Tabs>
  );
}
