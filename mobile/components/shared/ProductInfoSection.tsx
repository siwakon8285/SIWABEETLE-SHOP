import React from 'react';
import { View, Text } from 'react-native';

interface ProductInfoSectionProps {
  description?: string;
  additionalInfo?: string;
}

export const ProductInfoSection: React.FC<ProductInfoSectionProps> = ({ 
  description, 
  additionalInfo 
}) => {
  return (
    <View className="mt-4">
      {/* Description Section */}
      <View className="mb-6">
        <Text className="text-lg font-bold text-white mb-2 font-prompt flex-row items-center">
          <Text className="text-light-moss mr-2">📝</Text> รายละเอียดสินค้า
        </Text>
        <Text className="text-white/80 leading-7 font-prompt text-base">
          {description || 'ไม่มีรายละเอียดเพิ่มเติม'}
        </Text>
      </View>

      {/* Additional Info Section (Only show if exists) */}
      {additionalInfo && additionalInfo.trim().length > 0 && (
        <View className="mb-6">
          <Text className="text-lg font-bold text-white mb-2 font-prompt flex-row items-center">
            <Text className="text-light-moss mr-2">ℹ️</Text> ข้อมูลเพิ่มเติม
          </Text>
          <View className="bg-glass-bg border border-glass-border rounded-xl p-4 shadow-glow">
            <Text className="text-gray-300 leading-7 font-prompt text-sm">
              {additionalInfo}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};
