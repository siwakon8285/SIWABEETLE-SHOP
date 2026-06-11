import { AuthRepository } from '../../domain/repositories/authRepository';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useAddressStore } from '../../store/useAddressStore';
import { useCartStore } from '../../store/useCartStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useNotificationStore } from '../../store/useNotificationStore';

export const logoutUseCase = async (
  authRepository: AuthRepository
): Promise<void> => {
  // 1. ลบ Token และ Session ออกจาก SecureStore/Supabase (ผ่าน Repository)
  await authRepository.logout();

  // 2. ล้าง State จาก Zustand Store ทั้งหมด
  useAuthStore.getState().clearAuth();
  useProfileStore.getState().clearProfile();
  useAddressStore.getState().clearAddress();
  useCartStore.getState().clearCart();
  useWishlistStore.getState().clearWishlist();
  useNotificationStore.getState().clearNotifications();
};
