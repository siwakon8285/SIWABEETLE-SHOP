'use client';

import { useState, useEffect } from 'react';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';
import ProductCard from '@/components/ProductCard';

const CATEGORIES = ['all', 'adult', 'larva', 'set', 'accessory'];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [loading, setLoading] = useState(true);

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

  const filteredProducts = activeFilter === 'all'
    ? products
    : products.filter(p => p.category === activeFilter);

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
                <p>ไม่พบสินค้าในหมวดนี้</p>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
