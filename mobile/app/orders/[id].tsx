import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { orderRepositoryImpl } from '../../infrastructure/repositories/orderRepositoryImpl';
import { Order } from '../../domain/entities/order';
import { OrderTimeline } from '../../components/shared/OrderTimeline';
import { getOrderStatusText, getOrderStatusColor } from '../../utils/orderStatus';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const fetchOrderDetails = async () => {
        setIsLoading(true);
        try {
          const data = await orderRepositoryImpl.getOrder(id as string);
          if (isActive) setOrder(data);
        } catch (err) {
          console.error(err);
        } finally {
          if (isActive) setIsLoading(false);
        }
      };

      if (id) fetchOrderDetails();
      return () => { isActive = false; };
    }, [id])
  );

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading && !order) {
    return (
      <View className="flex-1 bg-deep-forest justify-center items-center">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  if (!order) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest p-6 justify-center items-center">
        <Text className="text-white text-xl font-prompt font-bold">ไม่พบข้อมูลคำสั่งซื้อ</Text>
        <Pressable className="mt-4" onPress={() => router.back()}>
          <Text className="text-light-moss font-prompt">กลับ</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest relative">
      <View className="p-6 pb-2">
        <View className="flex-row items-center mb-6">
          <Pressable onPress={() => router.back()} className="mr-4">
            <Text className="text-white text-2xl">‹</Text>
          </Pressable>
          <Text className="text-white text-xl font-bold font-prompt">รายละเอียดคำสั่งซื้อ</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 60 }}>
        {/* Order Header */}
        <View className="bg-glass-bg border border-glass-border rounded-2xl p-5 mb-6 shadow-glow">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-white font-bold font-prompt text-lg">Order #{order.order_id}</Text>
            <View style={{ backgroundColor: getOrderStatusColor(order.status) + '20' }} className="px-3 py-1 rounded-lg">
              <Text style={{ color: getOrderStatusColor(order.status) }} className="font-bold font-prompt text-sm">
                {getOrderStatusText(order.status)}
              </Text>
            </View>
          </View>
          <Text className="text-gray-400 font-prompt text-sm mb-1">วันที่สั่งซื้อ: {formatDate(order.created_at)}</Text>
          
          {order.tracking_number && (
            <View className="mt-3 pt-3 border-t border-glass-border">
              <Text className="text-gray-300 font-prompt text-sm mb-1">ขนส่ง: <Text className="text-white font-bold">{order.carrier || '-'}</Text></Text>
              <Text className="text-gray-300 font-prompt text-sm">หมายเลขติดตามพัสดุ: <Text className="text-white font-bold tracking-wider">{order.tracking_number}</Text></Text>
            </View>
          )}

          {order.status === 'pending_confirmation' && order.payment_rejection_reason && (
            <View className="mt-4 p-3 bg-red-900/30 border border-red-500/50 rounded-lg">
              <Text className="text-red-400 font-bold font-prompt mb-1">สลิปถูกปฏิเสธ:</Text>
              <Text className="text-red-300 font-prompt text-sm">{order.payment_rejection_reason}</Text>
            </View>
          )}
        </View>

        {/* Timeline */}
        <Text className="text-white font-bold font-prompt text-lg mb-4">สถานะคำสั่งซื้อ</Text>
        <OrderTimeline currentStatus={order.status} />

        {/* Delivery Info */}
        <Text className="text-white font-bold font-prompt text-lg mt-8 mb-4">ที่อยู่สำหรับจัดส่ง</Text>
        <View className="bg-glass-bg border border-glass-border rounded-2xl p-5 shadow-glow mb-6">
          <Text className="text-white font-bold font-prompt text-base mb-2">{order.snapshot_name || '-'}</Text>
          <Text className="text-gray-300 font-prompt mb-1">{order.snapshot_phone || '-'}</Text>
          <Text className="text-gray-400 font-prompt leading-5">{order.snapshot_address || '-'}</Text>
          {order.snapshot_note && (
            <Text className="text-gray-500 font-prompt mt-2 text-sm">หมายเหตุ: {order.snapshot_note}</Text>
          )}
        </View>

        {/* Items */}
        <Text className="text-white font-bold font-prompt text-lg mb-4">รายการสินค้า</Text>
        <View className="bg-glass-bg border border-glass-border rounded-2xl p-5 shadow-glow mb-6">
          {order.items?.map((item, index) => (
            <View key={item.id || index} className={`flex-row justify-between items-start py-3 ${index > 0 ? 'border-t border-glass-border' : ''}`}>
              <View className="flex-1 pr-4">
                <Text className="text-white font-bold font-prompt mb-1">{item.product_name}</Text>
                <Text className="text-gray-400 font-prompt text-sm">฿{Number(item.price).toLocaleString()} x {item.quantity}</Text>
              </View>
              <Text className="text-white font-bold font-prompt">฿{Number(item.subtotal).toLocaleString()}</Text>
            </View>
          ))}
          
          <View className="border-t border-glass-border mt-2 pt-4">
            <View className="flex-row justify-between mb-2">
              <Text className="text-gray-400 font-prompt">ยอดรวมสินค้า</Text>
              <Text className="text-white font-prompt">฿{Number(order.subtotal).toLocaleString()}</Text>
            </View>
            <View className="flex-row justify-between mb-4">
              <Text className="text-gray-400 font-prompt">ค่าจัดส่ง</Text>
              <Text className="text-white font-prompt">฿{Number(order.shipping).toLocaleString()}</Text>
            </View>
            <View className="flex-row justify-between items-end border-t border-glass-border pt-4">
              <Text className="text-white font-prompt font-bold text-lg">ยอดสุทธิ</Text>
              <Text className="text-dappled-gold font-bold font-prompt text-xl">฿{Number(order.total).toLocaleString()}</Text>
            </View>
          </View>
        </View>

        {/* Payment Action */}
        {(order.status === 'pending_payment' || (order.status === 'pending_confirmation' && order.payment_rejection_reason)) && (
          <Pressable 
            className="bg-light-moss py-4 rounded-xl items-center mt-2"
            onPress={() => router.push(`/payment/${order.id}`)}
          >
            <Text className="text-deep-forest font-bold font-prompt text-lg">ชำระเงิน / อัปโหลดสลิปใหม่</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
