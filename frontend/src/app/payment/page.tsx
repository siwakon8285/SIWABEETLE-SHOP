'use client';

import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { createOrder } from '@/lib/api';

export default function PaymentPage() {
  const { cart, grandTotal, cartTotal, shipping, clearCart } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  if (cart.length === 0) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="glass" style={{ padding: '40px 30px', textAlign: 'center', maxWidth: '400px' }}>
          <i className="fa-solid fa-basket-shopping" style={{ fontSize: '3rem', color: 'var(--light-moss)', opacity: 0.3, marginBottom: '20px', display: 'block' }}></i>
          <h2 style={{ marginBottom: '15px' }}>ไม่มีสินค้าในตะกร้า</h2>
          <p style={{ opacity: 0.6, marginBottom: '25px' }}>กรุณาเลือกสินค้าก่อนทำการชำระเงิน</p>
          <button className="btn-primary" onClick={() => router.push('/')}>
            <i className="fa-solid fa-arrow-left"></i> กลับไปเลือกสินค้า
          </button>
        </div>
      </div>
    );
  }

  const handleConfirmPayment = async () => {
    if (!user) {
      showToast('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อ', 'warning');
      router.push('/auth/login');
      return;
    }

    try {
      const items = cart.map(item => ({
        product_id: item.product.id,
        product_name: item.product.name,
        price: item.product.price,
        quantity: item.qty,
      }));

      const order = await createOrder(items);

      if (order) {
        clearCart();
        showToast(`สั่งซื้อสำเร็จ! รหัสคำสั่งซื้อ: ${order.order_id}`);
        // Open Facebook for payment confirmation
        window.open('https://www.facebook.com/siwakorn.bunde.2024', '_blank');
        router.push('/profile');
      } else {
        showToast('ไม่สามารถสร้างคำสั่งซื้อได้', 'error');
      }
    } catch {
      showToast('เกิดข้อผิดพลาด กรุณาลองใหม่', 'error');
    }
  };

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="glass" style={{ maxWidth: '450px', width: '100%', padding: '35px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '25px', fontWeight: 700 }}>
          <i className="fa-solid fa-qrcode" style={{ color: 'var(--light-moss)', marginRight: '10px' }}></i>
          ชำระเงินด้วย PromptPay
        </h2>

        {/* QR Code Image */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <img
            src="/images/04e5eb92-d450-422e-b525-4149d8d04dd8.jpg"
            alt="PromptPay QR"
            style={{ maxWidth: '280px', width: '100%', borderRadius: '16px', border: '2px solid var(--glass-border)' }}
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        </div>

        <p style={{ textAlign: 'center', fontWeight: 600, marginBottom: '15px' }}>
          ชื่อบัญชี: นายศิวกร บุณดี (PromptPay)
        </p>

        {/* Order Summary */}
        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '15px', borderRadius: '12px', marginBottom: '20px' }}>
          {cart.map(item => (
            <div key={item.product.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.85rem' }}>
              <span>{item.product.name} x{item.qty}</span>
              <span>{(item.product.price * item.qty).toLocaleString()} ฿</span>
            </div>
          ))}
          <div className="cart-summary-row" style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--glass-border)' }}>
            <span>ยอดสินค้า:</span>
            <span>{cartTotal.toLocaleString()} บาท</span>
          </div>
          <div className="cart-summary-row">
            <span>ค่าจัดส่ง:</span>
            <span>{shipping.toLocaleString()} บาท</span>
          </div>
          <div className="cart-total-row">
            <span>ยอดรวมทั้งหมด:</span>
            <span style={{ color: 'var(--dappled-gold)', fontSize: '1.3rem' }}>{grandTotal.toLocaleString()} บาท</span>
          </div>
        </div>

        {/* Warning */}
        <div style={{ background: 'rgba(245,158,11,0.1)', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'center', border: '1px solid rgba(245,158,11,0.2)' }}>
          <i className="fa-solid fa-triangle-exclamation" style={{ color: '#f59e0b' }}></i>
          <span>กรุณาชำระยอดเงินด้วย PromptPay ให้เรียบร้อยก่อนกดยืนยัน</span>
        </div>

        <button className="btn-primary" style={{ width: '100%' }} onClick={handleConfirmPayment}>
          <i className="fa-solid fa-check"></i> ยืนยันการชำระเงินที่ Facebook
        </button>
      </div>
    </div>
  );
}
