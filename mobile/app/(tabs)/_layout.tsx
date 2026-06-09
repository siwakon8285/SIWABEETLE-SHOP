import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#8bc34a',
        tabBarInactiveTintColor: '#888888',
        tabBarStyle: {
          backgroundColor: '#0f2415',
          borderTopColor: 'rgba(139, 195, 74, 0.15)',
        },
        headerStyle: {
          backgroundColor: '#0a1a0f',
        },
        headerTintColor: '#f1f1f1',
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'หน้าแรก',
        }}
      />
    </Tabs>
  );
}
