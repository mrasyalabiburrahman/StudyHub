# Dokumentasi API StudyHub

Base URL lokal: `http://localhost:4000/api`
Base URL produksi: `https://<service>.onrender.com/api`

Semua request dan response memakai JSON (`Content-Type: application/json`), kecuali file `.ics`.

---

## Autentikasi

Endpoint terproteksi membutuhkan header:

```http
Authorization: Bearer <JWT>
```

Token diperoleh dari `POST /auth/register` atau `POST /auth/login`. Masa berlaku default 7 hari (`JWT_EXPIRES_IN`).

Endpoint publik:

- `GET /health`
- `POST /auth/register`
- `POST /auth/login`
- `GET /calendar/:token.ics`

---

## Format Error

```json
{
  "message": "Data yang dikirim tidak valid",
  "errors": [
    { "path": "email", "message": "Format email tidak valid" },
    { "path": "password", "message": "Password minimal 8 karakter" }
  ]
}
```

| Status | Arti |
|---|---|
| `200` | Berhasil. |
| `201` | Resource dibuat. |
| `204` | Berhasil, tanpa body (delete). |
| `400` | Request tidak dapat diproses / body JSON rusak. |
| `401` | Token tidak ada, kedaluwarsa, atau kredensial salah. |
| `404` | Resource tidak ditemukan / bukan milik user. |
| `409` | Konflik data (email/token sudah dipakai). |
| `422` | Validasi input gagal. |
| `429` | Rate limit terlampaui. |
| `500` | Kesalahan server. |
| `502` | Gagal mengirim pesan Telegram. |
| `503` | Database tidak tersedia (health check). |

Rate limit:

| Scope | Limit |
|---|---|
| API umum | 600 request/menit/IP |
| Login/register | 30 percobaan/15 menit/IP |
| Password/account/bot | 40 request/10 menit/IP |

---

## Health

### `GET /health`

Tidak butuh auth.

```json
{
  "ok": true,
  "service": "studyhub",
  "db": "up",
  "uptime": 123,
  "timestamp": "2026-11-28T10:00:00.000Z"
}
```

Jika database gagal: `503` dengan `{ "ok": false, "service": "studyhub", "db": "down" }`.

---

## Auth

### `POST /auth/register`

```json
{
  "name": "Budi",
  "email": "budi@example.com",
  "password": "rahasia123"
}
```

Aturan: nama 2–80 karakter, email valid, password 8–72 karakter. Field tambahan ditolak.

Response `201`:

```json
{
  "token": "<JWT>",
  "user": {
    "id": 7,
    "name": "Budi",
    "email": "budi@example.com",
    "telegram_chat_id": null,
    "reminder_enabled": true,
    "timezone": "Asia/Jakarta",
    "created_at": "2026-11-28T10:00:00.000Z",
    "has_custom_bot": false,
    "bot_username": null
  }
}
```

### `POST /auth/login`

```json
{ "email": "budi@example.com", "password": "rahasia123" }
```

Response `200`: sama dengan register. Email/password salah → `401` dengan pesan generik.

### `GET /auth/me`

Response `200`: objek `user` (tanpa token).

### `PUT /auth/profile`

```json
{ "name": "Budi Santoso" }
```

Response `200`: objek `user` terbaru.

### `PUT /auth/settings`

```json
{ "reminder_enabled": false, "timezone": "Asia/Makassar" }
```

Timezone harus nama IANA yang valid. Response `200`: objek `user` terbaru.

### `PUT /auth/password`

```json
{ "current_password": "rahasia123", "new_password": "rahasia456" }
```

Response `200`: `{ "ok": true }`. Password baru harus berbeda dan minimal 8 karakter.

### `DELETE /auth/account`

```json
{ "password": "rahasia456" }
```

Response `204`. Menghapus user beserta courses, tasks, dan calendar sync (cascade).

---

## Courses

Semua endpoint butuh auth. Setiap query dibatasi pada `user_id` pemilik token.

### `GET /courses`

Response `200`:

```json
[
  {
    "id": 1,
    "user_id": 7,
    "course_name": "Pemrograman Web 1",
    "lecturer_name": "Dosen",
    "day_of_week": "Senin",
    "start_time": "08:00",
    "end_time": "10:00",
    "color_code": "#6366F1",
    "_count": { "tasks": 3 }
  }
]
```

Urutan: hari, jam mulai, lalu ID terbaru.

### `POST /courses`

```json
{
  "course_name": "Basis Data",
  "lecturer_name": "Dosen",
  "day_of_week": "Jumat",
  "start_time": "08:40",
  "end_time": "11:10",
  "color_code": "#0EA5E9"
}
```

`course_name` wajib. `day_of_week`: `Senin`–`Minggu`. Jam format `HH:mm`; `end_time` harus lebih besar dari `start_time`. Warna format `#RRGGBB`.

Response `201`: objek course.

### `PUT /courses/:id`

Kirim sebagian field yang ingin diubah. Validasi jam tetap mempertimbangkan nilai lama.

Response `200`: objek course terbaru. `404` jika bukan milik user.

### `DELETE /courses/:id`

Response `204`. Tugas yang terkait tidak dihapus; `course_id` menjadi `null` (`onDelete: SetNull`).

---

## Tasks

### `GET /tasks`

Query opsional:

| Parameter | Nilai | Keterangan |
|---|---|---|
| `completed` | `true` / `false` | Filter status. |
| `due_soon` | `true` | Deadline ≤ 48 jam dan belum selesai. |
| `course_id` | integer | Filter mata kuliah. |
| `priority` | `low` / `medium` / `high` | Filter prioritas. |
| `search` | string (≤100) | Cari di judul/deskripsi. |
| `sort` | `due_asc` (default), `due_desc`, `created_desc`, `title_asc` | Urutan. |

Contoh:

```http
GET /tasks?completed=false&due_soon=true&sort=due_asc
```

Response `200` (maksimal 500 tugas):

```json
[
  {
    "id": 10,
    "user_id": 7,
    "course_id": 1,
    "title": "Menyelesaikan latihan React",
    "description": "Latihan komponen dan state.",
    "due_date": "2026-11-30T10:00:00.000Z",
    "priority": "high",
    "is_completed": false,
    "reminder_sent": false,
    "reminder_stage": 0,
    "last_reminded_at": null,
    "created_at": "2026-11-28T09:00:00.000Z",
    "course": {
      "id": 1,
      "course_name": "Pemrograman Web 1"
    }
  }
]
```

### `POST /tasks`

```json
{
  "title": "Menyelesaikan latihan React",
  "description": "Latihan komponen dan state.",
  "due_date": "2026-11-30T10:00:00.000Z",
  "priority": "high",
  "course_id": 1
}
```

`title` dan `due_date` wajib. `priority` default `medium`. `course_id` harus milik user yang sama; jika bukan → `400`.

Response `201`: objek task + `course`.

### `PUT /tasks/:id`

Kirim sebagian field. Perubahan `due_date` atau reopen (`is_completed: false`) mereset `reminder_stage`, `reminder_sent`, dan `last_reminded_at` agar pengingat dimulai ulang.

Response `200`: objek task + `course`.

### `PATCH /tasks/:id/complete`

Response `200`: task dengan `is_completed: true`. Cron berhenti mengingatkan.

### `PATCH /tasks/:id/reopen`

Response `200`: task dengan `is_completed: false` dan pengingat direset.

### `DELETE /tasks/:id`

Response `204`.

---

## Telegram

### Alur linking

1. `GET /telegram/link-token` → dapat `url` deep link (`https://t.me/<bot>?start=LINK_...`).
2. User membuka URL dan menekan **Start** di Telegram.
3. Bot mencocokkan token (berlaku 15 menit), menyimpan `telegram_chat_id`, lalu menghapus token.
4. `GET /telegram/status` → `linked: true`.

### `GET /telegram/link-token`

Response `200`:

```json
{
  "link_token": "LINK_ABC123...",
  "url": "https://t.me/StudyHubBot?start=LINK_ABC123...",
  "bot_username": "StudyHubBot",
  "expires_at": "2026-11-28T10:15:00.000Z"
}
```

### `GET /telegram/status`

```json
{
  "linked": true,
  "telegram_chat_id": "123456789",
  "bot_username": "StudyHubBot",
  "bot_configured": true,
  "has_custom_bot": false,
  "custom_bot_username": null,
  "using_fallback": true,
  "pending_token": null
}
```

`pending_token` berisi token yang belum kedaluwarsa (jika ada).

### `POST /telegram/unlink`

Response `200`: `{ "ok": true }`. Konfigurasi bot tetap disimpan.

### `POST /telegram/bot`

```json
{ "bot_token": "123456789:AA...", "bot_username": "MyStudyBot" }
```

`bot_username` opsional; jika diisi harus cocok dengan token. Token divalidasi ke Telegram API. Menyimpan bot baru akan melepas chat lama (`needs_relink: true`) agar pengingat tidak dikirim lewat bot yang salah.

Response `200`:

```json
{ "ok": true, "bot_username": "MyStudyBot", "needs_relink": true }
```

Error umum: `400` token tidak valid, `409` token sudah dipakai akun lain.

### `DELETE /telegram/bot`

Response `200`: kembali ke bot global dan melepas chat lama.

### `POST /telegram/bot/test`

Mengirim pesan tes ke chat yang terhubung. Response `200`: `{ "ok": true, "via": "StudyHubBot" }`. Jika belum linking → `400`; gagal kirim → `502`.

---

## Calendar (iCal)

### `GET /calendar/status`

```json
{
  "enabled": true,
  "token": "a1b2c3...",
  "url": "https://studyhub.onrender.com/api/calendar/a1b2c3....ics",
  "updated_at": "2026-11-28T10:00:00.000Z"
}
```

Jika belum aktif: `{ "enabled": false, "token": null, "url": null, "updated_at": null }`.

### `POST /calendar/token`

Membuat token baru atau merotasi token lama. Response `200`: sama dengan status. Token lama langsung tidak berlaku.

### `DELETE /calendar/token`

Response `200`: `{ "ok": true }`. URL lama berhenti bekerja.

### `GET /calendar/:token.ics`

Publik, tanpa auth. Token 32–64 karakter hex. Response `200` dengan `Content-Type: text/calendar; charset=utf-8`, berisi:

- semua mata kuliah sebagai event mingguan (`RRULE:FREQ=WEEKLY`),
- semua tugas sebagai event dengan deadline + `VALARM`,
- timezone user,
- line folding sesuai RFC 5545.

`Cache-Control: private, max-age=300`. Token salah → `404`.

---

## Cron Manual

### `POST /_cron-test`

Menjalankan `checkAndSendReminders()` secara manual.

- Production: wajib header `x-cron-secret: <CRON_SECRET>` (atau query `?secret=`).
- Development/test: wajib JWT user.

Response `200`:

```json
{
  "checked": 3,
  "sent": 1,
  "dryRun": 2,
  "escalated": 1,
  "overdueRepeat": 0,
  "skipped": 0
}
```

`dryRun` berarti pengiriman Telegram gagal/tidak dikonfigurasi; tahap tidak dinaikkan sehingga dicoba lagi nanti.

---

## Contoh `curl`

```bash
# Register
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Budi","email":"budi@example.com","password":"rahasia123"}'

# Login
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"budi@example.com","password":"rahasia123"}' | jq -r .token)

# Buat course
curl -X POST http://localhost:4000/api/courses \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"course_name":"Basis Data","day_of_week":"Jumat","start_time":"08:40","end_time":"11:10"}'

# Buat task
curl -X POST http://localhost:4000/api/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Latihan SQL","due_date":"2026-12-01T10:00:00.000Z","priority":"high"}'

# Tandai selesai
curl -X PATCH http://localhost:4000/api/tasks/1/complete \
  -H "Authorization: Bearer $TOKEN"
```

---

## Tipe Data

| Field | Tipe | Catatan |
|---|---|---|
| `due_date` | ISO 8601 string | Disimpan UTC; ditampilkan sesuai timezone user. |
| `priority` | `low` \| `medium` \| `high` | Default `medium`. |
| `day_of_week` | `Senin`…`Minggu` | Nullable. |
| `start_time` / `end_time` | `HH:mm` | Nullable; end > start. |
| `color_code` | `#RRGGBB` | Nullable; default `#6366F1`. |
| `telegram_chat_id` | string | Nullable; unik per user. |
| `reminder_stage` | integer | 0–10; dikelola cron. |
