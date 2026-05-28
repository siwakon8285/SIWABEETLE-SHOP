import { describe, expect, it } from 'vitest';
import {
  formatCustomerNotification,
  getCheckoutErrorDetails,
  getCustomerApiErrorMessage,
  getSlipFileValidationError,
} from '../lib/customer-messages';
import { STATUS_LABELS } from '../types';
import type { AppNotification } from '../types';

const notificationBase: AppNotification = {
  id: 'notif-1',
  user_id: 'user-1',
  title: 'Order created',
  message: 'Order ORD-123 was created and is waiting for payment',
  order_id: 'order-uuid',
  is_read: false,
  created_at: '2026-05-28T10:00:00Z',
};

describe('customer communication messages', () => {
  it('keeps stock checkout errors clear and identifies the product name', () => {
    const result = getCheckoutErrorDetails(
      'สินค้า กล่องเลี้ยงด้วง มีสต็อกไม่เพียงพอ (เหลือ 0 ชิ้น)',
      ['กล่องเลี้ยงด้วง', 'เจลเลี้ยงด้วง'],
    );

    expect(result.message).toBe('สินค้า กล่องเลี้ยงด้วง มีสต็อกไม่เพียงพอ (เหลือ 0 ชิ้น)');
    expect(result.stockProductName).toBe('กล่องเลี้ยงด้วง');
    expect(result.canRetry).toBe(false);
  });

  it('turns checkout network failures into a retryable customer message', () => {
    const result = getCheckoutErrorDetails('Failed to fetch', ['กล่องเลี้ยงด้วง']);

    expect(result.message).toBe('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองสร้างคำสั่งซื้ออีกครั้ง');
    expect(result.canRetry).toBe(true);
  });

  it('turns generic database errors into a safe customer message', () => {
    const result = getCheckoutErrorDetails('Database operation failed', ['กล่องเลี้ยงด้วง']);

    expect(result.message).toBe('ระบบสั่งซื้อขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง หากยังไม่สำเร็จให้ติดต่อร้านค้า');
    expect(result.canRetry).toBe(true);
  });

  it('explains invalid slip files before upload', () => {
    expect(getSlipFileValidationError({ type: 'application/pdf', size: 1024 })).toBe(
      'รองรับเฉพาะไฟล์รูปภาพสลิป เช่น JPG, PNG หรือ WebP',
    );
    expect(getSlipFileValidationError({ type: 'image/svg+xml', size: 1024 })).toBe(
      'รองรับเฉพาะไฟล์รูปภาพสลิป เช่น JPG, PNG หรือ WebP',
    );
    expect(getSlipFileValidationError({ type: 'image/png', size: 6 * 1024 * 1024 })).toBe(
      'รูปสลิปมีขนาดใหญ่เกินไป กรุณาอัปโหลดไฟล์ไม่เกิน 5MB',
    );
  });

  it('turns backend slip upload failures into Thai customer copy', () => {
    expect(
      getCustomerApiErrorMessage(
        'Payment slip upload failed',
        'ส่งสลิปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      ),
    ).toBe('อัปโหลดสลิปไม่สำเร็จ กรุณาตรวจไฟล์แล้วลองใหม่อีกครั้ง');
  });

  it('formats legacy English order notifications into Thai display copy', () => {
    const formatted = formatCustomerNotification(notificationBase);

    expect(formatted.title).toBe('สร้างคำสั่งซื้อแล้ว');
    expect(formatted.message).toBe('ออเดอร์ ORD-123 รอชำระเงินผ่าน PromptPay');
  });

  it('keeps order status values unchanged while using customer-friendly Thai labels', () => {
    expect(STATUS_LABELS.pending_confirmation).toBe('รอตรวจสลิป');
    expect(STATUS_LABELS.preparing).toBe('กำลังแพ็คสินค้า');
    expect(STATUS_LABELS.shipped).toBe('จัดส่งพัสดุให้ขนส่งแล้ว');
  });
});
