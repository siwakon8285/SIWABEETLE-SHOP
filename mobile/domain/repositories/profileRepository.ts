import { Profile } from '../entities/profile';

export interface UpdateProfileParams {
  username?: string;
  avatar?: string;
}

export interface ProfileRepository {
  getProfile(): Promise<Profile>;
  updateProfile(data: UpdateProfileParams): Promise<Profile>;
}
