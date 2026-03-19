# Project Rules

## ข้อห้าม
- ห้ามอ่าน แก้ไข หรือแสดงเนื้อหาจากไฟล์ .env ทุกชนิด
- ห้าม hardcode secrets, API keys, หรือ passwords ในโค้ด

## Tech Stack
- Frontend: Next.js (Vercel)
- Backend: Rust / Axum (Render)
- Database: Supabase
- Payment: Omise

## การทำงาน
- ก่อน implement ให้ถามยืนยันก่อนทุกครั้ง
- เขียน comment เป็นภาษาไทย

## Environment Variables
DATABASE_URL 
SUPABASE_URL
SUPABASE_JWT_SECRET
SUPABASE_SERVICE_KEY
HOST
PORT
FRONTEND_URL
OMISE_SECRET_KEY
TOTP_ENCRYPTION_KEY
ALLOWED_ORIGINS
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
NEXT_PUBLIC_API_URL
