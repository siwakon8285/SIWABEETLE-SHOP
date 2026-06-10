import { AuthRepository } from '../../domain/repositories/authRepository';

export const logoutUseCase = async (
  authRepository: AuthRepository
): Promise<void> => {
  await authRepository.logout();
};
