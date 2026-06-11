import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToastStore, ToastItem } from '../../store/useToastStore';

const TOAST_ICONS: Record<string, string> = {
  success: '✅',
  error: '❌',
  warning: '⚠️',
  info: 'ℹ️',
};

const TOAST_BORDER_COLORS: Record<string, string> = {
  success: 'border-l-green-500',
  error: 'border-l-red-500',
  warning: 'border-l-amber-500',
  info: 'border-l-blue-400',
};

const SingleToast: React.FC<{ toast: ToastItem; onDismiss: (id: number) => void }> = ({ toast, onDismiss }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-30)).current;

  useEffect(() => {
    // Slide-in + fade-in
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();

    // Fade-out ก่อนหมดเวลา 300ms
    const fadeOutTimer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: -30, duration: 250, useNativeDriver: true }),
      ]).start();
    }, toast.duration - 300);

    return () => clearTimeout(fadeOutTimer);
  }, [fadeAnim, slideAnim, toast.duration]);

  return (
    <Animated.View
      style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}
      className="mb-2"
    >
      <Pressable
        onPress={() => onDismiss(toast.id)}
        className={`flex-row items-center bg-glass-bg border border-glass-border ${TOAST_BORDER_COLORS[toast.type]} border-l-4 rounded-xl px-4 py-3 shadow-glow`}
      >
        <Text className="text-base mr-2">{TOAST_ICONS[toast.type]}</Text>
        <Text className="text-white font-prompt text-sm flex-1" numberOfLines={2}>
          {toast.message}
        </Text>
        <Text className="text-gray-400 text-xs ml-2">✕</Text>
      </Pressable>
    </Animated.View>
  );
};

/** Toast container — วางใน Root Layout เพื่อแสดงได้ทุกหน้า */
export const Toast: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();
  const insets = useSafeAreaInsets();

  if (toasts.length === 0) return null;

  return (
    <View
      style={{ top: insets.top + 8, left: 16, right: 16 }}
      className="absolute z-50"
      pointerEvents="box-none"
    >
      {toasts.map((toast) => (
        <SingleToast key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </View>
  );
};
