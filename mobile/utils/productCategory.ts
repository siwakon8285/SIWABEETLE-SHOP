/**
 * Category mapping กลาง — ใช้ทั่วแอป (Home, ProductCard, Search)
 * ค่า id ต้องตรงกับ category ที่ Backend ส่งมาจริง
 */

export interface CategoryItem {
  id: string;
  label: string;
}

export const CATEGORIES: CategoryItem[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'adult', label: 'ตัวเต็มวัย' },
  { id: 'larva', label: 'ตัวอ่อน' },
  { id: 'set', label: 'ชุดเพาะพันธุ์' },
  { id: 'accessory', label: 'อุปกรณ์' },
];

/** แปลง raw category จาก Backend เป็น label ภาษาไทย */
export const getCategoryLabel = (category: string): string => {
  const found = CATEGORIES.find((c) => c.id === category);
  return found ? found.label : category;
};
