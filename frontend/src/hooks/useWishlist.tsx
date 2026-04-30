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
  const userId = user?.id;
  const [wishlist, setWishlist] = useState<number[]>([]);

  // Load wishlist
  useEffect(() => {
    if (userId) {
      fetchWishlist()
        .then(items => {
          setWishlist(items.map(i => i.product_id));
        })
        .catch((err: unknown) => {
          console.error('Failed to fetch wishlist:', err);
          setWishlist([]);
        });
    } else {
      const saved = localStorage.getItem('siwabeetle_wishlist');
      if (saved) {
        try { setWishlist(JSON.parse(saved)); } catch { /* ignore */ }
      }
    }
  }, [userId]); // Use explicit primitive ID to avoid infinite re-render looping

  const isInWishlist = useCallback((productId: number) => wishlist.includes(productId), [wishlist]);

  const toggleWishlist = useCallback(async (productId: number) => {
    // Determine condition using the latest wishlist from the dependency array
    const currentlyInWishlist = wishlist.includes(productId);
    
    if (currentlyInWishlist) {
      setWishlist(prev => prev.filter(id => id !== productId));
      if (userId) await apiRemove(productId);
      else {
        setWishlist(prev => {
          const updated = prev.filter(id => id !== productId);
          localStorage.setItem('siwabeetle_wishlist', JSON.stringify(updated));
          return updated;
        });
      }
    } else {
      setWishlist(prev => [...prev, productId]);
      if (userId) await apiAdd(productId);
      else {
        setWishlist(prev => {
          // Prevent duplicates in localStorage
          if (prev.includes(productId)) return prev;
          const updated = [...prev, productId];
          localStorage.setItem('siwabeetle_wishlist', JSON.stringify(updated));
          return updated;
        });
      }
    }
  }, [userId, wishlist]);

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
