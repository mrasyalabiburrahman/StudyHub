# Panduan Deployment StudyHub

Dokumen ini menjelaskan deploy StudyHub ke **Render** dengan **SQLite + Persistent Disk**, termasuk konfigurasi Telegram, backup, dan troubleshooting.

---

## Ringkasan Arsitektur Deploy

```text
Render Web Service (Node)
├── Express API + static frontend (client/dist)
├── node-cron (pengingat tiap menit)
├── Telegraf (long polling)
└── /var/data/studyhub.db   ← Persistent Disk 1 GB
```

Satu service menyajikan API dan frontend sekaligus (same-origin), sehingga tidak perlu konfigurasi CORS tambahan.

---

## Prasyarat

- Akun Render.
- Repository GitHub yang berisi project ini.
- Plan **Starter** atau lebih tinggi (Persistent Disk tidak tersedia di free tier).
- (Opsional) Token bot Telegram dari [@BotFather](https://t.me/BotFather).

---

## Deploy via Blueprint (disarankan)

Repo sudah memiliki [`render.yaml`](../render.yaml).

1. Buka dashboard Render → **New** → **Blueprint**.
2. Hubungkan repository GitHub.
3. Render mendeteksi `render.yaml` dan menampilkan service `studyhub`.
4. Periksa:
   - **Plan:** Starter (wajib untuk disk).
   - **Region:** Singapore (dekat Indonesia).
   - **Disk:** `studyhub-data`, mount `/var/data`, 1 GB.
   - **Health check:** `/api/health`.
5. Isi environment variable yang diminta:
   - `BOT_TOKEN` — opsional; kosongkan jika tidak memakai bot global.
   - `BOT_USERNAME` — username bot tanpa `@`.
6. Klik **Apply** / **Create Web Service**.
7. Tunggu build selesai. Build menjalankan:
   ```bash
   npm ci
   npm ci --prefix server
   npm ci --prefix client
   npm run build
   ```
8. Start command `npm start` menjalankan `prisma migrate deploy` lalu server.
9. Buka `https://<service>.onrender.com/api/health`. Harus muncul `"db": "up"`.

### Environment yang dibuat otomatis

`render.yaml` menetapkan:

| Variable | Nilai |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | `file:/var/data/studyhub.db` |
| `JWT_SECRET` | generate otomatis |
| `CRON_SECRET` | generate otomatis |
| `DEFAULT_TIMEZONE` | `Asia/Jakarta` |

`PORT` diisi otomatis oleh Render.

---

## Deploy Manual (tanpa Blueprint)

Jika tidak memakai `render.yaml`:

1. **New → Web Service**, pilih repo.
2. Runtime: **Node**.
3. Build command:
   ```bash
   npm ci && npm ci --prefix server && npm ci --prefix client && npm run build
   ```
4. Start command:
   ```bash
   npm start
   ```
5. Tambahkan **Disk**:
   - Name: `studyhub-data`
   - Mount path: `/var/data`
   - Size: 1 GB
6. Tambahkan environment:
   ```
   NODE_ENV=production
   DATABASE_URL=file:/var/data/studyhub.db
   JWT_SECRET=<random 48+ karakter>
   CRON_SECRET=<random 32+ karakter>
   DEFAULT_TIMEZONE=Asia/Jakarta
   BOT_TOKEN=<opsional>
   BOT_USERNAME=StudyHubBot
   ```
7. Health check path: `/api/health`.

---

## Mengisi Data Demo

Setelah deploy, buka **Shell** pada service Render, lalu:

```bash
npm --prefix server run db:seed
```

Akun demo:

- Email: `demo@studyhub.test`
- Password: `demo1234`

Seed idempoten; aman dijalankan berulang. Untuk production nyata, hapus/ubah kredensial demo setelah penilaian.

---

## Migrasi Database

`npm start` otomatis menjalankan:

```bash
npm --prefix server run db:deploy
```

atau langsung:

```bash
cd server && npx prisma migrate deploy
```

Jangan memakai `prisma migrate dev` di production — perintah itu bisa membuat migrasi baru dan meminta reset.

### Menambah migrasi baru

Di lokal:

```bash
cd server
npx prisma migrate dev --name nama_perubahan
```

Commit folder `server/prisma/migrations/...`, lalu deploy ulang. Render akan menjalankan `migrate deploy`.

---

## Konfigurasi Telegram

### Opsi A — Bot global (fallback)

1. Buat bot via @BotFather, salin token.
2. Set `BOT_TOKEN` dan `BOT_USERNAME` di Render.
3. Redeploy/restart service.
4. Di StudyHub → **Pengaturan → Telegram → Buat Link**, buka deep link, tekan **Start**.
5. Klik **Tes Kirim** untuk memastikan pesan masuk.

Bot berjalan dengan **long polling** (Telegraf). Tidak perlu webhook. Pastikan hanya satu instance yang berjalan; dua instance dengan token sama dapat berebut update.

### Opsi B — Bot per akun

1. User membuat bot sendiri via @BotFather.
2. Di **Pengaturan → Telegram → Bot Sendiri**, tempel token.
3. Sistem memvalidasi token ke Telegram API dan menyimpan `bot_token` per user.
4. User melakukan linking ulang karena chat lama terikat ke bot sebelumnya.

Token bot per user disimpan di database. Jika database bocor, revoke token lewat @BotFather.

### Menguji cron manual

```bash
curl -X POST https://<service>.onrender.com/api/_cron-test \
  -H "x-cron-secret: <CRON_SECRET>"
```

Response berisi jumlah tugas dicek/terkirim. Cron otomatis berjalan tiap menit selama service hidup.

---

## Backup & Restore SQLite

### Backup

**Opsi 1 — Render Disk Snapshot** (jika tersedia di plan kamu): gunakan menu disk → snapshot.

**Opsi 2 — salin file di Shell:**

```bash
cp /var/data/studyhub.db /var/data/backup-$(date +%Y%m%d-%H%M).db
```

File backup tetap berada di disk yang sama. Untuk mengunduhnya, gunakan fitur shell/file browser Render bila tersedia, atau jalankan service sementara yang mengekspos file backup (tidak disarankan untuk data sensitif).

**Opsi 3 — backup lokal berkala** dari mesin sendiri (jika punya akses ke disk, mis. VPS):

```bash
sqlite3 /var/data/studyhub.db ".backup '/backup/studyhub-$(date +%F).db'"
```

### Restore

1. Hentikan service (atau masuk maintenance).
2. Ganti `/var/data/studyhub.db` dengan file backup.
3. Pastikan permission file dapat dibaca proses Node.
4. Start service dan cek `/api/health`.

Selalu backup sebelum migrasi besar.

---

## Custom Domain & HTTPS

1. Render → service → **Settings → Custom Domains**.
2. Tambahkan domain/subdomain.
3. Ikuti instruksi DNS (CNAME).
4. Render menyediakan HTTPS otomatis (Let's Encrypt).

Jika frontend di-host terpisah, set `CORS_ORIGIN=https://domain-frontend` dan `VITE_API_URL=https://domain-api` saat build client.

---

## Free Tier: Apa yang Terjadi?

Render free tier:

- Tidak mendukung Persistent Disk → SQLite hilang saat restart/deploy.
- Service tidur setelah tidak ada traffic → cron dan bot berhenti sementara.
- Build tetap bisa berjalan.

Untuk demo akademik jangka pendek, kamu bisa:

1. Hapus blok `disk` dari `render.yaml`.
2. Set `DATABASE_URL=file:./data/studyhub.db` (di dalam container).
3. Sadari data akan reset setiap deploy.

Namun untuk penilaian yang membutuhkan data persisten, gunakan plan Starter.

---

## Troubleshooting

### `db: "down"` di health check

- Pastikan disk ter-mount di `/var/data`.
- Cek `DATABASE_URL` = `file:/var/data/studyhub.db`.
- Cek log start: apakah `prisma migrate deploy` sukses.
- Pastikan direktori `/var/data` dapat ditulis.

### Build gagal di `prisma generate`

- Pastikan `DATABASE_URL` tersedia saat build (Render menyuntikkan env var).
- Coba build command dengan `npx prisma generate --schema=server/prisma/schema.prisma`? Tidak perlu jika `npm ci --prefix server` menjalankan postinstall.
- Cek versi Node: gunakan 20+ (disarankan 22).

### Frontend 404 setelah refresh

Backend harus menyajikan `client/dist` dan SPA fallback. Pastikan build client berhasil dan `client/dist/index.html` ada. Di Render, build command harus menjalankan `npm run build` dari root.

### Login berhasil tapi API 401 terus

- Cek `JWT_SECRET` tidak berubah antar deploy (kalau berubah, token lama invalid).
- Cek jam server.
- Hapus token lama di browser (logout) lalu login lagi.

### Telegram tidak mengirim

- `BOT_TOKEN` benar dan bot belum diblokir user.
- User sudah menekan **Start** dan status `linked: true`.
- `reminder_enabled` aktif.
- Deadline masuk jendela 24 jam.
- Cek log Render untuk `[cron]` dan `[bot]`.
- Coba `POST /api/_cron-test` dengan `CRON_SECRET`.

### Cron dobel

Jangan scale ke lebih dari satu instance. SQLite + long polling tidak mendukung multi-instance. Jika butuh scaling, pindahkan database ke PostgreSQL dan bot ke webhook/worker terpisah.

### Disk penuh

Disk 1 GB cukup untuk ribuan tugas. Bersihkan backup lama di `/var/data` dan pertimbangkan upgrade disk.

---

## Checklist Go-Live

- [ ] `JWT_SECRET` acak ≥32 karakter (generate Render).
- [ ] `CRON_SECRET` diisi.
- [ ] `DATABASE_URL` menunjuk ke persistent disk.
- [ ] Migrasi sukses di log.
- [ ] `/api/health` → `db: "up"`.
- [ ] Register/login berfungsi.
- [ ] Buat course + task, refresh halaman → data tetap ada.
- [ ] Telegram linking + tes kirim (jika dipakai).
- [ ] iCal URL dapat dibuka di browser.
- [ ] Backup pertama dibuat.
- [ ] Ganti/hapus akun demo sebelum publik.
