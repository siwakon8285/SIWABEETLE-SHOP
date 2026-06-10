import { WishlistRepository } from '../../domain/repositories/wishlistRepository';
import { WishlistItem } from '../../domain/entities/wishlist';
import { apiClient } from '../http/client';

export const wishlistRepositoryImpl: WishlistRepository = {
  getWishlist: async (): Promise<WishlistItem[]> => {
    try {
      const response = await apiClient.get<{ success: boolean; data: WishlistItem[] }>('/api/v1/wishlist');
      return response.data.data;
    } catch (error) {
      console.error('getWishlist error:', error);
      throw new Error('ไม่สามารถดึงข้อมูลรายการโปรดได้');
    }
  },

  addToWishlist: async (productId: number): Promise<WishlistItem> => {
    try {
      const response = await apiClient.post<{ success: boolean; data: WishlistItem }>('/api/v1/wishlist', {
        product_id: productId,
      });
      return response.data.data;
    } catch (error) {
      console.error('addToWishlist error:', error);
      throw new Error('ไม่สามารถเพิ่มลงรายการโปรดได้');
    }
  },

  removeFromWishlist: async (productId: number): Promise<void> => {
    try {
      await apiClient.delete(`/api/v1/wishlist/${productId}`);
    } catch (error) {
      console.error('removeFromWishlist error:', error);
      throw new Error('ไม่สามารถลบออกจากรายการโปรดได้');
    }
  },
};
