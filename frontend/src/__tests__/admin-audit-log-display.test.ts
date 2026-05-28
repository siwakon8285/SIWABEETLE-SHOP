import { describe, expect, it } from 'vitest';
import {
  getAuditActionLabel,
  getAuditDetailKeyLabel,
  getAuditDetailValueDisplay,
  getAuditLogSearchText,
  getAuditTargetTypeLabel,
} from '../lib/admin-audit-log-display';

describe('admin audit log display helpers', () => {
  it('translates common admin audit actions and targets to Thai', () => {
    expect(getAuditActionLabel('archive_order')).toBe('เก็บคำสั่งซื้อ');
    expect(getAuditActionLabel('update_stock')).toBe('ปรับสต็อกสินค้า');
    expect(getAuditTargetTypeLabel('order')).toBe('คำสั่งซื้อ');
  });

  it('translates detail keys and common values', () => {
    expect(getAuditDetailKeyLabel('status_at_archive')).toBe('สถานะก่อนเก็บ');
    expect(getAuditDetailValueDisplay('status_at_archive', 'shipped')).toBe('จัดส่งพัสดุให้ขนส่งแล้ว');
    expect(getAuditDetailValueDisplay('restocked', 'false')).toBe('ไม่ใช่');
    expect(getAuditDetailValueDisplay('approved', 'true')).toBe('อนุมัติ');
    expect(getAuditDetailValueDisplay('carrier', 'jt')).toBe('J&T Express');
    expect(getAuditDetailValueDisplay('transfer_slip_url', '[redacted]')).toBe('ซ่อนข้อมูลอ่อนไหว');
  });

  it('keeps Thai labels searchable without changing raw audit values', () => {
    const text = getAuditLogSearchText({
      action: 'archive_order',
      target_type: 'order',
      target_id: 'order-1',
      admin_id: 'admin-1',
      details: {
        status_at_archive: 'shipped',
      },
    });

    expect(text).toContain('archive_order');
    expect(text).toContain('เก็บคำสั่งซื้อ');
    expect(text).toContain('สถานะก่อนเก็บ');
  });
});
