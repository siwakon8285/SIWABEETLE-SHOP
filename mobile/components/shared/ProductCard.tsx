import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Product } from '../../domain/entities/product';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  return (
    <Link href={`/products/${product.id}`} asChild>
      <Pressable className="flex-1 m-2 bg-glass-bg rounded-xl overflow-hidden border border-glass-border shadow-glow">
        <View className="aspect-square w-full bg-dark-canopy relative">
          <Image
            source={product.image && product.image.startsWith('http') ? { uri: product.image } : require('../../assets/icon.png')}
            className="w-full h-full"
            contentFit="cover"
            transition={200}
          />
          {product.stock <= 0 && (
            <View className="absolute inset-0 bg-black/50 items-center justify-center">
              <Text className="text-white font-bold text-lg">สินค้าหมด</Text>
            </View>
          )}
        </View>
        <View className="p-3">
          <Text className="text-sm text-light-moss mb-1" numberOfLines={1}>
            {product.category === 'adult' ? 'เต็มวัย' :
             product.category === 'larva' ? 'ตัวอ่อน' :
             product.category === 'set' ? 'ชุดเซ็ต' : 'อุปกรณ์'}
          </Text>
          <Text className="font-semibold text-white mb-2" numberOfLines={2}>
            {product.name}
          </Text>
          <Text className="text-lg font-bold text-dappled-gold">
            ฿{product.price.toLocaleString()}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
};
