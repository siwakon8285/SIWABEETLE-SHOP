import React from 'react';
import { Tabs } from 'expo-router';
import { useCartStore } from '../../store/useCartStore';

export default function TabLayout() {
  const cartCount = useCartStore((state) => state.cartCount);

  // อนุญาตให้ Guest เข้าถึง Home, Cart, Wishlist ได้
  // (Auth Guard จะถูกย้ายไปป้องกันเฉพาะหน้า Profile และ Checkout ใน Phase ถัดไป)

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#8bc34a',
        tabBarInactiveTintColor: '#888888',
        tabBarStyle: {
          backgroundColor: '#0f2415',
          borderTopColor: 'rgba(139, 195, 74, 0.15)',
        },
        headerStyle: {
          backgroundColor: '#0a1a0f',
        },
        headerTintColor: '#f1f1f1',
      }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'หน้าแรก',
            // TODO: ใส่ไอคอน
          }}
        />
        <Tabs.Screen
          name="wishlist"
          options={{
            title: 'รายการโปรด',
            // TODO: ใส่ไอคอน
          }}
        />
        <Tabs.Screen
          name="cart"
          options={{
            title: 'ตะกร้า',
            tabBarBadge: cartCount > 0 ? cartCount : undefined,
            tabBarBadgeStyle: { backgroundColor: '#e91e63' },
            // TODO: ใส่ไอคอน
          }}
        />
      </Tabs>
  );
}
