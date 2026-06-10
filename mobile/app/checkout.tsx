import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useCartStore } from '../store/useCartStore';
import { useAuthStore } from '../store/useAuthStore';
import { getDefaultDeliveryUseCase } from '../application/use-cases/get-default-delivery';
import { createOrderUseCase } from '../application/use-cases/create-order';
import { deliveryRepositoryImpl } from '../infrastructure/repositories/deliveryRepositoryImpl';
import { orderRepositoryImpl } from '../infrastructure/repositories/orderRepositoryImpl';
import { DeliveryInfo } from '../domain/entities/delivery';

export default function CheckoutScreen() {
  const { user } = useAuthStore();
  const { cart, grandTotal, clearCart } = useCartStore();
  
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo | null>(null);
  const [isLoadingDelivery, setIsLoadingDelivery] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auth Guard
  useEffect(() => {
    if (!user) {
      router.replace('/(auth)/login?next=/checkout');
    }
  }, [user]);

  // Load Delivery Info
  useEffect(() => {
    if (user) {
      loadDeliveryInfo();
    }
  }, [user]);

  const loadDeliveryInfo = async () => {
    try {
      setIsLoadingDelivery(true);
      const address = await getDefaultDeliveryUseCase(deliveryRepositoryImpl);
      setDeliveryInfo(address);
    } catch (error) {
      console.error('Failed to load delivery info:', error);
    } finally {
      setIsLoadingDelivery(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!deliveryInfo) {
      Alert.alert('แจ้งเตือน', 'กรุณาเพิ่มที่อยู่จัดส่งหลักก่อนทำการสั่งซื้อ');
      return;
    }
    
    if (cart.length === 0) {
      Alert.alert('แจ้งเตือน', 'ไม่มีสินค้าในตะกร้า');
      return;
    }

    setIsSubmitting(true);

    try {
      const idempotencyKey = Crypto.randomUUID();
      const items = cart.map(item => ({
        product_id: item.product.id,
        quantity: item.qty,
      }));

      const order = await createOrderUseCase(orderRepositoryImpl, items, idempotencyKey);
      
      // Order สำเร็จ จึงค่อยล้างตะกร้า
      clearCart();
      
      // ไปหน้า Payment
      router.replace(`/payment/${order.order_id}`);

    } catch (err: unknown) {
      const error = err as { message?: string };
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถสร้างคำสั่งซื้อได้');
    } finally {
      setIsSubmitting(false);
    }
  };

  // อย่าพึ่งเรนเดอร์ถ้ากำลังจะโดน redirect
  if (!user) return null;

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white px-4 py-4 border-b border-gray-100 flex-row items-center">
        <Pressable onPress={() => router.back()} className="mr-4 p-2">
          <Text className="text-xl">←</Text>
        </Pressable>
        <Text className="text-xl font-bold font-outfit text-forest-900">ยืนยันคำสั่งซื้อ</Text>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16 }}>
        {/* Delivery Section */}
        <View className="bg-white p-4 rounded-xl mb-4 shadow-sm border border-gray-100">
          <Text className="font-bold text-lg mb-3">ที่อยู่จัดส่ง</Text>
          
          {isLoadingDelivery ? (
            <ActivityIndicator color="#8bc34a" />
          ) : deliveryInfo ? (
            <View>
              <Text className="font-bold">{deliveryInfo.full_name} ({deliveryInfo.phone})</Text>
              <Text className="text-gray-600 mt-1">{deliveryInfo.address}</Text>
              {deliveryInfo.note && <Text className="text-gray-500 mt-1 italic">หมายเหตุ: {deliveryInfo.note}</Text>}
            </View>
          ) : (
            <View className="bg-amber-50 p-3 rounded-lg border border-amber-200">
              <Text className="text-amber-800 font-prompt">กรุณาเพิ่มที่อยู่จัดส่งหลักก่อนทำการสั่งซื้อ</Text>
              {/* Note: In a full app we'd link to the profile/address page */}
              <Text className="text-amber-600 text-sm mt-1 underline" onPress={() => Alert.alert('Notice', 'ฟีเจอร์เพิ่มที่อยู่ผ่าน Mobile กำลังอยู่ในการพัฒนา รบกวนเพิ่มผ่าน Web ไปก่อนครับ')}>เพิ่มที่อยู่จัดส่ง</Text>
            </View>
          )}
        </View>

        {/* Order Items */}
        <View className="bg-white p-4 rounded-xl mb-4 shadow-sm border border-gray-100">
          <Text className="font-bold text-lg mb-3">รายการสินค้า</Text>
          {cart.map((item) => (
            <View key={`checkout-item-${item.product.id}`} className="flex-row justify-between mb-3 border-b border-gray-50 pb-3">
              <View className="flex-1">
                <Text className="font-semibold" numberOfLines={1}>{item.product.name}</Text>
                <Text className="text-gray-500 text-sm">จำนวน: {item.qty} ชิ้น</Text>
              </View>
              <Text className="font-bold text-amber-600">
                ฿{(Number(item.product.price) * item.qty).toLocaleString()}
              </Text>
            </View>
          ))}
          
          <Pressable onPress={() => router.back()} className="mt-2 py-2">
            <Text className="text-center text-moss-green font-bold underline">กลับไปแก้ไขตะกร้า</Text>
          </Pressable>
        </View>

      </ScrollView>

      {/* Footer / Summary */}
      <View className="bg-white p-4 border-t border-gray-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] pb-8">
        <View className="flex-row justify-between mb-4">
          <Text className="text-gray-600">ยอดรวมทั้งหมด (ประเมิน)</Text>
          <Text className="text-2xl font-bold text-forest-900">
            ฿{grandTotal.toLocaleString()}
          </Text>
        </View>

        <Pressable
          onPress={handleConfirmOrder}
          disabled={isSubmitting || !deliveryInfo}
          className={`rounded-xl py-4 items-center ${isSubmitting || !deliveryInfo ? 'bg-gray-400' : 'bg-moss-green'}`}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-white font-bold text-lg font-prompt">
              ยืนยันคำสั่งซื้อ
            </Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
