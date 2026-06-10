import { RegisterInput } from '../../domain/entities/auth';
import { AuthRepository } from '../../domain/repositories/authRepository';

export const registerUseCase = async (
  authRepository: AuthRepository,
  input: RegisterInput
): Promise<void> => {
  // Validate input ก่อนเรียก repository
  if (!input.name.trim()) {
    throw new Error('กรุณากรอกชื่อ');
  }
  if (!input.email.trim()) {
    throw new Error('กรุณากรอกอีเมล');
  }
  if (!input.password) {
    throw new Error('กรุณากรอกรหัสผ่าน');
  }
  if (input.password.length < 6) {
    throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
  }

  // ไม่ auto-login — user ต้องยืนยันอีเมลก่อน
  await authRepository.register(input);
};
