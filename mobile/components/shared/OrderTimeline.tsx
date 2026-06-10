import React from 'react';
import { View, Text } from 'react-native';
import { OrderStatus } from '../../domain/entities/order';

interface OrderTimelineProps {
  currentStatus: OrderStatus;
}

const STEPS: { status: OrderStatus; title: string }[] = [
  { status: 'pending_payment', title: 'รอชำระเงิน' },
  { status: 'pending_confirmation', title: 'รอตรวจสอบสลิป' },
  { status: 'paid', title: 'ชำระเงินแล้ว' },
  { status: 'preparing', title: 'กำลังเตรียมสินค้า' },
  { status: 'shipped', title: 'จัดส่งพัสดุให้ขนส่งแล้ว' },
  { status: 'delivered', title: 'จัดส่งสำเร็จ' },
];

export const OrderTimeline: React.FC<OrderTimelineProps> = ({ currentStatus }) => {
  // Map legacy 'confirmed' to 'paid' visually if necessary, though enum has both
  const displayStatus = currentStatus === 'confirmed' ? 'paid' : currentStatus;

  // Handle cancelled state specially
  if (displayStatus === 'cancelled') {
    return (
      <View className="bg-red-900/20 border border-red-500/30 p-4 rounded-xl items-center">
        <Text className="text-red-400 font-bold font-prompt text-lg mb-1">❌ ยกเลิกคำสั่งซื้อแล้ว</Text>
        <Text className="text-red-300 font-prompt text-sm">คำสั่งซื้อนี้ถูกยกเลิก ไม่สามารถดำเนินการต่อได้</Text>
      </View>
    );
  }

  const currentIndex = STEPS.findIndex(s => s.status === displayStatus);
  // Fallback to 0 if status is unknown but not cancelled
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;

  return (
    <View className="bg-glass-bg border border-glass-border p-5 rounded-2xl shadow-glow">
      {STEPS.map((step, index) => {
        const isPast = index < activeIndex;
        const isActive = index === activeIndex;
        const isFuture = index > activeIndex;
        const isLast = index === STEPS.length - 1;

        return (
          <View key={step.status} className="flex-row">
            {/* Timeline Graphic */}
            <View className="items-center mr-4">
              <View 
                className={`w-6 h-6 rounded-full items-center justify-center border-2 z-10
                  ${isActive ? 'border-light-moss bg-light-moss' : ''}
                  ${isPast ? 'border-light-moss bg-deep-forest' : ''}
                  ${isFuture ? 'border-glass-border bg-deep-forest' : ''}
                `}
              >
                {isPast && <Text className="text-light-moss text-xs font-bold">✓</Text>}
                {isActive && <View className="w-2 h-2 rounded-full bg-deep-forest" />}
              </View>
              {/* Connector Line */}
              {!isLast && (
                <View 
                  className={`w-0.5 h-10 -my-1
                    ${isPast ? 'bg-light-moss' : 'bg-glass-border'}
                  `} 
                />
              )}
            </View>

            {/* Content */}
            <View className="pt-0.5 flex-1 pb-4">
              <Text 
                className={`font-prompt text-base font-bold
                  ${isActive ? 'text-white' : ''}
                  ${isPast ? 'text-gray-300' : ''}
                  ${isFuture ? 'text-gray-500' : ''}
                `}
              >
                {step.title}
              </Text>
              {isActive && step.status === 'pending_confirmation' && (
                <Text className="text-gray-400 text-sm font-prompt mt-1">ผู้ดูแลระบบกำลังตรวจสอบสลิปการโอนเงินของคุณ</Text>
              )}
              {isActive && step.status === 'shipped' && (
                <Text className="text-gray-400 text-sm font-prompt mt-1">คุณสามารถตรวจสอบหมายเลขพัสดุได้ที่รายละเอียดการจัดส่ง</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
};
