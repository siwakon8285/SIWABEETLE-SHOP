'use client';

import NextImage from 'next/image';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import {
  adminDeleteOrder,
  adminFetchOrders,
  adminGetOrder,
  adminReviewPaymentSlip,
  adminUpdateOrder,
} from '@/lib/api';
import {
  STATUS_LABELS,
  type AdminOrderDetails,
  type Order,
  type OrderStatus,
} from '@/types';
import { buildTrackingUrl, CARRIER_OPTIONS, getCarrierOption, ORDER_TIMELINE_STATUSES } from '@/lib/order-ui';

type TrackingEdit = {
  tracking_number: string;
  carrier: string;
};

type RejectionDialog = {
  orderId: string;
  reason: string;
} | null;

const STATUS_FLOW: OrderStatus[] = ORDER_TIMELINE_STATUSES;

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

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleString('th-TH') : '-';
}

function formatMoney(value: number) {
  return `${value.toLocaleString('th-TH')} บาท`;
}

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [details, setDetails] = useState<Record<string, AdminOrderDetails>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [trackingEdits, setTrackingEdits] = useState<Record<string, TrackingEdit>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState<string | null>(null);
  const [rejectionDialog, setRejectionDialog] = useState<RejectionDialog>(null);

  async function loadOrders() {
    setLoading(true);
    setOrders(await adminFetchOrders());
    setLoading(false);
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function toggleOrder(order: Order) {
    if (expanded === order.order_id) {
      setExpanded(null);
      return;
    }
    setExpanded(order.order_id);
    if (details[order.order_id]) return;

    setDetailLoading(order.order_id);
    const data = await adminGetOrder(order.order_id);
    setDetailLoading(null);
    if (!data) {
      showToast('โหลดรายละเอียดออเดอร์ไม่สำเร็จ', 'error');
      return;
    }
    setDetails((prev) => ({ ...prev, [order.order_id]: data }));
    setTrackingEdits((prev) => ({
      ...prev,
      [order.order_id]: {
        tracking_number: data.tracking_number || '',
        carrier: data.carrier || '',
      },
    }));
  }

  async function refreshOne(orderId: string) {
    const data = await adminGetOrder(orderId);
    if (data) {
      setDetails((prev) => ({ ...prev, [orderId]: data }));
      setTrackingEdits((prev) => ({
        ...prev,
        [orderId]: {
          tracking_number: data.tracking_number || '',
          carrier: data.carrier || '',
        },
      }));
    }
    await loadOrders();
  }

  async function updateStatus(orderId: string, status: OrderStatus) {
    const edit = trackingEdits[orderId];
    if (status === 'shipped' && (!edit?.tracking_number.trim() || !edit.carrier)) {
      showToast('กรุณากรอกเลขพัสดุและบริษัทขนส่งก่อนเปลี่ยนเป็นจัดส่งแล้ว', 'warning');
      return;
    }
    const updated = await adminUpdateOrder(orderId, {
      status,
      tracking_number: edit?.tracking_number,
      carrier: edit?.carrier,
    });
    if (!updated) {
      showToast('อัปเดตสถานะไม่สำเร็จ', 'error');
      return;
    }
    showToast('อัปเดตสถานะเรียบร้อย', 'success');
    await refreshOne(orderId);
  }

  async function saveTracking(orderId: string) {
    const edit = trackingEdits[orderId];
    if (!edit) return;
    if (edit.tracking_number.trim() && !edit.carrier) {
      showToast('กรุณาเลือกบริษัทขนส่งก่อนบันทึกเลขพัสดุ', 'warning');
      return;
    }
    const updated = await adminUpdateOrder(orderId, {
      tracking_number: edit.tracking_number.trim(),
      carrier: edit.carrier,
    });
    if (!updated) {
      showToast('บันทึกเลขพัสดุไม่สำเร็จ', 'error');
      return;
    }
    showToast('บันทึกเลขพัสดุเรียบร้อย', 'success');
    await refreshOne(orderId);
  }

  function openRejectSlip(orderId: string) {
    setRejectionDialog({ orderId, reason: '' });
  }

  async function rejectSlip(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rejectionDialog) return;
    const reason = rejectionDialog.reason.trim();
    if (!reason) {
      showToast('กรุณาระบุเหตุผลที่ปฏิเสธสลิป', 'warning');
      return;
    }
    const updated = await adminReviewPaymentSlip(rejectionDialog.orderId, false, reason);
    if (!updated) {
      showToast('ปฏิเสธสลิปไม่สำเร็จ', 'error');
      return;
    }
    const orderId = rejectionDialog.orderId;
    showToast('ปฏิเสธสลิปเรียบร้อย', 'success');
    setRejectionDialog(null);
    await refreshOne(orderId);
  }

  async function reviewSlip(orderId: string, approved: boolean) {
    if (!approved) {
      openRejectSlip(orderId);
      return;
    }
    const updated = await adminReviewPaymentSlip(orderId, true);
    if (!updated) {
      showToast('ยืนยันสลิปไม่สำเร็จ', 'error');
      return;
    }
    showToast('ยืนยันสลิปเรียบร้อย', 'success');
    await refreshOne(orderId);
  }

  async function deleteOrder(order: Order) {
    const confirmed = window.confirm(
      `เก็บออเดอร์ ${order.order_id} ออกจากรายการปกติ?\n\nข้อมูลออเดอร์และประวัติสต็อกจะยังถูกเก็บไว้สำหรับตรวจสอบย้อนหลัง`
    );
    if (!confirmed) return;
    const result = await adminDeleteOrder(order.order_id);
    if (!result.success) {
      showToast(result.message || 'เก็บออเดอร์ไม่สำเร็จ', 'error');
      return;
    }
    showToast('เก็บออเดอร์เรียบร้อย', 'success');
    setExpanded(null);
    setDetails((prev) => {
      const next = { ...prev };
      delete next[order.order_id];
      return next;
    });
    setTrackingEdits((prev) => {
      const next = { ...prev };
      delete next[order.order_id];
      return next;
    });
    await loadOrders();
  }

  const query = search.trim().toLowerCase();
  const filteredOrders = query
    ? orders.filter((order) => (
        order.order_id.toLowerCase().includes(query)
        || STATUS_LABELS[order.status].toLowerCase().includes(query)
        || order.status.toLowerCase().includes(query)
      ))
    : orders;

  return (
    <>
      <div className="glass p-5">
      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto]">
        <div>
          <h2 className="text-xl font-bold">จัดการออเดอร์</h2>
          <p className="text-sm text-white/55">ตรวจสลิป อัปเดตสถานะ และเพิ่มเลขพัสดุ</p>
        </div>
        <button onClick={loadOrders} className="btn-secondary px-3 py-2 text-sm">
          <i className="fa-solid fa-rotate"></i>
          รีเฟรช
        </button>
      </div>

      <div className="mb-5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหา Order ID หรือสถานะ..."
          className="w-full rounded-lg border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-light-moss"
        />
      </div>

      {loading ? (
        <div className="loading-center"><span className="spinner"></span></div>
      ) : filteredOrders.length === 0 ? (
        <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">ไม่พบออเดอร์</p>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const detail = details[order.order_id];
            const edit = trackingEdits[order.order_id] || { tracking_number: order.tracking_number || '', carrier: order.carrier || '' };
            const slipUrl = detail?.transfer_slip_view_url || detail?.transfer_slip_url || order.transfer_slip_url;
            const selectedCarrier = getCarrierOption(edit.carrier);
            const trackingUrl = buildTrackingUrl(edit.carrier, edit.tracking_number);
            const isExpanded = expanded === order.order_id;
            return (
              <article key={order.order_id} className="rounded-lg border border-white/10 bg-black/20">
                <button onClick={() => toggleOrder(order)} className="grid w-full gap-3 p-4 text-left md:grid-cols-[1fr_auto_auto] md:items-center">
                  <div>
                    <p className="font-mono text-sm font-bold text-white">{order.order_id}</p>
                    <p className="text-sm text-white/50">{formatDate(order.created_at)}</p>
                  </div>
                  <span
                    className={`w-fit rounded-full border px-3 py-1 text-xs font-bold ${STATUS_BADGE_CLASSES[order.status]}`}
                  >
                    {STATUS_LABELS[order.status]}
                  </span>
                  <p className="font-bold text-dappled-gold">{formatMoney(order.total)}</p>
                </button>

                {isExpanded ? (
                  <div className="border-t border-white/10 p-4">
                    {detailLoading === order.order_id ? (
                      <div className="py-8 text-center"><span className="spinner"></span></div>
                    ) : (
                      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
                        <div className="space-y-4">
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

                          {detail?.user || detail?.delivery ? (
                            <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/10 p-4">
                              <h3 className="mb-3 font-bold text-cyan-200">ข้อมูลผู้สั่งซื้อ</h3>
                              {detail.user ? <p className="text-sm">ผู้ใช้: {detail.user.username} {detail.user.email ? `(${detail.user.email})` : ''}</p> : null}
                              {detail.delivery ? (
                                <div className="mt-2 space-y-1 text-sm text-white/75">
                                  <p>ชื่อผู้รับ: {detail.delivery.full_name}</p>
                                  <p>โทร: {detail.delivery.phone}</p>
                                  <p>ที่อยู่: {detail.delivery.address}</p>
                                  {detail.delivery.note ? <p>หมายเหตุ: {detail.delivery.note}</p> : null}
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          <OrderTimeline order={detail || order} compact />

                          <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                            <h3 className="mb-3 font-bold text-light-moss">สถานะและพัสดุ</h3>
                            <div className="grid gap-3 md:grid-cols-2">
                              <select
                                value={edit.carrier}
                                onChange={(e) => setTrackingEdits((prev) => ({
                                  ...prev,
                                  [order.order_id]: { ...edit, carrier: e.target.value },
                                }))}
                                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white"
                              >
                                <option value="">เลือกขนส่ง</option>
                                {CARRIER_OPTIONS.map((carrier) => (
                                  <option key={carrier.value} value={carrier.value}>{carrier.label}</option>
                                ))}
                              </select>
                              <input
                                value={edit.tracking_number}
                                onChange={(e) => setTrackingEdits((prev) => ({
                                  ...prev,
                                  [order.order_id]: { ...edit, tracking_number: e.target.value },
                                }))}
                                placeholder="เลขพัสดุ"
                                className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white"
                              />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button onClick={() => saveTracking(order.order_id)} className="btn-secondary px-3 py-2 text-sm">
                                <i className="fa-solid fa-floppy-disk"></i>
                                บันทึกเลขพัสดุ
                              </button>
                              {STATUS_FLOW.map((status) => (
                                <button
                                  key={status}
                                  onClick={() => updateStatus(order.order_id, status)}
                                  className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                                    order.status === status
                                      ? 'border-light-moss bg-light-moss/15 text-light-moss'
                                      : 'border-white/10 bg-white/[0.03] text-white/65'
                                  }`}
                                >
                                  {STATUS_LABELS[status]}
                                </button>
                              ))}
                            </div>
                            {selectedCarrier && trackingUrl ? (
                              <a
                                href={trackingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-primary mt-3 px-4 py-2 text-sm"
                              >
                                <i className="fa-solid fa-arrow-up-right-from-square"></i>
                                เช็คพัสดุ
                              </a>
                            ) : null}
                          </div>
                        </div>

                        <aside className="space-y-4">
                          <div className="rounded-lg border border-teal-400/20 bg-teal-500/10 p-4">
                            <h3 className="mb-3 font-bold text-teal-200">สลิปโอนเงิน</h3>
                            {slipUrl ? (
                              <>
                                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-black/30">
                                  <NextImage src={slipUrl} alt="Payment slip" fill sizes="340px" className="object-contain" unoptimized />
                                </div>
                                <p className="mt-2 text-xs text-white/55">อัปโหลดเมื่อ {formatDate(order.transfer_slip_uploaded_at)}</p>
                                {order.status === 'pending_confirmation' ? (
                                  <div className="mt-3 grid grid-cols-2 gap-2">
                                    <button onClick={() => reviewSlip(order.order_id, true)} className="rounded-lg border border-green-400/35 bg-green-500/15 px-3 py-2 font-semibold text-green-200">
                                      <i className="fa-solid fa-check mr-2"></i>
                                      ยืนยัน
                                    </button>
                                    <button onClick={() => openRejectSlip(order.order_id)} className="rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-2 font-semibold text-red-200">
                                      <i className="fa-solid fa-xmark mr-2"></i>
                                      ปฏิเสธ
                                    </button>
                                  </div>
                                ) : null}
                              </>
                            ) : (
                              <p className="rounded-lg border border-white/10 bg-black/20 p-5 text-center text-white/50">ยังไม่มีสลิป</p>
                            )}
                            {order.payment_rejection_reason ? (
                              <p className="mt-3 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
                                เหตุผลปฏิเสธ: {order.payment_rejection_reason}
                              </p>
                            ) : null}
                          </div>

                          <button onClick={() => deleteOrder(order)} className="w-full rounded-lg border border-amber-400/40 bg-amber-500/10 px-4 py-3 font-semibold text-amber-100">
                            <i className="fa-solid fa-box-archive mr-2"></i>
                            เก็บออเดอร์
                          </button>
                        </aside>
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

      {rejectionDialog ? (
        <div className="fixed inset-0 z-[4000] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close rejection dialog"
            className="absolute inset-0 bg-black/70 backdrop-blur-md"
            onClick={() => setRejectionDialog(null)}
          />
          <form onSubmit={rejectSlip} className="glass relative w-full max-w-md p-5">
            <h2 className="text-lg font-bold text-red-100">ปฏิเสธสลิปโอนเงิน</h2>
            <p className="mt-1 text-sm text-white/60">ระบุเหตุผลเพื่อให้ลูกค้าแก้ไขและอัปโหลดสลิปใหม่ได้ถูกต้อง</p>
            <textarea
              value={rejectionDialog.reason}
              onChange={(e) => setRejectionDialog({ ...rejectionDialog, reason: e.target.value })}
              className="mt-4 min-h-32 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white outline-none focus:border-red-300"
              placeholder="เช่น ยอดเงินไม่ตรง หรือรูปสลิปไม่ชัด"
              autoFocus
              required
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRejectionDialog(null)} className="btn-secondary px-4 py-2">
                ยกเลิก
              </button>
              <button type="submit" className="rounded-lg border border-red-400/35 bg-red-500/15 px-4 py-2 font-semibold text-red-100">
                ยืนยันปฏิเสธ
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
