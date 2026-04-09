'use client';

import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import html2canvas from 'html2canvas';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { createOrder, generatePromptPayQR, confirmTransfer, fetchDeliveryInfo } from '@/lib/api';

export default function PaymentPage() {
  const { cart, grandTotal, cartTotal, shipping, clearCart, cartLoading } = useCart();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [checkingDelivery, setCheckingDelivery] = useState(true);
  const [deliveryData, setDeliveryData] = useState<Record<string, string> | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const slipRef = useRef<HTMLDivElement>(null);

  const handleSaveSlip = async () => {
    if (!slipRef.current) return;
    try {
      const canvas = await html2canvas(slipRef.current, {
        backgroundColor: '#ffffff',
        scale: 3,
        useCORS: true,
      });
      const link = document.createElement('a');
      link.download = `QR-PromptPay-${orderId || 'slip'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('บันทึกรูป QR สำเร็จ!', 'success');
    } catch (err) {
      console.error('Error saving slip:', err);
      showToast('ไม่สามารถบันทึกรูปได้ กรุณาลองใหม่', 'error');
    }
  };

  // Snapshots for displaying after the cart is cleared
  const [snapshotItems, setSnapshotItems] = useState<{ id: string, name: string, qty: number, price: number }[]>([]);
  const [snapshotTotals, setSnapshotTotals] = useState<{ cartTotal: number, shipping: number, grandTotal: number } | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      showToast('กรุณาเข้าสู่ระบบก่อนชำระเงิน', 'warning');
      router.push('/auth/login?next=/payment');
      return;
    }

    if (user && !loading) {
      const checkDelivery = async () => {
        try {
          const info = await fetchDeliveryInfo();
          if (!info || !info.address) {
            showToast('กรุณากรอกข้อมูลจัดส่งให้ครบถ้วนก่อนสั่งซื้อ', 'warning');
            router.push('/profile?setupDelivery=true&next=/payment');
          } else {
            setDeliveryData(info as unknown as Record<string, string>);
            setCheckingDelivery(false);
          }
        } catch (error) {
          console.error('Error fetching delivery info:', error);
          setCheckingDelivery(false);
        }
      };
      checkDelivery();
    }
  }, [user, loading, router, showToast]);

  if (loading || !user || cartLoading || checkingDelivery) {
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
      router.push('/auth/login?next=/payment');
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
      if (!payment?.qr_payload) {
        showToast('ไม่สามารถสร้าง QR Code ได้', 'error');
        return;
      }

      setOrderId(order.order_id);
      setQrPayload(payment.qr_payload);
      setPaymentAmount(payment.amount);
      
      // Save snapshot so the UI doesn't drop to 0 when the cart clears
      setSnapshotItems(cart.map(i => ({ id: i.product.id.toString(), name: i.product.name, qty: i.qty, price: i.product.price })));
      setSnapshotTotals({ cartTotal, shipping, grandTotal });
      
      clearCart();
      showToast(`สร้างคำสั่งซื้อสำเร็จ: ${order.order_id}`);
    } catch (error) {
      console.error('Error creating order payment:', error);
      showToast('เกิดข้อผิดพลาด กรุณาลองใหม่', 'error');
    } finally {
      setIsLoadingQr(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!orderId) {
      showToast('กรุณาสร้างคำสั่งซื้อก่อน', 'warning');
      return;
    }

    try {
      setIsConfirming(true);
      const success = await confirmTransfer(orderId);
      if (success) {
        setTransferConfirmed(true);
        showToast('แจ้งโอนเงินสำเร็จ! รอร้านค้ายืนยันการชำระเงิน', 'success');
      } else {
        showToast('ไม่สามารถแจ้งโอนเงินได้ กรุณาลองใหม่', 'error');
      }
    } catch (error) {
      console.error('Error confirming transfer:', error);
      showToast('เกิดข้อผิดพลาด กรุณาลองใหม่', 'error');
    } finally {
      setIsConfirming(false);
    }
  };

  const displayItems = snapshotItems.length > 0 ? snapshotItems : cart.map(i => ({ id: i.product.id.toString(), name: i.product.name, qty: i.qty, price: i.product.price }));
  const displayTotals = snapshotTotals || { cartTotal, shipping, grandTotal };

  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div className="glass" style={{ maxWidth: '450px', width: '100%', padding: '35px' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '25px', fontWeight: 700 }}>
          <i className="fa-solid fa-qrcode" style={{ color: 'var(--light-moss)', marginRight: '10px' }}></i>
          ชำระเงินด้วย PromptPay
        </h2>

        <div style={{ background: 'rgba(0,0,0,0.2)', padding: '15px', borderRadius: '12px', marginBottom: '20px' }}>
          {displayItems.map(item => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.85rem' }}>
              <span>{item.name} x{item.qty}</span>
              <span>{(item.price * item.qty).toLocaleString()} ฿</span>
            </div>
          ))}
          <div className="cart-summary-row" style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--glass-border)' }}>
            <span>ยอดสินค้า:</span>
            <span>{displayTotals.cartTotal.toLocaleString()} บาท</span>
          </div>
          <div className="cart-summary-row">
            <span>ค่าจัดส่ง:</span>
            <span>{displayTotals.shipping.toLocaleString()} บาท</span>
          </div>
          <div className="cart-total-row">
            <span>ยอดรวมทั้งหมด:</span>
            <span style={{ color: 'var(--dappled-gold)', fontSize: '1.3rem' }}>{displayTotals.grandTotal.toLocaleString()} บาท</span>
          </div>
        </div>

        {deliveryData && !orderId && (
          <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', padding: '15px', borderRadius: '12px', marginBottom: '20px' }}>
            <h4 style={{ color: '#ef4444', marginBottom: '10px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <i className="fa-solid fa-triangle-exclamation"></i> โปรดเช็คที่อยู่จัดส่งให้ละเอียดก่อนชำระเงิน
            </h4>
            <div style={{ fontSize: '0.85rem', opacity: 0.9, lineHeight: 1.6 }}>
              <strong>ผู้รับ:</strong> {deliveryData.full_name}<br />
              <strong>เบอร์ติดต่อ:</strong> {deliveryData.phone}<br />
              <strong>ที่อยู่:</strong> <span style={{ opacity: 0.8 }}>{deliveryData.address}</span>
              {deliveryData.note && <><br /><strong>หมายเหตุ:</strong> <span style={{ opacity: 0.8 }}>{deliveryData.note}</span></>}
            </div>
            <div style={{ marginTop: '12px', textAlign: 'right' }}>
              <button 
                onClick={() => router.push('/profile?setupDelivery=true&next=/payment')} 
                style={{ background: 'none', border: 'none', color: 'var(--dappled-gold)', cursor: 'pointer', padding: 0, fontSize: '0.8rem', textDecoration: 'underline' }}>
                <i className="fa-solid fa-pen"></i> แก้ไขที่อยู่จัดส่ง
              </button>
            </div>
          </div>
        )}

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
          ) : qrPayload ? (
            <div>
              <div ref={slipRef} style={{ 
                background: 'white', 
                borderRadius: '8px', 
                overflow: 'hidden', 
                boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                width: '100%',
                maxWidth: '300px',
                fontFamily: 'sans-serif',
                margin: '0 auto'
              }}>
                {/* Header */}
                <div style={{ background: '#113566', padding: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
                     <span style={{ color: 'white', fontSize: '1rem', fontWeight: 800, letterSpacing: '1px' }}>THAI QR</span>
                     <span style={{ color: 'white', fontSize: '0.5rem', fontWeight: 400, letterSpacing: '2px', opacity: 0.9, marginTop: '2px' }}>PAYMENT</span>
                  </div>
                </div>
                
                {/* QR Code section */}
                <div style={{ padding: '24px 24px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'white' }}>
                  <QRCodeSVG value={qrPayload} size={220} level="M" />
                  <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                     <span style={{ color: '#113566', fontSize: '1.2rem', fontWeight: 800, fontStyle: 'italic', position: 'relative' }}>
                       Prompt<span style={{ color: '#F18021' }}>Pay</span>
                     </span>
                  </div>
                </div>

                {/* Account and Amount details */}
                <div style={{ padding: '12px 16px', textAlign: 'center', color: '#1e293b', borderTop: '2px dashed #cbd5e1', background: '#f8fafc' }}>
                   <p style={{ margin: '0 0 6px 0', fontSize: '0.9rem', fontWeight: 600 }}>นายศิวกร บุญดี</p>
                   <p style={{ margin: '0 0 4px 0', fontSize: '0.8rem', color: '#64748b' }}>เลขอ้างอิง: {orderId}</p>
                   <p style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#113566' }}>{paymentAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</p>
                </div>
              </div>

              {/* Save button */}
              <button
                onClick={handleSaveSlip}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                  margin: '12px auto 0', padding: '8px 20px',
                  background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '8px', color: 'white', cursor: 'pointer',
                  fontSize: '0.85rem', transition: 'all 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.2)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
              >
                <i className="fa-solid fa-download"></i> บันทึกรูป QR
              </button>
            </div>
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
              <p style={{ padding: '0 20px', textAlign: 'center' }}>กดปุ่มด้านล่างเพื่อสร้าง QR Code<br/>(จำลองรูปแบบสลิป)</p>
            </div>
          )}
        </div>

        <div style={{ background: 'rgba(245,158,11,0.1)', padding: '12px', borderRadius: '8px', marginBottom: '20px', fontSize: '0.85rem', display: 'flex', gap: '10px', alignItems: 'center', border: '1px solid rgba(245,158,11,0.2)' }}>
          <i className="fa-solid fa-triangle-exclamation" style={{ color: '#f59e0b' }}></i>
          <span>สแกน QR ด้วยแอปธนาคาร เมื่อโอนเสร็จแล้วกดปุ่ม &quot;ยืนยันการชำระเงิน&quot; ร้านจะตรวจสอบยอดโอนและยืนยันให้ครับ</span>
        </div>

        {transferConfirmed ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', padding: '20px', borderRadius: '12px', marginBottom: '15px' }}>
              <i className="fa-solid fa-circle-check" style={{ fontSize: '2rem', color: '#22c55e', marginBottom: '10px', display: 'block' }}></i>
              <p style={{ fontWeight: 600, marginBottom: '5px' }}>ยืนยันการชำระเงินสำเร็จ!</p>
              <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>ร้านค้าจะตรวจสอบและยืนยันการชำระเงินให้เร็วที่สุดครับ</p>
            </div>
            <button className="btn-primary" style={{ width: '100%' }} onClick={() => router.push('/profile?open=tracking')}>
              <i className="fa-solid fa-truck-fast"></i> ไปหน้าติดตามสินค้า
            </button>
          </div>
        ) : !qrPayload ? (
          <button className="btn-primary" style={{ width: '100%' }} onClick={handleCreateOrderAndQr} disabled={isLoadingQr}>
            <i className="fa-solid fa-receipt"></i> สร้างคำสั่งซื้อและ QR PromptPay
          </button>
        ) : (
          <button 
            className="btn-primary" 
            style={{ width: '100%', background: isConfirming ? 'gray' : undefined }} 
            onClick={handleConfirmTransfer}
            disabled={isConfirming}
          >
            {isConfirming ? (
              <><i className="fa-solid fa-circle-notch fa-spin"></i> กำลังแจ้ง...</>
            ) : (
              <><i className="fa-solid fa-check"></i> ยืนยันการชำระเงิน</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
