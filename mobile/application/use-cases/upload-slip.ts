import { PaymentRepository, UploadPaymentSlipParams } from '../../domain/repositories/paymentRepository';
import { Order } from '../../domain/entities/order';

export const uploadSlipUseCase = async (repository: PaymentRepository, params: UploadPaymentSlipParams): Promise<Order> => {
  // Add validation according to rules
  if (params.size && params.size > 5 * 1024 * 1024) {
    throw new Error('ขนาดไฟล์เกิน 5 MB');
  }

  const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
  // Some device implementations might return image/jpg
  if (!validTypes.includes(params.type) && params.type !== 'image/jpg') {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ (JPEG, PNG, WEBP) เท่านั้น');
  }

  return await repository.uploadPaymentSlip(params);
};
