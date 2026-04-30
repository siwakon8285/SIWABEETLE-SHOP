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
import { OrderListSkeleton } from '@/components/shared/skeletons';
import EmptyState from '@/components/shared/EmptyState';
import Image from 'next/image';

export default function WishlistPage() {
  const { user, loading } = useAuth();
  const { wishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const userId = user?.id;

  useEffect(() => {
    if (!loading && !userId) router.push('/auth/login');
  }, [userId, loading, router]);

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

  if (loading || !user) return (
    <div className="container px-5 py-10 max-w-[800px]">
      <div className="h-[32px] w-[180px] mx-auto mb-[25px] animate-pulse rounded-lg bg-white/[0.07]" />
      <OrderListSkeleton count={3} />
    </div>
  );

  return (
    <div className="container px-5 py-10 max-w-[800px]">
      <h1 className="text-2xl font-bold mb-[25px] text-center">
        <i className="fa-solid fa-heart text-red-500 mr-[10px]"></i>
        รายการโปรด
      </h1>

      {loadingProducts ? (
        <div className="py-[30px]"><OrderListSkeleton count={3} /></div>
      ) : wishlistProducts.length === 0 ? (
        <EmptyState
          icon="🪲"
          title="ยังไม่มีรายการโปรด"
          description="เพิ่มสินค้าที่ชอบไว้ที่นี่"
          actionLabel="เลือกดูสินค้า"
          actionHref="/"
        />
      ) : (
        <div className="flex flex-col gap-3">
          {wishlistProducts.map(p => (
            <div key={p.id} className="glass flex items-center gap-[15px] p-[15px] rounded-[14px] transition-all duration-200">
              <button
                type="button"
                className="relative w-[70px] h-[70px] overflow-hidden rounded-[10px] shrink-0 cursor-pointer bg-black/20 border-0 p-0"
                onClick={() => router.push(`/products/${p.id}`)}
              >
                <Image
                  src={p.image || '/images/placeholder.png'}
                  alt={p.name}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </button>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[0.95rem] truncate cursor-pointer"
                  onClick={() => router.push(`/products/${p.id}`)}>
                  {p.name}
                </div>
                <div className="text-[0.8rem] opacity-50 mt-0.5">
                  {CATEGORY_LABELS[p.category] || p.category}
                </div>
                <div className="text-dappled-gold font-bold text-base mt-1">
                  {p.price.toLocaleString()} ฿
                </div>
              </div>
              <div className="flex flex-col gap-[6px] shrink-0">
                <button onClick={() => handleAddToCart(p)}
                  className="px-[14px] py-2 rounded-lg bg-light-moss/15 border border-light-moss/30 text-light-moss cursor-pointer text-[0.8rem] font-semibold transition-all duration-200">
                  <i className="fa-solid fa-cart-plus"></i> ใส่ตะกร้า
                </button>
                <button onClick={() => handleRemove(p.id)}
                  className="px-[14px] py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 cursor-pointer text-[0.8rem] transition-all duration-200">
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
