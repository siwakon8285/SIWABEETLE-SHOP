import { AuthRepository } from '../../domain/repositories/authRepository';
import { User } from '../../store/useAuthStore';

export const restoreSessionUseCase = async (
  authRepository: AuthRepository
): Promise<User | null> => {
  return await authRepository.restoreSession();
};
