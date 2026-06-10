import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Product } from '../../domain/entities/product';
import { getProductsUseCase } from '../../application/use-cases/get-products';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { ProductCard } from '../../components/shared/ProductCard';
import { LoadingSkeleton } from '../../components/shared/LoadingSkeleton';

export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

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
      <SafeAreaView className="flex-1 bg-gray-50">
        <View className="p-4">
          <Text className="text-2xl font-bold font-outfit text-forest-900 mb-4">สินค้าทั้งหมด</Text>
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
      <SafeAreaView className="flex-1 bg-gray-50 items-center justify-center p-4">
        <Text className="text-red-500 text-lg text-center mb-4">{error}</Text>
        <Text onPress={loadProducts} className="text-forest-600 font-bold text-lg">ลองใหม่อีกครั้ง</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <FlatList
        data={products}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        contentContainerStyle={{ padding: 8 }}
        columnWrapperStyle={{ justifyContent: 'space-between' }}
        renderItem={({ item }) => <ProductCard product={item} />}
        ListHeaderComponent={
          <Text className="text-2xl font-bold font-outfit text-forest-900 px-2 py-4">
            สินค้าทั้งหมด
          </Text>
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#166534']} />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-gray-500 text-lg">ไม่พบสินค้า</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
