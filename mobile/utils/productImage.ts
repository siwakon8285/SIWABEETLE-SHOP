import { Product } from '../domain/entities/product';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8080';
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://default-supabase-project.supabase.co';

export const getProductImageUrl = (product: Partial<Product>, index: number = 0): string | null => {
  let url = '';

  if (index === 0) {
    url = product.image || (product.gallery_images && product.gallery_images.length > 0 ? product.gallery_images[0] : '') || '';
  } else if (product.gallery_images && product.gallery_images.length > index) {
    url = product.gallery_images[index];
  }

  if (!url) return null;

  if (url.startsWith('data:image')) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;

  if (url.includes('product-images')) {
    // Prevent double 'product-images' in path
    const cleanPath = url.replace(/product-images\//g, '');
    return `${SUPABASE_URL}/storage/v1/object/public/product-images/${cleanPath}`;
  }

  const cleanUrl = url.startsWith('/') ? url.substring(1) : url;
  return `${API_URL}/${cleanUrl}`;
};
