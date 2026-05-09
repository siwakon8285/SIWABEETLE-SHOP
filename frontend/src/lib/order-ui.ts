import { STATUS_LABELS, type OrderStatus } from '@/types';

export type CarrierOption = {
  value: string;
  label: string;
  trackingUrlBase?: string;
  aliases?: string[];
};

export const CARRIER_OPTIONS: CarrierOption[] = [
  {
    value: 'thailand_post',
    label: 'ไปรษณีย์ไทย',
    trackingUrlBase: 'https://track.thailandpost.co.th/?trackNumber=',
    aliases: ['thailand-post'],
  },
  {
    value: 'kerry',
    label: 'Kerry Express',
    trackingUrlBase: 'https://th.kerryexpress.com/th/track/?track=',
  },
  {
    value: 'flash',
    label: 'Flash Express',
    trackingUrlBase: 'https://www.flashexpress.co.th/tracking/?se=',
  },
  {
    value: 'jt',
    label: 'J&T Express',
    trackingUrlBase: 'https://www.jtexpress.co.th/index/query/gzquery.html?bills=',
    aliases: ['jnt'],
  },
  {
    value: 'other',
    label: 'ขนส่งอื่น ๆ',
  },
];

export const ORDER_TIMELINE_STATUSES: OrderStatus[] = [
  'pending_payment',
  'pending_confirmation',
  'confirmed',
  'preparing',
  'shipped',
];

export function getCarrierOption(value?: string) {
  return CARRIER_OPTIONS.find((carrier) => (
    carrier.value === value || carrier.aliases?.includes(value || '')
  ));
}

export function buildTrackingUrl(carrierValue?: string, trackingNumber?: string) {
  const carrier = getCarrierOption(carrierValue);
  const tracking = trackingNumber?.trim();
  if (!carrier?.trackingUrlBase || !tracking) return null;
  return `${carrier.trackingUrlBase}${encodeURIComponent(tracking)}`;
}

export function getOrderTimelineIndex(status: OrderStatus) {
  if (status === 'delivered') return ORDER_TIMELINE_STATUSES.indexOf('shipped');
  if (status === 'paid') return ORDER_TIMELINE_STATUSES.indexOf('confirmed');
  return ORDER_TIMELINE_STATUSES.indexOf(status);
}

export function getOrderTimelineLabel(status: OrderStatus) {
  return STATUS_LABELS[status];
}
