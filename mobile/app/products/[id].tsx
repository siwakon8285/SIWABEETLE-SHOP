import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Image } from 'expo-image';
import { Product } from '../../domain/entities/product';
import { getProductImageUrl } from '../../utils/productImage';
import { getProductDetailUseCase } from '../../application/use-cases/get-product-detail';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useAuthStore } from '../../store/useAuthStore';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { addToCart } = useCartStore();
  const { wishlist, toggleWishlist } = useWishlistStore();
  const userId = useAuthStore((state) => state.user?.id);

  const isFavorite = product ? wishlist.includes(product.id) : false;

  const handleAddToCart = () => {
    if (product) {
      addToCart(product);
      Alert.alert('สำเร็จ', 'เพิ่มสินค้าลงตะกร้าเรียบร้อยแล้ว');
    }
  };

  useEffect(() => {
    const loadProductDetail = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        setError(null);
        const data = await getProductDetailUseCase(productRepositoryImpl, parseInt(id, 10));
        setProduct(data);
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError('ไม่สามารถโหลดรายละเอียดสินค้าได้');
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadProductDetail();
  }, [id]); // ใช้ primitive value (id) เป็น dependency ตามกฎ AGENTS_MOBILE.md

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center">
        <ActivityIndicator size="large" color="#8bc34a" />
      </SafeAreaView>
    );
  }

  if (error || !product) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center p-4">
        <Text className="text-red-500 text-lg text-center mb-4">{error || 'ไม่พบสินค้า'}</Text>
        <Pressable onPress={() => router.back()} className="px-6 py-3 bg-moss-green border border-glass-border rounded-lg">
          <Text className="text-white font-bold text-lg">ย้อนกลับ</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest">
      <ScrollView className="flex-1">
        <View className="aspect-square w-full bg-dark-canopy relative">
          <Image
            source={getProductImageUrl(product) ? { uri: getProductImageUrl(product)! } : require('../../assets/images/product-placeholder.png')}
            className="w-full h-full"
            contentFit="cover"
            transition={300}
          />
        </View>

        <View className="p-4 bg-forest-floor border-t border-glass-border rounded-t-3xl -mt-6 shadow-glow">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-sm text-light-moss font-semibold px-3 py-1 bg-moss-green border border-light-moss/30 rounded-full">
              {product.category === 'adult' ? 'เต็มวัย' :
               product.category === 'larva' ? 'ตัวอ่อน' :
               product.category === 'set' ? 'ชุดเซ็ต' : 'อุปกรณ์'}
            </Text>
            <Text className={`text-sm font-semibold ${product.stock > 0 ? 'text-light-moss' : 'text-red-500'}`}>
              {product.stock > 0 ? `มีสินค้า (${product.stock})` : 'สินค้าหมด'}
            </Text>
          </View>

          <Text className="text-2xl font-bold font-outfit text-white mb-2">
            {product.name}
          </Text>
          
          <Text className="text-3xl font-bold text-dappled-gold mb-4">
            ฿{product.price.toLocaleString()}
          </Text>

          <View className="h-[1px] bg-glass-border my-4" />

          <Text className="text-lg font-bold text-white mb-2 font-prompt">รายละเอียด</Text>
          <Text className="text-white/80 leading-6 font-prompt">
            {product.description || 'ไม่มีรายละเอียดเพิ่มเติม'}
          </Text>
        </View>
      </ScrollView>

      {/* Footer: Wishlist & Add to Cart */}
      <View className="p-4 bg-dark-canopy border-t border-glass-border flex-row items-center space-x-3">
        <Pressable 
          className={`w-14 h-14 rounded-xl items-center justify-center border ${isFavorite ? 'border-red-500 bg-red-500/20' : 'border-glass-border bg-glass-bg'}`}
          onPress={() => product && toggleWishlist(product.id, userId)}
        >
          <Text className="text-2xl">{isFavorite ? '❤️' : '🤍'}</Text>
        </Pressable>
        <View className="w-3" />
        <Pressable 
          className={`flex-1 py-4 h-14 rounded-xl items-center justify-center ${product.stock > 0 ? 'bg-light-moss' : 'bg-moss-green opacity-50'}`}
          disabled={product.stock <= 0}
          onPress={handleAddToCart}
        >
          <Text className={`font-bold text-lg font-prompt ${product.stock > 0 ? 'text-deep-forest' : 'text-white'}`}>
            {product.stock > 0 ? 'เพิ่มลงตะกร้า' : 'สินค้าหมด'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
