# KNOWN_DEBT.md

รายการ trade-off และ technical debt ที่ทีมยอมรับชั่วคราว

ไฟล์นี้ช่วยให้ AI Agent ไม่รายงานประเด็นเดิมซ้ำทุกครั้ง และช่วยแยก bug จริงออกจาก design trade-off

## Accepted Architecture Debt

### Domain entity ยัง derive `sqlx::FromRow`

สถานะ: accepted debt

เหตุผล:

- ลด boilerplate ใน scale ปัจจุบัน
- repo ยังไม่ได้แยก persistence model ออกจาก domain model อย่างเต็มรูปแบบ

ข้อควรระวัง:

- ห้ามเพิ่ม database-specific behavior เข้า domain entity โดยไม่จำเป็น
- ถ้า mapping เริ่มซับซ้อน ควรแยก DB row model ไป infrastructure

เงื่อนไขที่ควร refactor:

- มีหลาย data source
- entity มี field เฉพาะ DB มากเกินไป
- ต้องการ unit test domain โดยไม่พึ่ง SQLx type
- repository trait import DTO ข้าม layer มากขึ้น

## Audit And Logging Trade-Off

### Audit log failure ไม่ block admin operation

สถานะ: accepted trade-off

เหตุผล:

- ถ้า audit log backend มีปัญหา ไม่ควรทำให้ admin operation สำคัญใช้งานไม่ได้ทั้งหมด

ข้อกำหนด:

- ต้อง log failure ให้ชัดเจน
- ควรมี alert เมื่อ audit log fail ซ้ำหรือ fail ถี่
- ห้าม silent fail แบบไม่มี log

## Lint Debt

### ESLint warnings บางส่วนอาจยังค้างอยู่

สถานะ: known debt

แนวทาง:

- `npm run lint` ต้องรันได้และไม่ fail
- warning ที่กระทบ correctness เช่น hooks, immutability, exhaustive deps ควรทยอยแก้
- เมื่อ warning ลดลงแล้วค่อยยกระดับ rule สำคัญกลับเป็น error

## Security Debt Template

ใช้ template นี้เมื่อยอมรับ security/dependency debt ใหม่:

```text
### ชื่อ debt

สถานะ: accepted temporarily
เหตุผล:
ความเสี่ยง:
มาตรการลดความเสี่ยง:
เงื่อนไขที่ต้องแก้:
เจ้าของ/วันที่ทบทวน:
```
