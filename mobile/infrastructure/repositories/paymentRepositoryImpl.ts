import { PaymentRepository, UploadPaymentSlipParams } from '../../domain/repositories/paymentRepository';
import { PaymentPromptPay } from '../../domain/entities/payment';
import { Order } from '../../domain/entities/order';
import { apiClient } from '../http/client';

export const paymentRepositoryImpl: PaymentRepository = {
  generatePromptPayQR: async (orderId: string): Promise<PaymentPromptPay> => {
    try {
      const response = await apiClient.post<{ success: boolean; data: PaymentPromptPay }>('/api/v1/payment/promptpay', {
        order_id: orderId,
      });
      return response.data.data;
    } catch (err: unknown) {
      console.error('generatePromptPayQR error:', err);
      throw new Error('ไม่สามารถสร้าง QR Code ได้ กรุณาลองใหม่อีกครั้ง');
    }
  },

  uploadPaymentSlip: async (params: UploadPaymentSlipParams): Promise<Order> => {
    try {
      if (!params.base64) {
        throw new Error('Missing base64 data');
      }

      await apiClient.post<{ success: boolean }>(`/api/v1/orders/${params.orderId}/payment-slip`, {
        slip_image: params.base64
      }, {
        headers: {
          'Content-Type': 'application/json',
        },
      });

      // Refetch order
      const orderResponse = await apiClient.get<{ success: boolean; data: Order }>(`/api/v1/orders/${params.orderId}`);
      return orderResponse.data.data;
    } catch (err: unknown) {
      console.error('uploadPaymentSlip error:', err);
      const error = err as { response?: { data?: { message?: string } } };
      const message = error.response?.data?.message || 'ไม่สามารถอัปโหลดสลิปได้';
      throw new Error(message);
    }
  }
};
