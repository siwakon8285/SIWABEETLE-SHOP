import { WishlistItem } from '../entities/wishlist';

export interface WishlistRepository {
  getWishlist(): Promise<WishlistItem[]>;
  addToWishlist(productId: number): Promise<WishlistItem>;
  removeFromWishlist(productId: number): Promise<void>;
}
