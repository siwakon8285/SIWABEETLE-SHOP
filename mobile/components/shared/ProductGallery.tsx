import React, { useState } from 'react';
import { View, Image, Pressable } from 'react-native';
import { Product } from '../../domain/entities/product';
import { getProductImageUrl } from '../../utils/productImage';

interface ProductGalleryProps {
  product: Product;
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ product }) => {
  const [activeIndex, setActiveIndex] = useState(0);

  // เตรียมรายการรูปภาพ โดยเริ่มจากรูปหลัก และต่อด้วยรูปใน gallery
  const images: string[] = [];
  
  const mainImage = getProductImageUrl(product, 0);
  if (mainImage) {
    images.push(mainImage);
  }

  if (product.gallery_images && product.gallery_images.length > 0) {
    product.gallery_images.forEach((_, idx) => {
      // index ของ gallery คือ 1, 2, 3...
      const img = getProductImageUrl(product, idx + 1);
      if (img && img !== mainImage) {
        images.push(img);
      }
    });
  }

  // ถ้าไม่มีรูปเลย ให้โชว์ placeholder 1 รูป
  if (images.length === 0) {
    return (
      <View className="aspect-square w-full bg-dark-canopy relative">
        <Image
          source={require('../../assets/images/product-placeholder.png')}
          className="w-full h-full"
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <View className="w-full">
      {/* Main Image */}
      <View className="aspect-square w-full bg-dark-canopy relative">
        <Image
          source={{ uri: images[activeIndex] }}
          className="w-full h-full"
          resizeMode="cover"
        />
      </View>

      {/* Thumbnails (Horizontal Scroll) */}
      {images.length > 1 && (
        <View className="absolute bottom-8 w-full items-center">
          <View className="bg-black/40 backdrop-blur-md rounded-2xl py-2 px-3 border border-white/10 flex-row gap-2">
            {images.map((img, idx) => (
              <Pressable
                key={idx}
                onPress={() => setActiveIndex(idx)}
                className={`w-12 h-12 rounded-xl overflow-hidden border-2 ${
                  activeIndex === idx ? 'border-light-moss' : 'border-transparent'
                }`}
              >
                <Image
                  source={{ uri: img }}
                  className="w-full h-full opacity-80"
                  resizeMode="cover"
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};
