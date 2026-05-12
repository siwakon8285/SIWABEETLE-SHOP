import type { ApiResponse, Product } from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:8080' : undefined);

if (!API_URL && process.env.NODE_ENV === 'production') {
  throw new Error('NEXT_PUBLIC_API_URL must be set');
}

async function publicApiFetch<T>(path: string): Promise<T | null> {
  if (!API_URL) return null;

  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      next: { revalidate: 300 },
    });

    if (!response.ok) return null;

    const payload = await response.json() as ApiResponse<T>;
    return payload.success ? payload.data ?? null : null;
  } catch (error) {
    console.error('Public product fetch failed:', error);
    return null;
  }
}

export async function fetchPublicProducts(): Promise<Product[]> {
  return await publicApiFetch<Product[]>('/api/v1/products') ?? [];
}

export async function fetchPublicProduct(id: number): Promise<Product | null> {
  return await publicApiFetch<Product>(`/api/v1/products/${id}`);
}
