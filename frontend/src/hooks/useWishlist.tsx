'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useAuth } from './useAuth';
import { fetchWishlist, addToWishlist as apiAdd, removeFromWishlist as apiRemove } from '@/lib/api';

interface WishlistContextType {
  wishlist: number[]; // product IDs
  isInWishlist: (productId: number) => boolean;
  toggleWishlist: (productId: number) => void;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [wishlist, setWishlist] = useState<number[]>([]);

  // Load wishlist
  useEffect(() => {
    if (user) {
      fetchWishlist().then(items => {
        setWishlist(items.map(i => i.product_id));
      });
    } else {
      const saved = localStorage.getItem('siwabeetle_wishlist');
      if (saved) {
        try { setWishlist(JSON.parse(saved)); } catch { /* ignore */ }
      }
    }
  }, [user]);

  const isInWishlist = useCallback((productId: number) => wishlist.includes(productId), [wishlist]);

  const toggleWishlist = useCallback(async (productId: number) => {
    if (isInWishlist(productId)) {
      setWishlist(prev => prev.filter(id => id !== productId));
      if (user) await apiRemove(productId);
      else {
        const updated = wishlist.filter(id => id !== productId);
        localStorage.setItem('siwabeetle_wishlist', JSON.stringify(updated));
      }
    } else {
      setWishlist(prev => [...prev, productId]);
      if (user) await apiAdd(productId);
      else {
        const updated = [...wishlist, productId];
        localStorage.setItem('siwabeetle_wishlist', JSON.stringify(updated));
      }
    }
  }, [isInWishlist, user, wishlist]);

  return (
    <WishlistContext.Provider value={{ wishlist, isInWishlist, toggleWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (context === undefined) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
