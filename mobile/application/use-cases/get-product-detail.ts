import { Product } from '../../domain/entities/product';
import { ProductRepository } from '../../domain/repositories/productRepository';

export const getProductDetailUseCase = async (
  productRepository: ProductRepository,
  id: number
): Promise<Product | null> => {
  if (!id || id <= 0) {
    throw new Error('Invalid product ID');
  }
  return await productRepository.getProductDetail(id);
};
