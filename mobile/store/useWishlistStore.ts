import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { wishlistRepositoryImpl } from '../infrastructure/repositories/wishlistRepositoryImpl';
import {
  getWishlistUseCase,
  toggleWishlistUseCase,
  syncLocalWishlistUseCase,
} from '../application/use-cases/wishlist';

interface WishlistState {
  wishlist: number[];
  isLoading: boolean;
  error: string | null;

  loadWishlist: (userId?: string) => Promise<void>;
  toggleWishlist: (productId: number, userId?: string) => Promise<void>;
  syncWishlist: (userId: string) => Promise<void>;
  clearWishlist: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      wishlist: [],
      isLoading: false,
      error: null,

      loadWishlist: async (userId) => {
        if (!userId) {
          // เป็น Guest — ใช้ local wishlist (ข้อมูลถูกโหลดมาแล้วโดย persist)
          return;
        }

        set({ isLoading: true, error: null });
        try {
          const ids = await getWishlistUseCase(wishlistRepositoryImpl);
          set({ wishlist: ids, isLoading: false });
        } catch (error) {
          set({ error: (error as Error).message, isLoading: false });
        }
      },

      toggleWishlist: async (productId, userId) => {
        const currentWishlist = get().wishlist;
        const isCurrentlyInWishlist = currentWishlist.includes(productId);

        // Optimistic UI Update สำหรับ Guest และ User
        const newWishlist = isCurrentlyInWishlist
          ? currentWishlist.filter((id) => id !== productId)
          : [...currentWishlist, productId];
        
        set({ wishlist: newWishlist });

        if (userId) {
          try {
            // ส่งอัปเดตไปที่ Backend ถ้าล็อกอินแล้ว
            await toggleWishlistUseCase(wishlistRepositoryImpl, productId, isCurrentlyInWishlist);
          } catch {
            // Revert กลับถ้า API Error
            set({ wishlist: currentWishlist, error: 'ไม่สามารถอัปเดตรายการโปรดได้' });
          }
        }
      },

      syncWishlist: async (userId) => {
        if (!userId) return;

        const currentLocalWishlist = get().wishlist;
        set({ isLoading: true, error: null });
        try {
          const newIds = await syncLocalWishlistUseCase(wishlistRepositoryImpl, currentLocalWishlist);
          set({ wishlist: newIds, isLoading: false });
        } catch {
          set({ error: 'ไม่สามารถ Sync รายการโปรดได้', isLoading: false });
        }
      },

      clearWishlist: () => {
        set({ wishlist: [], error: null });
      },
    }),
    {
      name: 'siwabeetle-wishlist-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
