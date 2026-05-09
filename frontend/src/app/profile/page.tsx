'use client';

import Link from 'next/link';
import NextImage from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/Toast';
import {
  deleteDeliveryAddress,
  fetchDeliveryAddresses,
  fetchDeliveryInfo,
  fetchOrder,
  fetchOrders,
  setDefaultDeliveryAddress,
  upsertDeliveryInfo,
} from '@/lib/api';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { ProfileSkeleton } from '@/components/shared/skeletons';
import { buildTrackingUrl, getCarrierOption } from '@/lib/order-ui';
import { STATUS_LABELS, type DeliveryInfo, type Order, type OrderStatus } from '@/types';

type ActiveModal = 'delivery' | 'orders' | 'tracking' | null;

type DeliveryFormState = {
  id?: number;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  note: string;
  is_default: boolean;
};

const EMPTY_DELIVERY_FORM: DeliveryFormState = {
  label: 'ที่อยู่หลัก',
  full_name: '',
  phone: '',
  address: '',
  note: '',
  is_default: true,
};

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  pending_payment: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  pending_confirmation: 'border-orange-400/40 bg-orange-500/15 text-orange-200',
  paid: 'border-teal-400/40 bg-teal-500/15 text-teal-200',
  confirmed: 'border-blue-400/40 bg-blue-500/15 text-blue-200',
  preparing: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
  shipped: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
  delivered: 'border-green-400/40 bg-green-500/15 text-green-200',
  cancelled: 'border-red-400/40 bg-red-500/15 text-red-200',
};

function sanitizeNextPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleString('th-TH') : '-';
}

function formatMoney(value: number) {
  return `${value.toLocaleString('th-TH')} บาท`;
}

function deliveryToForm(delivery: DeliveryInfo): DeliveryFormState {
  return {
    id: delivery.id,
    label: delivery.label || 'ที่อยู่หลัก',
    full_name: delivery.full_name,
    phone: delivery.phone,
    address: delivery.address,
    note: delivery.note || '',
    is_default: delivery.is_default ?? false,
  };
}

function validateDeliveryForm(form: DeliveryFormState): string | null {
  const nameLength = form.full_name.trim().length;
  if (nameLength < 2 || nameLength > 100) return 'กรุณากรอกชื่อผู้รับ 2-100 ตัวอักษร';

  const phoneDigits = form.phone.replace(/\D/g, '');
  if (phoneDigits.length < 9 || phoneDigits.length > 10 || !phoneDigits.startsWith('0')) {
    return 'กรุณากรอกเบอร์ติดต่อให้ถูกต้อง';
  }

  if (form.address.trim().length < 10) return 'กรุณากรอกที่อยู่จัดส่งให้ละเอียดพอ';
  if (form.label.trim().length > 50) return 'ชื่อที่อยู่ต้องไม่เกิน 50 ตัวอักษร';
  return null;
}

function Modal({
  open,
  onClose,
  title,
  icon,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
      <button aria-label="Close modal" className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <section className="glass relative max-h-[86vh] w-full max-w-3xl overflow-y-auto p-5 md:p-7">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="text-xl font-bold">
            <i className={`fa-solid ${icon} mr-2 text-dappled-gold`}></i>
            {title}
          </h2>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05]">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile, signOut, updateAvatar, updateUsername, loading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo | null>(null);
  const [deliveryAddresses, setDeliveryAddresses] = useState<DeliveryInfo[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderDetails, setOrderDetails] = useState<Record<string, Order>>({});
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [editingDelivery, setEditingDelivery] = useState(false);
  const [deliveryForm, setDeliveryForm] = useState<DeliveryFormState>(EMPTY_DELIVERY_FORM);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [search, setSearch] = useState('');
  const [nextRoute, setNextRoute] = useState<string | null>(null);
  const [loadingOrder, setLoadingOrder] = useState<string | null>(null);

  const userId = user?.id ?? null;
  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!loading && !userId) {
      router.push('/auth/login');
    }
  }, [loading, userId, router]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    async function load() {
      const [delivery, addresses, userOrders] = await Promise.all([
        fetchDeliveryInfo(),
        fetchDeliveryAddresses(),
        fetchOrders(),
      ]);
      if (cancelled) return;
      setDeliveryInfo(delivery);
      setDeliveryAddresses(addresses);
      setOrders(userOrders);
      if (delivery) {
        setDeliveryForm(deliveryToForm(delivery));
      }
    }
    load();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('setupDelivery') === 'true') {
      setActiveModal('delivery');
      setEditingDelivery(true);
      setNextRoute(sanitizeNextPath(params.get('next')));
      window.history.replaceState({}, '', '/profile');
      return;
    }
    if (params.get('open') === 'orders') {
      setActiveModal('orders');
      window.history.replaceState({}, '', '/profile');
      return;
    }
    if (params.get('open') === 'tracking') {
      setActiveModal('tracking');
      window.history.replaceState({}, '', '/profile');
    }
  }, []);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('กรุณาเลือกไฟล์รูปภาพ', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('รูปโปรไฟล์ต้องไม่เกิน 2MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const image = new Image();
      image.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 200;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          showToast('ไม่สามารถประมวลผลรูปได้', 'error');
          return;
        }
        const cropSize = Math.min(image.width, image.height);
        ctx.drawImage(
          image,
          (image.width - cropSize) / 2,
          (image.height - cropSize) / 2,
          cropSize,
          cropSize,
          0,
          0,
          size,
          size,
        );
        const ok = await updateAvatar(canvas.toDataURL('image/jpeg', 0.8));
        showToast(ok ? 'เปลี่ยนรูปโปรไฟล์เรียบร้อย' : 'อัปโหลดรูปไม่สำเร็จ', ok ? 'success' : 'error');
        setAvatarBroken(false);
      };
      if (typeof event.target?.result === 'string') {
        image.src = event.target.result;
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveUsername(e: React.FormEvent) {
    e.preventDefault();
    const username = newUsername.trim();
    if (!username) return;
    const ok = await updateUsername(username);
    showToast(ok ? 'บันทึกชื่อผู้ใช้เรียบร้อย' : 'บันทึกชื่อผู้ใช้ไม่สำเร็จ', ok ? 'success' : 'error');
    if (ok) setEditingName(false);
  }

  function startNewDelivery() {
    setDeliveryError(null);
    setDeliveryForm({
      ...EMPTY_DELIVERY_FORM,
      is_default: deliveryAddresses.length === 0,
    });
    setEditingDelivery(true);
  }

  function startEditDelivery(delivery: DeliveryInfo) {
    setDeliveryError(null);
    setDeliveryForm(deliveryToForm(delivery));
    setEditingDelivery(true);
  }

  async function saveDelivery(e: React.FormEvent) {
    e.preventDefault();
    const error = validateDeliveryForm(deliveryForm);
    if (error) {
      setDeliveryError(error);
      showToast(error, 'error');
      return;
    }

    try {
      setSavingDelivery(true);
      setDeliveryError(null);
      const result = await upsertDeliveryInfo({
        ...deliveryForm,
        label: deliveryForm.label.trim() || 'ที่อยู่หลัก',
        full_name: deliveryForm.full_name.trim(),
        phone: deliveryForm.phone.replace(/\D/g, ''),
        address: deliveryForm.address.trim(),
        note: deliveryForm.note.trim() || undefined,
        is_default: deliveryForm.is_default || deliveryAddresses.length === 0,
      });
      if (!result.success || !result.data) {
        const message = result.message || 'บันทึกข้อมูลจัดส่งไม่สำเร็จ';
        setDeliveryError(message);
        showToast(message, 'error');
        return;
      }

      const nextAddresses = await fetchDeliveryAddresses();
      setDeliveryAddresses(nextAddresses);
      setDeliveryInfo(nextAddresses.find((address) => address.is_default) || result.data);
      setDeliveryForm(deliveryToForm(result.data));
      setEditingDelivery(false);
      showToast('บันทึกข้อมูลจัดส่งเรียบร้อย', 'success');
      if (nextRoute) {
        router.push(nextRoute);
      }
    } finally {
      setSavingDelivery(false);
    }
  }

  async function makeDefaultDelivery(id?: number) {
    if (!id) return;
    const result = await setDefaultDeliveryAddress(id);
    if (!result.success || !result.data) {
      showToast(result.message || 'ตั้งค่าที่อยู่หลักไม่สำเร็จ', 'error');
      return;
    }
    const nextAddresses = await fetchDeliveryAddresses();
    setDeliveryAddresses(nextAddresses);
    setDeliveryInfo(result.data);
    showToast('ตั้งเป็นที่อยู่หลักแล้ว', 'success');
  }

  async function removeDelivery(id?: number) {
    if (!id) return;
    const ok = window.confirm('ต้องการลบที่อยู่จัดส่งนี้ใช่ไหม?');
    if (!ok) return;

    const result = await deleteDeliveryAddress(id);
    if (!result.success) {
      showToast(result.message || 'ลบที่อยู่ไม่สำเร็จ', 'error');
      return;
    }

    const [defaultDelivery, nextAddresses] = await Promise.all([
      fetchDeliveryInfo(),
      fetchDeliveryAddresses(),
    ]);
    setDeliveryInfo(defaultDelivery);
    setDeliveryAddresses(nextAddresses);
    if (deliveryForm.id === id) setDeliveryForm(EMPTY_DELIVERY_FORM);
    showToast('ลบที่อยู่จัดส่งแล้ว', 'success');
  }

  async function toggleOrder(order: Order) {
    if (expandedOrder === order.order_id) {
      setExpandedOrder(null);
      return;
    }
    setExpandedOrder(order.order_id);
    if (orderDetails[order.order_id]) return;
    setLoadingOrder(order.order_id);
    const detail = await fetchOrder(order.order_id);
    setLoadingOrder(null);
    if (!detail) {
      showToast('โหลดรายละเอียดออเดอร์ไม่สำเร็จ', 'error');
      return;
    }
    setOrderDetails((prev) => ({ ...prev, [order.order_id]: detail }));
  }

  async function copyTracking(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast('คัดลอกเลขพัสดุแล้ว', 'success');
    } catch {
      showToast('คัดลอกไม่สำเร็จ', 'error');
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push('/');
  }

  if (loading || !user || !profile) return <ProfileSkeleton />;

  const filteredOrders = search.trim()
    ? orders.filter((order) => order.order_id.toLowerCase().includes(search.trim().toLowerCase()))
    : orders;

  const trackingOrders = filteredOrders.filter((order) => order.status !== 'cancelled');

  const actions = [
    {
      label: 'ข้อมูลจัดส่ง',
      icon: 'fa-location-dot',
      onClick: () => {
        setActiveModal('delivery');
        if (deliveryAddresses.length === 0) startNewDelivery();
      },
    },
    {
      label: 'ประวัติการสั่งซื้อ',
      icon: 'fa-receipt',
      onClick: () => setActiveModal('orders'),
    },
    {
      label: 'ติดตามสินค้า',
      icon: 'fa-truck-fast',
      onClick: () => setActiveModal('tracking'),
    },
  ];

  return (
    <>
      <section className="container pb-16">
        <div className="mx-auto max-w-4xl">
          <div className="glass p-6 text-center md:p-8">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            <button onClick={() => fileInputRef.current?.click()} className="group mx-auto mb-4 block">
              <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-light-moss/35 bg-black/30">
                {profile.avatar && !avatarBroken ? (
                  <NextImage
                    src={profile.avatar}
                    alt={profile.username}
                    fill
                    sizes="112px"
                    className="object-cover"
                    onError={() => setAvatarBroken(true)}
                    unoptimized
                  />
                ) : (
                  <i className="fa-solid fa-user text-4xl text-light-moss"></i>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-black/65 py-1 text-xs opacity-0 transition group-hover:opacity-100">เปลี่ยนรูป</span>
              </div>
            </button>

            {editingName ? (
              <form onSubmit={saveUsername} className="mx-auto flex max-w-sm gap-2">
                <input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white outline-none focus:border-light-moss"
                  autoFocus
                />
                <button className="btn-primary px-4 py-2">บันทึก</button>
              </form>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <h1 className="text-2xl font-bold">{profile.username}</h1>
                <button
                  onClick={() => {
                    setNewUsername(profile.username);
                    setEditingName(true);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-white/70"
                  aria-label="Edit username"
                >
                  <i className="fa-solid fa-pen"></i>
                </button>
              </div>
            )}

            <p className="mt-1 text-sm text-white/55">{profile.email || user.email}</p>
            {isAdmin ? (
              <Link href="/admin" className="mt-4 inline-flex rounded-full border border-dappled-gold/30 bg-dappled-gold/10 px-4 py-2 text-sm font-bold text-dappled-gold">
                <i className="fa-solid fa-shield-halved mr-2"></i>
                Admin Dashboard
              </Link>
            ) : null}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {actions.map((action) => (
              <button key={action.label} onClick={action.onClick} className="rounded-lg border border-light-moss/15 bg-black/25 p-5 text-left transition hover:border-light-moss/45 hover:bg-light-moss/10">
                <i className={`fa-solid ${action.icon} mb-4 text-2xl text-light-moss`}></i>
                <p className="font-bold text-white">{action.label}</p>
                <p className="mt-1 text-sm text-white/50">จัดการข้อมูลของคุณ</p>
              </button>
            ))}
          </div>

          <div className="mt-6 glass p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">ออเดอร์ล่าสุด</h2>
              <button onClick={handleSignOut} className="btn-secondary px-3 py-2 text-sm">
                <i className="fa-solid fa-right-from-bracket"></i>
                ออกจากระบบ
              </button>
            </div>
            {orders.slice(0, 3).length === 0 ? (
              <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">ยังไม่มีประวัติการสั่งซื้อ</p>
            ) : (
              <div className="space-y-3">
                {orders.slice(0, 3).map((order) => (
                  <OrderSummary key={order.order_id} order={order} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <Modal
        open={activeModal === 'delivery'}
        onClose={() => {
          setActiveModal(null);
          setEditingDelivery(false);
          setDeliveryError(null);
        }}
        title="ข้อมูลจัดส่ง"
        icon="fa-location-dot"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-white/55">ที่อยู่หลักจะถูกใช้ตอนสร้างคำสั่งซื้อ</p>
              {deliveryInfo ? <p className="mt-1 text-xs text-light-moss">ใช้อยู่: {deliveryInfo.label || 'ที่อยู่หลัก'}</p> : null}
            </div>
            <button onClick={startNewDelivery} className="btn-primary px-4 py-2 text-sm">
              <i className="fa-solid fa-plus"></i>
              เพิ่มที่อยู่
            </button>
          </div>

          {deliveryAddresses.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">
              ยังไม่มีที่อยู่จัดส่ง
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {deliveryAddresses.map((address) => (
                <article key={address.id} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold">{address.label || 'ที่อยู่จัดส่ง'}</p>
                        {address.is_default ? (
                          <span className="rounded-full border border-light-moss/35 bg-light-moss/15 px-2 py-0.5 text-xs font-bold text-light-moss">
                            ค่าเริ่มต้น
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-white/70">{address.full_name}</p>
                      <p className="text-sm text-white/70">{address.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditDelivery(address)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05]"
                      aria-label="Edit delivery address"
                    >
                      <i className="fa-solid fa-pen"></i>
                    </button>
                  </div>
                  <p className="text-sm leading-6 text-white/70">{address.address}</p>
                  {address.note ? <p className="mt-2 text-xs text-white/50">หมายเหตุ: {address.note}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!address.is_default ? (
                      <button
                        type="button"
                        onClick={() => makeDefaultDelivery(address.id)}
                        className="rounded-lg border border-light-moss/30 px-3 py-2 text-xs font-bold text-light-moss"
                      >
                        <i className="fa-solid fa-check mr-1"></i>
                        ตั้งเป็นหลัก
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeDelivery(address.id)}
                      className="rounded-lg border border-red-400/30 px-3 py-2 text-xs font-bold text-red-200"
                    >
                      <i className="fa-solid fa-trash mr-1"></i>
                      ลบ
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {editingDelivery ? (
            <form onSubmit={saveDelivery} className="space-y-4 rounded-lg border border-white/10 bg-black/20 p-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="form-group">
                  <label>ชื่อที่อยู่</label>
                  <input value={deliveryForm.label} onChange={(e) => setDeliveryForm({ ...deliveryForm, label: e.target.value })} placeholder="เช่น บ้าน, ที่ทำงาน" />
                </div>
                <div className="form-group">
                  <label>ชื่อผู้รับ</label>
                  <input value={deliveryForm.full_name} onChange={(e) => setDeliveryForm({ ...deliveryForm, full_name: e.target.value })} required />
                </div>
              </div>
              <div className="form-group">
                <label>เบอร์โทร</label>
                <input value={deliveryForm.phone} onChange={(e) => setDeliveryForm({ ...deliveryForm, phone: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>ที่อยู่</label>
                <textarea value={deliveryForm.address} onChange={(e) => setDeliveryForm({ ...deliveryForm, address: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>หมายเหตุ</label>
                <textarea value={deliveryForm.note} onChange={(e) => setDeliveryForm({ ...deliveryForm, note: e.target.value })} />
              </div>
              <label className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-sm">
                <input
                  type="checkbox"
                  checked={deliveryForm.is_default || deliveryAddresses.length === 0}
                  disabled={deliveryAddresses.length === 0}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, is_default: e.target.checked })}
                  className="h-4 w-4 accent-light-moss"
                />
                ใช้เป็นที่อยู่หลักตอนสั่งซื้อ
              </label>
              {deliveryError ? (
                <p className="rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">{deliveryError}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary flex-1" disabled={savingDelivery}>
                  {savingDelivery ? (
                    <><i className="fa-solid fa-circle-notch fa-spin"></i> กำลังบันทึก...</>
                  ) : (
                    <><i className="fa-solid fa-floppy-disk"></i> บันทึกข้อมูลจัดส่ง</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingDelivery(false);
                    setDeliveryError(null);
                  }}
                  className="btn-secondary px-4 py-2"
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </Modal>

      <Modal open={activeModal === 'orders'} onClose={() => setActiveModal(null)} title="ประวัติการสั่งซื้อ" icon="fa-receipt">
        <OrderList
          orders={filteredOrders}
          search={search}
          setSearch={setSearch}
          expandedOrder={expandedOrder}
          orderDetails={orderDetails}
          loadingOrder={loadingOrder}
          onToggle={toggleOrder}
          onCopyTracking={copyTracking}
        />
      </Modal>

      <Modal open={activeModal === 'tracking'} onClose={() => setActiveModal(null)} title="ติดตามสินค้า" icon="fa-truck-fast">
        <OrderList
          orders={trackingOrders}
          search={search}
          setSearch={setSearch}
          expandedOrder={expandedOrder}
          orderDetails={orderDetails}
          loadingOrder={loadingOrder}
          onToggle={toggleOrder}
          onCopyTracking={copyTracking}
          trackingOnly
        />
      </Modal>
    </>
  );
}

function OrderSummary({ order }: { order: Order }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] p-4">
      <div className="min-w-0">
        <p className="truncate font-mono text-sm font-bold">{order.order_id}</p>
        <p className="text-sm text-white/50">{formatDate(order.created_at)}</p>
      </div>
      <div className="text-right">
        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${STATUS_BADGE_CLASSES[order.status]}`}>
          {STATUS_LABELS[order.status]}
        </span>
        <p className="mt-1 font-bold text-dappled-gold">{formatMoney(order.total)}</p>
      </div>
    </div>
  );
}

function OrderList({
  orders,
  search,
  setSearch,
  expandedOrder,
  orderDetails,
  loadingOrder,
  onToggle,
  onCopyTracking,
  trackingOnly = false,
}: {
  orders: Order[];
  search: string;
  setSearch: (value: string) => void;
  expandedOrder: string | null;
  orderDetails: Record<string, Order>;
  loadingOrder: string | null;
  onToggle: (order: Order) => void;
  onCopyTracking: (value: string) => void;
  trackingOnly?: boolean;
}) {
  return (
    <div className="space-y-4">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="ค้นหา Order ID..."
        className="w-full rounded-lg border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-light-moss"
      />
      {orders.length === 0 ? (
        <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">ไม่พบออเดอร์</p>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const detail = orderDetails[order.order_id];
            const expanded = expandedOrder === order.order_id;
            const slipUrl = detail?.transfer_slip_view_url || detail?.transfer_slip_url || order.transfer_slip_url;
            const carrier = getCarrierOption(order.carrier);
            const trackingUrl = buildTrackingUrl(order.carrier, order.tracking_number);
            return (
              <article key={order.order_id} className="rounded-lg border border-white/10 bg-black/20">
                <button onClick={() => onToggle(order)} className="w-full p-4 text-left">
                  <OrderSummary order={order} />
                </button>
                {expanded ? (
                  <div className="border-t border-white/10 p-4">
                    {loadingOrder === order.order_id ? (
                      <div className="py-6 text-center"><span className="spinner"></span></div>
                    ) : (
                      <div className="space-y-4">
                        <OrderTimeline order={detail || order} />

                        {order.tracking_number ? (
                          <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/10 p-4">
                            <p className="text-sm text-white/55">เลขพัสดุ {carrier ? `(${carrier.label})` : ''}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <code className="rounded bg-black/30 px-3 py-2 font-bold text-cyan-200">{order.tracking_number}</code>
                              <button onClick={() => onCopyTracking(order.tracking_number || '')} className="btn-secondary px-3 py-2 text-sm">
                                <i className="fa-regular fa-copy"></i>
                                คัดลอก
                              </button>
                            </div>
                            {trackingUrl ? (
                              <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="btn-primary mt-3 px-4 py-2 text-sm">
                                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                                เช็คพัสดุ
                              </a>
                            ) : null}
                          </div>
                        ) : trackingOnly ? (
                          <p className="rounded-lg border border-white/10 bg-white/[0.03] p-4 text-center text-white/50">ยังไม่มีเลขพัสดุ</p>
                        ) : null}

                        {!trackingOnly ? (
                          <>
                            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                              <h3 className="mb-3 font-bold text-light-moss">รายการสินค้า</h3>
                              {(detail?.items || order.items || []).map((item) => (
                                <div key={item.id} className="flex justify-between border-b border-white/5 py-2 last:border-b-0">
                                  <span>{item.quantity}x {item.product_name}</span>
                                  <span className="font-semibold">{formatMoney(item.subtotal)}</span>
                                </div>
                              ))}
                              <div className="mt-3 space-y-1 text-right text-sm text-white/70">
                                <p>ค่าสินค้า: {formatMoney(order.subtotal)}</p>
                                <p>ค่าจัดส่ง: {formatMoney(order.shipping)}</p>
                                <p className="font-bold text-dappled-gold">ยอดสุทธิ: {formatMoney(order.total)}</p>
                              </div>
                            </div>

                            {slipUrl ? (
                              <div className="rounded-lg border border-teal-400/20 bg-teal-500/10 p-4">
                                <h3 className="mb-3 font-bold text-teal-200">สลิปโอนเงิน</h3>
                                <div className="relative mx-auto aspect-[3/4] max-w-xs overflow-hidden rounded-lg bg-black/30">
                                  <NextImage src={slipUrl} alt="Payment slip" fill sizes="320px" className="object-contain" unoptimized />
                                </div>
                                <p className="mt-2 text-xs text-white/55">อัปโหลดเมื่อ {formatDate(order.transfer_slip_uploaded_at)}</p>
                              </div>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
