-- SQL Script สำหรับเพิ่มระบบ 2FA (Two-Factor Authentication) ในระดับ Database

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS totp_secret TEXT;
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN DEFAULT FALSE;