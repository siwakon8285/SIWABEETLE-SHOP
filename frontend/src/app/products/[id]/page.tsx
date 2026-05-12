import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProductDetail from './ProductDetail';
import { fetchPublicProduct } from '@/lib/api/public-products';
import { absoluteUrl, buildTitle, SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo';
import { CATEGORY_LABELS } from '@/types';

type ProductPageProps = {
  params: Promise<{ id: string }>;
};

function parseProductId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function buildProductDescription(productName: string, description?: string): string {
  const cleanDescription = description?.trim();
  if (cleanDescription) return cleanDescription.slice(0, 155);
  return `สั่งซื้อ ${productName} จาก Siwabeetle Shop ร้านขายด้วงและอุปกรณ์การเลี้ยงคุณภาพ พร้อมจัดส่งทั่วไทย`;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const productId = parseProductId(id);
  if (!productId) {
    return {
      title: 'ไม่พบสินค้า',
      description: SITE_DESCRIPTION,
      robots: { index: false, follow: false },
    };
  }

  const product = await fetchPublicProduct(productId);
  if (!product) {
    return {
      title: 'ไม่พบสินค้า',
      description: SITE_DESCRIPTION,
      robots: { index: false, follow: false },
    };
  }

  const title = product.name;
  const fullTitle = buildTitle(product.name);
  const description = buildProductDescription(product.name, product.description);
  const url = absoluteUrl(`/products/${product.id}`);
  const images = product.image ? [{ url: product.image, width: 1200, height: 1200, alt: product.name }] : undefined;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: 'website',
      locale: 'th_TH',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: product.image ? [product.image] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const productId = parseProductId(id);
  if (!productId) notFound();

  const product = await fetchPublicProduct(productId);
  const jsonLd = product
    ? {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: buildProductDescription(product.name, product.description),
        image: [product.image, ...(product.gallery_images ?? [])].filter(Boolean),
        category: CATEGORY_LABELS[product.category] ?? product.category,
        brand: {
          '@type': 'Brand',
          name: SITE_NAME,
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'THB',
          price: product.price,
          availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          url: absoluteUrl(`/products/${product.id}`),
        },
      }
    : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <ProductDetail />
    </>
  );
}
