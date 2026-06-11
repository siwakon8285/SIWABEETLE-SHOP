import '../global.css';
import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '../store/useAuthStore';
import { restoreSessionUseCase } from '../application/use-cases/restore-session';
import { authRepositoryImpl } from '../infrastructure/repositories/authRepositoryImpl';
import { Toast } from '../components/shared/Toast';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const { setUser } = useAuthStore();

  useEffect(() => {
    const restoreAuth = async () => {
      try {
        const user = await restoreSessionUseCase(authRepositoryImpl);
        if (user) {
          setUser(user);
        }
      } catch {
        // Session restore ล้มเหลว — ปล่อยให้ user login ใหม่
      } finally {
        setIsReady(true);
      }
    };

    restoreAuth();
  }, [setUser]);

  // แสดง Loading Screen ระหว่างเช็ค session ป้องกัน login screen กระพริบ
  if (!isReady) {
    return (
      <View className="flex-1 bg-deep-forest items-center justify-center">
        <Text className="text-4xl mb-4">🪲</Text>
        <ActivityIndicator size="large" color="#8bc34a" />
        <Text className="text-light-moss mt-4 font-prompt">กำลังโหลด...</Text>
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="products/[id]" options={{ headerShown: true, title: 'รายละเอียดสินค้า', headerStyle: { backgroundColor: '#0a1a0f' }, headerTintColor: '#f1f1f1' }} />
      </Stack>
      <Toast />
      <StatusBar style="light" />
    </>
  );
}
