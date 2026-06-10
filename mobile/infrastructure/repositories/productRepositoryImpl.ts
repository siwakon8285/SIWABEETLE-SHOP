import { Product } from '../../domain/entities/product';
import { ProductRepository } from '../../domain/repositories/productRepository';
import { apiClient } from '../http/client';

// กำหนด type ของ Response จาก Backend ให้อยู่เฉพาะใน Infrastructure Layer
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export const productRepositoryImpl: ProductRepository = {
  getProducts: async (): Promise<Product[]> => {
    try {
      const response = await apiClient.get<ApiResponse<Product[]>>('/api/v1/products');
      if (response.data.success && response.data.data) {
        return response.data.data;
      }
      return [];
    } catch (error) {
      console.error('Failed to fetch products:', error);
      throw new Error('ไม่สามารถโหลดข้อมูลสินค้าได้');
    }
  },

  getProductDetail: async (id: number): Promise<Product | null> => {
    try {
      const response = await apiClient.get<ApiResponse<Product>>(`/api/v1/products/${id}`);
      if (response.data.success && response.data.data) {
        return response.data.data;
      }
      return null;
    } catch (error) {
      console.error(`Failed to fetch product ${id}:`, error);
      throw new Error('ไม่สามารถโหลดรายละเอียดสินค้าได้');
    }
  }
};
