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
    is_featured BOOLEAN DEFAULT false,
    is_new BOOLEAN DEFAULT false,
    is_bestseller BOOLEAN DEFAULT false,
    gallery_images TEXT[], -- Array of image URLs
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- ORDERS
-- ==========================================
CREATE TABLE IF NOT EXISTS orders (
    id UUID DEFAULT uuid_generate_v4 () PRIMARY KEY,
    order_id VARCHAR(50) UNIQUE NOT NULL, -- SWB-YYYYMMDD-XXXX format
    user_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    shipping DECIMAL(10, 2) DEFAULT 100.00,
    total DECIMAL(10, 2) NOT NULL,
    status VARCHAR(30) DEFAULT 'pending_payment',
    -- statuses: pending_payment, confirmed, preparing, shipped, delivered, cancelled
    tracking_number VARCHAR(100),
    note TEXT,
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
    user_id UUID UNIQUE REFERENCES profiles (id) ON DELETE CASCADE,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    note TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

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
        'https://jamjamexotic.com/cdn/shop/files/Untitled_Artwork2_1024x1024@2x.png?v=1711688851',
        0,
        'ด้วงเฮอร์คิวลิส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        2,
        'ด้วงเฮอร์คิวลิส (เพศเมีย)',
        'adult',
        800,
        'https://scontent.fbkk12-5.fna.fbcdn.net/v/t1.6435-9/117899897_3166985993389230_3758748727876001929_n.jpg',
        0,
        'ด้วงเฮอร์คิวลิส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        3,
        'ด้วงสามเขาคอคาซัส (เพศผู้)',
        'adult',
        900,
        'https://upload.wikimedia.org/wikipedia/commons/9/98/Chalcosoma_caucasus.JPG',
        0,
        'ด้วงสามเขาคอคาซัส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        4,
        'ด้วงสามเขาคอคาซัส (เพศเมีย)',
        'adult',
        650,
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjx_GamPOMfwXFyBHEr8mNpBD_mksT5NfUUQ&s',
        0,
        'ด้วงสามเขาคอคาซัส ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        5,
        'ด้วงคีมฟันเลือย (เพศผู้)',
        'adult',
        600,
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSdxWNBJdT5ECrxZ5ss32PFwCbZMVli-ss-uA&s',
        0,
        'ด้วงคีมฟันเลือย ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        6,
        'ด้วงคีมฟันเลือย (เพศเมีย)',
        'adult',
        450,
        'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjp4AgfcqlXp4LhJGaHGQqH2NKSU1R_czy_h7eCwHBts031TDy9mYPfTDCQtgZJ8ziIMLVQyfEgig13bqXbYPchZcUvAXNQNT-k7wDSRiANcr9WAgaRS6Hlpi-rrCBVw-MKIR0lpMNe4OU/s1600/SAM_3078+%2528Medium%2529.JPG',
        0,
        'ด้วงคีมฟันเลือย ขนาดใหญ่ แข็งแรง สุขภาพดี'
    ),
    (
        7,
        'ตัวอ่อนด้วงสามเขาคอคาซัส (ระยะที่ 3)',
        'larva',
        750,
        'https://preview.redd.it/goliath-beetle-larvae-dead-dying-v0-efjp7zp3cxac1.jpeg?width=640&crop=smart&auto=webp&s=0eb3c8c9573cb8a17096b6967788db86e57e263b',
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
        'https://villagarden.decorexpro.com/wp-content/uploads/2018/03/zhuk-gerkules-foto-3.jpg',
        0,
        'คู่ด้วงเฮอร์คิวลิส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        11,
        'คู่ด้วงสามเขาคอคาซัส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)',
        'set',
        1500,
        'https://i.ytimg.com/vi/7z7UTB83YPQ/hq720.jpg',
        0,
        'คู่ด้วงสามเขาคอคาซัส (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        12,
        'คู่ด้วงคีมฟันเลือย (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)',
        'set',
        800,
        'https://lh4.googleusercontent.com/proxy/qLTXvRq9fOqJD1CsH4ilvyjC0PKS8iUKw4j7GV1BizS6M4EtoKFBL08txTdBF2XYfooDTtNLNKZC5JznMP2IRLMbpeojibt2P_FtHTL0HgB2ovyDFtJQEG4W5uJB5BrzvGnw2ndBG0qQrIE',
        0,
        'คู่ด้วงคีมฟันเลือย (เพศผู้ 1 ตัว เพศเมีย 1 ตัว)'
    ),
    (
        13,
        'กล่องเลี้ยงด้วง',
        'accessory',
        280,
        'https://filebroker-cdn.lazada.co.th/kf/S339519f961f240d38f530a003ff44e88a.jpg',
        0,
        'กล่องเลี้ยงด้วง พร้อมตู้ดิน และอาหาร'
    ),
    (
        14,
        'แมทหมักคุณภาพสูงสำหรับด้วงกว่าง',
        'accessory',
        180,
        'https://down-th.img.susercontent.com/file/44abb54911ce45ecee05754183b5669e_tn.webp',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        15,
        'แมทหมักคุณภาพสูงสำหรับด้วงกว่างขนาดเล็ก',
        'accessory',
        180,
        'https://www.siaminsectzoo.com/wp-content/uploads/2024/05/12620519fa219127072194bd6fbf6556_tn.jpg',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        16,
        'แมทหมักคุณภาพสูงสำหรับด้วงคีม',
        'accessory',
        180,
        'https://th-test-11.slatic.net/p/43fdc0ed1f90da09820e14d43133decb.jpg',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ),
    (
        17,
        'แมทหมักคุณภาพสูงสำหรับตัวอ่อนด้วงคีม',
        'accessory',
        180,
        'https://www.siaminsectzoo.com/wp-content/uploads/2024/05/ff020ce2b8377164e07c15a8eac41ff2_tn-300x300.jpg',
        0,
        'แมทหมักคุณภาพสูงสำหรับด้วง'
    ) ON CONFLICT (id) DO NOTHING;

-- Reset sequence
SELECT setval ('products_id_seq', 17);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

-- Profiles RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR
SELECT USING (true);

CREATE POLICY "Users can update own profile" ON profiles FOR
UPDATE USING (auth.uid () = id);

CREATE POLICY "Users can insert own profile" ON profiles FOR
INSERT
WITH
    CHECK (auth.uid () = id);

-- Products RLS (public read, admin write)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Products are viewable by everyone" ON products FOR
SELECT USING (true);

CREATE POLICY "Admin can manage products" ON products FOR ALL USING (
    EXISTS (
        SELECT 1
        FROM profiles
        WHERE
            id = auth.uid ()
            AND role = 'admin'
    )
);

-- Orders RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own orders" ON orders FOR
SELECT USING (auth.uid () = user_id);

CREATE POLICY "Users can create own orders" ON orders FOR
INSERT
WITH
    CHECK (auth.uid () = user_id);

CREATE POLICY "Admin can view all orders" ON orders FOR
SELECT USING (
        EXISTS (
            SELECT 1
            FROM profiles
            WHERE
                id = auth.uid ()
                AND role = 'admin'
        )
    );

CREATE POLICY "Admin can update orders" ON orders FOR
UPDATE USING (
    EXISTS (
        SELECT 1
        FROM profiles
        WHERE
            id = auth.uid ()
            AND role = 'admin'
    )
);

-- Order Items RLS
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own order items" ON order_items FOR
SELECT USING (
        EXISTS (
            SELECT 1
            FROM orders
            WHERE
                orders.id = order_items.order_id
                AND orders.user_id = auth.uid ()
        )
    );

CREATE POLICY "Users can insert own order items" ON order_items FOR
INSERT
WITH
    CHECK (
        EXISTS (
            SELECT 1
            FROM orders
            WHERE
                orders.id = order_items.order_id
                AND orders.user_id = auth.uid ()
        )
    );

CREATE POLICY "Admin can view all order items" ON order_items FOR
SELECT USING (
        EXISTS (
            SELECT 1
            FROM profiles
            WHERE
                id = auth.uid ()
                AND role = 'admin'
        )
    );

-- Delivery Info RLS
ALTER TABLE delivery_info ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own delivery info" ON delivery_info FOR ALL USING (auth.uid () = user_id);

-- Wishlist RLS
ALTER TABLE wishlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own wishlist" ON wishlist FOR ALL USING (auth.uid () = user_id);

-- Stock Notifications RLS
ALTER TABLE stock_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can subscribe to notifications" ON stock_notifications FOR
INSERT
WITH
    CHECK (true);

CREATE POLICY "Admin can view notifications" ON stock_notifications FOR
SELECT USING (
        EXISTS (
            SELECT 1
            FROM profiles
            WHERE
                id = auth.uid ()
                AND role = 'admin'
        )
    );

-- ==========================================
-- FUNCTIONS & TRIGGERS
-- ==========================================

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.profiles (id, username, email)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
        new.email
    );
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();