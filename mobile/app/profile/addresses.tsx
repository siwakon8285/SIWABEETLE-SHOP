import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, FlatList, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useAddressStore } from '../../store/useAddressStore';
import { deliveryRepositoryImpl } from '../../infrastructure/repositories/deliveryRepositoryImpl';
import { getDeliveryAddressesUseCase } from '../../application/use-cases/delivery/get-delivery-addresses';
import { createOrUpdateDeliveryUseCase } from '../../application/use-cases/delivery/create-or-update-delivery';
import { setDefaultDeliveryUseCase } from '../../application/use-cases/delivery/set-default-delivery';
import { deleteDeliveryAddressUseCase } from '../../application/use-cases/delivery/delete-delivery';

export default function AddressesScreen() {
  const { addresses, setAddresses } = useAddressStore();
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchAddresses = async () => {
    setIsLoading(true);
    try {
      const data = await getDeliveryAddressesUseCase(deliveryRepositoryImpl);
      setAddresses(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchAddresses();
    }, [])
  );

  const handleAddAddress = async () => {
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);

    try {
      await createOrUpdateDeliveryUseCase(deliveryRepositoryImpl, {
        full_name: fullName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        note: note.trim() || undefined,
        label: 'บ้าน', // Default label
      });
      setIsAdding(false);
      setFullName('');
      setPhone('');
      setAddress('');
      setNote('');
      await fetchAddresses();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('เกิดข้อผิดพลาดในการเพิ่มที่อยู่');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefault = async (id: number) => {
    try {
      await setDefaultDeliveryUseCase(deliveryRepositoryImpl, id);
      await fetchAddresses();
    } catch {
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถตั้งค่าที่อยู่หลักได้');
    }
  };

  const handleDelete = (id: number) => {
    Alert.alert('ยืนยันการลบ', 'คุณต้องการลบที่อยู่นี้หรือไม่?', [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteDeliveryAddressUseCase(deliveryRepositoryImpl, id);
            await fetchAddresses();
          } catch {
            Alert.alert('ข้อผิดพลาด', 'ไม่สามารถลบที่อยู่ได้');
          }
        }
      }
    ]);
  };

  if (isLoading && addresses.length === 0) {
    return (
      <View className="flex-1 bg-deep-forest justify-center items-center">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  if (isAdding) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
          <ScrollView className="p-6">
            <View className="flex-row items-center mb-6 justify-between">
              <Text className="text-white text-2xl font-bold font-prompt">เพิ่มที่อยู่ใหม่</Text>
              <Pressable onPress={() => setIsAdding(false)}>
                <Text className="text-gray-400 font-prompt">ยกเลิก</Text>
              </Pressable>
            </View>

            {error && (
              <View className="bg-red-900/30 border border-red-500/50 rounded-lg p-3 mb-4">
                <Text className="text-red-400 text-center font-prompt">{error}</Text>
              </View>
            )}

            <View className="bg-glass-bg border border-glass-border rounded-2xl p-6 shadow-glow mb-6">
              <View className="mb-4">
                <Text className="text-gray-300 mb-2 font-prompt">ชื่อผู้รับ *</Text>
                <TextInput
                  className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                  placeholder="ชื่อ - นามสกุล"
                  placeholderTextColor="#666"
                  value={fullName}
                  onChangeText={setFullName}
                  editable={!isSubmitting}
                />
              </View>

              <View className="mb-4">
                <Text className="text-gray-300 mb-2 font-prompt">เบอร์โทรศัพท์ *</Text>
                <TextInput
                  className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                  placeholder="08X-XXX-XXXX"
                  placeholderTextColor="#666"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  editable={!isSubmitting}
                />
              </View>

              <View className="mb-4">
                <Text className="text-gray-300 mb-2 font-prompt">ที่อยู่จัดส่ง *</Text>
                <TextInput
                  className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                  placeholder="บ้านเลขที่ หมู่ ซอย ถนน ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
                  placeholderTextColor="#666"
                  value={address}
                  onChangeText={setAddress}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  editable={!isSubmitting}
                />
              </View>

              <View className="mb-6">
                <Text className="text-gray-300 mb-2 font-prompt">หมายเหตุ (ถ้ามี)</Text>
                <TextInput
                  className="bg-dark-canopy border border-glass-border rounded-xl px-4 py-3 text-white font-prompt"
                  placeholder="จุดสังเกต ฯลฯ"
                  placeholderTextColor="#666"
                  value={note}
                  onChangeText={setNote}
                  editable={!isSubmitting}
                />
              </View>

              <Pressable
                onPress={handleAddAddress}
                disabled={isSubmitting}
                className={`rounded-xl py-4 items-center ${isSubmitting ? 'bg-moss-green opacity-50' : 'bg-light-moss'}`}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#0a1a0f" />
                ) : (
                  <Text className="font-bold text-lg font-prompt text-deep-forest">บันทึกที่อยู่</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest relative">
      <View className="p-6 pb-2">
        <View className="flex-row justify-between items-center mb-6">
          <View className="flex-row items-center">
            <Pressable onPress={() => router.back()} className="mr-4">
              <Text className="text-white text-2xl">‹</Text>
            </Pressable>
            <Text className="text-white text-2xl font-bold font-prompt">ที่อยู่จัดส่ง</Text>
          </View>
        </View>
      </View>

      {addresses.length === 0 ? (
        <View className="flex-1 justify-center items-center p-6">
          <Text className="text-4xl mb-4">🏠</Text>
          <Text className="text-white text-xl font-bold mb-2 font-prompt">ยังไม่มีที่อยู่จัดส่ง</Text>
          <Text className="text-gray-400 font-prompt text-center mb-8">
            เพิ่มที่อยู่จัดส่งของคุณ เพื่อความสะดวกในการสั่งซื้อสินค้า
          </Text>
          <Pressable 
            className="bg-light-moss px-8 py-3 rounded-xl"
            onPress={() => setIsAdding(true)}
          >
            <Text className="text-deep-forest font-bold font-prompt text-lg">เพิ่มที่อยู่ใหม่</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={addresses}
          keyExtractor={(item) => item.id!.toString()}
          contentContainerStyle={{ padding: 24, paddingBottom: 100 }}
          renderItem={({ item }) => (
            <View className={`bg-glass-bg border ${item.is_default ? 'border-light-moss' : 'border-glass-border'} rounded-2xl p-5 mb-4 shadow-glow`}>
              <View className="flex-row justify-between items-start mb-2">
                <View className="flex-row items-center flex-1">
                  <Text className="text-white font-bold text-lg font-prompt">{item.full_name}</Text>
                  {item.is_default && (
                    <View className="bg-light-moss/20 px-2 py-1 rounded ml-3">
                      <Text className="text-light-moss text-xs font-bold font-prompt">ที่อยู่หลัก</Text>
                    </View>
                  )}
                </View>
              </View>
              <Text className="text-gray-300 font-prompt mb-1">{item.phone}</Text>
              <Text className="text-gray-400 font-prompt leading-5">{item.address}</Text>
              {item.note && (
                <Text className="text-gray-500 font-prompt mt-2 text-sm">หมายเหตุ: {item.note}</Text>
              )}

              <View className="flex-row justify-end mt-4 pt-4 border-t border-glass-border gap-x-4">
                {!item.is_default && (
                  <Pressable onPress={() => handleSetDefault(item.id!)}>
                    <Text className="text-white font-prompt font-bold">ตั้งเป็นค่าเริ่มต้น</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => handleDelete(item.id!)}>
                  <Text className="text-red-400 font-prompt font-bold">ลบ</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      {addresses.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 p-6 bg-deep-forest border-t border-glass-border">
          <Pressable 
            className="bg-glass-bg border border-light-moss py-4 rounded-xl items-center"
            onPress={() => setIsAdding(true)}
          >
            <Text className="text-light-moss font-bold text-lg font-prompt">+ เพิ่มที่อยู่ใหม่</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}
