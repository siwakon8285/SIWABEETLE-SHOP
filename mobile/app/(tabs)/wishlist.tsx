import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Image, Pressable, ActivityIndicator } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useAuthStore } from '../../store/useAuthStore';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { getProductsUseCase } from '../../application/use-cases/get-products';
import { Product } from '../../domain/entities/product';

export default function WishlistScreen() {
  const { wishlist, loadWishlist, toggleWishlist, isLoading } = useWishlistStore();
  const userId = useAuthStore((state) => state.user?.id);
  
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const fetchWishlistData = async () => {
        try {
          // โหลดรายการ ID สินค้าโปรดใหม่
          await loadWishlist(userId);
          
          if (!isActive) return;
          
          // โหลดข้อมูลสินค้าทั้งหมดมาแมปกับ ID
          const allProducts = await getProductsUseCase(productRepositoryImpl);
          if (isActive) {
            setProducts(allProducts);
          }
        } catch (error) {
          console.error('Failed to load wishlist products', error);
        } finally {
          if (isActive) setLoadingProducts(false);
        }
      };

      fetchWishlistData();
      return () => { isActive = false; };
    }, [userId, loadWishlist])
  );

  const wishlistProducts = products.filter(p => wishlist.includes(p.id));

  if (isLoading || loadingProducts) {
    return (
      <View className="flex-1 justify-center items-center bg-[#0a1a0f]">
        <ActivityIndicator size="large" color="#8bc34a" />
      </View>
    );
  }

  if (wishlistProducts.length === 0) {
    return (
      <View className="flex-1 justify-center items-center bg-[#0a1a0f] p-4">
        <Text className="text-white text-lg font-bold">ยังไม่มีสินค้าในรายการโปรด</Text>
        <Pressable 
          className="mt-4 px-6 py-3 bg-[#8bc34a] rounded-xl"
          onPress={() => router.replace('/(tabs)/')}
        >
          <Text className="text-[#0a1a0f] font-bold">ไปเลือกชมสินค้า</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#0a1a0f]">
      <FlatList
        data={wishlistProducts}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <Pressable 
            className="flex-row bg-[#112a18] rounded-xl mb-4 p-3 shadow-sm border border-[#1b3b22]"
            onPress={() => router.push(`/products/${item.id}`)}
          >
            <Image 
              source={{ uri: item.image || 'https://via.placeholder.com/150' }} 
              className="w-24 h-24 rounded-lg bg-[#0a1a0f]"
            />
            <View className="flex-1 ml-3 justify-between py-1">
              <View>
                <Text className="text-white font-bold text-base" numberOfLines={2}>
                  {item.name}
                </Text>
                <Text className="text-[#a0a0a0] text-sm mt-1">{item.category}</Text>
              </View>
              
              <View className="flex-row items-center justify-between mt-2">
                <Text className="text-[#8bc34a] font-bold text-lg">
                  ฿{Number(item.price).toLocaleString()}
                </Text>
                
                <Pressable 
                  className="w-10 h-10 items-center justify-center bg-[#1b3b22] rounded-full"
                  onPress={() => toggleWishlist(item.id, userId)}
                >
                  {/* สามารถใช้ Icon หัวใจได้ ในที่นี้ใช้ Text แทนไปก่อน */}
                  <Text className="text-red-500 font-bold text-lg">❤️</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
