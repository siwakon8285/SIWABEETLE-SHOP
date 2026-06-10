import { LoginInput, AuthResult } from '../../domain/entities/auth';
import { AuthRepository } from '../../domain/repositories/authRepository';

export const loginUseCase = async (
  authRepository: AuthRepository,
  input: LoginInput
): Promise<AuthResult> => {
  // Validate input ก่อนเรียก repository
  if (!input.email.trim()) {
    throw new Error('กรุณากรอกอีเมล');
  }
  if (!input.password) {
    throw new Error('กรุณากรอกรหัสผ่าน');
  }

  return await authRepository.login(input);
};
