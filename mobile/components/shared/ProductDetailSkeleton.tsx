import React, { useEffect, useRef } from 'react';
import { View, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const ProductDetailSkeleton = () => {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [opacity]);

  return (
    <SafeAreaView className="flex-1 bg-deep-forest">
      <View className="flex-1">
        {/* Image Skeleton */}
        <Animated.View 
          className="aspect-square w-full bg-dark-canopy"
          style={{ opacity }}
        />

        {/* Content Skeleton */}
        <View className="p-4 bg-forest-floor border-t border-glass-border rounded-t-3xl -mt-6 h-full shadow-glow">
          {/* Tags */}
          <View className="flex-row items-center justify-between mb-4">
            <Animated.View className="w-20 h-6 bg-moss-green rounded-full" style={{ opacity }} />
            <Animated.View className="w-24 h-6 bg-glass-bg rounded-full" style={{ opacity }} />
          </View>

          {/* Title */}
          <Animated.View className="w-3/4 h-8 bg-glass-bg rounded-lg mb-3" style={{ opacity }} />
          
          {/* Price */}
          <Animated.View className="w-1/3 h-8 bg-glass-bg rounded-lg mb-6" style={{ opacity }} />

          <View className="h-[1px] bg-glass-border my-2" />

          {/* Tabs/Section Title */}
          <Animated.View className="w-1/4 h-6 bg-glass-bg rounded-lg my-4" style={{ opacity }} />

          {/* Text lines */}
          <Animated.View className="w-full h-4 bg-glass-bg rounded-md mb-3" style={{ opacity }} />
          <Animated.View className="w-full h-4 bg-glass-bg rounded-md mb-3" style={{ opacity }} />
          <Animated.View className="w-5/6 h-4 bg-glass-bg rounded-md mb-3" style={{ opacity }} />
        </View>
      </View>
      
      {/* Bottom CTA Skeleton */}
      <View className="p-4 bg-dark-canopy border-t border-glass-border flex-row items-center space-x-3">
        <Animated.View className="w-14 h-14 rounded-xl bg-glass-bg" style={{ opacity }} />
        <View className="w-3" />
        <Animated.View className="flex-1 h-14 rounded-xl bg-moss-green" style={{ opacity }} />
      </View>
    </SafeAreaView>
  );
};
