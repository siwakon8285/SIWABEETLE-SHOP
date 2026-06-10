import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0a1a0f' },
        headerTintColor: '#f1f1f1',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="login" options={{ title: 'เข้าสู่ระบบ', headerShown: false }} />
      <Stack.Screen name="register" options={{ title: 'สมัครสมาชิก', headerShown: false }} />
    </Stack>
  );
}
