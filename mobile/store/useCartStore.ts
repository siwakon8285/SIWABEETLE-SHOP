import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  stock: number;
}

interface CartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
}

// ใช้ Zustand ผสานกับ AsyncStorage สำหรับบันทึกตะกร้าสินค้า
// ข้อมูลนี้เป็น Non-sensitive สามารถเก็บใน AsyncStorage ได้
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => set((state) => {
        const existingItem = state.items.find(i => i.id === item.id);
        if (existingItem) {
          const newQuantity = Math.min(existingItem.quantity + item.quantity, item.stock);
          return {
            items: state.items.map(i => 
              i.id === item.id ? { ...i, quantity: newQuantity } : i
            )
          };
        }
        return { items: [...state.items, item] };
      }),

      removeItem: (id) => set((state) => ({
        items: state.items.filter(i => i.id !== id)
      })),

      updateQuantity: (id, quantity) => set((state) => ({
        items: state.items.map(i => {
          if (i.id === id) {
             const validQuantity = Math.max(1, Math.min(quantity, i.stock));
             return { ...i, quantity: validQuantity };
          }
          return i;
        })
      })),

      clearCart: () => set({ items: [] }),

      getTotal: () => {
        return get().items.reduce((total, item) => total + (item.price * item.quantity), 0);
      },
      
      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      }
    }),
    {
      name: 'siwabeetle-cart-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
