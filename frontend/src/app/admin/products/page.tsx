'use client';

import NextImage from 'next/image';
import { useEffect, useState } from 'react';
import { useToast } from '@/components/Toast';
import { adminCreateProduct, adminDeleteProduct, adminUpdateProduct, adminUpdateStock, fetchProducts } from '@/lib/api';
import { CATEGORY_LABELS, type Product } from '@/types';

type ProductFormState = {
  name: string;
  category: Product['category'];
  price: number;
  image: string;
  stock: number;
  description: string;
  additional_info: string;
};

type InventoryFilter = 'all' | 'low' | 'out';

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: 'adult',
  price: 0,
  image: '',
  stock: 0,
  description: '',
  additional_info: '',
};

const PRODUCT_CATEGORIES: Product['category'][] = ['adult', 'larva', 'set', 'accessory'];
const LOW_STOCK_THRESHOLD = 5;

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [editing, setEditing] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inventoryFilter, setInventoryFilter] = useState<InventoryFilter>('all');
  const [stockEdits, setStockEdits] = useState<Record<number, string>>({});
  const [stockSavingId, setStockSavingId] = useState<number | null>(null);

  async function loadProducts() {
    setLoading(true);
    setProducts(await fetchProducts());
    setLoading(false);
  }

  useEffect(() => {
    loadProducts();
  }, []);

  function startEdit(product: Product) {
    setEditing(product);
    setForm({
      name: product.name,
      category: product.category,
      price: product.price,
      image: product.image,
      stock: product.stock,
      description: product.description || '',
      additional_info: product.additional_info || '',
    });
  }

  function resetForm() {
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  async function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('กรุณาเลือกไฟล์รูปภาพ', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === 'string') {
        setForm((prev) => ({ ...prev, image: result }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.price <= 0) {
      showToast('ราคาต้องมากกว่า 0', 'warning');
      return;
    }
    if (form.stock < 0) {
      showToast('สต็อกต้องไม่ติดลบ', 'warning');
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      image: form.image.trim(),
      stock: Number(form.stock),
      description: form.description.trim(),
      additional_info: form.additional_info.trim(),
    };
    const saved = editing
      ? await adminUpdateProduct(editing.id, payload)
      : await adminCreateProduct(payload);
    setSaving(false);

    if (!saved) {
      showToast(editing ? 'แก้ไขสินค้าไม่สำเร็จ' : 'เพิ่มสินค้าไม่สำเร็จ', 'error');
      return;
    }

    showToast(editing ? 'แก้ไขสินค้าเรียบร้อย' : 'เพิ่มสินค้าเรียบร้อย', 'success');
    resetForm();
    await loadProducts();
  }

  async function saveStock(product: Product, nextStock: number) {
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      showToast('สต็อกต้องเป็นจำนวนเต็มและไม่ติดลบ', 'warning');
      return;
    }

    setStockSavingId(product.id);
    const updated = await adminUpdateStock(product.id, nextStock);
    setStockSavingId(null);

    if (!updated) {
      showToast('อัปเดตสต็อกไม่สำเร็จ', 'error');
      return;
    }

    setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setStockEdits((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    showToast('อัปเดตสต็อกเรียบร้อย', 'success');
  }

  function productStockState(product: Product) {
    if (product.stock === 0) return 'out';
    if (product.stock <= LOW_STOCK_THRESHOLD) return 'low';
    return 'normal';
  }

  const inventoryStats = products.reduce(
    (stats, product) => {
      const stockState = productStockState(product);
      if (stockState === 'out') stats.out += 1;
      if (stockState === 'low') stats.low += 1;
      return stats;
    },
    { low: 0, out: 0 },
  );

  const filteredProducts = products.filter((product) => {
    const stockState = productStockState(product);
    if (inventoryFilter === 'low') return stockState === 'low';
    if (inventoryFilter === 'out') return stockState === 'out';
    return true;
  });

  async function handleDelete(product: Product) {
    if (!window.confirm(`เก็บสินค้า "${product.name}" ออกจากหน้าร้าน?\n\nข้อมูลสินค้าและประวัติสต็อกจะยังถูกเก็บไว้สำหรับตรวจสอบย้อนหลัง`)) return;
    const ok = await adminDeleteProduct(product.id);
    if (!ok) {
      showToast('เก็บสินค้าไม่สำเร็จ', 'error');
      return;
    }
    showToast('เก็บสินค้าเรียบร้อย', 'success');
    await loadProducts();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <form onSubmit={handleSubmit} className="glass p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{editing ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}</h2>
          {editing ? (
            <button type="button" onClick={resetForm} className="btn-secondary px-3 py-2 text-sm">
              ยกเลิก
            </button>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="form-group">
            <label>ชื่อสินค้า</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label>หมวดหมู่</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Product['category'] })}>
                {PRODUCT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>สต็อก</label>
              <input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} required />
            </div>
          </div>

          <div className="form-group">
            <label>ราคา</label>
            <input type="number" min={0} step="1" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required />
          </div>

          <div className="form-group">
            <label>รูปสินค้า</label>
            <input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="URL หรือ data image" required />
            <input type="file" accept="image/*" onChange={handleImageFile} className="mt-2" />
          </div>

          {form.image ? (
            <div className="relative aspect-video overflow-hidden rounded-lg border border-white/10 bg-black/25">
              <NextImage src={form.image} alt="Product preview" fill sizes="420px" className="object-cover" unoptimized />
            </div>
          ) : null}

          <div className="form-group">
            <label>รายละเอียด</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <div className="form-group">
            <label>ข้อมูลเพิ่มเติม</label>
            <textarea value={form.additional_info} onChange={(e) => setForm({ ...form, additional_info: e.target.value })} />
          </div>

          <button className="btn-primary w-full" disabled={saving}>
            {saving ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-floppy-disk"></i>}
            {editing ? 'บันทึกสินค้า' : 'เพิ่มสินค้า'}
          </button>
        </div>
      </form>

      <div className="glass p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">รายการสินค้า</h2>
          <button onClick={loadProducts} className="btn-secondary px-3 py-2 text-sm">
            <i className="fa-solid fa-rotate"></i>
            รีเฟรช
          </button>
        </div>

        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setInventoryFilter('all')}
            className={`rounded-lg border px-4 py-3 text-left ${inventoryFilter === 'all' ? 'border-light-moss bg-light-moss/15 text-light-moss' : 'border-white/10 bg-black/20 text-white/70'}`}
          >
            <span className="block text-xs">ทั้งหมด</span>
            <span className="text-xl font-bold">{products.length.toLocaleString('th-TH')}</span>
          </button>
          <button
            type="button"
            onClick={() => setInventoryFilter('low')}
            className={`rounded-lg border px-4 py-3 text-left ${inventoryFilter === 'low' ? 'border-amber-300 bg-amber-500/15 text-amber-100' : 'border-white/10 bg-black/20 text-white/70'}`}
          >
            <span className="block text-xs">ใกล้หมด</span>
            <span className="text-xl font-bold">{inventoryStats.low.toLocaleString('th-TH')}</span>
          </button>
          <button
            type="button"
            onClick={() => setInventoryFilter('out')}
            className={`rounded-lg border px-4 py-3 text-left ${inventoryFilter === 'out' ? 'border-red-300 bg-red-500/15 text-red-100' : 'border-white/10 bg-black/20 text-white/70'}`}
          >
            <span className="block text-xs">หมดสต็อก</span>
            <span className="text-xl font-bold">{inventoryStats.out.toLocaleString('th-TH')}</span>
          </button>
        </div>

        {loading ? (
          <div className="loading-center"><span className="spinner"></span></div>
        ) : products.length === 0 ? (
          <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">ยังไม่มีสินค้า</p>
        ) : filteredProducts.length === 0 ? (
          <p className="rounded-lg border border-white/10 bg-white/[0.03] p-6 text-center text-white/55">ไม่พบสินค้าตามตัวกรองนี้</p>
        ) : (
          <div className="grid gap-3">
            {filteredProducts.map((product) => {
              const stockState = productStockState(product);
              const draftStock = stockEdits[product.id] ?? String(product.stock);
              return (
                <div key={product.id} className="grid gap-4 rounded-lg border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[96px_1fr_auto] md:items-center">
                  <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-black/30">
                    <NextImage src={product.image} alt={product.name} fill sizes="96px" className="object-cover" unoptimized />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-white">{product.name}</p>
                      {stockState === 'out' ? (
                        <span className="rounded-full border border-red-300/40 bg-red-500/15 px-2 py-1 text-xs font-bold text-red-100">หมดสต็อก</span>
                      ) : stockState === 'low' ? (
                        <span className="rounded-full border border-amber-300/40 bg-amber-500/15 px-2 py-1 text-xs font-bold text-amber-100">ใกล้หมด</span>
                      ) : null}
                    </div>
                    <p className="text-sm text-white/55">{CATEGORY_LABELS[product.category]} · stock {product.stock.toLocaleString('th-TH')}</p>
                    <p className="mt-1 font-bold text-dappled-gold">{product.price.toLocaleString('th-TH')} บาท</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveStock(product, Math.max(0, product.stock - 1))}
                        className="btn-secondary h-10 w-10 px-0"
                        disabled={stockSavingId === product.id}
                        aria-label="ลดสต็อก"
                      >
                        <i className="fa-solid fa-minus"></i>
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={draftStock}
                        onChange={(e) => setStockEdits((prev) => ({ ...prev, [product.id]: e.target.value }))}
                        className="h-10 w-24 rounded-lg border border-white/15 bg-black/30 px-3 text-white"
                        aria-label="จำนวนสต็อก"
                      />
                      <button
                        type="button"
                        onClick={() => saveStock(product, Number(draftStock))}
                        className="btn-primary h-10 px-3 text-sm"
                        disabled={stockSavingId === product.id}
                      >
                        {stockSavingId === product.id ? <i className="fa-solid fa-circle-notch fa-spin"></i> : <i className="fa-solid fa-check"></i>}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveStock(product, product.stock + 1)}
                        className="btn-secondary h-10 w-10 px-0"
                        disabled={stockSavingId === product.id}
                        aria-label="เพิ่มสต็อก"
                      >
                        <i className="fa-solid fa-plus"></i>
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2 md:justify-end">
                    <button onClick={() => startEdit(product)} className="btn-secondary px-3 py-2 text-sm">
                      <i className="fa-solid fa-pen"></i>
                      แก้ไข
                    </button>
                    <button onClick={() => handleDelete(product)} className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-100">
                      <i className="fa-solid fa-box-archive mr-2"></i>
                      เก็บ
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
