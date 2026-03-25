-- Add additional_info column to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS additional_info TEXT;
