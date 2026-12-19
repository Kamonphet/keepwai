# Keepwai: ซิงก์ข้ามเครื่องและนำขึ้นเว็บ

แอปทำงานได้โดยไม่ต้องมีบัญชี ข้อมูลอยู่ในเครื่อง ส่วนนี้คือขั้นตอนเปิดซิงก์ด้วย Supabase และนำขึ้น Vercel

โปรเจกต์ Supabase: `dqtxfjmxmanpgggmxkmj`

## ไฟล์ที่ห้ามขึ้น GitHub
อยู่ใน `.gitignore` แล้ว:
- `.env.local` — URL, publishable key, VAPID public key (ค่าเหล่านี้อยู่ในหน้าเว็บอยู่แล้ว แต่ไม่ต้องเก็บใน repo)
- `supabase/functions/.env` — VAPID private key และ CRON_SECRET (**ความลับ**)
- `supabase/secrets.local.sql` — CRON_SECRET สำหรับ Vault (**ความลับ**)

ห้ามใส่ `service_role` หรือ `sb_secret_` key ลงในตัวแปรที่ขึ้นต้นด้วย `VITE_` เพราะจะไปอยู่ในหน้าเว็บ

## 1. ฐานข้อมูล (ทำครั้งเดียว)
Supabase Dashboard → SQL Editor → วางทั้งไฟล์ แล้ว Run:
1. `supabase/migrations/20261220000000_keepwai.sql` — ตาราง, Row Level Security, bucket `media`, ตาราง push
2. `supabase/migrations/20261220000100_api_grants.sql` — เปิดให้ API เห็นตาราง (โปรเจกต์ใหม่ไม่เปิดให้เอง)

ตรวจผล: Table Editor ต้องมีตาราง `boards`, `items`, `push_subscriptions` และ Storage ต้องมี bucket `media`

## 2. การล็อกอิน
Authentication → Sign In / Providers → Email: เปิดไว้

Authentication → Emails → Magic Link: ให้อีเมลมีรหัส 6 หลักด้วย (ใช้ล็อกอินในแอปที่ติดตั้งบนมือถือ ซึ่งลิงก์ในอีเมลจะเปิดในเบราว์เซอร์แทน) เพิ่มบรรทัดนี้ในเทมเพลต:

```html
<p>รหัสเข้าสู่ระบบ: <strong>{{ .Token }}</strong></p>
```

Authentication → URL Configuration:
- Site URL: URL ของเว็บบน Vercel เช่น `https://keepwai.vercel.app`
- Redirect URLs: URL เดียวกันนั้น และ `http://localhost:5178` สำหรับทดสอบ

## 3. Edge Functions
ต้องใช้ Supabase CLI และล็อกอินครั้งเดียว:

```powershell
npx supabase login
```

แก้ `VAPID_SUBJECT` ใน `supabase/functions/.env` เป็นอีเมลหรือ URL ของคุณ แล้วอัปโหลดความลับ:

```powershell
npx supabase secrets set --env-file supabase/functions/.env --project-ref dqtxfjmxmanpgggmxkmj
```

Deploy ทั้งสองฟังก์ชัน:

```powershell
npx supabase functions deploy link-preview --project-ref dqtxfjmxmanpgggmxkmj
```

```powershell
npx supabase functions deploy send-due-reminders --no-verify-jwt --project-ref dqtxfjmxmanpgggmxkmj
```

## 4. แจ้งเตือนตอนเช้า
SQL Editor → Run ตามลำดับ:
1. `supabase/secrets.local.sql` — เก็บ CRON_SECRET ไว้ใน Vault
2. `supabase/cron.sql` — เรียกฟังก์ชันทุกวัน 08:00 เวลาไทย

## 5. Vercel
1. นำโค้ดขึ้น GitHub (ต้องผ่าน security audit ก่อนตามกฎของโปรเจกต์)
2. Vercel → Add New Project → เลือก repo → Root Directory: `keepwai`
3. Environment Variables: ใส่ 3 ค่าจาก `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_VAPID_PUBLIC_KEY`)
4. Deploy แล้วนำ URL ไปใส่ใน Supabase ข้อ 2

`vercel.json` ตั้ง security headers (CSP, HSTS ฯลฯ) ไว้แล้ว ถ้าเปลี่ยนโปรเจกต์ Supabase ต้องแก้ URL ใน CSP ด้วย

## ทดสอบ
- `npm run build` แล้ว `npm run preview` — ใช้ CSP เดียวกับ production
- แจ้งเตือนบน iPhone ใช้ได้เฉพาะเมื่อ "เพิ่มไปยังหน้าจอโฮม" แล้ว (iOS 16.4 ขึ้นไป)
