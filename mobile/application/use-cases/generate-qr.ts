import { PaymentRepository } from '../../domain/repositories/paymentRepository';
import { PaymentPromptPay } from '../../domain/entities/payment';

export const generateQRUseCase = async (repository: PaymentRepository, orderId: string): Promise<PaymentPromptPay> => {
  return await repository.generatePromptPayQR(orderId);
};
