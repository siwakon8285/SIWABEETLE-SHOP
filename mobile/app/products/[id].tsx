import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, Share, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Product } from '../../domain/entities/product';
import { getProductDetailUseCase } from '../../application/use-cases/get-product-detail';
import { productRepositoryImpl } from '../../infrastructure/repositories/productRepositoryImpl';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useToastStore } from '../../store/useToastStore';

// Components
import { ProductDetailSkeleton } from '../../components/shared/ProductDetailSkeleton';
import { ProductGallery } from '../../components/shared/ProductGallery';
import { ProductInfoSection } from '../../components/shared/ProductInfoSection';
import { getCategoryLabel } from '../../utils/productCategory';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const { cart, addToCart } = useCartStore();
  const { wishlist, toggleWishlist } = useWishlistStore();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { showToast } = useToastStore();

  const isFavorite = product ? wishlist.includes(product.id) : false;
  const cartQty = product ? cart.find((item) => item.product.id === product.id)?.qty || 0 : 0;
  const remainingStock = product ? product.stock - cartQty : 0;
  const isOutOfStock = remainingStock <= 0;

  const handleAddToCart = () => {
    if (product && !isOutOfStock) {
      addToCart(product);
      showToast({ type: 'success', message: `เพิ่ม ${product.name} ลงตะกร้าแล้ว` });
    }
  };

  const handleToggleWishlist = () => {
    if (!product) return;
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    toggleWishlist(product.id, 'dummy-user-id-handled-by-store');
    showToast({
      type: 'success',
      message: isFavorite ? 'ลบออกจากรายการโปรดแล้ว' : 'เพิ่มเข้ารายการโปรดแล้ว',
    });
  };

  const handleShare = async () => {
    if (!product) return;
    try {
      const message = `ดูสินค้า: ${product.name} ราคา ${product.price.toLocaleString()} บาท จาก Siwabeetle Shop`;
      const result = await Share.share({
        message,
        // url: '...' // จะใส่ Web URL ใน Phase ถัดไปถ้ามี
      });

      if (result.action === Share.sharedAction) {
        if (result.activityType) {
          // shared with activity type of result.activityType
        } else {
          // shared
        }
      } else if (result.action === Share.dismissedAction) {
        // dismissed - do nothing as per requirement
      }
    } catch {
      showToast({ type: 'error', message: 'ไม่สามารถแชร์สินค้าได้' });
    }
  };

  useEffect(() => {
    const loadProductDetail = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        setError(null);
        const data = await getProductDetailUseCase(productRepositoryImpl, parseInt(id, 10));
        
        // Task 10.0: Debug Product Detail Response
        if (__DEV__ && data) {
          console.log('[PRODUCT_DETAIL_DEBUG]', {
            id: data.id,
            name: data.name,
            image: data.image,
            gallery_images: data.gallery_images,
            description: data.description,
            additional_info: data.additional_info,
            category: data.category,
            stock: data.stock,
          });
        }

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
  }, [id]);

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (error || !product) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center p-4">
        <Text className="text-4xl mb-4">🪹</Text>
        <Text className="text-gray-400 font-prompt text-lg text-center mb-6">
          {error || 'ไม่พบสินค้านี้'}
        </Text>
        <Pressable onPress={() => router.back()} className="px-6 py-3 bg-moss-green border border-glass-border rounded-xl shadow-glow">
          <Text className="text-white font-bold text-lg font-prompt">กลับไปหน้าแรก</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest" edges={['top', 'left', 'right']}>
      {/* Absolute Header with Back & Share Buttons overlaid on top of the image */}
      <View className="absolute top-12 left-4 right-4 z-10 flex-row justify-between items-center">
        <Pressable 
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full bg-black/40 border border-white/10 items-center justify-center backdrop-blur-md"
        >
          <Text className="text-white font-bold text-lg">←</Text>
        </Pressable>
        <Pressable 
          onPress={handleShare}
          className="w-10 h-10 rounded-full bg-black/40 border border-white/10 items-center justify-center backdrop-blur-md"
        >
          <Text className="text-white font-bold text-base">🔗</Text>
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Gallery Section */}
        <ProductGallery product={product} />

        {/* Content Section */}
        <View className="p-5 bg-forest-floor border-t border-glass-border rounded-t-3xl -mt-6 shadow-glow">
          
          <View className="flex-row items-center justify-between mb-3">
            <View className="px-3 py-1 bg-glass-bg border border-glass-border rounded-full">
              <Text className="text-xs text-gray-300 font-prompt">
                {getCategoryLabel(product.category)}
              </Text>
            </View>
            <View>
              {isOutOfStock ? (
                <Text className="text-sm font-bold text-red-500 font-prompt">สินค้าหมด</Text>
              ) : remainingStock <= 3 ? (
                <Text className="text-sm font-bold text-amber-500 font-prompt">เหลือน้อย ({remainingStock})</Text>
              ) : (
                <Text className="text-sm font-bold text-light-moss font-prompt">มีสินค้า ({remainingStock})</Text>
              )}
            </View>
          </View>

          <Text className="text-2xl font-bold font-outfit text-white mb-2 leading-8">
            {product.name}
          </Text>
          
          <Text className="text-3xl font-bold text-dappled-gold font-prompt mb-4">
            ฿{product.price.toLocaleString()}
          </Text>

          <View className="h-[1px] bg-glass-border my-2" />

          {/* Info Sections */}
          <ProductInfoSection 
            description={product.description}
            additionalInfo={product.additional_info}
          />

        </View>
      </ScrollView>

      {/* Bottom Fixed CTA Bar */}
      <View 
        className="absolute bottom-0 left-0 right-0 p-4 bg-deep-forest/95 border-t border-glass-border flex-row items-center justify-between space-x-3 backdrop-blur-md"
        style={{ paddingBottom: Platform.OS === 'ios' ? 34 : 20 }}
      >
        <Pressable 
          className={`w-14 h-14 rounded-xl items-center justify-center border ${isFavorite ? 'border-red-500/50 bg-red-500/10' : 'border-glass-border bg-glass-bg'}`}
          onPress={handleToggleWishlist}
        >
          <Text className="text-2xl">{isFavorite ? '❤️' : '🤍'}</Text>
        </Pressable>
        <View className="w-2" />
        <Pressable 
          className={`flex-1 h-14 rounded-xl items-center justify-center flex-row shadow-glow ${!isOutOfStock ? 'bg-light-moss' : 'bg-moss-green opacity-50'}`}
          disabled={isOutOfStock}
          onPress={handleAddToCart}
        >
          <Text className="mr-2 text-xl">{!isOutOfStock ? '🛒' : '🚫'}</Text>
          <Text className={`font-bold text-lg font-prompt ${!isOutOfStock ? 'text-deep-forest' : 'text-white'}`}>
            {!isOutOfStock ? 'เพิ่มลงตะกร้า' : 'สินค้าหมด'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
