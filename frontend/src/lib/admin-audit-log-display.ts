import { STATUS_LABELS, type AuditLogDetails, type OrderStatus } from '../types';

const ACTION_LABELS: Record<string, string> = {
  archive_order: 'เก็บคำสั่งซื้อ',
  delete_order: 'ลบคำสั่งซื้อ',
  create_product: 'เพิ่มสินค้า',
  update_product: 'แก้ไขสินค้า',
  update_stock: 'ปรับสต็อกสินค้า',
  archive_product: 'เก็บสินค้า',
  delete_product: 'ลบสินค้า',
  update_order: 'อัปเดตคำสั่งซื้อ',
  approve_payment_slip: 'อนุมัติสลิปโอนเงิน',
  reject_payment_slip: 'ปฏิเสธสลิปโอนเงิน',
  '2fa_enabled': 'เปิดใช้งาน 2FA',
  '2fa_re_setup': 'ตั้งค่า 2FA ใหม่',
};

const TARGET_TYPE_LABELS: Record<string, string> = {
  admin: 'ผู้ดูแล',
  order: 'คำสั่งซื้อ',
  product: 'สินค้า',
};

const DETAIL_KEY_LABELS: Record<string, string> = {
  affected_product_ids: 'สินค้าที่เกี่ยวข้อง',
  approved: 'ผลตรวจสลิป',
  archived_status: 'สถานะหลังเก็บ',
  carrier: 'ขนส่ง',
  name: 'ชื่อสินค้า',
  new_stock: 'สต็อกใหม่',
  normalized_status: 'สถานะใหม่',
  proof_uploaded: 'มีหลักฐานสลิป',
  rejection_reason: 'เหตุผลที่ปฏิเสธ',
  restocked: 'คืนสต็อกแล้ว',
  status: 'สถานะที่ส่งมา',
  status_at_archive: 'สถานะก่อนเก็บ',
  status_at_deletion: 'สถานะตอนลบ',
  total: 'ยอดรวม',
  tracking: 'เลขพัสดุ',
  updates: 'รายการที่แก้ไข',
};

const CARRIER_LABELS: Record<string, string> = {
  flash: 'Flash Express',
  jt: 'J&T Express',
  kerry: 'Kerry Express',
  other: 'ขนส่งอื่น ๆ',
  thailand_post: 'ไปรษณีย์ไทย',
};

function isOrderStatus(value: string): value is OrderStatus {
  return value in STATUS_LABELS;
}

export function getAuditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

export function getAuditTargetTypeLabel(targetType: string): string {
  return TARGET_TYPE_LABELS[targetType] ?? targetType;
}

export function getAuditDetailKeyLabel(key: string): string {
  return DETAIL_KEY_LABELS[key] ?? key;
}

export function getAuditDetailValueDisplay(key: string, value: string): string {
  if (value === '[redacted]') {
    return 'ซ่อนข้อมูลอ่อนไหว';
  }

  if (value === 'true') {
    return key === 'approved' ? 'อนุมัติ' : 'ใช่';
  }

  if (value === 'false') {
    return key === 'approved' ? 'ปฏิเสธ' : 'ไม่ใช่';
  }

  if (isOrderStatus(value)) {
    return STATUS_LABELS[value];
  }

  if (key === 'carrier' && CARRIER_LABELS[value]) {
    return CARRIER_LABELS[value];
  }

  if (key === 'updates' && value === 'partial_update') {
    return 'แก้ไขข้อมูลสินค้า';
  }

  if (value === '[object]') {
    return 'ข้อมูลซ้อน';
  }

  return value;
}

export function getAuditLogSearchText(log: {
  action: string;
  target_type: string;
  target_id: string;
  admin_id: string;
  ip_address?: string | null;
  details?: AuditLogDetails | null;
}): string {
  const detailKeys = log.details ? Object.keys(log.details) : [];
  const translatedDetailKeys = detailKeys.map(getAuditDetailKeyLabel);

  return [
    log.action,
    getAuditActionLabel(log.action),
    log.target_type,
    getAuditTargetTypeLabel(log.target_type),
    log.target_id,
    log.admin_id,
    log.ip_address ?? '',
    ...detailKeys,
    ...translatedDetailKeys,
  ].join(' ').toLowerCase();
}
