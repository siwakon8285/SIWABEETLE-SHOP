import React, { useEffect } from 'react';
import { View, Animated } from 'react-native';

export const LoadingSkeleton: React.FC = () => {
  const animatedValue = new Animated.Value(0.3);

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
    <View className="flex-1 m-2 bg-glass-bg rounded-xl overflow-hidden border border-glass-border h-[220px]">
      <Animated.View 
        className="w-full h-32 bg-white/10" 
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
          className="w-20 h-5 bg-white/10 rounded" 
          style={{ opacity: animatedValue }} 
        />
      </View>
    </View>
  );
};
