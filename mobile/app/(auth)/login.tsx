import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,

  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, Href } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useToastStore } from '../../store/useToastStore';
import { loginUseCase } from '../../application/use-cases/login';
import { authRepositoryImpl } from '../../infrastructure/repositories/authRepositoryImpl';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { setUser } = useAuthStore();
  const { syncWishlist } = useWishlistStore();
  const { showToast } = useToastStore();
  const { next } = useLocalSearchParams<{ next?: string }>();

  const handleLogin = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await loginUseCase(authRepositoryImpl, { email: email.trim(), password });
      // เก็บ user profile ลง Zustand (ไม่มี token — token อยู่ SecureStore แล้ว)
      setUser(result.user);
      
      // Sync local wishlist ขึ้น Backend
      await syncWishlist(result.user.id);
      
      if (next) {
        router.replace(next as Href);
      } else {
        router.replace('/(tabs)');
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-deep-forest">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 py-8">
            {/* Header */}
            <View className="items-center mb-10">
              <Text className="text-4xl font-bold text-dappled-gold mb-2">🪲</Text>
              <Text className="text-2xl font-bold text-white font-outfit">Siwabeetle Shop</Text>
              <Text className="text-light-moss mt-1 font-prompt">เข้าสู่ระบบ</Text>
            </View>

            {/* Error Message */}
            {error && (
              <View className="bg-red-900/30 border border-red-500/50 rounded-lg p-3 mb-4">
                <Text className="text-red-400 text-center font-prompt">{error}</Text>
              </View>
            )}

            {/* Form Card */}
            <View className="bg-glass-bg border border-glass-border rounded-2xl p-6 shadow-glow">
              {/* Email Input */}
            <View className="mb-4">
              <Text className="text-gray-300 mb-2 font-prompt">อีเมล</Text>
              <TextInput
                className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                placeholder="example@email.com"
                placeholderTextColor="#666"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!isSubmitting}
              />
            </View>

            {/* Password Input */}
            <View className="mb-6">
              <Text className="text-gray-300 mb-2 font-prompt">รหัสผ่าน</Text>
              <TextInput
                className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                placeholder="รหัสผ่าน"
                placeholderTextColor="#666"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password"
                editable={!isSubmitting}
              />
            </View>

              {/* Login Button */}
              <Pressable
                onPress={handleLogin}
                disabled={isSubmitting}
                className={`rounded-xl py-4 items-center ${isSubmitting ? 'bg-moss-green opacity-50' : 'bg-light-moss'}`}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#0a1a0f" />
                ) : (
                  <Text className={`font-bold text-lg font-prompt ${isSubmitting ? 'text-white/50' : 'text-deep-forest'}`}>เข้าสู่ระบบ</Text>
                )}
              </Pressable>

              {/* Google Login Button */}
              <Pressable
                onPress={() => showToast({ type: 'info', message: 'เข้าสู่ระบบด้วย Google จะเปิดใช้งานใน Phase ถัดไป' })}
                className="mt-4 flex-row items-center justify-center bg-glass-bg border border-glass-border rounded-xl py-4"
              >
                <View className="mr-3 w-6 h-6 bg-white rounded-full items-center justify-center">
                  <Text className="font-bold text-base font-outfit" style={{ color: '#4285F4' }}>G</Text>
                </View>
                <Text className="text-white font-prompt text-lg">เข้าสู่ระบบด้วย Google</Text>
              </Pressable>
            </View>

            {/* Register Link */}
            <View className="flex-row justify-center mt-6">
              <Text className="text-gray-400 font-prompt">ยังไม่มีบัญชี? </Text>
              <Pressable onPress={() => router.push('/(auth)/register')}>
                <Text className="text-light-moss font-bold font-prompt">สมัครสมาชิก</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
