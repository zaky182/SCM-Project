# PlantSCM ERP (Fase 1 MVP)

Sistem ERP operasional **Single-Site** untuk integrasi **Dept. Plant (Maintenance Alat Berat)** dan **Dept. SCM (Warehouse & Spare Part)**. Dibangun dengan Next.js App Router (`standalone`), Prisma ORM, dan PostgreSQL, siap untuk workflow **VS Code -> GitHub -> Dokploy**.

## Fitur Fase 1 (MVP)
- **Control Tower Operasional (`/`)**: Antrean Work Order aktif, alert Emergency WO yang menunggu Post-Approval, antrean Material Request (MR) gudang, peringatan stok di bawah ROP, dan mutasi stok terakhir.
- **Dept. Plant — Master Unit & HM/KM (`/plant/units`)**: Registrasi unit alat berat, status operasional (`READY`, `BREAKDOWN`, `MAINTENANCE`, `STANDBY`), dan input HM/KM harian dengan validasi anti-anomali.
- **Dept. Plant — Work Order & Material Request (`/plant/work-orders`)**: Kontrol Strict WO-Driven + Jalur Darurat (`Emergency WO` dengan Post-Approval), pengajuan MR terikat WO dengan reservasi stok otomatis dan pelacakan Indent.
- **Dept. SCM — Katalog Part, Interchange & Bin (`/scm/parts`)**: Master Spare Part, Part Interchange/Pengganti, Lokasi Bin/Rak, pemantauan On-Hand / Reserved / Available, batas ROP, dan cetak Label QR gudang.
- **Dept. SCM — Operasional Gudang (`/scm/warehouse`)**: Goods Receipt (GR), Goods Issue (GI) terikat WO dengan dukungan input/scan QR, serta Material Return dari WO ke gudang.
- **Dept. SCM — Kartu Stok (`/scm/ledger`)**: Riwayat mutasi stok immutable (`StockLedger`) per part dan nomor dokumen.

---

## Panduan Deploy ke Dokploy (via GitHub)

### 1. Push ke GitHub dari VS Code
```bash
git init
git add .
git commit -m "feat: initial PlantSCM ERP Fase 1 MVP"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

### 2. Buat Database PostgreSQL di Dokploy
1. Di dashboard Dokploy, buka Project Anda -> **Create Service** -> **Database** -> **PostgreSQL**.
2. Jalankan service PostgreSQL, lalu salin **Internal Connection URL** (contoh: `postgresql://postgres:password@nama-service-pg:5432/plant_scm_erp`).

### 3. Deploy Aplikasi Next.js di Dokploy
1. Klik **Create Service** -> **Application**.
2. Hubungkan ke repository GitHub Anda (`main` branch).
3. Pada tab **General / Build Type**, pilih **Dockerfile** (otomatis membaca `Dockerfile` di root repo).
4. Pada tab **Environment**, tambahkan variable:
   ```env
   DATABASE_URL=postgresql://postgres:password@nama-service-pg:5432/plant_scm_erp?schema=public
   ```
5. Pastikan **Container Port** diset ke `3000` (healthcheck tersedia di `/api/health`).
6. Klik **Deploy**. Saat container menyala, `docker-entrypoint.sh` otomatis menjalankan `prisma db push` untuk membuat seluruh tabel di PostgreSQL.

### 4. (Opsional) Isi Data Contoh Awal (Seed)
Jika ingin mengisi data contoh Unit, Bin, dan Spare Part di Dokploy, jalankan perintah ini di **Terminal** container aplikasi Dokploy:
```bash
npx tsx prisma/seed.ts
```

---

## Pengembangan Lokal (VS Code)
1. Salin `.env.example` menjadi `.env` dan isi `DATABASE_URL` PostgreSQL Anda (atau jalankan `docker compose up -d postgres`).
2. Jalankan:
   ```bash
   npm install
   npx prisma db push
   npm run dev
   ```
3. Buka `http://localhost:3000`.
