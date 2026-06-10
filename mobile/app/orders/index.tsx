import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { orderRepositoryImpl } from '../../infrastructure/repositories/orderRepositoryImpl';
import { getOrdersUseCase } from '../../application/use-cases/orders/get-orders';
import { Order } from '../../domain/entities/order';
import { getOrderStatusText, getOrderStatusColor } from '../../utils/orderStatus';
import { useAuthStore } from '../../store/useAuthStore';

export default function OrdersScreen() {
  const { isAuthenticated } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const data = await getOrdersUseCase(orderRepositoryImpl);
      // Sort by created_at descending (newest first)
      const sortedData = data.sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateB - dateA;
      });
      setOrders(sortedData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        fetchOrders();
      } else {
        setIsLoading(false);
      }
    }, [isAuthenticated])
  );

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest justify-center items-center p-6">
        <Text className="text-white text-xl font-bold mb-4 font-prompt">กรุณาเข้าสู่ระบบ</Text>
        <Pressable 
          className="bg-light-moss px-8 py-4 rounded-xl"
          onPress={() => router.push('/(auth)/login')}
        >
          <Text className="text-deep-forest font-bold font-prompt text-lg">เข้าสู่ระบบ</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (isLoading && orders.length === 0) {
    return (
      <View className="flex-1 bg-deep-forest justify-center items-center">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest relative">
      <View className="p-6 pb-2">
        <View className="flex-row items-center mb-6">
          <Pressable onPress={() => router.back()} className="mr-4">
            <Text className="text-white text-2xl">‹</Text>
          </Pressable>
          <Text className="text-white text-2xl font-bold font-prompt">ประวัติคำสั่งซื้อ</Text>
        </View>
      </View>

      {orders.length === 0 ? (
        <View className="flex-1 justify-center items-center p-6">
          <Text className="text-4xl mb-4">📦</Text>
          <Text className="text-white text-xl font-bold mb-2 font-prompt">ยังไม่มีคำสั่งซื้อ</Text>
          <Text className="text-gray-400 font-prompt text-center mb-8">
            คุณยังไม่มีประวัติการสั่งซื้อสินค้าใดๆ
          </Text>
          <Pressable 
            className="bg-light-moss px-8 py-3 rounded-xl"
            onPress={() => router.replace('/(tabs)/')}
          >
            <Text className="text-deep-forest font-bold font-prompt text-lg">ไปเลือกซื้อสินค้ากันเลย</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <Pressable 
              className="bg-glass-bg border border-glass-border rounded-2xl p-5 mb-4 shadow-glow"
              onPress={() => router.push(`/orders/${item.id}`)}
            >
              <View className="flex-row justify-between items-start mb-3">
                <View>
                  <Text className="text-white font-bold font-prompt text-lg mb-1">Order #{item.order_id}</Text>
                  <Text className="text-gray-400 font-prompt text-sm">{formatDate(item.created_at)}</Text>
                </View>
                <View style={{ backgroundColor: getOrderStatusColor(item.status) + '20' }} className="px-3 py-1.5 rounded-lg">
                  <Text style={{ color: getOrderStatusColor(item.status) }} className="font-bold font-prompt text-sm">
                    {getOrderStatusText(item.status)}
                  </Text>
                </View>
              </View>

              <View className="border-t border-glass-border pt-3 mt-1 flex-row justify-between items-end">
                <View>
                  <Text className="text-gray-400 font-prompt text-sm">ยอดรวม ({item.items?.length || 0} รายการ)</Text>
                </View>
                <Text className="text-dappled-gold font-bold font-prompt text-xl">฿{Number(item.total).toLocaleString()}</Text>
              </View>

              {item.status === 'pending_payment' && (
                <View className="mt-4">
                  <Pressable 
                    className="bg-light-moss py-2 rounded-lg items-center"
                    onPress={() => router.push(`/payment/${item.id}`)}
                  >
                    <Text className="text-deep-forest font-bold font-prompt">ชำระเงิน / อัปโหลดสลิป</Text>
                  </Pressable>
                </View>
              )}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}
