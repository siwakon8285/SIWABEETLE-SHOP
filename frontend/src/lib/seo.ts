export const SITE_NAME = 'Siwabeetle Shop';

export const SITE_DESCRIPTION =
  'ร้านขายด้วงกว่าง ด้วงคีม ตัวอ่อน และอุปกรณ์การเลี้ยงครบวงจร พร้อมระบบสั่งซื้อและชำระเงินออนไลน์';

const DEFAULT_PRODUCTION_SITE_URL = 'https://siwabeetle-shop.vercel.app';

function normalizeUrl(value: string): string {
  const withProtocol = value.startsWith('http://') || value.startsWith('https://')
    ? value
    : `https://${value}`;
  return new URL(withProtocol).origin;
}

export function getSiteUrl(): string {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (configuredUrl) return normalizeUrl(configuredUrl);
  if (process.env.NODE_ENV === 'development') return 'http://localhost:3000';
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function absoluteUrl(path: string): string {
  return new URL(path, getSiteUrl()).toString();
}

export function buildTitle(title?: string): string {
  return title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | ร้านขายด้วงและอุปกรณ์คุณภาพ`;
}
