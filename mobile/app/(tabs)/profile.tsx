import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { profileRepositoryImpl } from '../../infrastructure/repositories/profileRepositoryImpl';
import { getProfileUseCase } from '../../application/use-cases/profile/get-profile';
import { logoutUseCase } from '../../application/use-cases/logout';
import { authRepositoryImpl } from '../../infrastructure/repositories/authRepositoryImpl';

export default function ProfileScreen() {
  const { isAuthenticated } = useAuthStore();
  const { profile, setProfile } = useProfileStore();
  const [isLoading, setIsLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      if (!isAuthenticated) return;

      const fetchProfile = async () => {
        setIsLoading(true);
        try {
          const data = await getProfileUseCase(profileRepositoryImpl);
          if (isActive) setProfile(data);
        } catch (error) {
          console.error('Failed to load profile:', error);
        } finally {
          if (isActive) setIsLoading(false);
        }
      };
      
      fetchProfile();
      return () => { isActive = false; };
    }, [isAuthenticated, setProfile])
  );

  const handleLogout = async () => {
    Alert.alert('ยืนยัน', 'คุณต้องการออกจากระบบหรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      { 
        text: 'ออกจากระบบ', 
        style: 'destructive',
        onPress: async () => {
          try {
            await logoutUseCase(authRepositoryImpl);
            router.replace('/(tabs)/');
          } catch (error) {
            console.error('Logout error:', error);
          }
        }
      }
    ]);
  };

  if (!isAuthenticated) {
    return (
      <View className="flex-1 bg-deep-forest justify-center items-center p-6">
        <Text className="text-white text-xl font-bold mb-4 font-prompt">คุณยังไม่ได้เข้าสู่ระบบ</Text>
        <Text className="text-gray-400 text-center mb-8 font-prompt">
          เข้าสู่ระบบเพื่อจัดการโปรไฟล์ ที่อยู่ และดูประวัติคำสั่งซื้อ
        </Text>
        <Pressable 
          className="bg-light-moss px-8 py-4 rounded-xl"
          onPress={() => router.push('/(auth)/login?next=/(tabs)/profile')}
        >
          <Text className="text-deep-forest font-bold font-prompt text-lg">เข้าสู่ระบบ / สมัครสมาชิก</Text>
        </Pressable>
      </View>
    );
  }

  if (isLoading && !profile) {
    return (
      <View className="flex-1 bg-deep-forest justify-center items-center">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest">
      <View className="p-6">
        <View className="items-center mb-8">
          <View className="w-24 h-24 rounded-full bg-glass-bg border-2 border-light-moss items-center justify-center overflow-hidden mb-4">
            {profile?.avatar ? (
              <Image source={{ uri: profile.avatar }} className="w-full h-full" />
            ) : (
              <Text className="text-4xl">🪲</Text>
            )}
          </View>
          <Text className="text-white text-2xl font-bold font-prompt">{profile?.username || 'ผู้ใช้งาน'}</Text>
          <Text className="text-gray-400 font-prompt mt-1">{profile?.email}</Text>
        </View>

        <View className="bg-glass-bg border border-glass-border rounded-2xl p-2 shadow-glow">
          <Pressable 
            className="flex-row items-center justify-between p-4 border-b border-glass-border"
            onPress={() => router.push('/profile/addresses')}
          >
            <View className="flex-row items-center">
              <Text className="text-xl mr-3">📍</Text>
              <Text className="text-white font-prompt text-base">จัดการที่อยู่จัดส่ง</Text>
            </View>
            <Text className="text-gray-400">›</Text>
          </Pressable>

          <Pressable 
            className="flex-row items-center justify-between p-4 border-b border-glass-border"
            onPress={() => router.push('/orders')}
          >
            <View className="flex-row items-center">
              <Text className="text-xl mr-3">📦</Text>
              <Text className="text-white font-prompt text-base">ประวัติคำสั่งซื้อ</Text>
            </View>
            <Text className="text-gray-400">›</Text>
          </Pressable>

          <Pressable 
            className="flex-row items-center p-4"
            onPress={handleLogout}
          >
            <Text className="text-xl mr-3">🚪</Text>
            <Text className="text-red-400 font-prompt text-base">ออกจากระบบ</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
