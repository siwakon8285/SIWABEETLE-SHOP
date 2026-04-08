'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';
import ProductCard from '@/components/ProductCard';

const CATEGORIES = ['all', 'adult', 'larva', 'set', 'accessory'];

function HomeContent() {
  const [products, setProducts] = useState<Product[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get('search') || '';

  useEffect(() => {
    loadProducts();
    const handleReset = () => setActiveFilter('all');
    window.addEventListener('resetFilter', handleReset);
    return () => window.removeEventListener('resetFilter', handleReset);
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await fetchProducts();
      setProducts(data);
    } catch (err) {
      console.error('Failed to load products:', err);
    }
    setLoading(false);
  };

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
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'rgba(139,195,74,0.1)', border: '1px solid rgba(139,195,74,0.25)',
            borderRadius: '12px', padding: '12px 18px', marginBottom: '20px'
          }}>
            <span style={{ fontSize: '0.9rem' }}>
              <i className="fa-solid fa-magnifying-glass" style={{ color: 'var(--light-moss)', marginRight: '8px' }}></i>
              ผลการค้นหา &quot;{searchQuery}&quot; ({filteredProducts.length} รายการ)
            </span>
            <a href="/" style={{ color: 'var(--light-moss)', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none' }}>
              <i className="fa-solid fa-xmark" style={{ marginRight: '4px' }}></i>ล้างการค้นหา
            </a>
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
          <div className="loading-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product, index) => (
              <ProductCard key={product.id} product={product} priority={index < 4} />
            ))}
            {filteredProducts.length === 0 && (
              <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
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
