import type { MetadataRoute } from 'next';
import { fetchPublicProducts } from '@/lib/api/public-products';
import { absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await fetchPublicProducts();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl('/'),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.map(product => ({
    url: absoluteUrl(`/products/${product.id}`),
    lastModified: product.updated_at ? new Date(product.updated_at) : now,
    changeFrequency: 'weekly',
    priority: product.is_featured || product.is_bestseller ? 0.9 : 0.7,
  }));

  return [...staticRoutes, ...productRoutes];
}
