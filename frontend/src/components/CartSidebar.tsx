'use client';

import { useCart } from '@/hooks/useCart';
import Image from 'next/image';

interface CartSidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function CartSidebar({ open, onClose }: CartSidebarProps) {
  const { cart, cartTotal, shipping, grandTotal, updateQty, removeFromCart } = useCart();

  return (
    <>
      {/* Overlay */}
      <div
        className={`cart-overlay ${open ? 'open' : ''}`}
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className={`cart-sidebar ${open ? 'open' : ''}`}>
        <div className="cart-header">
          <h2>ตะกร้าของคุณ</h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="cart-items-list">
          {cart.length === 0 ? (
            <div className="empty-state">
              <i className="fa-solid fa-basket-shopping text-[2rem] mb-[15px] block opacity-30"></i>
              <p>ตะกร้าว่างเปล่า</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.product.id} className="cart-item">
                <Image
                  src={item.product.image || '/images/placeholder.png'}
                  alt={item.product.name}
                  width={64}
                  height={64}
                  className="cart-item-image"
                  unoptimized
                />
                <div className="cart-item-info">
                  <div className="cart-item-name">{item.product.name}</div>
                  <div className="cart-item-price">{item.product.price.toLocaleString()} บาท</div>
                  <div className="cart-item-qty">
                    <button
                      className="qty-btn"
                      onClick={() => {
                        if (item.qty <= 1) removeFromCart(item.product.id);
                        else updateQty(item.product.id, -1);
                      }}
                    >
                      −
                    </button>
                    <span>{item.qty}</span>
                    <button className="qty-btn" onClick={() => updateQty(item.product.id, 1)}>
                      +
                    </button>
                    <button
                      className="qty-btn ml-auto text-red-500"
                      onClick={() => removeFromCart(item.product.id)}
                      title="ลบ"
                    >
                      <i className="fa-solid fa-trash-can text-[0.75rem]"></i>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-footer">
            <div className="cart-summary-row">
              <span>ยอดรวมสินค้า:</span>
              <span>{cartTotal.toLocaleString()} บาท</span>
            </div>
            <div className="cart-summary-row">
              <span>ค่าจัดส่ง:</span>
              <span>{shipping.toLocaleString()} บาท</span>
            </div>
            <div className="cart-total-row">
              <span>ยอดรวมทั้งหมด:</span>
              <span className="text-dappled-gold">{grandTotal.toLocaleString()} บาท</span>
            </div>
            <button
              className="btn-primary w-full mt-[15px]"
              onClick={() => {
                onClose();
                window.location.href = '/payment';
              }}
            >
              <i className="fa-solid fa-qrcode"></i> ชำระเงินด้วย PromptPay
            </button>
          </div>
        )}
      </div>
    </>
  );
}
