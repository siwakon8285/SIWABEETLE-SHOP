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
  const { addToCart, cart, setIsCartOpen } = useCart();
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
    return <div className="loading-center min-h-[60vh]"><div className="spinner"></div></div>;
  }

  if (!product) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="glass p-10 text-center">
          <h2>ไม่พบสินค้า</h2>
          <button className="btn-primary mt-5" onClick={() => router.push('/')}>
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
    if (isOutOfStock) {
      showToast('สินค้าหมดชั่วคราว', 'warning');
      return;
    }
    addToCart(product);
    setIsCartOpen(true);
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
    <div className="container px-5 py-10 max-w-[1200px]">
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
      
      <button onClick={() => router.back()} className="btn-secondary mb-[25px] px-5 py-[10px] rounded-full bg-black/30 border border-white/10 cursor-pointer">
        <i className="fa-solid fa-arrow-left mr-2"></i> กลับ
      </button>

      <div className="product-detail-grid">
        {/* Gallery Section */}
        <div className="gallery-section">
          <div className="gallery-container rounded-3xl shadow-[0_15px_40px_rgba(0,0,0,0.4)] border border-white/5">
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
          <div className="flex gap-[10px] flex-wrap mb-[10px]">
            <span className="product-card-category !m-0">
              {CATEGORY_LABELS[product.category] || product.category}
            </span>
          </div>

          <h1 className="product-title">{product.name}</h1>

          {/* Stock Status */}
          <div className="mb-5">
            {isOutOfStock ? (
              <div className="stock-badge text-red-500 border-red-500/20">
                <i className="fa-solid fa-circle-xmark"></i> สินค้าหมดชั่วคราว
              </div>
            ) : product.stock <= 3 ? (
              <div className="stock-badge text-amber-500 border-amber-500/20">
                <i className="fa-solid fa-circle-exclamation"></i> เหลือเพียง {product.stock} ชิ้น
              </div>
            ) : (
              <div className="stock-badge text-light-moss border-light-moss/20">
                <i className="fa-solid fa-circle-check"></i> มีสินค้า ({product.stock} ชิ้นพร้อมส่ง)
              </div>
            )}
          </div>

          <div className="price-tag">
            {product.price.toLocaleString()} <span className="text-[1.2rem] font-semibold text-white opacity-80 self-center [text-shadow:none]">บาท</span>
          </div>

          {product.description && (
            <div className="bg-black/20 p-5 rounded-2xl border border-white/5 mb-[30px]">
              <p className="opacity-85 leading-[1.8] text-[0.95rem] m-0 whitespace-pre-wrap">
                {product.description}
              </p>
            </div>
          )}
          
          <div className="flex gap-[15px] mt-[10px]">
            <button
              className={`btn-primary flex-1 p-4 text-[1.1rem] rounded-2xl shadow-[0_10px_25px_rgba(139,195,74,0.3)] cursor-pointer ${isOutOfStock ? 'opacity-50 shadow-none' : ''}`}
              onClick={handleAddToCart}
              disabled={isOutOfStock}
            >
              <i className={`${isOutOfStock ? 'fa-solid fa-ban' : 'fa-solid fa-cart-plus'} mr-[10px]`}></i>
              {isOutOfStock ? 'หมดชั่วคราว' : 'เพิ่มลงตะกร้า'}
            </button>
            <button
              onClick={handleToggleWishlist}
              className={`w-[60px] h-[60px] text-[1.4rem] rounded-2xl cursor-pointer transition-all duration-300 ${inWishlist ? 'bg-red-500/15 border border-red-500/30' : 'bg-white/5 border border-white/10'}`}
            >
              <i className={`${inWishlist ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart text-white'}`}></i>
            </button>
          </div>
        </div>

        {/* Additional Info (Full Width) */}
        {product.additional_info && (
          <div className="col-span-full px-10 pb-10 max-[900px]:px-5 max-[900px]:pb-[30px]">
            <div className="bg-red-500/5 rounded-2xl border border-red-500/20 px-[30px] py-[25px]">
              <h4 className="text-red-500 text-[1.15rem] font-extrabold mb-3 flex items-center gap-[10px] [text-shadow:0_4px_15px_rgba(239,68,68,0.2)]">
                <i className="fa-solid fa-circle-info"></i> ข้อมูลเพิ่มเติม
              </h4>
              <p className="text-white font-normal opacity-95 m-0 text-[0.98rem] whitespace-pre-wrap leading-[1.7]">
                {product.additional_info}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
