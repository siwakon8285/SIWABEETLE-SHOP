import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartItem } from '../domain/entities/cart';
import { Product } from '../domain/entities/product';

const SHIPPING_COST = 100;

interface CartState {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  shipping: number;
  grandTotal: number;
  
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  updateQty: (productId: number, delta: number) => void;
  clearCart: () => void;
  syncStock: (latestProducts: Product[]) => void;
}

// คำนวณยอดรวมต่างๆ ใหม่เสมอเมื่อมีการอัปเดต cart
const calculateTotals = (cart: CartItem[]) => {
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  // price อาจเป็น string ('200.00') ต้องแปลงเป็น number ก่อนคำนวณ
  const cartTotal = cart.reduce((sum, item) => sum + (Number(item.product.price) * item.qty), 0);
  const shipping = cartCount > 0 ? SHIPPING_COST : 0;
  return {
    cartCount,
    cartTotal,
    shipping,
    grandTotal: cartTotal + shipping,
  };
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      cart: [],
      cartCount: 0,
      cartTotal: 0,
      shipping: 0,
      grandTotal: 0,

      addToCart: (product) => {
        if (product.stock <= 0) return;
        
        const { cart } = get();
        const existing = cart.find(item => item.product.id === product.id);
        let newCart;
        
        if (existing) {
          if (existing.qty + 1 > product.stock) return;
          newCart = cart.map(item =>
            item.product.id === product.id
              ? { ...item, qty: item.qty + 1 }
              : item
          );
        } else {
          newCart = [...cart, { product, qty: 1 }];
        }
        
        set({ cart: newCart, ...calculateTotals(newCart) });
      },

      removeFromCart: (productId) => {
        const newCart = get().cart.filter(item => item.product.id !== productId);
        set({ cart: newCart, ...calculateTotals(newCart) });
      },

      updateQty: (productId, delta) => {
        const newCart = get().cart.map(item => {
          if (item.product.id !== productId) return item;
          const newQty = item.qty + delta;
          if (newQty <= 0) return { ...item, qty: 0 }; // จะถูก filter ออกทีหลัง
          if (newQty > item.product.stock) return item;
          return { ...item, qty: newQty };
        }).filter(item => item.qty > 0);
        
        set({ cart: newCart, ...calculateTotals(newCart) });
      },

      clearCart: () => {
        set({ cart: [], cartCount: 0, cartTotal: 0, shipping: 0, grandTotal: 0 });
      },

      syncStock: (latestProducts) => {
        const currentCart = get().cart;
        if (currentCart.length === 0) return;

        const newCart = currentCart.map(item => {
          const latestProduct = latestProducts.find(p => p.id === item.product.id);
          if (latestProduct) {
            const newQty = Math.min(item.qty, latestProduct.stock);
            return newQty > 0 ? { product: latestProduct, qty: newQty } : null;
          }
          return null; // สินค้าถูกลบออกไปแล้ว
        }).filter(Boolean) as CartItem[];

        set({ cart: newCart, ...calculateTotals(newCart) });
      },
    }),
    {
      name: 'siwabeetle-cart-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
