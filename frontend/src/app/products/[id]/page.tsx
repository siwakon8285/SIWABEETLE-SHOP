'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { fetchProduct } from '@/lib/api';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { CATEGORY_LABELS } from '@/types';
import type { Product } from '@/types';

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { addToCart, cart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (params.id) {
      loadProduct(Number(params.id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const loadProduct = async (id: number) => {
    setLoading(true);
    const data = await fetchProduct(id);
    setProduct(data);
    setLoading(false);
  };

  if (loading) {
    return <div className="loading-center" style={{ minHeight: '60vh' }}><div className="spinner"></div></div>;
  }

  if (!product) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
          <h2>ไม่พบสินค้า</h2>
          <button className="btn-primary" style={{ marginTop: '20px' }} onClick={() => router.push('/')}>
            กลับหน้าแรก
          </button>
        </div>
      </div>
    );
  }

  const images = [product.image, ...(product.gallery_images || [])];
  const inWishlist = isInWishlist(product.id);
  const cartQty = cart?.find(item => item.product.id === product.id)?.qty || 0;
  const remainingStock = product.stock - cartQty;
  const isOutOfStock = remainingStock <= 0;

  const handleAddToCart = () => {
    if (!user) {
      showToast('กรุณาเข้าสู่ระบบก่อน', 'warning');
      router.push('/auth/login');
      return;
    }
    if (isOutOfStock) {
      showToast('สินค้าหมดชั่วคราว', 'warning');
      return;
    }
    addToCart(product);
    showToast(`เพิ่ม ${product.name} ลงตะกร้าแล้ว`);
  };

  const handleToggleWishlist = () => {
    if (!user) {
      showToast('กรุณาเข้าสู่ระบบก่อน', 'warning');
      router.push('/auth/login');
      return;
    }
    toggleWishlist(product.id);
    showToast(inWishlist ? 'ลบออกจากรายการโปรดแล้ว' : 'เพิ่มในรายการโปรดแล้ว');
  };

  return (
    <div className="container" style={{ padding: '40px 20px', maxWidth: '900px' }}>
      <button onClick={() => router.back()} className="btn-secondary" style={{ marginBottom: '25px' }}>
        <i className="fa-solid fa-arrow-left"></i> กลับ
      </button>

      <div className="glass" style={{ overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 1fr', gap: '0' }} className="product-detail-grid">
          {/* Gallery */}
          <div style={{ position: 'relative', background: 'rgba(0,0,0,0.3)' }}>
            <img
              src={images[currentImageIndex]}
              alt={product.name}
              style={{ width: '100%', height: '400px', objectFit: 'cover' }}
              onError={(e) => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }}
            />
            {images.length > 1 && (
              <>
                <button
                  onClick={() => setCurrentImageIndex(i => (i - 1 + images.length) % images.length)}
                  style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(0,0,0,0.5)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>
                <button
                  onClick={() => setCurrentImageIndex(i => (i + 1) % images.length)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(0,0,0,0.5)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <i className="fa-solid fa-chevron-right"></i>
                </button>
                <div style={{ position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)', background: 'rgba(0,0,0,0.5)', padding: '4px 12px', borderRadius: '50px', fontSize: '0.8rem' }}>
                  {currentImageIndex + 1} / {images.length}
                </div>
              </>
            )}

            {/* Thumbnails */}
            {images.length > 1 && (
              <div style={{ display: 'flex', gap: '8px', padding: '10px', overflowX: 'auto' }}>
                {images.map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt={`Thumbnail ${idx + 1}`}
                    onClick={() => setCurrentImageIndex(idx)}
                    style={{
                      width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer',
                      border: currentImageIndex === idx ? '2px solid var(--light-moss)' : '2px solid transparent',
                      opacity: currentImageIndex === idx ? 1 : 0.6,
                    }}
                    onError={(e) => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div style={{ padding: '30px' }}>
            <span className="product-card-category">
              {CATEGORY_LABELS[product.category] || product.category}
            </span>

            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, margin: '12px 0' }}>{product.name}</h1>

            {/* Stock Status */}
            <div style={{ marginBottom: '15px' }}>
              {isOutOfStock ? (
                <span style={{ color: '#ef4444', fontWeight: 600, fontSize: '0.9rem' }}>
                  <i className="fa-solid fa-circle-xmark"></i> สินค้าหมดชั่วคราว
                </span>
              ) : product.stock <= 3 ? (
                <span style={{ color: '#f59e0b', fontWeight: 600, fontSize: '0.9rem' }}>
                  <i className="fa-solid fa-circle-exclamation"></i> เหลือเพียง {product.stock} ชิ้น
                </span>
              ) : (
                <span style={{ color: '#22c55e', fontWeight: 600, fontSize: '0.9rem' }}>
                  <i className="fa-solid fa-circle-check"></i> มีสินค้า ({product.stock} ชิ้น)
                </span>
              )}
            </div>

            <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '2rem', fontWeight: 800, color: 'var(--dappled-gold)', marginBottom: '20px' }}>
              {product.price.toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 400 }}>บาท</span>
            </div>

            {product.description && (
              <p style={{ opacity: 0.8, marginBottom: '25px', lineHeight: 1.8, fontSize: '0.95rem' }}>
                {product.description}
              </p>
            )}

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="btn-primary"
                onClick={handleAddToCart}
                disabled={isOutOfStock}
                style={{ flex: 1, padding: '14px', fontSize: '1rem', ...(isOutOfStock ? { opacity: 0.5 } : {}) }}
              >
                <i className={isOutOfStock ? 'fa-solid fa-ban' : 'fa-solid fa-cart-plus'}></i>
                {isOutOfStock ? 'หมดชั่วคราว' : 'เพิ่มลงตะกร้า'}
              </button>
              <button
                className={`wishlist-btn ${inWishlist ? 'active' : ''}`}
                onClick={handleToggleWishlist}
                style={{ width: '50px', height: '50px', fontSize: '1.2rem' }}
              >
                <i className={inWishlist ? 'fa-solid fa-heart' : 'fa-regular fa-heart'}></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
