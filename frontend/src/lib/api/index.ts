// ==========================================
// API Barrel Export — Backward Compatibility
// import { fetchProducts, adminCreateProduct } from '@/lib/api'
// ==========================================

// User-facing domains
export * from './products';
export * from './orders';
export * from './payment';
export * from './delivery';
export * from './wishlist';
export * from './profile';
export * from './notifications';

// Admin domains
export * from './admin/products';
export * from './admin/orders';
export * from './admin/analytics';
export * from './admin/two-factor';
export * from './admin/audit-logs';
export * from './admin/maintenance';
