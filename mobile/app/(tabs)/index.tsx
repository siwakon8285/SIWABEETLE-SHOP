import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Product } from '../../domain/entities/product';
import { getProductsUseCase } from '../../application/use-cases/get-products';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { ProductCard } from '../../components/shared/ProductCard';
import { LoadingSkeleton } from '../../components/shared/LoadingSkeleton';
import { MobileHero } from '../../components/shared/MobileHero';
import { MobileHeader } from '../../components/shared/MobileHeader';

export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const loadProducts = async () => {
    try {
      setError(null);
      const data = await getProductsUseCase(productRepositoryImpl);
      setProducts(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('ไม่สามารถโหลดข้อมูลสินค้าได้');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []); // empty array — โหลดครั้งเดียวตอน mount

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadProducts();
  }, []);

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest">
        <View className="p-4">
          <Text className="text-2xl font-bold font-outfit text-white mb-4">สินค้าทั้งหมด</Text>
          <View className="flex-row justify-between">
            <LoadingSkeleton />
            <LoadingSkeleton />
          </View>
          <View className="flex-row justify-between mt-2">
            <LoadingSkeleton />
            <LoadingSkeleton />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (error && products.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center p-4">
        <Text className="text-red-500 text-lg text-center mb-4">{error}</Text>
        <Text onPress={loadProducts} className="text-light-moss font-bold text-lg">ลองใหม่อีกครั้ง</Text>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-deep-forest">
      <MobileHeader />
      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        contentContainerStyle={{ padding: 8 }}
        columnWrapperStyle={{ justifyContent: 'space-between' }}
        renderItem={({ item }) => <ProductCard product={item} />}
        ListHeaderComponent={
          <View>
            <MobileHero />
            
            {/* Category Filter Pills */}
            <View className="px-2 mb-4">
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={[
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'adult', label: 'ตัวเต็มวัย' },
                  { id: 'larva', label: 'ตัวอ่อน' },
                  { id: 'set', label: 'ชุดเพาะพันธุ์' },
                  { id: 'accessory', label: 'อุปกรณ์' }
                ]}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Text 
                    onPress={() => setActiveCategory(item.id)}
                    className={`px-4 py-1.5 rounded-full mr-2 font-prompt text-sm ${
                      activeCategory === item.id 
                        ? 'bg-light-moss text-deep-forest font-bold' 
                        : 'bg-glass-bg border border-glass-border text-white'
                    }`}
                  >
                    {item.label}
                  </Text>
                )}
              />
            </View>

            <Text className="text-2xl font-bold font-outfit text-white px-2 py-2 mb-2">
              สินค้าทั้งหมด
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#8bc34a']} tintColor="#8bc34a" />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-white/60 text-lg">ไม่พบสินค้า</Text>
          </View>
        }
      />
    </View>
  );
}
