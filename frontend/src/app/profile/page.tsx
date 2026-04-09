'use client';

import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { fetchDeliveryInfo, upsertDeliveryInfo, fetchOrders, fetchOrder, fetchProducts, adminCreateProduct, adminUpdateProduct, adminDeleteProduct, admin2FASetup, admin2FAVerify, adminGetOrder, adminDeleteOrder, adminFetchOrders, adminUpdateOrder } from '@/lib/api';
import type { DeliveryInfo, Order, Product, AdminOrderDetails } from '@/types';
import { STATUS_LABELS, STATUS_COLORS, CATEGORY_LABELS, type OrderStatus } from '@/types';

// ========== Animated Styles ==========
const fadeIn = `
@keyframes fadeIn { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: translateY(0); } }
@keyframes slideUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
@keyframes scaleIn { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }
@keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
@keyframes pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(139,195,74,0.4); } 50% { box-shadow: 0 0 20px 5px rgba(139,195,74,0.15); } }
@keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
.profile-avatar-wrap { animation: scaleIn 0.5s ease-out; }
.profile-avatar-wrap:hover { animation: pulse 2s infinite; }
.profile-header { animation: fadeIn 0.4s ease-out; }
.profile-action-btn { animation: slideUp 0.5s ease-out backwards; transition: all 0.3s ease !important; }
.profile-action-btn:hover { transform: translateY(-4px) !important; box-shadow: 0 8px 25px rgba(0,0,0,0.3) !important; }
.profile-action-btn:nth-child(1) { animation-delay: 0.1s; }
.profile-action-btn:nth-child(2) { animation-delay: 0.2s; }
.profile-action-btn:nth-child(3) { animation-delay: 0.3s; }
.profile-action-btn:nth-child(4) { animation-delay: 0.4s; }
.action-icon { animation: float 3s ease-in-out infinite; }
.modal-overlay { animation: fadeIn 0.2s ease-out; }
.modal-content { animation: scaleIn 0.3s ease-out; }
.admin-badge { background: linear-gradient(135deg, #d4a017, #f5c518, #d4a017); background-size: 200% auto; animation: shimmer 3s linear infinite; }
`;

// ========== Modal Component ==========
function Modal({ open, onClose, title, icon, children }: { open: boolean; onClose: () => void; title: string; icon: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
      onClick={onClose}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.30)', backdropFilter: 'blur(12px)' }} />
      <div className="modal-content" style={{ position: 'relative', background: 'linear-gradient(145deg, rgba(20,50,25,0.97), rgba(10,30,15,0.98))',
        border: '1px solid rgba(139,195,74,0.2)', borderRadius: '20px', maxWidth: '700px', width: '100%',
        maxHeight: '85vh', overflowY: 'auto', padding: '30px', boxShadow: '0 25px 60px rgba(0,0,0,0.15)' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '15px' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            <i className={icon} style={{ color: 'var(--dappled-gold)', marginRight: '10px' }}></i>
            {title}
          </h3>
          <button onClick={onClose} style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.1)', color: 'var(--white)', cursor: 'pointer', fontSize: '1rem',
            display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile, signOut, refreshProfile, updateAvatar, updateUsername, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const productImageRef = useRef<HTMLInputElement>(null);

  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [editingName, setEditingName] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [avatarBroken, setAvatarBroken] = useState(false);

  const [showProductModal, setShowProductModal] = useState(false);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [isEditingDelivery, setIsEditingDelivery] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [show2FAModal, setShow2FAModal] = useState(false);
  
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [expandedOrderDetails, setExpandedOrderDetails] = useState<Order | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState(false);

  const [nextRoute, setNextRoute] = useState<string | null>(null);
  
  const [qrBase64, setQrBase64] = useState<string>('');
  const [totpSecret, setTotpSecret] = useState<string>('');
  const [verifyCode, setVerifyCode] = useState<string>('');

  const [formData, setFormData] = useState({ full_name: '', phone: '', address: '', note: '' });
  const [products, setProducts] = useState<Product[]>([]);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editProductTarget, setEditProductTarget] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({ name: '', category: 'adult', price: 0, image: '', stock: 0, description: '', additional_info: '' });

  const [orderSearch, setOrderSearch] = useState('');
  const [trackingSearch, setTrackingSearch] = useState('');
  const [trackingUpdates, setTrackingUpdates] = useState<Record<string, { tracking_number: string; carrier: string }>>({});

  const isAdmin = profile?.role === 'admin';

  useEffect(() => { if (!loading && !user) router.push('/auth/login'); }, [user?.id, loading, router]);
  useEffect(() => { if (user?.id) loadData(); }, [user?.id, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (isAdmin) loadProducts(); }, [isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      if (p.get('setupDelivery') === 'true') {
        setShowDeliveryModal(true);
        setIsEditingDelivery(true);
        if (p.get('next')) {
          setNextRoute(p.get('next'));
        }
        // Clean up URL without triggering a full page reload so user isn't stuck if they refresh
        window.history.replaceState({}, '', '/profile');
      } else if (p.get('open') === 'tracking') {
        setShowTrackingModal(true);
        window.history.replaceState({}, '', '/profile');
      }
    }
  }, []);

  const loadData = async () => {
    const [info, userOrders] = await Promise.all([fetchDeliveryInfo(), isAdmin ? adminFetchOrders() : fetchOrders()]);
    setDeliveryInfo(info);
    if (info) setFormData({ full_name: info.full_name, phone: info.phone, address: info.address, note: info.note || '' });
    setOrders(userOrders);
  };
  const loadProducts = async () => { setProducts(await fetchProducts()); };

  // Avatar
  const handleAvatarClick = () => fileInputRef.current?.click();
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('กรุณาเลือกไฟล์รูปภาพ', 'error'); return; }
    if (file.size > 2 * 1024 * 1024) { showToast('ไม่เกิน 2MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 200;
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        const m = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
        const ok = await updateAvatar(canvas.toDataURL('image/jpeg', 0.8));
        showToast(ok ? 'เปลี่ยนรูปโปรไฟล์เรียบร้อย!' : 'ไม่สามารถอัพโหลดได้', ok ? 'success' : 'error');
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Delivery
  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await upsertDeliveryInfo(formData);
    if (result) { 
      setDeliveryInfo(result); 
      showToast('บันทึกข้อมูลจัดส่งเรียบร้อย'); 
      if (nextRoute) {
        setShowDeliveryModal(false);
        showToast('พากลับไปยังหน้ารายการสั่งซื้อ...', 'success');
        router.push(nextRoute);
      } else {
        setIsEditingDelivery(false);
      }
    }
    else showToast('ไม่สามารถบันทึกได้', 'error');
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('คัดลอกเลขพัสดุแล้ว!', 'success');
    } catch {
      showToast('ไม่สามารถคัดลอกได้', 'error');
    }
  };

  // Admin CRUD
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await adminCreateProduct(productForm)) { showToast('เพิ่มสินค้าสำเร็จ!'); setShowAddProduct(false); setProductForm({ name: '', category: 'adult', price: 0, image: '', stock: 0, description: '', additional_info: '' }); loadProducts(); }
    else showToast('ไม่สามารถเพิ่มได้', 'error');
  };
  const handleEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProductTarget) return;
    if (await adminUpdateProduct(editProductTarget.id, productForm)) { showToast('แก้ไขสำเร็จ!'); setEditProductTarget(null); loadProducts(); }
    else showToast('ไม่สามารถแก้ไขได้', 'error');
  };
  const handleDeleteProduct = async (id: number, name: string) => {
    if (!confirm(`ยืนยันลบ "${name}" ?`)) return;
    if (await adminDeleteProduct(id)) { showToast('ลบเรียบร้อย'); loadProducts(); }
    else showToast('ลบไม่ได้', 'error');
  };
  const openEditProduct = (p: Product) => {
    setEditProductTarget(p); setShowAddProduct(false);
    setProductForm({ name: p.name, category: p.category, price: p.price, image: p.image, stock: p.stock, description: p.description || '', additional_info: p.additional_info || '' });
  };
  
  const setup2FA = async () => {
    // If 2FA is already enabled, ask for current TOTP code first
    if (profile?.totp_enabled) {
      const code = await new Promise<string | null>(resolve => {
        setTimeout(() => {
          resolve(window.prompt('คุณเปิดใช้งาน 2FA อยู่แล้ว\nกรุณากรอกรหัส Authenticator 6 หลักปัจจุบันเพื่อตั้งค่าใหม่:'));
        }, 100);
      });

      if (!code || code.length !== 6) {
        showToast('ยกเลิกการตั้งค่า 2FA ใหม่', 'warning');
        return false;
      }

      const data = await admin2FASetup(code);
      if (data) {
        setQrBase64(data.qr_base64);
        setTotpSecret(data.secret);
        showToast('ยืนยันสำเร็จ! สร้าง QR Code ใหม่แล้ว');
        return true;
      } else {
        showToast('รหัส TOTP ไม่ถูกต้อง หรือเกิดข้อผิดพลาด', 'error');
        return false;
      }
    }

    // First time setup — no verification needed
    const data = await admin2FASetup();
    if (data) {
      setQrBase64(data.qr_base64);
      setTotpSecret(data.secret);
      showToast('สร้าง QR Code สำหรับ 2FA เรียบร้อย');
      return true;
    } else {
      showToast('ไม่สามารถสร้าง 2FA ได้', 'error');
      return false;
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode) return;
    const ok = await admin2FAVerify(verifyCode);
    if (ok) {
      showToast('เปิดใช้งาน 2FA สำเร็จ!');
      setShow2FAModal(false);
      await refreshProfile();
    } else {
      showToast('รหัส 2FA ไม่ถูกต้อง', 'error');
    }
  };

  const handleDeleteOrder = async (orderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`ยืนยันลบคำสั่งซื้อ ${orderId} อย่างถาวร ?`)) return;
    if (await adminDeleteOrder(orderId)) {
      showToast('ลบคำสั่งซื้อเรียบร้อย', 'success');
      setOrders(orders.filter(o => o.order_id !== orderId));
      if (expandedOrder === orderId) {
        setExpandedOrder(null);
        setExpandedOrderDetails(null);
      }
    } else {
      showToast('ไม่สามารถลบคำสั่งซื้อได้', 'error');
    }
  };

  if (loading || !user) return <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner"></div></div>;

  const categories = [
    { value: 'adult', label: 'ตัวเต็มวัย' }, { value: 'larva', label: 'ตัวอ่อน' },
    { value: 'breeding', label: 'ชุดเลี้ยง' }, { value: 'accessory', label: 'อุปกรณ์' },
  ];

  // Product image upload handler
  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { showToast('กรุณาเลือกไฟล์รูปภาพ', 'error'); return; }
    if (file.size > 5 * 1024 * 1024) { showToast('ไม่เกิน 5MB', 'error'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 400;
        let w = img.width, h = img.height;
        if (w > h) { h = (h / w) * maxSize; w = maxSize; } else { w = (w / h) * maxSize; h = maxSize; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        setProductForm(prev => ({ ...prev, image: canvas.toDataURL('image/jpeg', 0.85) }));
        showToast('เลือกรูปสินค้าแล้ว!');
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const productFormUI = (onSubmit: (e: React.FormEvent) => void, submitLabel: string) => (
    <form onSubmit={onSubmit} style={{ marginTop: '15px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div className="form-group"><label>ชื่อสินค้า *</label><input type="text" value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} required /></div>
        <div className="form-group"><label>หมวดหมู่</label>
          <select value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })}
            style={{ width: '100%', padding: '10px 12px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: 'var(--white)' }}>
            {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
        <div className="form-group"><label>ราคา (บาท) *</label><input type="number" value={productForm.price} onChange={e => setProductForm({ ...productForm, price: Number(e.target.value) })} required min={0} /></div>
        <div className="form-group"><label>สต็อก *</label><input type="number" value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: Number(e.target.value) })} required min={0} /></div>
      </div>

      {/* Image Upload */}
      <div className="form-group">
        <label>รูปสินค้า</label>
        <div onClick={() => productImageRef.current?.click()}
          style={{ cursor: 'pointer', border: '2px dashed rgba(139,195,74,0.3)', borderRadius: '12px', padding: '15px',
            display: 'flex', alignItems: 'center', gap: '15px', background: 'rgba(0,0,0,0.15)', transition: 'all 0.2s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(139,195,74,0.6)'; e.currentTarget.style.background = 'rgba(0,0,0,0.25)'; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(139,195,74,0.3)'; e.currentTarget.style.background = 'rgba(0,0,0,0.15)'; }}>
          {productForm.image ? (
            <img src={productForm.image} alt="preview" style={{ width: '70px', height: '70px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }}
              onError={e => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }} />
          ) : (
            <div style={{ width: '70px', height: '70px', borderRadius: '8px', background: 'rgba(139,195,74,0.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="fa-solid fa-image" style={{ fontSize: '1.5rem', opacity: 0.3 }}></i>
            </div>
          )}
          <div>
            <p style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '4px' }}>
              <i className="fa-solid fa-cloud-arrow-up" style={{ marginRight: '6px', color: 'var(--light-moss)' }}></i>
              {productForm.image ? 'เปลี่ยนรูป' : 'เลือกรูปสินค้า'}
            </p>
            <p style={{ fontSize: '0.7rem', opacity: 0.4 }}>กดเพื่อเลือกรูปจากเครื่อง (ไม่เกิน 5MB)</p>
          </div>
        </div>
        <input ref={productImageRef} type="file" accept="image/*" onChange={handleProductImageUpload} style={{ display: 'none' }} />
      </div>

      <div className="form-group"><label>รายละเอียด</label><textarea value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} placeholder="รายละเอียดสินค้า..." /></div>
      <div className="form-group"><label>ข้อมูลเพิ่มเติม <span style={{fontSize: '0.75rem', color: '#ef4444'}}>(แสดงเป็นตัวหนังสือสีแดงใต้รูปภาพ)</span></label><textarea value={productForm.additional_info} onChange={e => setProductForm({ ...productForm, additional_info: e.target.value })} placeholder="ข้อมูลเพิ่มเติม..." /></div>
      <div style={{ display: 'flex', gap: '10px' }}>
        <button type="submit" className="btn-primary" style={{ flex: 2 }}><i className="fa-solid fa-check"></i> {submitLabel}</button>
        <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => { setShowAddProduct(false); setEditProductTarget(null); }}>ยกเลิก</button>
      </div>
    </form>
  );

  const actionButtons = [
    ...(isAdmin ? [
      {
        icon: 'fa-solid fa-boxes-stacked', label: 'จัดการสินค้า', sub: `${products.length} รายการ`,
        color: '#d4a017', bg: 'rgba(212,160,23,0.08)', border: 'rgba(212,160,23,0.25)',
        onClick: () => { setShowProductModal(true); loadProducts(); }
      },
      {
        icon: 'fa-solid fa-shield-halved', label: 'ตั้งค่า 2FA', sub: profile?.totp_enabled ? '✓ เปิดใช้งานแล้ว' : 'ยังไม่ได้ตั้งค่า',
        color: '#ff9800', bg: 'rgba(255,152,0,0.08)', border: 'rgba(255,152,0,0.25)',
        onClick: async () => {
          const ok = await setup2FA();
          if (ok) setShow2FAModal(true);
        }
      }
    ] : []),
    {
      icon: 'fa-solid fa-location-dot', label: 'ข้อมูลจัดส่ง', sub: deliveryInfo ? '✓ มีข้อมูลแล้ว' : 'ยังไม่มี',
      color: '#8bc34a', bg: 'rgba(139,195,74,0.08)', border: 'rgba(139,195,74,0.25)',
      onClick: () => setShowDeliveryModal(true)
    },
    {
      icon: 'fa-solid fa-receipt', label: 'ประวัติสั่งซื้อ', sub: `${orders.length} รายการ`,
      color: '#60a5fa', bg: 'rgba(96,165,250,0.08)', border: 'rgba(96,165,250,0.25)',
      onClick: () => setShowOrdersModal(true)
    },
    {
      icon: 'fa-solid fa-truck-fast', label: 'ติดตามสินค้า', sub: 'เช็คเลขพัสดุ',
      color: '#06b6d4', bg: 'rgba(6,182,212,0.08)', border: 'rgba(6,182,212,0.25)',
      onClick: () => setShowTrackingModal(true)
    },
  ];

  return (
    <>
      <style>{fadeIn}</style>
      <div className="container" style={{ padding: '50px 20px 80px', maxWidth: '600px' }}>
        {/* Profile Card */}
        <div className="glass profile-header" style={{ padding: '40px 30px 30px', textAlign: 'center', marginBottom: '30px',
          background: 'linear-gradient(145deg, rgba(20,50,25,0.6), rgba(10,30,15,0.7))',
          borderRadius: '20px', border: '1px solid rgba(139,195,74,0.15)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }}>

          {/* Avatar */}
          <div className="profile-avatar-wrap" onClick={handleAvatarClick}
            style={{ width: '100px', height: '100px', borderRadius: '50%', overflow: 'hidden',
              margin: '0 auto 12px', border: '3px solid var(--light-moss)', cursor: 'pointer', position: 'relative',
              boxShadow: '0 4px 20px rgba(139,195,74,0.2)', background: 'rgba(139,195,74,0.08)' }}
            title="กดเพื่อเปลี่ยนรูป">
            {profile?.avatar && profile.avatar.length > 20 && !avatarBroken ? (
              <img src={profile.avatar} alt="Avatar"
                style={{ width: '100%', height: '100%', objectFit: 'cover', background: 'white' }}
                onError={() => setAvatarBroken(true)} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="fa-solid fa-user" style={{ fontSize: '3rem', color: 'var(--light-moss)', opacity: 0.8 }}></i>
              </div>
            )}
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.25s' }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '1')} onMouseLeave={e => (e.currentTarget.style.opacity = '0')}>
              <i className="fa-solid fa-camera" style={{ color: 'white', fontSize: '1.4rem' }}></i>
            </div>
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
          <p style={{ fontSize: '0.7rem', opacity: 0.3, marginBottom: '8px' }}>กดที่รูปเพื่อเปลี่ยน</p>

          {/* Username */}
          {editingName ? (
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '8px' }}>
              <input type="text" value={newUsername} onChange={e => setNewUsername(e.target.value)} autoFocus
                style={{ padding: '8px 14px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--glass-border)', borderRadius: '10px', color: 'var(--white)', width: '180px', fontSize: '0.9rem' }} />
              <button className="btn-primary" style={{ padding: '8px 14px', fontSize: '0.85rem', borderRadius: '10px' }}
                onClick={async () => { if (!newUsername.trim()) return; const ok = await updateUsername(newUsername.trim()); if (ok) { setEditingName(false); showToast('เปลี่ยนชื่อเรียบร้อย'); } else showToast('เปลี่ยนชื่อไม่ได้', 'error'); }}>
                ✓
              </button>
              <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.85rem', borderRadius: '10px' }} onClick={() => setEditingName(false)}>✕</button>
            </div>
          ) : (
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, marginBottom: '4px', letterSpacing: '-0.5px' }}>
              {profile?.username || 'User'}
              <button onClick={() => { setNewUsername(profile?.username || ''); setEditingName(true); }}
                style={{ marginLeft: '8px', opacity: 0.3, fontSize: '0.7rem', background: 'none', border: 'none', color: 'var(--white)', cursor: 'pointer', transition: 'opacity 0.2s' }}
                onMouseEnter={e => (e.currentTarget.style.opacity = '0.8')} onMouseLeave={e => (e.currentTarget.style.opacity = '0.3')}>
                <i className="fa-solid fa-pen-nib"></i>
              </button>
            </h2>
          )}

          <p style={{ color: 'var(--light-moss)', opacity: 0.6, fontSize: '0.85rem', marginBottom: '6px' }}>{profile?.email || user.email}</p>

          {isAdmin && (
            <span className="admin-badge" style={{ display: 'inline-block', marginTop: '6px', color: '#1a1a1a', padding: '5px 16px', borderRadius: '50px', fontSize: '0.78rem', fontWeight: 700 }}>
              <i className="fa-solid fa-crown" style={{ marginRight: '5px' }}></i> Admin
            </span>
          )}
        </div>

        {/* Action Buttons Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${actionButtons.length}, 1fr)`, gap: '14px', marginBottom: '30px' }}>
          {actionButtons.map((btn, i) => (
            <button key={i} onClick={btn.onClick} className="profile-action-btn glass"
              style={{ padding: '28px 12px', textAlign: 'center', cursor: 'pointer',
                border: `1px solid ${btn.border}`, background: btn.bg, borderRadius: '16px' }}>
              <div className="action-icon" style={{ animationDelay: `${i * 0.5}s` }}>
                <i className={btn.icon} style={{ fontSize: '2rem', color: btn.color, display: 'block', marginBottom: '12px' }}></i>
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block' }}>{btn.label}</span>
              <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.45, marginTop: '5px' }}>{btn.sub}</span>
            </button>
          ))}
        </div>

        {/* Logout */}
        <button className="btn-secondary" style={{ width: '100%', padding: '14px', color: '#ef4444', borderColor: 'rgba(239,68,68,0.25)', borderRadius: '14px', transition: 'all 0.3s' }}
          onClick={async () => { await signOut(); showToast('ออกจากระบบแล้ว'); router.push('/'); }}>
          <i className="fa-solid fa-power-off" style={{ marginRight: '8px' }}></i> ออกจากระบบ
        </button>
      </div>

      {/* ==================== MODALS ==================== */}

      {/* Product Management */}
      <Modal open={showProductModal} onClose={() => { setShowProductModal(false); setShowAddProduct(false); setEditProductTarget(null); }}
        title={`จัดการสินค้า (${products.length})`} icon="fa-solid fa-boxes-stacked">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '15px' }}>
          <button className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}
            onClick={() => { setShowAddProduct(true); setEditProductTarget(null); setProductForm({ name: '', category: 'adult', price: 0, image: '', stock: 0, description: '', additional_info: '' }); }}>
            <i className="fa-solid fa-plus"></i> เพิ่มสินค้า
          </button>
        </div>
        {showAddProduct && !editProductTarget && (
          <div style={{ background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '14px', marginBottom: '15px', border: '1px solid rgba(139,195,74,0.2)' }}>
            <h4 style={{ marginBottom: '5px', color: 'var(--light-moss)', fontSize: '0.95rem' }}><i className="fa-solid fa-plus-circle"></i> เพิ่มสินค้าใหม่</h4>
            {productFormUI(handleAddProduct, 'เพิ่มสินค้า')}
          </div>
        )}
        {editProductTarget && (
          <div style={{ background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '14px', marginBottom: '15px', border: '1px solid rgba(212,160,23,0.3)' }}>
            <h4 style={{ marginBottom: '5px', color: 'var(--dappled-gold)', fontSize: '0.95rem' }}><i className="fa-solid fa-pen-to-square"></i> แก้ไข: {editProductTarget.name}</h4>
            {productFormUI(handleEditProduct, 'บันทึกการแก้ไข')}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '350px', overflowY: 'auto' }}>
          {products.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.15)', padding: '10px', borderRadius: '10px', transition: 'background 0.2s' }}>
              <img src={p.image || '/images/placeholder.png'} alt={p.name}
                style={{ width: '45px', height: '45px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }}
                onError={e => { (e.target as HTMLImageElement).src = '/images/placeholder.png'; }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                <div style={{ fontSize: '0.75rem', opacity: 0.5 }}>{CATEGORY_LABELS[p.category] || p.category} · {p.price.toLocaleString()}฿ · สต็อก: {p.stock}</div>
              </div>
              <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                <button onClick={() => openEditProduct(p)} style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(139,195,74,0.15)', border: '1px solid rgba(139,195,74,0.3)', color: 'var(--light-moss)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
                  <i className="fa-solid fa-pen" style={{ fontSize: '0.75rem' }}></i></button>
                <button onClick={() => handleDeleteProduct(p.id, p.name)} style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
                  <i className="fa-solid fa-trash" style={{ fontSize: '0.75rem' }}></i></button>
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Delivery Info */}
      <Modal open={showDeliveryModal} onClose={() => { setShowDeliveryModal(false); setIsEditingDelivery(false); }} title="ข้อมูลการจัดส่ง" icon="fa-solid fa-truck-fast">
        {!isEditingDelivery && deliveryInfo ? (
          <div style={{ padding: '10px 0' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h4 style={{ margin: 0, color: 'var(--light-moss)', fontSize: '1.05rem' }}>ที่อยู่ที่บันทึกไว้สำหรับจัดส่ง</h4>
                <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.85rem' }} onClick={() => setIsEditingDelivery(true)}>
                  <i className="fa-solid fa-pen" style={{ marginRight: '6px' }}></i> แก้ไขที่อยู่
                </button>
             </div>
             <div style={{ background: 'rgba(0,0,0,0.25)', padding: '20px', borderRadius: '16px', border: '1px solid rgba(139,195,74,0.2)' }}>
                <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <i className="fa-regular fa-user" style={{ color: 'var(--dappled-gold)', width: '20px' }}></i>
                  <span style={{ fontSize: '0.95rem' }}><strong>ชื่อผู้รับ:</strong> <span style={{ opacity: 0.9 }}>{deliveryInfo.full_name}</span></span>
                </div>
                <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <i className="fa-solid fa-phone" style={{ color: 'var(--dappled-gold)', width: '20px' }}></i>
                  <span style={{ fontSize: '0.95rem' }}><strong>เบอร์ติดต่อ:</strong> <span style={{ opacity: 0.9 }}>{deliveryInfo.phone}</span></span>
                </div>
                <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <i className="fa-solid fa-location-dot" style={{ color: 'var(--dappled-gold)', width: '20px', marginTop: '4px' }}></i>
                  <span style={{ fontSize: '0.95rem', lineHeight: 1.5 }}><strong>ที่อยู่:</strong> <br/><span style={{ opacity: 0.8 }}>{deliveryInfo.address}</span></span>
                </div>
                {deliveryInfo.note && (
                  <div style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <i className="fa-regular fa-comment-dots" style={{ color: 'var(--dappled-gold)', width: '20px', marginTop: '4px' }}></i>
                    <span style={{ fontSize: '0.85rem' }}><strong>หมายเหตุ:</strong> <span style={{ opacity: 0.7 }}>{deliveryInfo.note}</span></span>
                  </div>
                )}
             </div>
          </div>
        ) : (
          <form onSubmit={handleSaveDelivery}>
            <div className="form-group"><label>ชื่อ-นามสกุล *</label><input type="text" value={formData.full_name} onChange={e => setFormData({ ...formData, full_name: e.target.value })} required placeholder="ชื่อ นามสกุล" /></div>
            <div className="form-group"><label>เบอร์โทรศัพท์ *</label><input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} required placeholder="08x-xxx-xxxx" /></div>
            <div className="form-group"><label>ที่อยู่จัดส่ง *</label><textarea value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} required placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์" /></div>
            <div className="form-group"><label>หมายเหตุ</label><textarea value={formData.note} onChange={e => setFormData({ ...formData, note: e.target.value })} placeholder="เช่น เวลาที่สะดวกรับ" /></div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn-primary" style={{ flex: 3 }}><i className="fa-solid fa-check"></i> บันทึกข้อมูลจัดส่ง</button>
              {deliveryInfo && (
                <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setIsEditingDelivery(false)}>ยกเลิก</button>
              )}
            </div>
          </form>
        )}
      </Modal>

      {/* Orders */}
      <Modal open={showOrdersModal} onClose={() => { setShowOrdersModal(false); setExpandedOrder(null); setExpandedOrderDetails(null); setOrderSearch(''); }} title="ประวัติการสั่งซื้อ" icon="fa-solid fa-receipt">
        {/* Search */}
        <div style={{ marginBottom: '15px', position: 'relative' }}>
          <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}></i>
          <input type="text" placeholder="ค้นหา Order ID, สถานะ..." value={orderSearch} onChange={e => setOrderSearch(e.target.value)}
            style={{ width: '100%', padding: '10px 12px 10px 36px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: 'var(--white)', fontSize: '0.85rem' }} />
        </div>
        {orders.filter(o => !orderSearch || o.order_id.toLowerCase().includes(orderSearch.toLowerCase()) || (STATUS_LABELS[o.status as OrderStatus] || o.status).includes(orderSearch)).length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <i className="fa-solid fa-basket-shopping" style={{ fontSize: '2.5rem', opacity: 0.2, marginBottom: '15px', display: 'block' }}></i>
            <p style={{ opacity: 0.4 }}>{orderSearch ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีประวัติการสั่งซื้อ'}</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {orders.filter(o => !orderSearch || o.order_id.toLowerCase().includes(orderSearch.toLowerCase()) || (STATUS_LABELS[o.status as OrderStatus] || o.status).includes(orderSearch)).map(order => (
              <div key={order.order_id} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                <div 
                  style={{ padding: '15px', cursor: 'pointer', transition: 'background 0.2s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  onClick={async () => {
                    if (expandedOrder === order.order_id) {
                      setExpandedOrder(null);
                      setExpandedOrderDetails(null);
                    } else {
                      setExpandedOrder(order.order_id);
                      setIsLoadingOrder(true);
                      const details = isAdmin ? await adminGetOrder(order.order_id) : await fetchOrder(order.order_id);
                      setExpandedOrderDetails(details as Order);
                      setIsLoadingOrder(false);
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      <i className={`fa-solid fa-chevron-${expandedOrder === order.order_id ? 'up' : 'down'}`} style={{ marginRight: '8px', fontSize: '0.75rem', opacity: 0.5 }}></i>
                      {order.order_id}
                    </span>
                    <span style={{ fontSize: '0.75rem', padding: '3px 10px', borderRadius: '50px', background: `${STATUS_COLORS[order.status as OrderStatus]}20`, color: STATUS_COLORS[order.status as OrderStatus], fontWeight: 600 }}>
                      {STATUS_LABELS[order.status as OrderStatus] || order.status}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', opacity: 0.7 }}>
                    <span>{order.created_at ? new Date(order.created_at).toLocaleDateString('th-TH') : ''}</span>
                    <span style={{ color: 'var(--dappled-gold)', fontWeight: 600 }}>{order.total?.toLocaleString()} บาท</span>
                  </div>
                  
                  {/* Tracking Number Quick View */}
                  {order.tracking_number && (
                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={e => e.stopPropagation()}>
                      <i className="fa-solid fa-truck-fast" style={{ color: '#06b6d4', fontSize: '0.85rem' }}></i>
                      <span style={{ fontSize: '0.85rem', color: '#06b6d4' }}>เลขพัสดุ: <strong>{order.tracking_number}</strong></span>
                      <button onClick={() => copyToClipboard(order.tracking_number!)} style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'var(--white)', cursor: 'pointer', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem' }} title="คัดลอกเลขพัสดุ">
                        <i className="fa-regular fa-copy" style={{ marginRight: '4px' }}></i> คัดลอก
                      </button>
                    </div>
                  )}
                </div>

                {/* Expanded Details View */}
                {expandedOrder === order.order_id && (
                  <div style={{ padding: '0 15px 15px', borderTop: '1px solid rgba(255,255,255,0.05)', background: 'rgba(0,0,0,0.15)' }}>
                    {isLoadingOrder ? (
                      <div style={{ padding: '20px 0', textAlign: 'center', opacity: 0.5 }}>
                        <i className="fa-solid fa-circle-notch fa-spin"></i> กำลังโหลดข้อมูล...
                      </div>
                    ) : expandedOrderDetails && expandedOrderDetails.items ? (
                      <div style={{ marginTop: '15px' }}>
                        <h5 style={{ fontSize: '0.85rem', color: 'var(--light-moss)', marginBottom: '10px', fontWeight: 600 }}>รายการสินค้า</h5>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' }}>
                          {expandedOrderDetails.items.map((item, idx) => (
                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', background: 'rgba(255,255,255,0.03)', padding: '8px 10px', borderRadius: '8px' }}>
                              <div style={{ display: 'flex', gap: '10px', flex: 1 }}>
                                <span style={{ opacity: 0.8, color: 'var(--dappled-gold)' }}>{item.quantity}x</span>
                                <span>{item.product_name}</span>
                              </div>
                              <span style={{ opacity: 0.9 }}>{item.subtotal.toLocaleString()}฿</span>
                            </div>
                          ))}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.8rem', opacity: 0.8, alignItems: 'flex-end' }}>
                          <div>ค่าสินค้า: {expandedOrderDetails.subtotal.toLocaleString()} บาท</div>
                          <div>ค่าจัดส่ง: {expandedOrderDetails.shipping.toLocaleString()} บาท</div>
                          <div style={{ fontWeight: 600, color: 'var(--dappled-gold)', fontSize: '0.9rem', marginTop: '4px' }}>
                            ยอดสุทธิ: {expandedOrderDetails.total.toLocaleString()} บาท
                          </div>
                        </div>
                        {expandedOrderDetails.note && (
                          <div style={{ marginTop: '10px', padding: '10px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', fontSize: '0.8rem' }}>
                            <strong style={{ opacity: 0.7 }}>หมายเหตุ:</strong> <span style={{ opacity: 0.9 }}>{expandedOrderDetails.note}</span>
                          </div>
                        )}
                        
                        {isAdmin && (expandedOrderDetails as AdminOrderDetails).user && (
                          <div style={{ marginTop: '15px', padding: '12px', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: '8px' }}>
                            <h5 style={{ fontSize: '0.85rem', color: '#3b82f6', marginBottom: '8px', fontWeight: 600 }}><i className="fa-solid fa-user-shield" style={{ marginRight: '6px' }}></i>ข้อมูลผู้สั่งซื้อ (Admin Only)</h5>
                            <div style={{ fontSize: '0.8rem', opacity: 0.9, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              <div><strong>ผู้ใช้:</strong> {(expandedOrderDetails as AdminOrderDetails).user?.username || (expandedOrderDetails as AdminOrderDetails).user?.email}</div>
                              {(expandedOrderDetails as AdminOrderDetails).delivery ? (
                                <>
                                  <div style={{ marginTop: '4px' }}><strong>จัดส่งถึง:</strong> {(expandedOrderDetails as AdminOrderDetails).delivery?.full_name} ({(expandedOrderDetails as AdminOrderDetails).delivery?.phone})</div>
                                  <div><strong>ที่อยู่:</strong> {(expandedOrderDetails as AdminOrderDetails).delivery?.address}</div>
                                  {(expandedOrderDetails as AdminOrderDetails).delivery?.note && (
                                    <div><strong>หมายเหตุจัดส่ง:</strong> {(expandedOrderDetails as AdminOrderDetails).delivery?.note}</div>
                                  )}
                                </>
                              ) : <div style={{ marginTop: '4px', opacity: 0.6 }}>ไม่มีข้อมูลที่อยู่จัดส่ง</div>}
                            </div>
                          </div>
                        )}

                        {isAdmin && (
                          <div style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid rgba(239, 68, 68, 0.2)', textAlign: 'right' }}>
                            <button onClick={(e) => handleDeleteOrder(order.order_id, e)} style={{ background: '#ef4444', color: 'white', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, border: 'none', cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#dc2626'} onMouseLeave={e => e.currentTarget.style.background = '#ef4444'}>
                              <i className="fa-solid fa-trash" style={{ marginRight: '5px' }}></i> ลบคำสั่งซื้อ
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ padding: '20px 0', textAlign: 'center', opacity: 0.5, color: '#ef4444' }}>
                        <i className="fa-solid fa-triangle-exclamation"></i> ไม่สามารถดึงข้อมูลได้
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Tracking Modal */}
      <Modal open={showTrackingModal} onClose={() => { setShowTrackingModal(false); setTrackingSearch(''); }} title={isAdmin ? 'ติดตามสินค้า (Admin)' : 'ติดตามสินค้า'} icon="fa-solid fa-truck-fast">
        {/* Search */}
        <div style={{ marginBottom: '15px', position: 'relative' }}>
          <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}></i>
          <input type="text" placeholder="ค้นหา Order ID, สถานะ, เลขพัสดุ..." value={trackingSearch} onChange={e => setTrackingSearch(e.target.value)}
            style={{ width: '100%', padding: '10px 12px 10px 36px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', color: 'var(--white)', fontSize: '0.85rem' }} />
        </div>
        {(() => {
          const CARRIERS = [
            { value: 'kerry', label: '🟠 KEX Express (Kerry)', url: 'https://th.kex-express.com/th/track/?track=' },
            { value: 'flash', label: '⚡ Flash Express', url: 'https://flashexpress.com/fle/tracking?se=' },
            { value: 'thaipost', label: '📮 ไปรษณีย์ไทย', url: 'https://track.thailandpost.co.th/?trackNumber=' },
            { value: 'jt', label: '🔴 J&T Express', url: 'https://www.jtexpress.co.th/index/query/gzquery.html?billcode=' },
            { value: 'ninja', label: '🥷 Ninja Van', url: 'https://www.ninjavan.co/th-th/tracking?id=' },
            { value: 'best', label: '📦 BEST Express', url: 'https://www.best-inc.co.th/track?bills=' },
            { value: 'shopee', label: '🟧 Shopee Express', url: 'https://spx.co.th/search?id=' },
          ];
          const actionSteps = [
            { key: 'paid', label: 'ชำระแล้ว', icon: 'fa-solid fa-credit-card' },
            { key: 'preparing', label: 'กำลังแพ็คพัสดุ', icon: 'fa-solid fa-box-open' },
            { key: 'shipped', label: 'ส่งมอบพัสดุที่ขนส่งแล้ว', icon: 'fa-solid fa-truck-fast' },
          ];
          const timelineSteps = [
            { key: 'pending', label: 'รอชำระ', icon: 'fa-regular fa-clock' },
            { key: 'paid', label: 'ชำระแล้ว', icon: 'fa-regular fa-credit-card' },
            { key: 'preparing', label: 'กำลังแพ็คพัสดุ', icon: 'fa-solid fa-box-open' },
            { key: 'shipped', label: 'ส่งมอบพัสดุที่ขนส่งแล้ว', icon: 'fa-solid fa-truck-fast' },
          ];
          const q = trackingSearch.toLowerCase();
          const filtered = orders.filter(o => !trackingSearch || o.order_id.toLowerCase().includes(q) || (STATUS_LABELS[o.status as OrderStatus] || '').toLowerCase().includes(q) || (o.tracking_number || '').toLowerCase().includes(q));
          if (filtered.length === 0) return (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <i className="fa-solid fa-box-open" style={{ fontSize: '2.5rem', opacity: 0.2, marginBottom: '15px', display: 'block' }}></i>
              <p style={{ opacity: 0.4 }}>{trackingSearch ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการสั่งซื้อ'}</p>
            </div>
          );
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filtered.map(order => {
                const st = order.status as OrderStatus;
                let ci = 0;
                if (['paid', 'confirmed'].includes(st)) ci = 1;
                else if (st === 'preparing') ci = 2;
                else if (['shipped', 'delivered'].includes(st)) ci = 3;
                const isCan = st === ('cancelled' as OrderStatus);
                const isPen = st === ('pending_payment' as OrderStatus) || st === ('pending_confirmation' as OrderStatus);
                const edit = trackingUpdates[order.order_id] || { tracking_number: order.tracking_number || '', carrier: order.carrier || '' };
                const cInfo = CARRIERS.find(c => c.value === (order.carrier || ''));
                return (
                  <div key={order.order_id} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.06)', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <div>
                        <span style={{ fontWeight: 600, fontSize: '0.85rem', opacity: 0.7 }}>คำสั่งซื้อ</span>
                        <p style={{ fontSize: '0.7rem', opacity: 0.5, fontFamily: 'monospace' }}>{order.order_id}</p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '0.75rem', padding: '3px 10px', borderRadius: '50px', background: `${STATUS_COLORS[st]}20`, color: STATUS_COLORS[st], fontWeight: 600 }}>{STATUS_LABELS[st] || order.status}</span>
                        <p style={{ fontSize: '0.8rem', color: 'var(--dappled-gold)', fontWeight: 600, marginTop: '4px' }}>{order.total?.toLocaleString()} บาท</p>
                      </div>
                    </div>
                    {isCan ? (
                      <div style={{ textAlign: 'center', padding: '10px', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.2)', marginBottom: '12px' }}>
                        <i className="fa-solid fa-ban" style={{ color: '#ef4444', marginRight: '6px' }}></i>
                        <span style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>คำสั่งซื้อถูกยกเลิก</span>
                      </div>
                    ) : (
                      <div style={{ marginBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0', marginBottom: '12px' }}>
                          {timelineSteps.map((step, i) => {
                            const isAct = i <= ci;
                            const isCur = i === ci;
                            return (
                              <div key={step.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                                {i > 0 && <div style={{ position: 'absolute', top: '14px', right: '50%', width: '100%', height: '3px', background: isAct ? '#22c55e' : 'rgba(255,255,255,0.1)', zIndex: 0 }} />}
                                <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: isCur ? '#22c55e' : isAct ? 'rgba(34,197,94,0.6)' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, boxShadow: isCur ? '0 0 12px rgba(34,197,94,0.5)' : 'none' }}>
                                  <i className={step.icon} style={{ fontSize: '0.9rem', color: isAct ? 'white' : 'rgba(255,255,255,0.3)' }}></i>
                                </div>
                                <span style={{ fontSize: '0.65rem', marginTop: '6px', opacity: isAct ? 0.9 : 0.3, fontWeight: isCur ? 700 : 400, color: isCur ? '#22c55e' : 'inherit', textAlign: 'center' }}>{step.label}</span>
                              </div>
                            );
                          })}
                        </div>
                        {isPen && !order.tracking_number && (
                          <div style={{ textAlign: 'center', opacity: 0.5, fontSize: '0.75rem', marginTop: '10px' }}>
                            <i className="fa-solid fa-hourglass-start" style={{ marginRight: '6px' }}></i>รอเลขพัสดุจากร้านค้า
                          </div>
                        )}
                      </div>
                    )}
                    {isAdmin && !isCan && (
                      <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: '10px', padding: '12px', marginBottom: '10px' }}>
                        <h6 style={{ fontSize: '0.75rem', color: '#8b5cf6', marginBottom: '8px', fontWeight: 600 }}><i className="fa-solid fa-gear" style={{ marginRight: '5px' }}></i>จัดการพัสดุ</h6>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                          <div>
                            <label style={{ fontSize: '0.7rem', opacity: 0.6, display: 'block', marginBottom: '3px' }}>ขนส่ง</label>
                            <select value={edit.carrier} onChange={e => setTrackingUpdates(prev => ({ ...prev, [order.order_id]: { ...edit, carrier: e.target.value } }))}
                              style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '6px', color: '#ffffff', fontSize: '0.8rem', outline: 'none' }}>
                              <option value="" style={{ background: '#111827', color: '#ffffff' }}>-- เลือกขนส่ง --</option>
                              {CARRIERS.map(c => <option key={c.value} value={c.value} style={{ background: '#111827', color: '#ffffff' }}>{c.label}</option>)}
                            </select>
                          </div>
                          <div>
                            <label style={{ fontSize: '0.7rem', opacity: 0.6, display: 'block', marginBottom: '3px' }}>เลขพัสดุ</label>
                            <input type="text" placeholder="กรอกเลขพัสดุ" value={edit.tracking_number} onChange={e => setTrackingUpdates(prev => ({ ...prev, [order.order_id]: { ...edit, tracking_number: e.target.value } }))}
                              style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', color: 'var(--white)', fontSize: '0.8rem' }} />
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {actionSteps.map(step => (
                            <button key={step.key} onClick={async () => {
                              const upd: Record<string, string> = { status: step.key };
                              if (edit.tracking_number) upd.tracking_number = edit.tracking_number;
                              if (edit.carrier) upd.carrier = edit.carrier;
                              const ok = await adminUpdateOrder(order.order_id, upd);
                              if (ok) { showToast(`อัปเดตเป็น "${step.label}" แล้ว`, 'success'); await loadData(); } else showToast('อัปเดตไม่สำเร็จ', 'error');
                            }}
                              style={{ flex: 1, padding: '8px 4px', fontSize: '0.7rem', fontWeight: 600, borderRadius: '6px', cursor: 'pointer', border: st === step.key ? '1px solid #22c55e' : '1px solid rgba(255,255,255,0.1)', background: st === step.key ? 'rgba(34,197,94,0.1)' : 'transparent', color: st === step.key ? '#22c55e' : 'rgba(255,255,255,0.6)' }}>
                              <i className={step.icon} style={{ marginRight: '5px', fontSize: '0.7rem' }}></i>{step.label}
                            </button>
                          ))}
                        </div>
                        {(edit.tracking_number !== (order.tracking_number || '') || edit.carrier !== (order.carrier || '')) && (
                          <button onClick={async () => {
                            const upd: Record<string, string> = {};
                            if (edit.tracking_number) upd.tracking_number = edit.tracking_number;
                            if (edit.carrier) upd.carrier = edit.carrier;
                            const ok = await adminUpdateOrder(order.order_id, upd);
                            if (ok) { showToast('บันทึกข้อมูลพัสดุแล้ว', 'success'); await loadData(); } else showToast('บันทึกไม่สำเร็จ', 'error');
                          }}
                            style={{ marginTop: '8px', width: '100%', padding: '7px', fontSize: '0.8rem', fontWeight: 600, borderRadius: '6px', cursor: 'pointer', border: '1px solid rgba(6,182,212,0.4)', background: 'rgba(6,182,212,0.15)', color: '#06b6d4' }}>
                            <i className="fa-solid fa-floppy-disk" style={{ marginRight: '5px' }}></i>บันทึกข้อมูลพัสดุ
                          </button>
                        )}
                      </div>
                    )}
                    {!isAdmin && order.tracking_number && (
                      <div style={{ background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.25)', borderRadius: '8px', padding: '10px 12px', marginBottom: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: cInfo ? '8px' : '0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <i className="fa-solid fa-barcode" style={{ color: '#06b6d4', fontSize: '1rem' }}></i>
                            <div>
                              <span style={{ fontSize: '0.7rem', opacity: 0.5, display: 'block' }}>เลขพัสดุ {order.carrier ? `(${CARRIERS.find(c => c.value === order.carrier)?.label || order.carrier})` : ''}</span>
                              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#06b6d4', fontFamily: 'monospace' }}>{order.tracking_number}</span>
                            </div>
                          </div>
                          <button onClick={() => copyToClipboard(order.tracking_number!)} style={{ background: 'rgba(6,182,212,0.2)', border: '1px solid rgba(6,182,212,0.3)', color: '#06b6d4', cursor: 'pointer', padding: '6px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                            <i className="fa-regular fa-copy" style={{ marginRight: '4px' }}></i>คัดลอก
                          </button>
                        </div>
                        {cInfo && (
                          <a href={`${cInfo.url}${order.tracking_number}`} target="_blank" rel="noopener noreferrer"
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px', background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: '6px', color: '#22c55e', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'none' }}>
                            <i className="fa-solid fa-arrow-up-right-from-square"></i>เช็คพัสดุที่ {cInfo.label}
                          </a>
                        )}
                      </div>
                    )}
                    {!isAdmin && !order.tracking_number && !isCan && (
                      <div style={{ textAlign: 'center', padding: '8px', opacity: 0.4, fontSize: '0.8rem' }}>
                        <i className="fa-solid fa-hourglass-half" style={{ marginRight: '5px' }}></i>
                        {isPen ? STATUS_LABELS[st] : 'รอเลขพัสดุจากร้านค้า'}
                      </div>
                    )}
                    <div style={{ marginTop: '8px', fontSize: '0.7rem', opacity: 0.4, textAlign: 'right' }}>
                      สั่งเมื่อ {order.created_at ? new Date(order.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </Modal>

      {/* 2FA Modal */}
      <Modal open={show2FAModal} onClose={() => { setShow2FAModal(false); setVerifyCode(''); setQrBase64(''); }} title="ตั้งค่า 2-Factor Authentication" icon="fa-solid fa-shield-halved">
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <p style={{ color: 'var(--white)', opacity: 0.8, fontSize: '0.9rem', marginBottom: '15px' }}>
            สแกน QR Code นี้ด้วยแอป Authenticator (เช่น Google Authenticator หรือ Authy)
          </p>
          {qrBase64 ? (
            <div style={{ background: 'white', padding: '15px', borderRadius: '12px', display: 'inline-block', marginBottom: '15px' }}>
              <img src={`data:image/png;base64,${qrBase64}`} alt="2FA QR Code" style={{ width: '200px', height: '200px' }} />
            </div>
          ) : (
            <div style={{ padding: '60px', opacity: 0.5 }}><i className="fa-solid fa-circle-notch fa-spin fa-2x"></i></div>
          )}
          {totpSecret && (
            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontSize: '0.8rem', opacity: 0.5, marginBottom: '5px' }}>หรือกรอกรหัสนี้ด้วยตัวเอง</p>
              <code style={{ background: 'rgba(0,0,0,0.3)', padding: '8px 15px', borderRadius: '8px', fontSize: '1.1rem', letterSpacing: '2px', color: 'var(--dappled-gold)' }}>
                {totpSecret}
              </code>
            </div>
          )}
        </div>
        <form onSubmit={handleVerify2FA} style={{ background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '14px', border: '1px solid rgba(255,152,0,0.3)' }}>
          <div className="form-group" style={{ marginBottom: '15px' }}>
            <label style={{ color: '#ff9800' }}>กรอกรหัส 6 หลักเพื่อยืนยัน</label>
            <input type="text" value={verifyCode} onChange={e => setVerifyCode(e.target.value)} required placeholder="123456" maxLength={6}
              style={{ padding: '12px 15px', background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,152,0,0.4)', borderRadius: '10px', color: 'var(--white)', fontSize: '1.2rem', letterSpacing: '8px', textAlign: 'center' }} />
          </div>
          <button type="submit" className="btn-primary" style={{ width: '100%', padding: '12px', fontSize: '1rem', background: '#ff9800' }} disabled={verifyCode.length !== 6}>
            <i className="fa-solid fa-check-circle"></i> เปิดใช้งาน 2FA
          </button>
        </form>
      </Modal>
    </>
  );
}
