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
    <div className="container" style={{ padding: '40px 20px', maxWidth: '1200px' }}>
      <style>{`
        .product-detail-grid {
          display: grid;
          grid-template-columns: 0.85fr 1.15fr;
          gap: 20px;
          background: linear-gradient(145deg, rgba(20,50,25,0.7), rgba(10,30,15,0.8));
          backdrop-filter: blur(12px);
          border-radius: 24px;
          border: 1px solid rgba(139,195,74,0.2);
          box-shadow: 0 25px 50px rgba(0,0,0,0.5);
          overflow: hidden;
        }
        .gallery-container {
          position: relative;
          background: rgba(0,0,0,0.2);
          overflow: hidden;
        }
        .gallery-section {
          padding: 35px 0 35px 35px;
          display: flex;
          flex-direction: column;
        }
        .main-image {
          width: 100%;
          aspect-ratio: 1 / 1;
          object-fit: cover;
          transition: transform 0.5s ease;
          display: block;
        }
        .gallery-container:hover .main-image {
          transform: scale(1.03);
        }
        .thumbnails-container {
          position: absolute;
          bottom: 20px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 12px;
          padding: 8px 12px;
          background: rgba(0,0,0,0.6);
          backdrop-filter: blur(10px);
          border-radius: 100px;
          border: 1px solid rgba(255,255,255,0.1);
          z-index: 10;
        }
        .thumbnail-img {
          width: 45px;
          height: 45px;
          object-fit: cover;
          border-radius: 50%;
          cursor: pointer;
          transition: all 0.3s ease;
          border: 2px solid transparent;
        }
        .thumbnail-img:hover {
          transform: scale(1.1);
        }
        .thumbnail-img.active {
          border-color: var(--light-moss);
          transform: scale(1.1);
          box-shadow: 0 0 15px rgba(139,195,74,0.4);
        }
        .info-container {
          padding: 50px 40px;
          display: flex;
          flex-direction: column;
        }
        .product-title {
          font-size: 2.2rem;
          font-weight: 800;
          margin: 10px 0 20px;
          line-height: 1.3;
          background: linear-gradient(135deg, #fff, #e0e0e0);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .price-tag {
          font-family: 'Outfit', sans-serif;
          font-size: 2.8rem;
          font-weight: 800;
          color: var(--dappled-gold);
          margin-bottom: 25px;
          display: inline-flex;
          align-items: baseline;
          gap: 8px;
          text-shadow: 0 4px 15px rgba(212,160,23,0.3);
        }
        .nav-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: rgba(0,0,0,0.4);
          backdrop-filter: blur(5px);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid rgba(255,255,255,0.2);
          cursor: pointer;
          transition: all 0.3s ease;
          opacity: 0;
          z-index: 10;
        }
        .gallery-container:hover .nav-arrow {
          opacity: 1;
        }
        .nav-arrow:hover {
          background: rgba(139,195,74,0.6);
          border-color: rgba(139,195,74,0.8);
          transform: translateY(-50%) scale(1.1);
        }
        .nav-arrow.left { left: 20px; }
        .nav-arrow.right { right: 20px; }
        
        .stock-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 50px;
          font-size: 0.9rem;
          font-weight: 600;
          background: rgba(0,0,0,0.2);
          border: 1px solid rgba(255,255,255,0.05);
          width: fit-content;
        }
        
        @media (max-width: 900px) {
          .product-detail-grid {
            grid-template-columns: 1fr;
          }
          .gallery-section {
            padding: 20px;
          }
          .main-image {
            aspect-ratio: 1 / 1.1;
          }
          .info-container {
            padding: 30px 20px;
          }
          .product-title {
            font-size: 1.8rem;
          }
          .price-tag {
            font-size: 2.2rem;
          }
          .nav-arrow {
            opacity: 1;
            width: 40px;
            height: 40px;
          }
        }
      `}</style>
      
      <button onClick={() => router.back()} className="btn-secondary" style={{ marginBottom: '25px', padding: '10px 20px', borderRadius: '50px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer' }}>
        <i className="fa-solid fa-arrow-left" style={{ marginRight: '8px' }}></i> กลับ
      </button>

      <div className="product-detail-grid">
        {/* Gallery Section */}
        <div className="gallery-section">
          <div className="gallery-container" style={{ borderRadius: '24px', boxShadow: '0 15px 40px rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.05)' }}>
          <img
            src={images[currentImageIndex]}
            alt={product.name}
            className="main-image"
            onError={(e) => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }}
          />
          
          {images.length > 1 && (
            <>
              <button className="nav-arrow left" onClick={() => setCurrentImageIndex(i => (i - 1 + images.length) % images.length)}>
                <i className="fa-solid fa-chevron-left"></i>
              </button>
              <button className="nav-arrow right" onClick={() => setCurrentImageIndex(i => (i + 1) % images.length)}>
                <i className="fa-solid fa-chevron-right"></i>
              </button>
              
              {/* Thumbnails Floating Overlay */}
              <div className="thumbnails-container">
                {images.map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt={`Thumbnail ${idx + 1}`}
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`thumbnail-img ${currentImageIndex === idx ? 'active' : ''}`}
                    onError={(e) => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }}
                  />
                ))}
              </div>
            </>
          )}
          </div>

        </div>

        {/* Product Info */}
        <div className="info-container">
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <span className="product-card-category" style={{ margin: 0 }}>
              {CATEGORY_LABELS[product.category] || product.category}
            </span>
          </div>

          <h1 className="product-title">{product.name}</h1>

          {/* Stock Status */}
          <div style={{ marginBottom: '20px' }}>
            {isOutOfStock ? (
              <div className="stock-badge" style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.2)' }}>
                <i className="fa-solid fa-circle-xmark"></i> สินค้าหมดชั่วคราว
              </div>
            ) : product.stock <= 3 ? (
              <div className="stock-badge" style={{ color: '#f59e0b', borderColor: 'rgba(245,158,11,0.2)' }}>
                <i className="fa-solid fa-circle-exclamation"></i> เหลือเพียง {product.stock} ชิ้น
              </div>
            ) : (
              <div className="stock-badge" style={{ color: 'var(--light-moss)', borderColor: 'rgba(139,195,74,0.2)' }}>
                <i className="fa-solid fa-circle-check"></i> มีสินค้า ({product.stock} ชิ้นพร้อมส่ง)
              </div>
            )}
          </div>

          <div className="price-tag">
            {product.price.toLocaleString()} <span style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--white)', opacity: 0.8, alignSelf: 'center', textShadow: 'none' }}>บาท</span>
          </div>

          {product.description && (
            <div style={{ background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)', marginBottom: '30px' }}>
              <p style={{ opacity: 0.85, lineHeight: 1.8, fontSize: '0.95rem', margin: 0, whiteSpace: 'pre-wrap' }}>
                {product.description}
              </p>
            </div>
          )}
          
          <div style={{ display: 'flex', gap: '15px', marginTop: '10px' }}>
            <button
              className="btn-primary"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
              style={{ flex: 1, padding: '16px', fontSize: '1.1rem', borderRadius: '16px', boxShadow: '0 10px 25px rgba(139,195,74,0.3)', cursor: 'pointer', ...(isOutOfStock ? { opacity: 0.5, boxShadow: 'none' } : {}) }}
            >
              <i className={isOutOfStock ? 'fa-solid fa-ban' : 'fa-solid fa-cart-plus'} style={{ marginRight: '10px' }}></i>
              {isOutOfStock ? 'หมดชั่วคราว' : 'เพิ่มลงตะกร้า'}
            </button>
            <button
              onClick={handleToggleWishlist}
              style={{ width: '60px', height: '60px', fontSize: '1.4rem', borderRadius: '16px', cursor: 'pointer', transition: 'all 0.3s ease', background: inWishlist ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.05)', border: `1px solid ${inWishlist ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.1)'}` }}
            >
              <i className={inWishlist ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} style={{ color: inWishlist ? '#ef4444' : 'var(--white)' }}></i>
            </button>
          </div>
        </div>

        {/* Additional Info (Full Width) */}
        {product.additional_info && (
          <div style={{ gridColumn: '1 / -1', padding: '0 40px 40px 40px' }} className="additional-info-wrap">
            <style>{`
              @media (max-width: 900px) {
                .additional-info-wrap {
                  padding: 0 20px 30px 20px !important;
                }
              }
            `}</style>
            <div style={{ background: 'rgba(239, 68, 68, 0.05)', borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.2)', padding: '25px 30px' }}>
              <h4 style={{ color: '#ef4444', fontSize: '1.15rem', fontWeight: 800, marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px', textShadow: '0 4px 15px rgba(239,68,68,0.2)' }}>
                <i className="fa-solid fa-circle-info"></i> ข้อมูลเพิ่มเติม
              </h4>
              <p style={{ color: 'var(--white)', fontWeight: 400, opacity: 0.95, margin: 0, fontSize: '0.98rem', whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                {product.additional_info}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
