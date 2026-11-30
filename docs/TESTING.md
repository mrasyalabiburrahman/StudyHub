# Panduan Pengujian

StudyHub memakai **Vitest** untuk server dan client, **Supertest** untuk integrasi HTTP, serta **Testing Library** untuk komponen React.

---

## Perintah

Dari root repository:

```bash
npm test              # server + client
npm run test:server   # hanya server
npm run test:client   # hanya client
npm run typecheck     # TypeScript server + client
npm run lint          # oxlint (client)
```

Watch mode:

```bash
npm --prefix server run test:watch
npm --prefix client run test:watch
```

---

## Test Server

Lokasi: `server/src/test/`

| File | Cakupan |
|---|---|
| `app.test.ts` | Health check, 404 JSON, body JSON rusak. |
| `auth.test.ts` | Register, login, duplikat email, validasi, password, profil, settings, hapus akun. |
| `ownership.test.ts` | IDOR course/task, mass-assignment, `course_id` milik user lain. |
| `cron.test.ts` | Tahap pengingat, eskalasi, overdue repeat, filter `reminder_enabled`, timezone. |
| `ical.test.ts` | Format RFC 5545, RRULE, VALARM, escaping, line folding. |
| `calendar.test.ts` | Status/token/rotate/revoke, akses publik `.ics`, token invalid. |
| `telegram.test.ts` | Link token expiry, unlink, bot per user, konflik token/chat, status. |

### Cara kerja

- `globalSetup.ts` menghapus `server/data/test.db`, lalu menjalankan `prisma db push` dengan `DATABASE_URL` test.
- `setup.ts` memutus koneksi Prisma setelah semua test.
- `helpers.ts` menyediakan app Express dan helper register/login.
- `fileParallelism: false` agar SQLite tidak bentrok antar file.
- Rate limit di-skip saat `NODE_ENV=test`.

Menjalankan satu file:

```bash
cd server
npx vitest run src/test/auth.test.ts
```

Menjalankan satu test berdasarkan nama:

```bash
npx vitest run -t "menolak email duplikat"
```

### Environment test

`server/vitest.config.ts` menetapkan:

```env
NODE_ENV=test
JWT_SECRET=test-studyhub-secret-min-32-karakter-123456
DATABASE_URL=file:<absolute path>/server/data/test.db
BOT_TOKEN=
BOT_USERNAME=StudyHubTestBot
```

Tidak perlu `.env` untuk test.

---

## Test Client

Lokasi: `client/src/**/*.test.tsx` dan `client/src/**/*.test.ts`

| File | Cakupan |
|---|---|
| `components/TaskList.test.tsx` | Render daftar, status selesai, aksi toggle/hapus, empty state. |
| `lib/date.test.ts` | Format tanggal, label relatif, timezone, parsing. |

Konfigurasi:

- `environment: 'jsdom'`
- setup `@testing-library/jest-dom` di `src/test/setup.ts`
- alias `@` jika diperlukan

Menjalankan satu file:

```bash
cd client
npx vitest run src/components/TaskList.test.tsx
```

---

## CI GitHub Actions

Workflow: `.github/workflows/ci.yml`

- **Server job:** install → prisma generate → typecheck → test → build.
- **Client job:** install → lint → typecheck → test → build.
- Berjalan pada push ke `main`/`feat/studyhub-quality-upgrade` dan semua pull request.
- Node version dibaca dari `.nvmrc` (22).

Badge CI ada di README.

---

## Menulis Test Baru

### Server (integrasi)

```ts
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, registerUser } from './helpers.js';

describe('fitur baru', () => {
  it('mengembalikan data milik user', async () => {
    const { token } = await registerUser();
    const res = await request(app)
      .get('/api/courses')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
```

### Client (komponen)

```tsx
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { MyComponent } from './MyComponent';

it('menampilkan judul', () => {
  render(<MyComponent title="Halo" />);
  expect(screen.getByText('Halo')).toBeInTheDocument();
});
```

---

## Verifikasi Manual PWA

Checklist yang sudah diuji pada build produksi:

1. Buka aplikasi di Chrome/Edge, login.
2. Pastikan DevTools → Application → Service Workers menunjukkan status **activated**.
3. Buka Dashboard, lalu set Network → **Offline**.
4. Reload halaman.
5. Hasil yang diharapkan:
   - app shell tetap dimuat dari cache,
   - banner "Kamu sedang offline" muncul,
   - dashboard dan data terakhir tetap tampil,
   - perubahan data gagal dengan pesan yang jelas, bukan crash.

Service worker tidak meng-cache `/api/*`, sehingga data per akun tidak tersimpan di HTTP cache.

---

## Prinsip Pengujian

- **Isolasi:** setiap file test memakai database test yang dibersihkan di awal.
- **Otorisasi:** test memastikan user A tidak bisa membaca/mengubah data user B.
- **Validasi:** test mengirim field berlebih/tipe salah dan mengharapkan `422`.
- **Regresi:** bug yang diperbaiki sebaiknya mendapat test baru.
- **Tidak bergantung layanan eksternal:** Telegram di-mock/tidak dikonfigurasi; pengiriman nyata diuji manual.

---

## Audit Dependency

```bash
npm --prefix server audit
npm --prefix client audit
```

Client saat ini **0 vulnerabilities** (dengan override `glob` untuk tooling Workbox). Server masih memiliki advisory build-time pada Prisma 6 CLI; perbaikannya memerlukan upgrade major ke Prisma 7 (lihat README → Batasan yang Diketahui).
