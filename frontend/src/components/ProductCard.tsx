'use client';

import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export default function ProductCard({ product, priority = false }: ProductCardProps) {
  const { addToCart, cart, setIsCartOpen } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const cartQty = cart.find(item => item.product.id === product.id)?.qty || 0;
  const remainingStock = product.stock - cartQty;
  const inWishlist = isInWishlist(product.id);
  const isOutOfStock = remainingStock <= 0;

  const requireLogin = (e: React.MouseEvent) => {
    if (!user) {
      e.preventDefault();
      e.stopPropagation();
      showToast('กรุณาเข้าสู่ระบบก่อน', 'warning');
      router.push('/auth/login');
      return true;
    }
    return false;
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) {
      showToast('สินค้าหมดชั่วคราว', 'warning');
      return;
    }
    addToCart(product);
    setIsCartOpen(true);
    showToast(`เพิ่ม ${product.name} ลงตะกร้าแล้ว`);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (requireLogin(e)) return;
    toggleWishlist(product.id);
    showToast(
      inWishlist ? 'ลบออกจากรายการโปรดแล้ว' : 'เพิ่มในรายการโปรดแล้ว',
      inWishlist ? 'warning' : 'success'
    );
  };

  return (
    <Link href={`/products/${product.id}`} className="product-card animate-in" id={`product-${product.id}`}>
      <div className="product-card-image-wrapper">
        <Image
          src={product.image || '/images/placeholder.png'}
          alt={product.name}
          className="product-card-image object-cover"
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          priority={priority}
        />
        {remainingStock > 0 && remainingStock <= 3 && (
          <span className="stock-badge low-stock">เหลือ {remainingStock} ตัว</span>
        )}
        {remainingStock > 3 && (
          <span className="stock-badge in-stock">มีสินค้า</span>
        )}
      </div>

      <div className="product-card-body">
        <span className="product-card-category">
          {CATEGORY_LABELS[product.category] || product.category}
        </span>
        <h3 className="product-card-name">{product.name}</h3>

        {/* Stock info */}
        <div className="text-[0.75rem] mb-[6px] font-semibold">
          {isOutOfStock ? (
            <span className="text-red-500"><i className="fa-solid fa-circle-xmark mr-1"></i>หมด</span>
          ) : remainingStock <= 3 ? (
            <span className="text-amber-500"><i className="fa-solid fa-circle-exclamation mr-1"></i>เหลือ {remainingStock} ชิ้น</span>
          ) : (
            <span className="text-green-500"><i className="fa-solid fa-circle-check mr-1"></i>คงเหลือ {remainingStock} ชิ้น</span>
          )}
        </div>

        {/* Description */}
        {product.description && (
          <p className="text-[0.75rem] opacity-50 leading-[1.4] mb-[10px] line-clamp-2">
            {product.description}
          </p>
        )}

        <div className="product-card-price">{product.price.toLocaleString()} บาท</div>

        <div className="product-card-actions">
          <button
            className={`btn-primary ${isOutOfStock ? 'opacity-50' : ''}`}
            onClick={handleAddToCart}
            disabled={isOutOfStock}
          >
            <i className={isOutOfStock ? 'fa-solid fa-ban' : 'fa-solid fa-cart-plus'}></i>
            {isOutOfStock ? 'หมดชั่วคราว' : 'เพิ่มลงตะกร้า'}
          </button>
          <button
            className={`wishlist-btn ${inWishlist ? 'active' : ''}`}
            onClick={handleToggleWishlist}
          >
            <i className={inWishlist ? 'fa-solid fa-heart' : 'fa-regular fa-heart'}></i>
          </button>
        </div>
      </div>

      {isOutOfStock && (
        <div className="out-of-stock-overlay">
          <span className="out-of-stock-label">หมดชั่วคราว</span>
        </div>
      )}
    </Link>
  );
}
