'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';
import ProductCard from '@/components/ProductCard';
import { ProductGridSkeleton } from '@/components/shared/skeletons';
import Link from 'next/link';

const CATEGORIES = ['all', 'adult', 'larva', 'set', 'accessory'];

function HomeContent() {
  const [products, setProducts] = useState<Product[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  async function loadProducts() {
    setLoading(true);
    try {
      const data = await fetchProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadProducts();
    const handleReset = () => setActiveFilter('all');
    window.addEventListener('resetFilter', handleReset);
    return () => window.removeEventListener('resetFilter', handleReset);
  }, []);

  // Apply category filter first, then search filter
  let filteredProducts = activeFilter === 'all'
    ? products
    : products.filter(p => p.category === activeFilter);

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filteredProducts = filteredProducts.filter(p => p.name.toLowerCase().includes(q));
  }

  return (
    <>
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <h1>สัมผัสความงามแห่งธรรมชาติ</h1>
          <p>แหล่งรวบรวมด้วงสายพันธุ์หายาก และอุปกรณ์การเลี้ยงครบวงจร</p>
          <a href="#shop" className="btn-primary">
            <i className="fa-solid fa-leaf"></i> เลือกชมสินค้า
          </a>
        </div>
      </section>

      {/* Shop Section */}
      <section className="container" id="shop">
        {/* Search active banner */}
        {searchQuery && (
          <div className="flex items-center justify-between bg-light-moss/10 border border-light-moss/25 rounded-xl px-[18px] py-3 mb-5">
            <span className="text-[0.9rem]">
              <i className="fa-solid fa-magnifying-glass text-light-moss mr-2"></i>
              ผลการค้นหา &quot;{searchQuery}&quot; ({filteredProducts.length} รายการ)
            </span>
            <Link href="/" className="text-light-moss text-[0.85rem] font-semibold no-underline">
              <i className="fa-solid fa-xmark mr-1"></i>ล้างการค้นหา
            </Link>
          </div>
        )}

        {/* Filters */}
        <div className="filters">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              className={`filter-btn ${activeFilter === cat ? 'active' : ''}`}
              onClick={() => setActiveFilter(cat)}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        {loading ? (
          <ProductGridSkeleton />
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product, index) => (
              <ProductCard key={product.id} product={product} priority={index < 4} />
            ))}
            {filteredProducts.length === 0 && (
              <div className="empty-state col-span-full">
                <p>{searchQuery ? `ไม่พบสินค้าที่ตรงกับ "${searchQuery}"` : 'ไม่พบสินค้าในหมวดนี้'}</p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="loading-center"><div className="spinner"></div></div>}>
      <HomeContent />
    </Suspense>
  );
}
