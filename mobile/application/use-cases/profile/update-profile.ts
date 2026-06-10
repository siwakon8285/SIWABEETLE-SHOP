import { ProfileRepository, UpdateProfileParams } from '../../../domain/repositories/profileRepository';
import { Profile } from '../../../domain/entities/profile';

export const updateProfileUseCase = async (repository: ProfileRepository, params: UpdateProfileParams): Promise<Profile> => {
  // Add validation if needed
  if (params.username && params.username.trim() === '') {
    throw new Error('ชื่อผู้ใช้ไม่สามารถเว้นว่างได้');
  }
  return await repository.updateProfile(params);
};
