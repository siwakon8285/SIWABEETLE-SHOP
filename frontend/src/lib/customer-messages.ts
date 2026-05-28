import type { AppNotification } from '../types';

export interface CheckoutErrorDetails {
  message: string;
  stockProductName: string | null;
  canRetry: boolean;
}

type SlipFileLike = Pick<File, 'type' | 'size'>;

const NETWORK_ERROR_MESSAGE =
  'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจอินเทอร์เน็ตแล้วลองสร้างคำสั่งซื้ออีกครั้ง';
const TEMPORARY_CHECKOUT_ERROR_MESSAGE =
  'ระบบสั่งซื้อขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง หากยังไม่สำเร็จให้ติดต่อร้านค้า';
const SUPPORTED_SLIP_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function isNetworkError(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes('failed to fetch')
    || normalized.includes('network request failed')
    || normalized.includes('networkerror')
    || normalized.includes('err_failed');
}

function isGenericServerError(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes('database operation failed')
    || normalized.includes('internal server error')
    || normalized.includes('error 500')
    || normalized.includes('invalid json response');
}

function findStockProductName(message: string, productNames: string[]): string | null {
  const directMatch = productNames.find(name => message.includes(name));
  if (directMatch) return directMatch;

  const match = message.match(/สินค้า\s+(.+?)\s+มีสต็อกไม่เพียงพอ/);
  return match?.[1]?.trim() || null;
}

export function getCheckoutErrorDetails(
  rawMessage: string,
  productNames: string[],
): CheckoutErrorDetails {
  const message = rawMessage.trim() || TEMPORARY_CHECKOUT_ERROR_MESSAGE;
  const stockProductName = findStockProductName(message, productNames);

  if (stockProductName) {
    return {
      message,
      stockProductName,
      canRetry: false,
    };
  }

  if (isNetworkError(message)) {
    return {
      message: NETWORK_ERROR_MESSAGE,
      stockProductName: null,
      canRetry: true,
    };
  }

  if (isGenericServerError(message)) {
    return {
      message: TEMPORARY_CHECKOUT_ERROR_MESSAGE,
      stockProductName: null,
      canRetry: true,
    };
  }

  return {
    message,
    stockProductName: null,
    canRetry: true,
  };
}

export function getCustomerApiErrorMessage(rawMessage: string, fallback: string): string {
  const message = rawMessage.trim();
  if (!message) return fallback;
  if (isNetworkError(message)) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง';
  if (message.toLowerCase().includes('payment slip upload failed')) {
    return 'อัปโหลดสลิปไม่สำเร็จ กรุณาตรวจไฟล์แล้วลองใหม่อีกครั้ง';
  }
  if (isGenericServerError(message)) return fallback;
  return message;
}

export function getSlipFileValidationError(file: SlipFileLike): string | null {
  if (!SUPPORTED_SLIP_IMAGE_TYPES.has(file.type)) {
    return 'รองรับเฉพาะไฟล์รูปภาพสลิป เช่น JPG, PNG หรือ WebP';
  }

  if (file.size > 5 * 1024 * 1024) {
    return 'รูปสลิปมีขนาดใหญ่เกินไป กรุณาอัปโหลดไฟล์ไม่เกิน 5MB';
  }

  return null;
}

function getOrderIdFromMessage(message: string, pattern: RegExp): string | null {
  const match = message.match(pattern);
  return match?.[1]?.trim() || null;
}

export function formatCustomerNotification(notification: AppNotification): AppNotification {
  const orderCreatedId = getOrderIdFromMessage(
    notification.message,
    /^Order\s+(.+?)\s+was created and is waiting for payment$/i,
  );
  if (notification.title === 'Order created' && orderCreatedId) {
    return {
      ...notification,
      title: 'สร้างคำสั่งซื้อแล้ว',
      message: `ออเดอร์ ${orderCreatedId} รอชำระเงินผ่าน PromptPay`,
    };
  }

  const paymentConfirmedId = getOrderIdFromMessage(
    notification.message,
    /^Order\s+(.+?)\s+payment was confirmed$/i,
  );
  if (notification.title === 'Payment confirmed' && paymentConfirmedId) {
    return {
      ...notification,
      title: 'ยืนยันการชำระเงินแล้ว',
      message: `ออเดอร์ ${paymentConfirmedId} ยืนยันการชำระเงินแล้ว ร้านจะเตรียมจัดส่งต่อไป`,
    };
  }

  const rejectedMatch = notification.message.match(
    /^Order\s+(.+?)\s+payment slip was rejected:\s*(.+)$/i,
  );
  if (notification.title === 'Payment slip rejected' && rejectedMatch) {
    const orderId = rejectedMatch[1].trim();
    const reason = rejectedMatch[2].trim() || 'กรุณาอัปโหลดสลิปใหม่';
    return {
      ...notification,
      title: 'สลิปไม่ผ่านการตรวจสอบ',
      message: `ออเดอร์ ${orderId} สลิปไม่ผ่าน: ${reason}`,
    };
  }

  if (notification.title === 'New order') {
    return {
      ...notification,
      title: 'มีออเดอร์ใหม่',
      message: notification.message.replace(/^Order\s+(.+?)\s+was created and is waiting for payment$/i, 'ออเดอร์ $1 รอชำระเงิน'),
    };
  }

  if (notification.title === 'New payment slip') {
    return {
      ...notification,
      title: 'มีสลิปใหม่รอตรวจ',
      message: notification.message.replace(/^Order\s+(.+?)\s+uploaded a payment slip for review$/i, 'ออเดอร์ $1 อัปโหลดสลิปโอนเงินแล้ว'),
    };
  }

  return notification;
}
