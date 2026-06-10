import { WishlistRepository } from '../../domain/repositories/wishlistRepository';

export const getWishlistUseCase = async (
  repository: WishlistRepository
): Promise<number[]> => {
  const items = await repository.getWishlist();
  return items.map((item) => item.product_id);
};

export const toggleWishlistUseCase = async (
  repository: WishlistRepository,
  productId: number,
  isCurrentlyInWishlist: boolean
): Promise<void> => {
  if (isCurrentlyInWishlist) {
    await repository.removeFromWishlist(productId);
  } else {
    await repository.addToWishlist(productId);
  }
};

export const syncLocalWishlistUseCase = async (
  repository: WishlistRepository,
  localWishlistIds: number[]
): Promise<number[]> => {
  if (localWishlistIds.length === 0) {
    return getWishlistUseCase(repository);
  }

  // Fetch current backend wishlist
  const backendItems = await repository.getWishlist();
  const backendIds = backendItems.map((item) => item.product_id);

  // Find items that are in local but not in backend
  const idsToAdd = localWishlistIds.filter((id) => !backendIds.includes(id));

  // Add missing items to backend sequentially to avoid rate limits
  for (const id of idsToAdd) {
    try {
      await repository.addToWishlist(id);
      backendIds.push(id);
    } catch (e) {
      console.warn(`Failed to sync wishlist item ${id}:`, e);
    }
  }

  return backendIds;
};
