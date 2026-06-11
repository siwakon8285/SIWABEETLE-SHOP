import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Product } from '../../domain/entities/product';
import { getProductsUseCase } from '../../application/use-cases/get-products';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { ProductCard } from '../../components/shared/ProductCard';
import { LoadingSkeleton } from '../../components/shared/LoadingSkeleton';
import { MobileHero } from '../../components/shared/MobileHero';
import { MobileHeader } from '../../components/shared/MobileHeader';
import { SearchModal } from '../../components/shared/SearchModal';
import { CATEGORIES, getCategoryLabel } from '../../utils/productCategory';

export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isSearchVisible, setIsSearchVisible] = useState<boolean>(false);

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
  }, []); // โหลดครั้งเดียวตอน mount

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    loadProducts();
  }, []);

  // Filter ตาม category ที่เลือก — ทำงานจริง
  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  // สินค้าที่ส่งเข้า Search — ค้นหาเฉพาะใน category ที่เลือกอยู่
  const searchableProducts = filteredProducts;

  // Section title เปลี่ยนตาม category
  const sectionTitle = activeCategory === 'all'
    ? 'สินค้าทั้งหมด'
    : getCategoryLabel(activeCategory);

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
      <MobileHeader onSearchPress={() => setIsSearchVisible(true)} />
      <FlatList
        data={filteredProducts}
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
                data={CATEGORIES}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Pressable onPress={() => setActiveCategory(item.id)}>
                    <Text
                      className={`px-4 py-1.5 rounded-full mr-2 font-prompt text-sm ${
                        activeCategory === item.id 
                          ? 'bg-light-moss text-deep-forest font-bold' 
                          : 'bg-glass-bg border border-glass-border text-white'
                      }`}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                )}
              />
            </View>

            <Text className="text-2xl font-bold font-outfit text-white px-2 py-2 mb-2">
              {sectionTitle}
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={['#8bc34a']} tintColor="#8bc34a" />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-4xl mb-4">📦</Text>
            <Text className="text-white/60 text-lg font-prompt">
              {activeCategory === 'all' ? 'ไม่พบสินค้า' : 'ยังไม่มีสินค้าในหมวดนี้'}
            </Text>
            {activeCategory !== 'all' && (
              <Pressable onPress={() => setActiveCategory('all')} className="mt-3">
                <Text className="text-light-moss font-prompt font-bold">ดูสินค้าทั้งหมด</Text>
              </Pressable>
            )}
          </View>
        }
      />

      {/* Search Modal — ค้นหาเฉพาะสินค้าใน category ที่เลือก */}
      <SearchModal
        visible={isSearchVisible}
        onClose={() => setIsSearchVisible(false)}
        products={searchableProducts}
      />
    </View>
  );
}
