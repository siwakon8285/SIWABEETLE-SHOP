import { PaymentPromptPay } from '../entities/payment';
import { Order } from '../entities/order';

export interface UploadPaymentSlipParams {
  orderId: string;
  uri: string;
  name: string;
  type: string;
  size?: number;
  base64?: string;
}

export interface PaymentRepository {
  generatePromptPayQR(orderId: string): Promise<PaymentPromptPay>;
  uploadPaymentSlip(params: UploadPaymentSlipParams): Promise<Order>;
}
