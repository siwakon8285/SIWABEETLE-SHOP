import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Image, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { useCartStore } from '../../store/useCartStore';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { getProductsUseCase } from '../../application/use-cases/get-products';

export default function CartScreen() {
  const { cart, cartTotal, shipping, grandTotal, updateQty, removeFromCart, syncStock } = useCartStore();
  const [isSyncing, setIsSyncing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const fetchAndSync = async () => {
        setIsSyncing(true);
        try {
          const latestProducts = await getProductsUseCase(productRepositoryImpl);
          if (isActive) {
            syncStock(latestProducts);
          }
        } catch (error) {
          console.error('Failed to sync cart stock', error);
        } finally {
          if (isActive) setIsSyncing(false);
        }
      };
      fetchAndSync();
      return () => { isActive = false; };
    }, [syncStock])
  );

  const handleCheckout = () => {
    // ผูกกับ Phase 6 ต่อไป
    Alert.alert('Checkout', 'ระบบกำลังพัฒนา');
  };

  if (isSyncing && cart.length === 0) {
    return (
      <View className="flex-1 justify-center items-center bg-[#0a1a0f]">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  if (cart.length === 0) {
    return (
      <View className="flex-1 justify-center items-center bg-[#0a1a0f] p-4">
        <Text className="text-white text-lg font-bold">ตะกร้าสินค้าว่างเปล่า</Text>
        <Pressable 
          className="mt-4 px-6 py-3 bg-[#8bc34a] rounded-xl"
          onPress={() => router.replace('/(tabs)/')}
        >
          <Text className="text-[#0a1a0f] font-bold">ไปเลือกซื้อสินค้ากันเลย</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#0a1a0f]">
      <FlatList
        data={cart}
        keyExtractor={(item) => item.product.id.toString()}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        renderItem={({ item }) => (
          <View className="flex-row bg-[#112a18] rounded-xl mb-4 p-3 shadow-sm border border-[#1b3b22]">
            <Image 
              source={{ uri: item.product.image || 'https://via.placeholder.com/150' }} 
              className="w-20 h-20 rounded-lg bg-[#0a1a0f]"
            />
            <View className="flex-1 ml-3 justify-between">
              <View>
                <Text className="text-white font-bold text-base" numberOfLines={1}>
                  {item.product.name}
                </Text>
                <Text className="text-[#8bc34a] font-bold mt-1">
                  ฿{Number(item.product.price).toLocaleString()}
                </Text>
              </View>
              
              <View className="flex-row items-center justify-between mt-2">
                <View className="flex-row items-center bg-[#0a1a0f] rounded-lg">
                  <Pressable 
                    className="w-8 h-8 items-center justify-center rounded-l-lg"
                    onPress={() => updateQty(item.product.id, -1)}
                  >
                    <Text className="text-[#f1f1f1] text-lg font-bold">-</Text>
                  </Pressable>
                  <Text className="text-white w-8 text-center font-bold">{item.qty}</Text>
                  <Pressable 
                    className={`w-8 h-8 items-center justify-center rounded-r-lg ${item.qty >= item.product.stock ? 'opacity-50' : ''}`}
                    onPress={() => updateQty(item.product.id, 1)}
                    disabled={item.qty >= item.product.stock}
                  >
                    <Text className="text-[#f1f1f1] text-lg font-bold">+</Text>
                  </Pressable>
                </View>

                <Pressable 
                  className="px-3 py-1 bg-red-500/20 rounded-lg"
                  onPress={() => removeFromCart(item.product.id)}
                >
                  <Text className="text-red-400 font-bold text-xs">ลบ</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />

      {/* Summary Footer */}
      <View className="absolute bottom-0 left-0 right-0 bg-[#112a18] p-4 border-t border-[#1b3b22]">
        <View className="flex-row justify-between mb-2">
          <Text className="text-[#a0a0a0]">ยอดรวมสินค้า</Text>
          <Text className="text-white font-bold">฿{cartTotal.toLocaleString()}</Text>
        </View>
        <View className="flex-row justify-between mb-4">
          <Text className="text-[#a0a0a0]">ค่าจัดส่ง</Text>
          <Text className="text-white font-bold">฿{shipping.toLocaleString()}</Text>
        </View>
        <View className="flex-row justify-between mb-4 items-end">
          <Text className="text-[#f1f1f1] text-lg font-bold">ยอดสุทธิ</Text>
          <Text className="text-[#8bc34a] text-2xl font-bold">฿{grandTotal.toLocaleString()}</Text>
        </View>
        
        <Pressable 
          className={`py-4 rounded-xl items-center ${isSyncing ? 'bg-[#555]' : 'bg-[#8bc34a]'}`}
          onPress={handleCheckout}
          disabled={isSyncing}
        >
          <Text className={`font-bold text-lg ${isSyncing ? 'text-[#999]' : 'text-[#0a1a0f]'}`}>
            {isSyncing ? 'กำลังตรวจสอบสต็อก...' : 'ดำเนินการชำระเงิน'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
