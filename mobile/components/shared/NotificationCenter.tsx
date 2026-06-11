import React, { useEffect } from 'react';
import { View, Text, FlatList, Pressable, Modal, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { useToastStore } from '../../store/useToastStore';
import { Notification } from '../../domain/entities/notification';

interface NotificationCenterProps {
  visible: boolean;
  onClose: () => void;
}

/** แปลง created_at เป็นข้อความเวลาแบบย่อภาษาไทย */
const formatTimeAgo = (dateStr: string): string => {
  const now = Date.now();
  const created = new Date(dateStr).getTime();
  const diffMs = now - created;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return 'เมื่อสักครู่';
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  if (diffHour < 24) return `${diffHour} ชั่วโมงที่แล้ว`;
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return new Date(dateStr).toLocaleDateString('th-TH');
};

const NotificationItem: React.FC<{
  item: Notification;
  onPress: (item: Notification) => void;
}> = ({ item, onPress }) => (
  <Pressable
    onPress={() => onPress(item)}
    className={`mb-3 p-4 rounded-xl border ${
      item.is_read
        ? 'bg-glass-bg border-glass-border'
        : 'bg-glass-bg border-l-4 border-l-light-moss border-glass-border'
    }`}
  >
    <View className="flex-row justify-between items-start mb-1">
      <Text className={`font-prompt font-bold text-sm flex-1 ${item.is_read ? 'text-gray-300' : 'text-white'}`}>
        {item.title}
      </Text>
      {!item.is_read && (
        <View className="w-2 h-2 rounded-full bg-light-moss ml-2 mt-1" />
      )}
    </View>
    <Text className="text-gray-400 font-prompt text-xs mb-2" numberOfLines={2}>
      {item.message}
    </Text>
    <View className="flex-row justify-between items-center">
      <Text className="text-gray-500 font-prompt text-xs">
        {formatTimeAgo(item.created_at)}
      </Text>
      {item.order_id && (
        <Text className="text-light-moss font-prompt text-xs">ดูรายละเอียดออเดอร์ →</Text>
      )}
    </View>
  </Pressable>
);

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ visible, onClose }) => {
  const { isAuthenticated } = useAuthStore();
  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    fetchNotifications,
    markRead,
    markAllRead,
  } = useNotificationStore();
  const { showToast } = useToastStore();

  // Fetch เฉพาะตอนเปิด modal + login แล้ว — ไม่ fetch วนทุก render
  useEffect(() => {
    if (visible && isAuthenticated) {
      fetchNotifications();
    }
  }, [visible, isAuthenticated, fetchNotifications]);

  const handleNotificationPress = async (item: Notification) => {
    // Mark read ก่อน (optimistic)
    if (!item.is_read) {
      await markRead(item.id);
    }

    // Navigate ไป Order Detail ถ้ามี order_id
    if (item.order_id) {
      onClose();
      router.push(`/orders/${item.order_id}`);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
    showToast({ type: 'success', message: 'อ่านการแจ้งเตือนทั้งหมดแล้ว' });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View className="flex-1 bg-deep-forest">
        {/* Header */}
        <View className="pt-14 px-4 pb-3 bg-deep-forest/95 border-b border-glass-border flex-row justify-between items-center">
          <Text className="text-white font-prompt font-bold text-xl">🔔 การแจ้งเตือน</Text>
          <Pressable onPress={onClose}>
            <Text className="text-gray-400 font-prompt">ปิด</Text>
          </Pressable>
        </View>

        {/* Auth Guard — ถ้ายังไม่ login */}
        {!isAuthenticated ? (
          <View className="flex-1 items-center justify-center p-8">
            <Text className="text-4xl mb-4">🔒</Text>
            <Text className="text-white font-prompt text-center text-base mb-2">
              กรุณาเข้าสู่ระบบเพื่อดูการแจ้งเตือน
            </Text>
            <Pressable
              onPress={() => {
                onClose();
                router.push('/(auth)/login');
              }}
              className="mt-4 bg-light-moss px-6 py-3 rounded-xl"
            >
              <Text className="text-deep-forest font-prompt font-bold">เข้าสู่ระบบ</Text>
            </Pressable>
          </View>
        ) : isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#8bc34a" />
          </View>
        ) : error ? (
          <View className="flex-1 items-center justify-center p-8">
            <Text className="text-red-400 font-prompt text-center">{error}</Text>
            <Pressable onPress={fetchNotifications} className="mt-4">
              <Text className="text-light-moss font-prompt font-bold">ลองใหม่</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Mark All Read button */}
            {unreadCount > 0 && (
              <View className="px-4 py-2 border-b border-glass-border">
                <Pressable onPress={handleMarkAllRead}>
                  <Text className="text-light-moss font-prompt text-sm text-right">
                    อ่านทั้งหมด ({unreadCount})
                  </Text>
                </Pressable>
              </View>
            )}

            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id.toString()}
              contentContainerStyle={{ padding: 16 }}
              renderItem={({ item }) => (
                <NotificationItem item={item} onPress={handleNotificationPress} />
              )}
              ListEmptyComponent={
                <View className="flex-1 items-center justify-center py-20">
                  <Text className="text-4xl mb-4">🔕</Text>
                  <Text className="text-gray-400 font-prompt text-center text-base">
                    ยังไม่มีการแจ้งเตือน
                  </Text>
                </View>
              }
            />
          </>
        )}
      </View>
    </Modal>
  );
};
