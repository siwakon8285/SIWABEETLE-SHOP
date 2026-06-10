import { ProfileRepository } from '../../../domain/repositories/profileRepository';
import { Profile } from '../../../domain/entities/profile';

export const getProfileUseCase = async (repository: ProfileRepository): Promise<Profile> => {
  return await repository.getProfile();
};
