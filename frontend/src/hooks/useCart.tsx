'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { CartItem, Product } from '@/types';

interface CartContextType {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  shipping: number;
  grandTotal: number;
  cartLoading: boolean;
  addToCart: (product: Product) => void;
  removeFromCart: (productId: number) => void;
  updateQty: (productId: number, delta: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const SHIPPING_COST = 100;

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Load cart from localStorage and refresh data
  useEffect(() => {
    async function loadAndRefreshCart() {
      const saved = localStorage.getItem('siwabeetle_cart');
      if (saved) {
        try {
          const parsedCart: CartItem[] = JSON.parse(saved);
          if (parsedCart.length === 0) {
            setCartLoading(false);
            return;
          }
          
          // Only run on client
          if (typeof window !== 'undefined') {
             // Dynamic import to avoid circular dependency issues at the top level
             const { fetchProducts } = await import('@/lib/api');
             const allProducts = await fetchProducts();
             
             // Refresh cart items with latest product data
             const refreshedCart = parsedCart.map(item => {
               const latestProduct = allProducts.find((p: Product) => p.id === item.product.id);
               if (latestProduct) {
                 // Ensure qty doesn't exceed new stock
                 const newQty = Math.min(item.qty, latestProduct.stock);
                 return newQty > 0 ? { product: latestProduct, qty: newQty } : null;
               }
               return null; // Product might have been deleted
             }).filter(Boolean) as CartItem[];
             
              setCart(refreshedCart);
           } else {
              setCart(parsedCart);
           }
         } catch { /* ignore */ }
       }
       setCartLoading(false);
     }
     loadAndRefreshCart();
   }, []);

  // Save cart to localStorage
  useEffect(() => {
    localStorage.setItem('siwabeetle_cart', JSON.stringify(cart));
  }, [cart]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.qty, 0);
  const shipping = cartCount > 0 ? SHIPPING_COST : 0;
  const grandTotal = cartTotal + shipping;

  const addToCart = useCallback((product: Product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stock) return prev;
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  }, []);

  const removeFromCart = useCallback((productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  }, []);

  const updateQty = useCallback((productId: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id !== productId) return item;
      const newQty = item.qty + delta;
      if (newQty <= 0) return item; // Use removeFromCart instead
      if (newQty > item.product.stock) return item;
      return { ...item, qty: newQty };
    }));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    localStorage.removeItem('siwabeetle_cart');
  }, []);

  return (
    <CartContext.Provider value={{ cart, cartCount, cartTotal, shipping, grandTotal, cartLoading, addToCart, removeFromCart, updateQty, clearCart, isCartOpen, setIsCartOpen }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
