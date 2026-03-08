'use client';

import { useCart } from '@/hooks/useCart';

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
              <i className="fa-solid fa-basket-shopping" style={{ fontSize: '2rem', marginBottom: '15px', display: 'block', opacity: 0.3 }}></i>
              <p>ตะกร้าว่างเปล่า</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.product.id} className="cart-item">
                <img
                  src={item.product.image}
                  alt={item.product.name}
                  className="cart-item-image"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/placeholder.png';
                  }}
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
                      className="qty-btn"
                      onClick={() => removeFromCart(item.product.id)}
                      style={{ marginLeft: 'auto', color: '#ef4444' }}
                      title="ลบ"
                    >
                      <i className="fa-solid fa-trash-can" style={{ fontSize: '0.75rem' }}></i>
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
              <span style={{ color: 'var(--dappled-gold)' }}>{grandTotal.toLocaleString()} บาท</span>
            </div>
            <button
              className="btn-primary"
              style={{ width: '100%', marginTop: '15px' }}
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
