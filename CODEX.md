
------------------------

ต่อไปผมแนะนำ Phase 7: Admin Audit Log Viewer + Security Visibility ครับ

เหตุผล: ตอนนี้ backend มี audit_logs และ admin actions เริ่มเยอะแล้ว เช่น 2FA, product, order, payment slip, tracking แต่ฝั่ง admin ยังไม่ได้มีหน้าดู/ค้น/กรอง log ที่ดีพอ พอขึ้น production จริง เวลาเกิดปัญหา “ใครแก้อะไร เมื่อไหร่” จะไล่ยาก

สิ่งที่จะทำใน Phase 7:

เพิ่มหน้า /admin/audit-logs
แสดง action, target type/id, admin id, details, เวลา
filter ตาม action เช่น update_order, approve_payment_slip, update_stock
search ตาม order id/product id
จำกัด pagination/limit ฝั่ง backend ถ้ายังไม่แน่น
ทำ UI ให้อ่านง่ายและไม่ expose sensitive details เกินจำเป็น
รองลงมาคือ Phase 8: Address Book / Delivery Address Hardening เพราะ checkout ตอนนี้มี delivery info แบบเดียว ถ้าลูกค้าสั่งซ้ำหรือมีหลายที่อยู่ จะเริ่มติดขัดครับ.