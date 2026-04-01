'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { createOrder, generatePromptPayQR } from '@/lib/api';

export default function PaymentPage() {
  const { cart, grandTotal, cartTotal, shipping, clearCart, cartLoading } = useCart();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [chargeId, setChargeId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      showToast('กรุณาเข้าสู่ระบบก่อนชำระเงิน', 'warning');
      router.push('/auth/login');
    }
  }, [user, loading, router, showToast]);

  if (loading || !user || cartLoading) {
    return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner"></div></div>;
  }

  if (cart.length === 0 && !orderId) {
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

  const handleCreateOrderAndQr = async () => {
    if (!user) {
      showToast('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อ', 'warning');
      router.push('/auth/login');
      return;
    }

    try {
      setIsLoadingQr(true);
      const items = cart.map(item => ({
        product_id: item.product.id,
        quantity: item.qty,
      }));

      const order = await createOrder(items);
      if (!order) {
        showToast('ไม่สามารถสร้างคำสั่งซื้อได้', 'error');
        return;
      }

      const payment = await generatePromptPayQR(order.order_id);
      if (!payment?.qr_image_url) {
        showToast('ไม่สามารถสร้าง QR Code ได้', 'error');
        return;
      }

      setOrderId(order.order_id);
      setQrImageUrl(payment.qr_image_url);
      setChargeId(payment.charge_id);
      clearCart();
      showToast(`สร้างคำสั่งซื้อและ QR สำเร็จ: ${order.order_id}`);
    } catch (error) {
      console.error('Error creating order payment:', error);
      showToast('เกิดข้อผิดพลาด กรุณาลองใหม่', 'error');
    } finally {
      setIsLoadingQr(false);
    }
  };

  const handleOpenFacebook = () => {
    if (!orderId) {
      showToast('กรุณาสร้างคำสั่งซื้อก่อน', 'warning');
      return;
    }

    window.open('https://www.facebook.com/siwakorn.bunde.2024', '_blank');
    showToast(`ส่งเลขคำสั่งซื้อ ${orderId} ให้ร้านเพื่อตรวจสอบการชำระเงินได้เลย`);
  };

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="glass" style={{ maxWidth: '450px', width: '100%', padding: '35px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '25px', fontWeight: 700 }}>
          <i className="fa-solid fa-qrcode" style={{ color: 'var(--light-moss)', marginRight: '10px' }}></i>
          ชำระเงินด้วย PromptPay
        </h2>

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

        <div style={{ textAlign: 'center', marginBottom: '20px', minHeight: '280px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          {isLoadingQr ? (
            <div style={{
              width: '280px',
              height: '280px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '16px',
              border: '2px solid var(--glass-border)',
              background: 'rgba(255,255,255,0.05)',
              gap: '12px',
            }}>
              <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '2rem', color: 'var(--light-moss)' }}></i>
              <span style={{ fontSize: '0.8rem', opacity: 0.5 }}>กำลังสร้างคำสั่งซื้อและ QR Code...</span>
            </div>
          ) : qrImageUrl ? (
            <img
              src={qrImageUrl}
              alt="PromptPay QR"
              style={{ maxWidth: '280px', width: '100%', borderRadius: '16px', border: '2px solid var(--glass-border)' }}
            />
          ) : (
            <div style={{
              width: '280px',
              height: '280px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '16px',
              border: '2px solid var(--glass-border)',
              background: 'rgba(245,158,11,0.1)',
              color: '#f59e0b',
            }}>
              <i className="fa-solid fa-receipt" style={{ fontSize: '2rem', marginBottom: '10px' }}></i>
              <p>กดปุ่มด้านล่างเพื่อสร้าง QR Code ที่ผูกกับออเดอร์จริง</p>
            </div>
          )}
        </div>

        {orderId && (
          <p style={{ textAlign: 'center', marginBottom: '12px', fontSize: '0.9rem' }}>
            เลขคำสั่งซื้อ: <strong>{orderId}</strong>
          </p>
        )}

        {chargeId && (
          <p style={{ textAlign: 'center', marginBottom: '12px', fontSize: '0.8rem', opacity: 0.7 }}>
            Charge ID: {chargeId}
          </p>
        )}

        <p style={{ textAlign: 'center', fontWeight: 600, marginBottom: '15px' }}>
          ชื่อบัญชี: นายศิวกร บุนดี (PromptPay)
        </p>

        <div style={{ background: 'rgba(245,158,11,0.1)', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'center', border: '1px solid rgba(245,158,11,0.2)' }}>
          <i className="fa-solid fa-triangle-exclamation" style={{ color: '#f59e0b' }}></i>
          <span>ระบบจะสร้าง QR จากยอดของออเดอร์จริงเท่านั้น และร้านจะยืนยันการชำระเงินจากเลขคำสั่งซื้อกับรายการโอน</span>
        </div>

        {!qrImageUrl ? (
          <button className="btn-primary" style={{ width: '100%' }} onClick={handleCreateOrderAndQr} disabled={isLoadingQr}>
            <i className="fa-solid fa-receipt"></i> สร้างคำสั่งซื้อและ QR PromptPay
          </button>
        ) : (
          <button className="btn-primary" style={{ width: '100%' }} onClick={handleOpenFacebook}>
            <i className="fa-solid fa-check"></i> แจ้งร้านหลังโอนผ่าน Facebook
          </button>
        )}
      </div>
    </div>
  );
}
