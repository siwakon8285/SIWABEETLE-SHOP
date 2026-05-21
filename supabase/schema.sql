-- ==========================================
-- Siwabeetle Shop - Supabase Database Schema
-- ==========================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- PROFILES (extends Supabase Auth)
-- ==========================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    username VARCHAR(50) UNIQUE NOT NULL,
    email TEXT,
    avatar TEXT DEFAULT 'beetle_avatar.png',
    role VARCHAR(20) DEFAULT 'customer', -- customer, admin
    totp_secret TEXT,
    totp_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- PRODUCTS
-- ==========================================
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL, -- adult, larva, set, accessory
    price DECIMAL(10, 2) NOT NULL,
    image TEXT NOT NULL,
    stock INTEGER DEFAULT 0,
    description TEXT,
    additional_info TEXT,
    is_featured BOOLEAN DEFAULT false,
    is_new BOOLEAN DEFAULT false,
    is_bestseller BOOLEAN DEFAULT false,
    gallery_images TEXT[], -- Array of image URLs
    archived_at TIMESTAMPTZ,
    archived_by UUID REFERENCES profiles (id),
    archive_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- ORDERS
-- ==========================================
CREATE TABLE IF NOT EXISTS orders (
    id UUID DEFAULT uuid_generate_v4 () PRIMARY KEY,
    order_id VARCHAR(50) UNIQUE NOT NULL, -- UUID v4
    user_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    shipping DECIMAL(10, 2) DEFAULT 100.00,
    total DECIMAL(10, 2) NOT NULL,
    status VARCHAR(30) DEFAULT 'pending_payment',
    -- statuses: pending_payment, pending_confirmation, confirmed, preparing, shipped, delivered, cancelled
    tracking_number VARCHAR(100),
    carrier VARCHAR(50),
    note TEXT,
    payment_amount DECIMAL(10, 2),
    paid_at TIMESTAMPTZ,
    transfer_slip_url TEXT,
    transfer_slip_uploaded_at TIMESTAMPTZ,
    payment_rejection_reason TEXT,
    snapshot_name TEXT,
    snapshot_phone TEXT,
    snapshot_address TEXT,
    snapshot_note TEXT,
    archived_at TIMESTAMPTZ,
    archived_by UUID REFERENCES profiles (id),
    archive_reason TEXT,
    stock_restored_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- ORDER ITEMS
-- ==========================================
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id UUID REFERENCES orders (id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products (id),
    product_name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    quantity INTEGER NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL
);

-- ==========================================
-- DELIVERY INFO
-- ==========================================
CREATE TABLE IF NOT EXISTS delivery_info (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES profiles (id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT 'ที่อยู่หลัก',
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    note TEXT,
    is_default BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS delivery_info_one_default_per_user
    ON delivery_info (user_id)
    WHERE is_default;

CREATE INDEX IF NOT EXISTS delivery_info_user_updated_idx
    ON delivery_info (user_id, updated_at DESC, id DESC);

-- ==========================================
-- WISHLIST
-- ==========================================
CREATE TABLE IF NOT EXISTS wishlist (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES profiles (id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, product_id)
);

-- ==========================================
-- STOCK NOTIFICATIONS
-- ==========================================
CREATE TABLE IF NOT EXISTS stock_notifications (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    product_id INTEGER REFERENCES products (id) ON DELETE CASCADE,
    notified BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    notified_at TIMESTAMPTZ
);

-- ==========================================
-- STOCK MOVEMENTS
-- ==========================================
CREATE TABLE IF NOT EXISTS stock_movements (
    id BIGSERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    delta INTEGER NOT NULL CHECK (delta <> 0),
    reason TEXT NOT NULL CHECK (reason IN ('checkout', 'cancel', 'admin_manual')),
    order_id UUID REFERENCES orders (id),
    actor_id UUID REFERENCES profiles (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS orders_active_created_idx
    ON orders (created_at DESC)
    WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS orders_archived_at_idx
    ON orders (archived_at DESC)
    WHERE archived_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS products_active_category_idx
    ON products (category, id)
    WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS products_archived_at_idx
    ON products (archived_at DESC)
    WHERE archived_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS stock_movements_product_created_idx
    ON stock_movements (product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS stock_movements_order_idx
    ON stock_movements (order_id)
    WHERE order_id IS NOT NULL;

-- ==========================================
-- AUDIT LOGS
-- ==========================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(100) NOT NULL,
    target_id VARCHAR(255) NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==========================================
-- SEED DATA: Products
-- ==========================================
INSERT INTO
    products (
        id,
        name,
        category,
        price,
        image,
        stock,
        description
    )
VALUES (
        1,
        'ด้วงเฮอร์คิวลิส (เพศผู้)',
        'adult',
        1200,
        '/images/placeholder.png',
        0,
        'ด้วงเฮอร์คิวลิส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        2,
        'ด้วงเฮอร์คิวลิส (เพศเมีย)',
        'adult',
        800,
        '/images/placeholder.png',
        0,
        'ด้วงเฮอร์คิวลิส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        3,
        'ด้วงสามเขาคอคาซัส (เพศผู้)',
        'adult',
        900,
        '/images/placeholder.png',
        0,
        'ด้วงสามเขาคอคาซัส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        4,
        'ด้วงสามเขาคอคาซัส (เพศเมีย)',
        'adult',
        650,
        '/images/placeholder.png',
        0,
        'ด้วงสามเขาคอคาซัส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        5,
        'ด้วงคีมฟันเลือย (เพศผู้)',
        'adult',
        600,
        '/images/placeholder.png',
        0,
        'ด้วงคีมฟันเลือย ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        6,
        'ด้วงคีมฟันเลือย (เพศเมีย)',
        'adult',
        450,
        '/images/placeholder.png',
        0,
        'ด้วงคีมฟันเลือย ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        7,
        'ตัวอ่อนด้วงสามเขาคอคาซัส (ระยะที่ 3)',
        'larva',
        750,
        '/images/placeholder.png',
        0,
        'ตัวอ่อนด้วงสามเขา ระยะที่ 3 พร้อมเข้าดักแด้'
    ),
    (
        8,
        'ตัวอ่อนด้วงสามเขาแอสลาส (ระยะที่ 2)',
        'larva',
        500,
        '/images/7d65814b-46c0-4355-9d6b-d1fed1e7dd44.jpg',
        0,
        'ตัวอ่อนด้วงสามเขา ระยะที่ 2 พร้อมเข้าดักแด้'
    ),
    (
        9,
        'ตัวอ่อนด้วงสามเขาแอสลาส (ระยะที่ 1)',
        'larva',
        250,
        '/images/larva_stage_1.jpg',
        0,
        'ตัวอ่อนด้วงสามเขา ระยะที่ 1 พร้อมเข้าดักแด้'
    ),
    (
        10,
        'คู่ด้วงเฮอร์คิวลิส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)',
        'set',
        2000,
        '/images/placeholder.png',
        0,
        'คู่ด้วงเฮอร์คิวลิส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        11,
        'คู่ด้วงสามเขาคอคาซัส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)',
        'set',
        1500,
        '/images/placeholder.png',
        0,
        'คู่ด้วงสามเขาคอคาซัส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        12,
        'คู่ด้วงคีมฟันเลือย (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)',
        'set',
        800,
        '/images/placeholder.png',
        0,
        'คู่ด้วงคีมฟันเลือย (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        13,
        'กล่องเลี้ยงด้วง',
        'accessory',
        280,
        '/images/placeholder.png',
        0,
        'กล่องเลี้ยงด้วง พร้อมตู้ดิน และอาหาร'
    ),
    (
        14,
        'แมทหมักคุณภาพสูงสำหรับด้วงกว่าง',
        'accessory',
        180,
        '/images/placeholder.png',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        15,
        'แมทหมักคุณภาพสูงสำหรับด้วงกว่างขนาดเล็ก',
        'accessory',
        180,
        '/images/placeholder.png',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        16,
        'แมทหมักคุณภาพสูงสำหรับด้วงคีม',
        'accessory',
        180,
        '/images/placeholder.png',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        17,
        'แมทหมักคุณภาพสูงสำหรับตัวอ่อนด้วงคีม',
        'accessory',
        180,
        '/images/placeholder.png',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ) ON CONFLICT (id) DO NOTHING;

-- Reset sequence
SELECT setval ('products_id_seq', 17);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = (select auth.uid()) AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO anon;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO authenticated;

-- Profiles RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles FOR
SELECT USING (id = (select auth.uid()));

DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
CREATE POLICY "Admins can view all profiles" ON profiles FOR
SELECT USING ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles FOR
UPDATE USING (id = (select auth.uid()))
WITH CHECK (id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles FOR
INSERT
WITH
    CHECK (id = (select auth.uid()));

-- Products RLS (public read, admin write)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Products are viewable by everyone" ON products;
DROP POLICY IF EXISTS "Public can view products" ON products;
CREATE POLICY "Products are viewable by everyone" ON products FOR
SELECT USING (archived_at IS NULL);

DROP POLICY IF EXISTS "Admin can manage products" ON products;
CREATE POLICY "Admin can manage products" ON products FOR ALL
USING ((select app_private.is_admin()))
WITH CHECK ((select app_private.is_admin()));

-- Orders RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own orders" ON orders;
CREATE POLICY "Users can view own orders" ON orders FOR
SELECT USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can create own orders" ON orders;
DROP POLICY IF EXISTS "Users can insert own orders" ON orders;
CREATE POLICY "Users can create own orders" ON orders FOR
INSERT
WITH
    CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Users can update own orders" ON orders;
CREATE POLICY "Users can update own orders" ON orders FOR
UPDATE USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Admin can view all orders" ON orders;
CREATE POLICY "Admin can view all orders" ON orders FOR
SELECT USING ((select app_private.is_admin()));

DROP POLICY IF EXISTS "Admin can update orders" ON orders;
CREATE POLICY "Admin can update orders" ON orders FOR
UPDATE USING ((select app_private.is_admin()))
WITH CHECK ((select app_private.is_admin()));

-- Order Items RLS
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own order items" ON order_items;
CREATE POLICY "Users can view own order items" ON order_items FOR
SELECT USING (
        EXISTS (
            SELECT 1
            FROM orders
            WHERE
                orders.id = order_items.order_id
                AND orders.user_id = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "Users can insert own order items" ON order_items;
CREATE POLICY "Users can insert own order items" ON order_items FOR
INSERT
WITH
    CHECK (
        EXISTS (
            SELECT 1
            FROM orders
            WHERE
                orders.id = order_items.order_id
                AND orders.user_id = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "Admin can view all order items" ON order_items;
CREATE POLICY "Admin can view all order items" ON order_items FOR
SELECT USING ((select app_private.is_admin()));

-- Delivery Info RLS
ALTER TABLE delivery_info ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own delivery info" ON delivery_info;
CREATE POLICY "Users can manage own delivery info" ON delivery_info FOR ALL
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

-- Wishlist RLS
ALTER TABLE wishlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own wishlist" ON wishlist;
CREATE POLICY "Users can manage own wishlist" ON wishlist FOR ALL
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid()));

-- Stock Notifications RLS
ALTER TABLE stock_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can subscribe to notifications" ON stock_notifications;
DROP POLICY IF EXISTS "Admin can view notifications" ON stock_notifications;
DROP POLICY IF EXISTS "No client access to stock notifications" ON stock_notifications;
CREATE POLICY "No client access to stock notifications" ON stock_notifications FOR ALL
USING (false)
WITH CHECK (false);

-- Stock Movements RLS
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view stock movements" ON stock_movements;
CREATE POLICY "Admins can view stock movements" ON stock_movements FOR
SELECT USING ((select app_private.is_admin()));

DROP FUNCTION IF EXISTS public.is_admin();

-- ==========================================
-- FUNCTIONS & TRIGGERS
-- ==========================================

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (id, username, email)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
        new.email
    );
    RETURN new;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
