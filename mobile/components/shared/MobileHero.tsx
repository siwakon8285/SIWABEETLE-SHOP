import React from 'react';
import { View, Text, ImageBackground, Pressable } from 'react-native';

export const MobileHero: React.FC = () => {
  return (
    <View className="w-full h-64 mb-6 rounded-2xl overflow-hidden shadow-glow">
      <ImageBackground
        source={require('../../assets/images/hero-bg.png')}
        className="w-full h-full"
        resizeMode="cover"
      >
        <View className="flex-1 bg-black/60 items-center justify-center p-6">
          <Text className="text-white text-3xl font-bold font-outfit tracking-widest mb-2 text-center">
            SIWABEETLES
          </Text>
          <Text className="text-gray-300 text-sm font-prompt text-center mb-6 px-4">
            ศูนย์รวมด้วงกว่าง ด้วงคีม และอุปกรณ์การเพาะเลี้ยงครบวงจร
          </Text>
          <Pressable className="bg-light-moss px-6 py-3 rounded-full shadow-lg">
            <Text className="text-deep-forest font-bold font-prompt text-base">
              เลือกชมสินค้า
            </Text>
          </Pressable>
        </View>
      </ImageBackground>
    </View>
  );
};
