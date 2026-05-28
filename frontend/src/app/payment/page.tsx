'use client';

import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import html2canvas from 'html2canvas';
import NextImage from 'next/image';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { createOrder, generatePromptPayQR, uploadPaymentSlip, fetchDeliveryInfo } from '@/lib/api';
import {
  getCheckoutErrorDetails,
  getCustomerApiErrorMessage,
  getSlipFileValidationError,
} from '@/lib/customer-messages';
import type { DeliveryInfo } from '@/types';

const generateIdempotencyKey = (): string => {
  const browserCrypto = globalThis.crypto;
  if (typeof browserCrypto?.randomUUID === 'function') {
    return browserCrypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof browserCrypto?.getRandomValues === 'function') {
    browserCrypto.getRandomValues(bytes);
  } else {
    const fallback = `${Date.now()}${Math.random()}`;
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = fallback.charCodeAt(index % fallback.length) & 0xff;
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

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
  const [deliveryData, setDeliveryData] = useState<DeliveryInfo | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [transferConfirmed, setTransferConfirmed] = useState(false);
  const [slipImage, setSlipImage] = useState<string | null>(null);
  const [slipFileName, setSlipFileName] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutCanRetry, setCheckoutCanRetry] = useState(false);
  const [stockErrorProduct, setStockErrorProduct] = useState<string | null>(null);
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
    setIdempotencyKey(generateIdempotencyKey());
  }, []);

  useEffect(() => {
    if (!loading && !user?.id) {
      showToast('กรุณาเข้าสู่ระบบก่อนชำระเงิน', 'warning');
      router.push('/auth/login?next=/payment');
      return;
    }

    if (user?.id && !loading) {
      const checkDelivery = async () => {
        try {
          const info = await fetchDeliveryInfo();
          if (!info || !info.address) {
            showToast('กรุณากรอกข้อมูลจัดส่งให้ครบถ้วนก่อนสั่งซื้อ', 'warning');
            router.push('/profile?setupDelivery=true&next=/payment');
          } else {
            setDeliveryData(info);
            setCheckingDelivery(false);
          }
        } catch (error) {
          console.error('Error fetching delivery info:', error);
          setCheckingDelivery(false);
        }
      };
      checkDelivery();
    }
  }, [user?.id, loading, router, showToast]);

  if (loading || !user || cartLoading || checkingDelivery) {
    return <div className="min-h-[60vh] flex items-center justify-center"><div className="spinner"></div></div>;
  }

  if (cart.length === 0 && !orderId) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-5">
        <div className="glass px-[30px] py-10 text-center max-w-[400px]">
          <i className="fa-solid fa-basket-shopping text-[3rem] text-light-moss opacity-30 mb-5 block"></i>
          <h2 className="mb-[15px]">ไม่มีสินค้าในตะกร้า</h2>
          <p className="opacity-60 mb-[25px]">กรุณาเลือกสินค้าก่อนทำการชำระเงิน</p>
          <button className="btn-primary" onClick={() => router.push('/')}>
            <i className="fa-solid fa-arrow-left"></i> กลับไปเลือกสินค้า
          </button>
        </div>
      </div>
    );
  }

  const handleCreateOrderAndQr = async () => {
    if (isLoadingQr) return;

    if (!user) {
      showToast('กรุณาเข้าสู่ระบบก่อนทำการสั่งซื้อ', 'warning');
      router.push('/auth/login?next=/payment');
      return;
    }

    try {
      setIsLoadingQr(true);
      setCheckoutError(null);
      setCheckoutCanRetry(false);
      setStockErrorProduct(null);
      const items = cart.map(item => ({
        product_id: item.product.id,
        quantity: item.qty,
      }));

      const checkoutKey = idempotencyKey || generateIdempotencyKey();
      if (!idempotencyKey) {
        setIdempotencyKey(checkoutKey);
      }

      const order = await createOrder(items, undefined, {
        expectedTotal: grandTotal,
        idempotencyKey: checkoutKey,
      });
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
      setSlipImage(null);
      setSlipFileName('');
      
      // Save snapshot so the UI doesn't drop to 0 when the cart clears
      setSnapshotItems(cart.map(i => ({ id: i.product.id.toString(), name: i.product.name, qty: i.qty, price: i.product.price })));
      setSnapshotTotals({ cartTotal, shipping, grandTotal });
      
      clearCart();
      showToast(`สร้างคำสั่งซื้อสำเร็จ: ${order.order_id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่';
      const details = getCheckoutErrorDetails(
        message,
        cart.map(item => item.product.name),
      );
      setCheckoutError(details.message);
      setCheckoutCanRetry(details.canRetry);
      setStockErrorProduct(details.stockProductName);
      showToast(details.message, 'error');
    } finally {
      setIsLoadingQr(false);
    }
  };

  const handleSlipChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = getSlipFileValidationError(file);
    if (validationError) {
      event.target.value = '';
      showToast(validationError, 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSlipImage(reader.result);
        setSlipFileName(file.name);
      }
    };
    reader.onerror = () => {
      showToast('อ่านไฟล์สลิปไม่สำเร็จ กรุณาลองใหม่', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmTransfer = async () => {
    if (!orderId) {
      showToast('กรุณาสร้างคำสั่งซื้อก่อน', 'warning');
      return;
    }

    if (!slipImage) {
      showToast('กรุณาอัปโหลดรูปสลิปก่อนแจ้งโอนเงิน', 'warning');
      return;
    }

    try {
      setIsConfirming(true);
      const success = await uploadPaymentSlip(orderId, slipImage);
      if (success) {
        setTransferConfirmed(true);
        showToast('ส่งสลิปสำเร็จ! รอร้านค้าตรวจสอบการชำระเงิน', 'success');
      } else {
        showToast('ส่งสลิปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 'error');
      }
    } catch (error) {
      console.error('Error confirming transfer:', error);
      const message = error instanceof Error ? error.message : '';
      showToast(
        getCustomerApiErrorMessage(message, 'ส่งสลิปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'),
        'error',
      );
    } finally {
      setIsConfirming(false);
    }
  };

  const displayItems = snapshotItems.length > 0 ? snapshotItems : cart.map(i => ({ id: i.product.id.toString(), name: i.product.name, qty: i.qty, price: i.product.price }));
  const displayTotals = snapshotTotals || { cartTotal, shipping, grandTotal };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-5">
      <div className="glass max-w-[450px] w-full p-[35px]">
        <h2 className="text-center mb-[25px] font-bold">
          <i className="fa-solid fa-qrcode text-light-moss mr-[10px]"></i>
          ชำระเงินด้วย PromptPay
        </h2>

        <div className="bg-black/20 p-[15px] rounded-xl mb-5">
          {displayItems.map(item => (
            <div
              key={item.id}
              className={`flex justify-between mb-2 rounded-lg px-2 py-1 text-[0.85rem] ${
                stockErrorProduct === item.name
                  ? 'border border-red-400/60 bg-red-500/15 text-red-100'
                  : ''
              }`}
            >
              <span>{item.name} x{item.qty}</span>
              <span>{(item.price * item.qty).toLocaleString()} ฿</span>
            </div>
          ))}
          <div className="cart-summary-row mt-[10px] pt-[10px] border-t border-[var(--glass-border)]">
            <span>ยอดสินค้า:</span>
            <span>{displayTotals.cartTotal.toLocaleString()} บาท</span>
          </div>
          <div className="cart-summary-row">
            <span>ค่าจัดส่ง:</span>
            <span>{displayTotals.shipping.toLocaleString()} บาท</span>
          </div>
          <div className="cart-total-row">
            <span>ยอดรวมทั้งหมด:</span>
            <span className="text-dappled-gold text-[1.3rem]">{displayTotals.grandTotal.toLocaleString()} บาท</span>
          </div>
        </div>

        {deliveryData && !orderId && (
          <div className="bg-red-500/10 border border-red-500/30 p-[15px] rounded-xl mb-5">
            <h4 className="text-red-500 mb-[10px] text-[0.9rem] flex items-center gap-2">
              <i className="fa-solid fa-triangle-exclamation"></i> โปรดเช็คที่อยู่จัดส่งให้ละเอียดก่อนชำระเงิน
            </h4>
            <div className="text-[0.85rem] opacity-90 leading-[1.6]">
              {deliveryData.label ? <><strong>ป้ายกำกับ:</strong> {deliveryData.label}<br /></> : null}
              <strong>ผู้รับ:</strong> {deliveryData.full_name}<br />
              <strong>เบอร์ติดต่อ:</strong> {deliveryData.phone}<br />
              <strong>ที่อยู่:</strong> <span className="opacity-80">{deliveryData.address}</span>
              {deliveryData.note && <><br /><strong>หมายเหตุ:</strong> <span className="opacity-80">{deliveryData.note}</span></>}
            </div>
            <div className="mt-3 text-right">
              <button 
                onClick={() => router.push('/profile?setupDelivery=true&next=/payment')} 
                className="bg-transparent border-none text-dappled-gold cursor-pointer p-0 text-[0.8rem] underline">
                <i className="fa-solid fa-pen"></i> แก้ไขที่อยู่จัดส่ง
              </button>
            </div>
          </div>
        )}

        {checkoutError && !qrPayload && (
          <div className="mb-5 rounded-xl border border-red-400/40 bg-red-500/15 p-4 text-[0.9rem] text-red-50">
            <div className="mb-3 flex items-start gap-2">
              <i className="fa-solid fa-circle-exclamation mt-1 text-red-300"></i>
              <span>{checkoutError}</span>
            </div>
            {checkoutCanRetry ? (
              <button
                type="button"
                onClick={handleCreateOrderAndQr}
                disabled={isLoadingQr}
                className="rounded-lg border border-red-200/40 px-3 py-2 text-[0.85rem] font-semibold text-white transition hover:bg-red-400/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoadingQr ? (
                  <><i className="fa-solid fa-circle-notch fa-spin mr-2"></i>กำลังลองใหม่...</>
                ) : (
                  <><i className="fa-solid fa-rotate-right mr-2"></i>ลองใหม่</>
                )}
              </button>
            ) : stockErrorProduct ? (
              <button
                type="button"
                onClick={() => router.push('/')}
                className="rounded-lg border border-red-200/40 px-3 py-2 text-[0.85rem] font-semibold text-white transition hover:bg-red-400/20"
              >
                <i className="fa-solid fa-arrow-left mr-2"></i>กลับไปเลือกสินค้า
              </button>
            ) : null}
          </div>
        )}

        <div className="text-center mb-5 min-h-[280px] flex justify-center items-center">
          {isLoadingQr ? (
            <div className="w-[280px] h-[280px] flex flex-col items-center justify-center rounded-2xl border-2 border-[var(--glass-border)] bg-white/5 gap-3">
              <i className="fa-solid fa-circle-notch fa-spin text-[2rem] text-light-moss"></i>
              <span className="text-[0.8rem] opacity-50">กำลังสร้างคำสั่งซื้อและ QR Code...</span>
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
                className="flex items-center justify-center gap-2 mt-3 mx-auto px-5 py-2 bg-white/10 border border-white/20 rounded-lg text-white cursor-pointer text-[0.85rem] transition-all duration-200 hover:bg-white/20"
              >
                <i className="fa-solid fa-download"></i> บันทึกรูป QR
              </button>
            </div>
          ) : (
            <div className="w-[280px] h-[280px] flex flex-col items-center justify-center rounded-2xl border-2 border-[var(--glass-border)] bg-amber-500/10 text-amber-500">
              <i className="fa-solid fa-receipt text-[2rem] mb-[10px]"></i>
              <p className="px-5 text-center">กดปุ่มด้านล่างเพื่อสร้าง QR Code<br/>(จำลองรูปแบบสลิป)</p>
            </div>
          )}
        </div>

        <div className="bg-amber-500/10 p-3 rounded-lg mb-5 text-[0.85rem] flex gap-[10px] items-center border border-amber-500/20">
          <i className="fa-solid fa-triangle-exclamation text-amber-500"></i>
          <span>สแกน QR ด้วยแอปธนาคาร เมื่อโอนเสร็จแล้วอัปโหลดสลิป ร้านจะตรวจสอบยอดโอนและยืนยันให้ครับ</span>
        </div>

        {qrPayload && !transferConfirmed && (
          <div className="bg-black/20 border border-[var(--glass-border)] rounded-xl p-4 mb-5">
            <label className="block text-[0.85rem] font-semibold mb-2">
              <i className="fa-solid fa-file-arrow-up text-light-moss mr-2"></i>
              อัปโหลดสลิปโอนเงิน
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleSlipChange}
              className="block w-full text-[0.85rem] file:mr-3 file:rounded-lg file:border-0 file:bg-light-moss file:px-3 file:py-2 file:font-semibold file:text-[#10200f] file:cursor-pointer"
            />
            {slipFileName && (
              <p className="mt-2 text-[0.8rem] text-green-400">
                <i className="fa-solid fa-check mr-1"></i>
                {slipFileName}
              </p>
            )}
            {slipImage && (
              <div className="relative mt-3 h-[180px] w-full overflow-hidden rounded-lg bg-black/30">
                <NextImage
                  src={slipImage}
                  alt="Payment slip preview"
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
            )}
          </div>
        )}

        {transferConfirmed ? (
          <div className="text-center">
            <div className="bg-green-500/15 border border-green-500/30 p-5 rounded-xl mb-[15px]">
              <i className="fa-solid fa-circle-check text-[2rem] text-green-500 mb-[10px] block"></i>
              <p className="font-semibold mb-[5px]">ยืนยันการชำระเงินสำเร็จ!</p>
              <p className="text-[0.85rem] opacity-70">ร้านค้าจะตรวจสอบสลิปและยืนยันการชำระเงินให้เร็วที่สุดครับ</p>
            </div>
            <button className="btn-primary w-full" onClick={() => router.push('/profile?open=tracking')}>
              <i className="fa-solid fa-truck-fast"></i> ไปหน้าติดตามสินค้า
            </button>
          </div>
        ) : !qrPayload ? (
          <button className="btn-primary w-full" onClick={handleCreateOrderAndQr} disabled={isLoadingQr || !idempotencyKey}>
            {isLoadingQr ? (
              <><i className="fa-solid fa-circle-notch fa-spin"></i> กำลังสร้างคำสั่งซื้อ...</>
            ) : (
              <><i className="fa-solid fa-receipt"></i> สร้างคำสั่งซื้อและ QR PromptPay</>
            )}
          </button>
        ) : (
          <button 
            className={`btn-primary w-full ${isConfirming ? 'bg-gray-500' : ''}`}
            onClick={handleConfirmTransfer}
            disabled={isConfirming}
          >
            {isConfirming ? (
              <><i className="fa-solid fa-circle-notch fa-spin"></i> กำลังส่งสลิป...</>
            ) : (
              <><i className="fa-solid fa-check"></i> ส่งสลิปให้ร้านตรวจสอบ</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
