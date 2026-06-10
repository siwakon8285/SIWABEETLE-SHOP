import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';

export const MobileHeader: React.FC = () => {
  const { cart } = useCartStore();
  const { wishlist } = useWishlistStore();

  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const wishlistItemCount = wishlist.length;

  return (
    <View className="flex-row items-center justify-between px-4 py-3 bg-deep-forest/90 border-b border-glass-border">
      {/* Brand */}
      <View>
        <Text className="text-white font-outfit font-bold text-xl tracking-widest">
          SIWA<Text className="text-light-moss">BEETLES</Text>
        </Text>
      </View>

      {/* Actions */}
      <View className="flex-row items-center gap-x-4">
        <Pressable onPress={() => {}} className="relative">
          <Text className="text-white text-lg">🔍</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/(tabs)/wishlist')} className="relative">
          <Text className="text-white text-lg">♥</Text>
          {wishlistItemCount > 0 && (
            <View className="absolute -top-1 -right-2 bg-dappled-gold w-4 h-4 rounded-full items-center justify-center">
              <Text className="text-deep-forest text-[10px] font-bold">{wishlistItemCount}</Text>
            </View>
          )}
        </Pressable>

        <Pressable onPress={() => {}} className="relative">
          <Text className="text-white text-lg">🔔</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/(tabs)/cart')} className="relative">
          <Text className="text-white text-lg">🛒</Text>
          {cartItemCount > 0 && (
            <View className="absolute -top-1 -right-2 bg-light-moss w-4 h-4 rounded-full items-center justify-center">
              <Text className="text-deep-forest text-[10px] font-bold">{cartItemCount}</Text>
            </View>
          )}
        </Pressable>
        
        <Pressable onPress={() => router.push('/(tabs)/profile')} className="ml-1">
          <View className="w-7 h-7 rounded-full bg-glass-bg border border-glass-border items-center justify-center">
            <Text className="text-white text-sm">👤</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
};
