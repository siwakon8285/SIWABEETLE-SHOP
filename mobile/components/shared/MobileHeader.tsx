import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { NotificationCenter } from './NotificationCenter';

interface MobileHeaderProps {
  onSearchPress?: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({ onSearchPress }) => {
  const { cart } = useCartStore();
  const { wishlist } = useWishlistStore();
  const { unreadCount } = useNotificationStore();
  const [showNotifications, setShowNotifications] = useState(false);

  const cartItemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const wishlistItemCount = wishlist.length;

  return (
    <>
      <View className="flex-row items-center justify-between px-4 py-3 bg-deep-forest/90 border-b border-glass-border">
        {/* Brand */}
        <View>
          <Text className="text-white font-outfit font-bold text-xl tracking-widest">
            SIWA<Text className="text-light-moss">BEETLES</Text>
          </Text>
        </View>

        {/* Actions */}
        <View className="flex-row items-center gap-x-4">
          {/* Search — เรียก callback จาก parent */}
          <Pressable onPress={onSearchPress} className="relative">
            <Text className="text-white text-lg">🔍</Text>
          </Pressable>

          {/* Wishlist */}
          <Pressable onPress={() => router.push('/(tabs)/wishlist')} className="relative">
            <Text className="text-white text-lg">♥</Text>
            {wishlistItemCount > 0 && (
              <View className="absolute -top-1 -right-2 bg-dappled-gold w-4 h-4 rounded-full items-center justify-center">
                <Text className="text-deep-forest text-[10px] font-bold">{wishlistItemCount}</Text>
              </View>
            )}
          </Pressable>

          {/* Notification — เปิด NotificationCenter modal */}
          <Pressable onPress={() => setShowNotifications(true)} className="relative">
            <Text className="text-white text-lg">🔔</Text>
            {unreadCount > 0 && (
              <View className="absolute -top-1 -right-2 bg-red-500 w-4 h-4 rounded-full items-center justify-center">
                <Text className="text-white text-[10px] font-bold">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>

          {/* Cart */}
          <Pressable onPress={() => router.push('/(tabs)/cart')} className="relative">
            <Text className="text-white text-lg">🛒</Text>
            {cartItemCount > 0 && (
              <View className="absolute -top-1 -right-2 bg-light-moss w-4 h-4 rounded-full items-center justify-center">
                <Text className="text-deep-forest text-[10px] font-bold">{cartItemCount}</Text>
              </View>
            )}
          </Pressable>
          
          {/* Profile */}
          <Pressable onPress={() => router.push('/(tabs)/profile')} className="ml-1">
            <View className="w-7 h-7 rounded-full bg-glass-bg border border-glass-border items-center justify-center">
              <Text className="text-white text-sm">👤</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* Notification Center Modal */}
      <NotificationCenter
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
      />
    </>
  );
};
