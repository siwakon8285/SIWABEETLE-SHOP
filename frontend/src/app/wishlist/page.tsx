'use client';

import { useAuth } from '@/hooks/useAuth';
import { useWishlist } from '@/hooks/useWishlist';
import { useCart } from '@/hooks/useCart';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';

export default function WishlistPage() {
  const { user, loading } = useAuth();
  const { wishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.push('/auth/login');
  }, [user, loading, router]);

  useEffect(() => {
    fetchProducts().then(all => {
      setProducts(all);
      setLoadingProducts(false);
    });
  }, []);

  const wishlistProducts = products.filter(p => wishlist.includes(p.id));

  const handleRemove = async (productId: number) => {
    await toggleWishlist(productId);
    showToast('ลบออกจากรายการโปรดแล้ว');
  };

  const handleAddToCart = (p: Product) => {
    addToCart(p);
    showToast(`เพิ่ม "${p.name}" ลงตะกร้าแล้ว!`);
  };

  if (loading || !user) return <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner"></div></div>;

  return (
    <div className="container" style={{ padding: '40px 20px', maxWidth: '800px' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '25px', textAlign: 'center' }}>
        <i className="fa-solid fa-heart" style={{ color: '#ef4444', marginRight: '10px' }}></i>
        รายการโปรด
      </h1>

      {loadingProducts ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}><div className="spinner"></div></div>
      ) : wishlistProducts.length === 0 ? (
        <div className="glass" style={{ textAlign: 'center', padding: '60px 20px', borderRadius: '16px' }}>
          <i className="fa-regular fa-heart" style={{ fontSize: '3rem', opacity: 0.2, marginBottom: '15px', display: 'block' }}></i>
          <p style={{ opacity: 0.5, marginBottom: '15px' }}>ยังไม่มีรายการโปรด</p>
          <button className="btn-primary" style={{ padding: '10px 24px' }} onClick={() => router.push('/')}>
            <i className="fa-solid fa-store"></i> เลือกดูสินค้า
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {wishlistProducts.map(p => (
            <div key={p.id} className="glass" style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '15px', borderRadius: '14px', transition: 'all 0.2s' }}>
              <img src={p.image || '/images/placeholder.png'} alt={p.name}
                style={{ width: '70px', height: '70px', objectFit: 'cover', borderRadius: '10px', flexShrink: 0, cursor: 'pointer' }}
                onError={e => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }}
                onClick={() => router.push(`/products/${p.id}`)} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}
                  onClick={() => router.push(`/products/${p.id}`)}>
                  {p.name}
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.5, marginTop: '2px' }}>
                  {CATEGORY_LABELS[p.category] || p.category}
                </div>
                <div style={{ color: 'var(--dappled-gold)', fontWeight: 700, fontSize: '1rem', marginTop: '4px' }}>
                  {p.price.toLocaleString()} ฿
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                <button onClick={() => handleAddToCart(p)}
                  style={{ padding: '8px 14px', borderRadius: '8px', background: 'rgba(139,195,74,0.15)', border: '1px solid rgba(139,195,74,0.3)',
                    color: 'var(--light-moss)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, transition: 'all 0.2s' }}>
                  <i className="fa-solid fa-cart-plus"></i> ใส่ตะกร้า
                </button>
                <button onClick={() => handleRemove(p.id)}
                  style={{ padding: '8px 14px', borderRadius: '8px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
                    color: '#ef4444', cursor: 'pointer', fontSize: '0.8rem', transition: 'all 0.2s' }}>
                  <i className="fa-solid fa-trash"></i> ลบ
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
