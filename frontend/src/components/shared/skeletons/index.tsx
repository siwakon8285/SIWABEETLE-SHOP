// Skeleton Pulse Block — ใช้ซ้ำได้ทุกที่ (สีเข้ากับ dark forest theme)
interface SkeletonBlockProps {
  className?: string;
}

const SkeletonBlock = ({ className = '' }: SkeletonBlockProps) => (
  <div className={`animate-pulse rounded-lg bg-white/[0.07] ${className}`} />
);

// ========================================
// ProductCardSkeleton — จำลอง ProductCard
// ========================================
export function ProductCardSkeleton() {
  return (
    <div className="product-card pointer-events-none">
      {/* รูปสินค้า — aspect-ratio 1:1 เหมือน product-card-image-wrapper */}
      <div className="product-card-image-wrapper">
        <SkeletonBlock className="absolute inset-0 rounded-none" />
      </div>

      {/* เนื้อหาใต้รูป */}
      <div className="product-card-body">
        {/* หมวดหมู่ */}
        <SkeletonBlock className="h-[22px] w-[80px] rounded-full mb-[10px]" />
        {/* ชื่อสินค้า */}
        <SkeletonBlock className="h-[18px] w-[85%] mb-[8px]" />
        {/* สต็อก */}
        <SkeletonBlock className="h-[14px] w-[60%] mb-[10px]" />
        {/* คำอธิบาย */}
        <SkeletonBlock className="h-[12px] w-full mb-[6px]" />
        <SkeletonBlock className="h-[12px] w-[70%] mb-[10px]" />
        {/* ราคา */}
        <SkeletonBlock className="h-[24px] w-[120px] mb-[15px]" />
        {/* ปุ่มเพิ่มตะกร้า + wishlist */}
        <div className="product-card-actions">
          <SkeletonBlock className="h-[42px] flex-1 rounded-[16px]" />
          <SkeletonBlock className="h-[42px] w-[42px] rounded-[8px] flex-shrink-0" />
        </div>
      </div>
    </div>
  );
}

// ========================================
// ProductGridSkeleton — Grid 8 cards
// ========================================
interface ProductGridSkeletonProps {
  count?: number;
}

export function ProductGridSkeleton({ count = 8 }: ProductGridSkeletonProps) {
  return (
    <div className="product-grid">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ========================================
// OrderItemSkeleton — แถวสรุป Order 1 รายการ
// ========================================
export function OrderItemSkeleton() {
  return (
    <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.05] animate-pulse">
      {/* ไอคอนออเดอร์ */}
      <SkeletonBlock className="h-10 w-10 rounded-full flex-shrink-0" />
      {/* ข้อมูลหลัก */}
      <div className="flex-1 space-y-2">
        <SkeletonBlock className="h-[14px] w-[55%]" />
        <SkeletonBlock className="h-[12px] w-[35%]" />
      </div>
      {/* ราคา + สถานะ */}
      <div className="flex flex-col items-end gap-2">
        <SkeletonBlock className="h-[16px] w-[80px]" />
        <SkeletonBlock className="h-[22px] w-[65px] rounded-full" />
      </div>
    </div>
  );
}

// ========================================
// OrderListSkeleton — รายการ Order หลายแถว
// ========================================
interface OrderListSkeletonProps {
  count?: number;
}

export function OrderListSkeleton({ count = 4 }: OrderListSkeletonProps) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <OrderItemSkeleton key={i} />
      ))}
    </div>
  );
}

// ========================================
// ProfileSkeleton — หน้า Profile ทั้งหมด
// ========================================
export function ProfileSkeleton() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center pt-[120px] px-5 animate-pulse">
      {/* Avatar */}
      <SkeletonBlock className="h-[110px] w-[110px] rounded-full mb-4" />

      {/* ชื่อผู้ใช้ */}
      <SkeletonBlock className="h-[22px] w-[180px] mb-2" />
      {/* อีเมล */}
      <SkeletonBlock className="h-[14px] w-[220px] mb-6" />

      {/* ปุ่ม action grid 2x2 */}
      <div className="grid grid-cols-2 gap-4 w-full max-w-[500px] mb-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonBlock key={i} className="h-[120px] rounded-2xl" />
        ))}
      </div>

      {/* รายการออเดอร์ล่าสุด */}
      <div className="w-full max-w-[700px]">
        <SkeletonBlock className="h-[18px] w-[140px] mb-4" />
        <OrderListSkeleton count={3} />
      </div>
    </div>
  );
}
