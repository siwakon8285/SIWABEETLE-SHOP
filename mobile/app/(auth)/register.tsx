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
import { router } from 'expo-router';
import { registerUseCase } from '../../application/use-cases/register';
import { authRepositoryImpl } from '../../infrastructure/repositories/authRepositoryImpl';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleRegister = async () => {
    if (isSubmitting) return;

    // Validate confirm password ฝั่ง UI ก่อนเรียก use case
    if (password !== confirmPassword) {
      setError('รหัสผ่านไม่ตรงกัน');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await registerUseCase(authRepositoryImpl, {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      // สมัครสำเร็จ — แสดงข้อความยืนยันอีเมล (ไม่ auto-login)
      setIsSuccess(true);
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

  // แสดงหน้าจอ "ยืนยันอีเมล" หลังสมัครสำเร็จ
  if (isSuccess) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center px-6">
        <Text className="text-4xl mb-4">📧</Text>
        <Text className="text-2xl font-bold text-white text-center mb-4 font-outfit">
          ยืนยันอีเมลของคุณ
        </Text>
        <Text className="text-gray-300 text-center mb-8 font-prompt leading-6">
          เราได้ส่งอีเมลยืนยันไปที่{'\n'}
          <Text className="text-light-moss font-bold">{email}</Text>{'\n'}
          กรุณาตรวจสอบกล่องจดหมายของคุณ
        </Text>
        <Pressable
          onPress={() => router.replace('/(auth)/login')}
          className="bg-moss-green rounded-xl py-4 px-8"
        >
          <Text className="text-white font-bold text-lg font-prompt">กลับไปหน้าเข้าสู่ระบบ</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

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
              <Text className="text-light-moss mt-1 font-prompt">สมัครสมาชิก</Text>
            </View>

            {/* Error Message */}
            {error && (
              <View className="bg-red-900/30 border border-red-500/50 rounded-lg p-3 mb-4">
                <Text className="text-red-400 text-center font-prompt">{error}</Text>
              </View>
            )}

            {/* Form Card */}
            <View className="bg-glass-bg border border-glass-border rounded-2xl p-6 shadow-glow">
              {/* Name Input */}
            <View className="mb-4">
              <Text className="text-gray-300 mb-2 font-prompt">ชื่อ</Text>
              <TextInput
                className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                placeholder="ชื่อของคุณ"
                placeholderTextColor="#666"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                editable={!isSubmitting}
              />
            </View>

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
            <View className="mb-4">
              <Text className="text-gray-300 mb-2 font-prompt">รหัสผ่าน</Text>
              <TextInput
                className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                placeholder="อย่างน้อย 6 ตัวอักษร"
                placeholderTextColor="#666"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                editable={!isSubmitting}
              />
            </View>

            {/* Confirm Password Input */}
            <View className="mb-6">
              <Text className="text-gray-300 mb-2 font-prompt">ยืนยันรหัสผ่าน</Text>
              <TextInput
                className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                placeholder="กรอกรหัสผ่านอีกครั้ง"
                placeholderTextColor="#666"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!isSubmitting}
              />
            </View>

              {/* Register Button */}
              <Pressable
                onPress={handleRegister}
                disabled={isSubmitting}
                className={`rounded-xl py-4 items-center ${isSubmitting ? 'bg-moss-green opacity-50' : 'bg-light-moss'}`}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#0a1a0f" />
                ) : (
                  <Text className={`font-bold text-lg font-prompt ${isSubmitting ? 'text-white/50' : 'text-deep-forest'}`}>สมัครสมาชิก</Text>
                )}
              </Pressable>
            </View>

            {/* Login Link */}
            <View className="flex-row justify-center mt-6">
              <Text className="text-gray-400 font-prompt">มีบัญชีอยู่แล้ว? </Text>
              <Pressable onPress={() => router.back()}>
                <Text className="text-light-moss font-bold font-prompt">เข้าสู่ระบบ</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
