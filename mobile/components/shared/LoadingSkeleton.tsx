import React, { useEffect, useRef } from 'react';
import { View, Animated } from 'react-native';

export const LoadingSkeleton: React.FC = () => {
  const animatedValue = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [animatedValue]);

  return (
    <View className="w-[48%] mb-4 bg-glass-bg rounded-2xl overflow-hidden border border-glass-border h-[260px]">
      <Animated.View 
        className="aspect-square w-full bg-white/10" 
        style={{ opacity: animatedValue }} 
      />
      <View className="p-3">
        <Animated.View 
          className="w-16 h-3 bg-white/10 mb-2 rounded" 
          style={{ opacity: animatedValue }} 
        />
        <Animated.View 
          className="w-full h-4 bg-white/10 mb-1 rounded" 
          style={{ opacity: animatedValue }} 
        />
        <Animated.View 
          className="w-2/3 h-4 bg-white/10 mb-3 rounded" 
          style={{ opacity: animatedValue }} 
        />
        <Animated.View 
          className="w-20 h-5 bg-white/10 rounded mt-auto" 
          style={{ opacity: animatedValue }} 
        />
      </View>
    </View>
  );
};
