import { Product } from '../../domain/entities/product';
import { ProductRepository } from '../../domain/repositories/productRepository';

export const getProductsUseCase = async (
  productRepository: ProductRepository
): Promise<Product[]> => {
  return await productRepository.getProducts();
};
