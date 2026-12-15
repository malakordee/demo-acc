# demo-acc

Demo ของระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหวสำหรับงานด้านความปลอดภัยเขื่อน (EWIM) กรมชลประทาน
ข้อมูลทั้งหมดเป็นข้อมูลจำลอง · แยกมาจาก `demo-ewim-web` เมื่อ 14 ธ.ค. 2569 และพัฒนาต่อที่นี่

- หน้าแรก `/` · หน้าแผนที่ `/map/`
- รันในเครื่อง: `bun install` แล้ว `bun run dev` (ใน Claude ใช้ launch config `demo-acc` ที่ port 3501)

## อัปขึ้นเซิร์ฟเวอร์ (static)

เว็บนี้ build เป็นไฟล์ static ทั้งหมด ไม่ต้องมี Node บนเซิร์ฟเวอร์ โฟลเดอร์ `dist/` คือผล build ล่าสุดที่พร้อมอัปแล้ว
**build ไว้สำหรับ** `https://poc.ma-la-kor.com/demo-acc/` (base path `/demo-acc`)

1. อัปโหลด**ของข้างใน** `dist/` ทั้งหมด (รวมโฟลเดอร์ `_next/`, `data/`, `img/`, `maplibre/`) ขึ้นโฟลเดอร์ `demo-acc/` บนเซิร์ฟเวอร์
   (ใน Claude สั่ง "deploy" ได้เลย: skill `deploy-poc` อัปผ่าน SSH แบบสลับโฟลเดอร์ และเก็บรอบก่อนไว้ที่ `.demo-acc.prev`)
2. เปิด `https://poc.ma-la-kor.com/demo-acc/` แล้วกด Ctrl+F5 ครั้งหนึ่ง

แก้โค้ดแล้วจะอัปใหม่ ให้ build ใหม่ด้วยคำสั่งนี้ (ใช้ได้ทั้ง PowerShell และ Git Bash):

```sh
bun run build:dist   # build ด้วย base path /demo-acc แล้วแทนที่ dist/
```

ถ้าจะวางที่โฟลเดอร์ชื่ออื่น ต้อง build ใหม่ให้ base path ตรงกับโฟลเดอร์ (ไม่งั้นหน้าเว็บหา CSS/JS/ข้อมูลแผนที่ไม่เจอ)
แก้ `BASE_PATH` ใน `scripts/build-dist.ts` · วางที่รากโดเมน = `bun run build` โดยไม่ใส่ `NEXT_BASE_PATH`

ไฟล์ใน `public/` (รูป, `data/*.geojson`, worker ของ MapLibre) ต้องเรียกผ่าน `asset()` ใน `src/lib/base-path.ts` เสมอ
เพราะ Next ไม่เติม base path ให้ URL พวกนี้เอง · `bun run build` จะรัน `scripts/flatten-rsc.ts` ต่อท้ายให้เอง
(คัดลอกไฟล์ prefetch ของ Next 16 เป็นชื่อที่ client ขอ ไม่งั้นได้ 404 บนเว็บเซิร์ฟเวอร์ธรรมดา)
