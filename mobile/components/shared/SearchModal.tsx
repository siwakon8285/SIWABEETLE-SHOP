import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, FlatList, Pressable, Modal, Image } from 'react-native';
import { router } from 'expo-router';
import { Product } from '../../domain/entities/product';
import { getProductImageUrl } from '../../utils/productImage';
import { getCategoryLabel } from '../../utils/productCategory';

interface SearchModalProps {
  visible: boolean;
  onClose: () => void;
  products: Product[];
}

export const SearchModal: React.FC<SearchModalProps> = ({ visible, onClose, products }) => {
  const [query, setQuery] = useState('');

  // ค้นหาด้วย .includes() รองรับภาษาไทย — ไม่ใช้ regex ที่ตัดอักขระไทย
  const filteredProducts = query.trim()
    ? products.filter((p) =>
        p.name.toLowerCase().includes(query.trim().toLowerCase())
      )
    : [];

  const handleSelect = useCallback((productId: number) => {
    setQuery('');
    onClose();
    router.push(`/products/${productId}`);
  }, [onClose]);

  const handleClose = useCallback(() => {
    setQuery('');
    onClose();
  }, [onClose]);

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View className="flex-1 bg-deep-forest">
        {/* Search Header */}
        <View className="pt-14 px-4 pb-3 bg-deep-forest/95 border-b border-glass-border">
          <View className="flex-row items-center bg-glass-bg border border-glass-border rounded-xl px-4 py-2">
            <Text className="text-gray-400 mr-2">🔍</Text>
            <TextInput
              className="flex-1 text-white font-prompt text-base"
              placeholder="ค้นหาสินค้า..."
              placeholderTextColor="#666"
              value={query}
              onChangeText={setQuery}
              keyboardType="default"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery('')} className="p-1">
                <Text className="text-gray-400 text-lg">✕</Text>
              </Pressable>
            )}
          </View>
          <Pressable onPress={handleClose} className="mt-3 items-center">
            <Text className="text-gray-400 font-prompt">ปิดการค้นหา</Text>
          </Pressable>
        </View>

        {/* Results */}
        {query.trim().length === 0 ? (
          <View className="flex-1 items-center justify-center p-8">
            <Text className="text-4xl mb-4">🔍</Text>
            <Text className="text-gray-400 font-prompt text-center text-base">
              ค้นหาด้วยชื่อสินค้า...
            </Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View className="flex-1 items-center justify-center p-8">
            <Text className="text-4xl mb-4">🪹</Text>
            <Text className="text-gray-400 font-prompt text-center text-base">
              ไม่พบสินค้าที่ค้นหา
            </Text>
            <Text className="text-gray-500 font-prompt text-center text-sm mt-2">
              ลองค้นหาด้วยคำอื่น
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={{ padding: 16 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const imageUrl = getProductImageUrl(item);
              return (
                <Pressable
                  onPress={() => handleSelect(item.id)}
                  className="flex-row bg-glass-bg border border-glass-border rounded-xl mb-3 p-3 items-center"
                >
                  <Image
                    source={imageUrl ? { uri: imageUrl } : require('../../assets/images/product-placeholder.png')}
                    className="w-14 h-14 rounded-lg bg-dark-canopy"
                    resizeMode="cover"
                  />
                  <View className="flex-1 ml-3">
                    <Text className="text-white font-prompt font-bold text-sm" numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text className="text-gray-400 font-prompt text-xs mt-0.5">
                      {getCategoryLabel(item.category)}
                    </Text>
                  </View>
                  <Text className="text-dappled-gold font-prompt font-bold text-sm">
                    ฿{Number(item.price).toLocaleString()}
                  </Text>
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
};
