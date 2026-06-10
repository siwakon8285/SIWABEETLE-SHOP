export interface Product {
  id: number;
  name: string;
  price: number;
  image: string;
  stock: number;
  category: string;
  description?: string;
  additional_info?: string;
  is_featured?: boolean;
  is_new?: boolean;
  is_bestseller?: boolean;
  gallery_images?: string[];
  created_at?: string;
  updated_at?: string;
}
