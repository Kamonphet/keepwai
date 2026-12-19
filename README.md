<p align="center">
  <img src="public/mascot/hello.webp" width="160" alt="น้องโน้ต มาสคอตของ Keepwai">
</p>

<h1 align="center">Keepwai</h1>

<p align="center">ที่เก็บลิงก์ รูป ไฟล์ โน้ต และงาน แบบเป็นบอร์ด ใช้ได้แม้ออฟไลน์ และซิงก์ข้ามเครื่องได้</p>

<p align="center">
  <img src="public/docs/boards.webp" width="720" alt="หน้าบอร์ดของ Keepwai">
</p>

## ความสามารถ

- **เก็บได้ทุกอย่าง:** วางลิงก์ ข้อความ รูป หรือไฟล์ลงช่องเดียว ระบบแยกชนิดให้เอง
- **กล่องรับ:** ของที่ยังไม่รู้จะเก็บไว้ไหนพักไว้ก่อน แล้วเลือกหลายรายการย้ายเข้าบอร์ดทีเดียว
- **บอร์ด แท็ก และปักหมุด:** จัดกลุ่ม ลากเรียงลำดับ และเก็บเข้าคลังได้
- **ค้นหา:** ค้นจากชื่อ เนื้อหา แท็ก และข้อความในรูป (OCR ภาษาไทยและอังกฤษ ทำงานในเครื่อง)
- **รายการงาน:** มีวันกำหนดส่ง และแจ้งเตือนในเครื่องหรือผ่าน Web Push
- **ย้อนดู:** หยิบของที่เก็บไว้นานแล้วกลับมาให้เห็นอีกครั้ง
- **สีประจำวัน:** ธีมและไอคอนแอปเปลี่ยนสีตามวันแบบไทย มีโหมดมืด
- **ติดตั้งเป็นแอป (PWA):** เปิดใช้ได้แม้ไม่มีอินเทอร์เน็ต
- **ข้อมูลอยู่ในเครื่องก่อน:** เก็บใน IndexedDB ล็อกอินด้วยอีเมลเมื่ออยากซิงก์ผ่าน Supabase
- **สำรองข้อมูล:** ส่งออกและนำเข้าเป็นไฟล์ได้

ดูวิธีใช้ทั้งหมดได้ที่เมนู **คู่มือ** ในแอป

## เทคโนโลยี

React 19, TypeScript, Vite, Tailwind CSS v4, IndexedDB, Supabase (Auth, Postgres, Storage, Edge Functions), Tesseract.js

## เริ่มพัฒนา

ต้องมี Node.js 20.19 หรือ 22.12 ขึ้นไป

```bash
npm install
npm run dev
```

เปิด http://localhost:5178 ถ้าไม่ตั้งค่า Supabase แอปจะทำงานแบบเก็บในเครื่องอย่างเดียว

| คำสั่ง | ใช้ทำอะไร |
| --- | --- |
| `npm run dev` | เปิดเซิร์ฟเวอร์สำหรับพัฒนา |
| `npm run build` | ตรวจ type แล้ว build ลง `dist/` |
| `npm run preview` | เปิดตัวที่ build แล้ว พร้อม header ความปลอดภัยเดียวกับ Vercel |
| `npm run typecheck` | ตรวจ type อย่างเดียว |

## ซิงก์ข้ามเครื่อง

คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่าของโปรเจกต์ Supabase

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_VAPID_PUBLIC_KEY=
```

ใช้เฉพาะ publishable key เท่านั้น ห้ามใส่ `service_role` หรือ secret key เพราะทุกค่าที่ขึ้นต้นด้วย `VITE_` จะอยู่ในเบราว์เซอร์

ขั้นตอนตั้งค่าฐานข้อมูล การล็อกอิน Edge Functions การแจ้งเตือน และการ deploy บน Vercel อยู่ใน [DEPLOY.md](DEPLOY.md)

## โครงสร้าง

```
src/
  components/   หน้าจอและส่วนประกอบ UI
  store/        สถานะของแอป
  storage/      IndexedDB
  sync/         Supabase และบัญชีผู้ใช้
  lib/          OCR, ค้นหา, แท็ก, แจ้งเตือน, สำรองข้อมูล
public/         service worker, ไอคอน, มาสคอต, ภาพในคู่มือ
supabase/       migrations และ Edge Functions
```

## ความปลอดภัย

- ทุกตารางใน Supabase เปิด Row Level Security ผู้ใช้เห็นเฉพาะข้อมูลของตัวเอง
- ไฟล์อยู่ใน storage bucket แบบ private
- Edge Function ที่ดึงตัวอย่างลิงก์กันการเรียกเข้าเครือข่ายภายใน (SSRF) และจำกัดจำนวนครั้ง
- `vercel.json` ตั้ง Content Security Policy และ header ความปลอดภัยอื่น ๆ
