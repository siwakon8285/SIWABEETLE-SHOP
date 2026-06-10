import { ProfileRepository, UpdateProfileParams } from '../../domain/repositories/profileRepository';
import { Profile } from '../../domain/entities/profile';
import { apiClient } from '../http/client';

export const profileRepositoryImpl: ProfileRepository = {
  getProfile: async (): Promise<Profile> => {
    try {
      const response = await apiClient.get<{ success: boolean; data: Profile }>('/api/v1/profile');
      if (!response.data.success) {
        throw new Error('ไม่สามารถดึงข้อมูลโปรไฟล์ได้');
      }
      return response.data.data;
    } catch (err: unknown) {
      console.error('getProfile error:', err);
      throw new Error('ไม่สามารถเชื่อมต่อระบบได้ กรุณาลองใหม่อีกครั้ง');
    }
  },

  updateProfile: async (data: UpdateProfileParams): Promise<Profile> => {
    try {
      const response = await apiClient.put<{ success: boolean; data: Profile }>('/api/v1/profile', data);
      if (!response.data.success) {
        throw new Error('ไม่สามารถอัปเดตโปรไฟล์ได้');
      }
      return response.data.data;
    } catch (err: unknown) {
      console.error('updateProfile error:', err);
      throw new Error('ไม่สามารถอัปเดตโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง');
    }
  }
};
