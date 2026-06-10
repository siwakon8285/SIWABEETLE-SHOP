import { Product } from '../entities/product';

export interface ProductRepository {
  getProducts(): Promise<Product[]>;
  getProductDetail(id: number): Promise<Product | null>;
}
