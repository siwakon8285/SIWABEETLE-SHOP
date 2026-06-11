import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { Link, router } from 'expo-router';
import { Product } from '../../domain/entities/product';
import { getProductImageUrl } from '../../utils/productImage';
import { getCategoryLabel } from '../../utils/productCategory';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useToastStore } from '../../store/useToastStore';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { cart, addToCart } = useCartStore();
  const { wishlist, toggleWishlist } = useWishlistStore();
  const { isAuthenticated } = useAuthStore();
  const { showToast } = useToastStore();

  const cartQty = cart.find(item => item.product.id === product.id)?.qty || 0;
  const remainingStock = product.stock - cartQty;
  const isOutOfStock = remainingStock <= 0;
  const inWishlist = wishlist.includes(product.id);

  const imageUrl = getProductImageUrl(product);
  const categoryLabel = getCategoryLabel(product.category);

  const handleToggleWishlist = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    toggleWishlist(product.id, 'dummy-user-id-handled-by-store');
    showToast({
      type: 'success',
      message: inWishlist ? 'ลบออกจากรายการโปรดแล้ว' : 'เพิ่มเข้ารายการโปรดแล้ว',
    });
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product);
    showToast({ type: 'success', message: `เพิ่ม ${product.name} ลงตะกร้าแล้ว` });
  };

  return (
    <Link href={`/products/${product.id}`} asChild>
      <Pressable className="w-[48%] mb-4 bg-glass-bg rounded-2xl overflow-hidden border border-glass-border shadow-glow">
        
        {/* Image Section */}
        <View className="aspect-square w-full bg-dark-canopy relative">
          <Image
            source={imageUrl ? { uri: imageUrl } : require('../../assets/images/product-placeholder.png')}
            className="w-full h-full absolute inset-0"
            resizeMode="cover"
          />
          
          {/* Top Badges */}
          <View className="absolute top-2 left-2 right-2 flex-row justify-between items-start">
            <View className="flex-col gap-y-1 items-start">
              {product.is_new && (
                <View className="bg-light-moss px-2 py-0.5 rounded shadow">
                  <Text className="text-deep-forest text-xs font-bold font-prompt">สินค้าใหม่</Text>
                </View>
              )}
              {product.is_bestseller && (
                <View className="bg-amber-500 px-2 py-0.5 rounded shadow">
                  <Text className="text-white text-xs font-bold font-prompt">ขายดี</Text>
                </View>
              )}
            </View>

            {/* Wishlist Heart */}
            <Pressable 
              onPress={handleToggleWishlist}
              className="bg-black/40 p-2 rounded-full backdrop-blur-md"
            >
              <Text className={inWishlist ? "text-red-500" : "text-white"}>
                {inWishlist ? '♥' : '♡'}
              </Text>
            </Pressable>
          </View>

          {/* Out of Stock Overlay */}
          {isOutOfStock && (
            <View className="absolute inset-0 bg-black/60 items-center justify-center">
              <Text className="text-white font-bold text-lg font-prompt tracking-wider border border-white/30 px-4 py-1 rounded backdrop-blur-sm">
                สินค้าหมด
              </Text>
            </View>
          )}
        </View>

        {/* Content Section */}
        <View className="p-3">
          <Text className="text-xs text-gray-400 font-prompt mb-1">{categoryLabel}</Text>
          
          <Text className="font-bold text-white text-sm font-prompt leading-5 mb-2 h-10" numberOfLines={2}>
            {product.name}
          </Text>

          {/* Stock Indicator */}
          <View className="mb-2 flex-row items-center">
            {isOutOfStock ? (
              <Text className="text-red-500 text-xs font-prompt font-bold">หมด</Text>
            ) : remainingStock <= 3 ? (
              <Text className="text-amber-500 text-xs font-prompt font-bold">เหลือ {remainingStock} ชิ้น</Text>
            ) : (
              <Text className="text-light-moss text-xs font-prompt font-bold">คงเหลือ {remainingStock} ชิ้น</Text>
            )}
          </View>

          {/* Price & Action */}
          <View className="flex-row justify-between items-center mt-auto border-t border-glass-border pt-2">
            <Text className="text-base font-bold text-dappled-gold font-prompt">
              ฿{product.price.toLocaleString()}
            </Text>
            
            <Pressable 
              onPress={handleAddToCart}
              disabled={isOutOfStock}
              className={`w-8 h-8 rounded-full items-center justify-center ${isOutOfStock ? 'bg-gray-600' : 'bg-light-moss'}`}
            >
              <Text className="text-deep-forest font-bold text-lg leading-none">+</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Link>
  );
};
