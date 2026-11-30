# 📌 Blueprint Teknis Sistem: StudyHub (PWA)

Dokumen ini adalah acuan teknis implementasi StudyHub. Isinya diselaraskan dengan kode yang benar-benar berjalan di repository, bukan hanya rencana awal.

- **Studi kasus:** Pemrograman Web 1
- **Bentuk aplikasi:** Progressive Web App (PWA) + REST API
- **Database:** SQLite (file-based)
- **Target deploy:** Render Web Service + Persistent Disk

---

## 1. Tujuan & Ruang Lingkup

StudyHub membantu mahasiswa:

1. Mencatat jadwal kuliah mingguan.
2. Mengelola tugas, deadline, prioritas, dan status penyelesaian.
3. Menerima pengingat deadline berjenjang melalui Telegram.
4. Berlangganan kalender `.ics` di aplikasi kalender eksternal.
5. Memakai aplikasi seperti native di desktop/ponsel (installable PWA), termasuk melihat data terakhir saat offline.

Di luar ruang lingkup: multi-tenant kampus, pembayaran, chat, dan kolaborasi real-time.

---

## 2. Arsitektur & Tech Stack

### 2.1 Frontend

| Komponen | Teknologi | Alasan |
|---|---|---|
| Framework | React 19 + TypeScript | Ekosistem luas, type safety. |
| Build tool | Vite 8 | Build cepat, code splitting. |
| Styling | Tailwind CSS 3 | Utility-first, konsisten, dark mode class-based. |
| Data fetching | TanStack Query 5 | Cache, retry, invalidasi, persistensi. |
| Routing | React Router 7 | Route lazy-loaded, protected route. |
| Kalender | Komponen mingguan internal + date-fns | Ringan, sesuai kebutuhan jadwal kuliah. |
| Form/tanggal | react-datepicker, date-fns locale `id` | Input deadline yang ramah pengguna. |
| Ikon | lucide-react | Ikon konsisten dan ringan. |
| PWA | vite-plugin-pwa + Workbox | Manifest, service worker, precache app shell. |
| Testing | Vitest, Testing Library, jsdom | Unit/komponen test cepat. |
| Lint | oxlint | Lint cepat tanpa konfigurasi berat. |

### 2.2 Backend

| Komponen | Teknologi | Alasan |
|---|---|---|
| Runtime | Node.js 20+ | LTS, cocok untuk Render. |
| Framework | Express 5 + TypeScript | Sederhana, middleware jelas. |
| ORM | Prisma 6 | Migrasi, type-safe query, SQLite. |
| Database | SQLite | Ringan, tanpa server DB terpisah, cocok untuk tugas. |
| Validasi | Zod 4 | Skema ketat, pesan error terstruktur. |
| Auth | JWT + bcryptjs | Stateless API, hash password 12 rounds. |
| Telegram | Telegraf | Long polling, mudah di-deploy. |
| Scheduler | node-cron | Pengingat tiap menit di proses API. |
| Keamanan | Helmet, CORS, compression, express-rate-limit | Hardening dasar production. |
| Testing | Vitest + Supertest | Integrasi HTTP nyata terhadap Express. |

### 2.3 Diagram Arsitektur

```mermaid
flowchart LR
    subgraph Client["Browser / Ponsel"]
        UI["React PWA"]
        Q["TanStack Query<br/>cache persisten"]
        SW["Service Worker<br/>app shell"]
        UI --- Q
        UI --- SW
    end

    subgraph Server["Render Web Service"]
        API["Express API<br/>/api/*"]
        STATIC["Static SPA<br/>client/dist"]
        CRON["node-cron<br/>tiap menit"]
        BOT["Telegraf<br/>bot global/per-user"]
        DB[("SQLite<br/>/var/data/studyhub.db")]
    end

    TG["Telegram Bot API"]
    CAL["Google / Apple Calendar"]

    Q -->|"REST + JWT"| API
    UI -->|"HTTP"| STATIC
    API --> DB
    CRON --> DB
    CRON --> BOT
    BOT <--> TG
    CAL -->|"GET .ics"| API
```

**Catatan:** frontend dan API disajikan dari origin yang sama di production. Ini menghilangkan kebutuhan CORS untuk deployment standar dan menyederhanakan cookie/header.

---

## 3. Fitur & Alur Utama

### 3.1 Autentikasi

- Register: nama, email, password (8–72 karakter).
- Login: email + password; response berisi JWT dan profil publik.
- JWT disimpan di `localStorage` (`studyhub_token`).
- Profil ringkas disimpan terpisah (`studyhub_user`) agar app bisa dibuka offline.
- Saat logout / 401 / ganti akun: token, profil cache, dan query cache dibersihkan.

### 3.2 Mata Kuliah

- CRUD dengan field: nama, dosen, hari, jam mulai/selesai, warna.
- Validasi: `end_time > start_time`, hari ∈ `Senin`…`Minggu`, warna `#RRGGBB`.
- Daftar menyertakan jumlah tugas (`_count.tasks`).
- Menghapus course tidak menghapus task; `course_id` task menjadi `null`.

### 3.3 Tugas

- CRUD dengan field: judul, deskripsi, deadline, prioritas, course.
- Filter: status selesai, deadline ≤48 jam, course, prioritas, pencarian.
- Sorting: `due_asc`, `due_desc`, `created_desc`, `title_asc`.
- Complete/reopen; reopen mereset seluruh state pengingat.
- Perubahan deadline mereset state pengingat.
- Batas daftar 500 tugas per request untuk menjaga performa.

### 3.4 Pengingat Telegram

Tahap eskalasi (menit sebelum deadline):

```text
1440 → 720 → 360 → 180 → 90 → 45 → 22 → 11 → 5 → 0
(H-24j) (H-12j) (H-6j) (H-3j) (90m) (45m) (22m) (11m) (5m) (tenggat)
```

- Cron berjalan **setiap menit**.
- Kandidat: tugas belum selesai, deadline ≤ 24 jam, user punya `telegram_chat_id`, `reminder_enabled = true`.
- Tahap target dihitung dari sisa waktu; jika lebih tinggi dari `reminder_stage`, pesan dikirim dan stage dinaikkan.
- Jika pengiriman gagal, stage **tidak** dinaikkan → dicoba lagi putaran berikutnya.
- Setelah deadline dan semua tahap habis, pengingat diulang tiap **60 menit** sampai tugas selesai.
- `isRunning` guard mencegah iterasi cron tumpang tindih.

### 3.5 Telegram Linking

1. `GET /api/telegram/link-token` membuat token `LINK_<hex>` + expiry 15 menit.
2. Deep link `https://t.me/<bot>?start=<token>`.
3. Bot menerima `/start <token>`, mencari user dengan token valid dan belum kedaluwarsa.
4. `telegram_chat_id` disimpan, token dihapus.
5. Jika chat/token bentrok (race condition), bot mengirim pesan gagal dan tidak menimpa data.

Bot efektif:

- Jika user punya `bot_token` sendiri → pakai bot itu.
- Jika tidak → fallback ke `BOT_TOKEN` global.
- Mengganti/menghapus bot memutus chat lama dan memaksa linking ulang.

### 3.6 Kalender iCal

- Token acak 24 byte (48 hex), disimpan di `CalendarSync.ical_token`.
- URL publik: `GET /api/calendar/<token>.ics`.
- Isi: semua course (event mingguan dengan `RRULE`) + semua task (event deadline dengan `VALARM`).
- Timezone mengikuti `User.timezone`.
- Line folding, escaping, dan format tanggal mengikuti RFC 5545.
- Token dapat dirotasi/dicabut; token lama langsung invalid.

### 3.7 Dashboard & UI

- Kartu ringkasan: tugas hari ini, deadline terdekat, tugas selesai, progress.
- Kalender mingguan dengan navigasi minggu.
- Daftar tugas dengan aksi cepat.
- Dark/light/system theme tanpa flash (script inline kecil di `index.html`).
- Responsif: sidebar desktop, bottom nav mobile.
- State: skeleton, empty, error, toast, confirm dialog, error boundary.

---

## 4. Model Data

### 4.1 ERD (SQLite via Prisma)

```mermaid
erDiagram
    USER {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT telegram_chat_id UK
        TEXT link_token UK
        DATETIME link_token_expires_at
        TEXT bot_token UK
        TEXT bot_username
        DATETIME bot_added_at
        BOOLEAN reminder_enabled
        TEXT timezone
        DATETIME created_at
    }

    COURSE {
        INTEGER id PK
        INTEGER user_id FK
        TEXT course_name
        TEXT lecturer_name
        TEXT day_of_week
        TEXT start_time
        TEXT end_time
        TEXT color_code
    }

    TASK {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER course_id FK
        TEXT title
        TEXT description
        DATETIME due_date
        TEXT priority
        BOOLEAN is_completed
        BOOLEAN reminder_sent
        INTEGER reminder_stage
        DATETIME last_reminded_at
        DATETIME created_at
    }

    CALENDAR_SYNC {
        INTEGER id PK
        INTEGER user_id FK,UK
        TEXT ical_token UK
        DATETIME updated_at
    }

    USER ||--o{ COURSE : "memiliki"
    USER ||--o{ TASK : "membuat"
    COURSE ||--o{ TASK : "mengelompokkan"
    USER ||--o| CALENDAR_SYNC : "mengonfigurasi"
```

### 4.2 Aturan Integritas

- `User.email` unik; `telegram_chat_id`, `link_token`, `bot_token`, `ical_token` unik.
- `Course.user_id` dan `Task.user_id` wajib; hapus user → cascade.
- `Task.course_id` opsional; hapus course → `SetNull`.
- `CalendarSync.user_id` unik (satu langganan per user); hapus user → cascade.
- Index: `Course(user_id)`, `Task(user_id)`, `Task(course_id)`, `Task(due_date)`, `Task(is_completed, due_date)`.

### 4.3 Class Diagram

```mermaid
classDiagram
    class User {
        +Int id
        +String name
        +String email
        +String password_hash
        +String telegram_chat_id
        +String link_token
        +DateTime link_token_expires_at
        +String bot_token
        +String bot_username
        +Boolean reminder_enabled
        +String timezone
        +DateTime created_at
        +register()
        +login()
        +linkTelegram()
        +updateSettings()
    }

    class Course {
        +Int id
        +Int user_id
        +String course_name
        +String lecturer_name
        +String day_of_week
        +String start_time
        +String end_time
        +String color_code
        +create()
        +update()
        +delete()
    }

    class Task {
        +Int id
        +Int user_id
        +Int course_id
        +String title
        +String description
        +DateTime due_date
        +String priority
        +Boolean is_completed
        +Boolean reminder_sent
        +Int reminder_stage
        +DateTime last_reminded_at
        +complete()
        +reopen()
    }

    class CalendarSync {
        +Int id
        +Int user_id
        +String ical_token
        +DateTime updated_at
        +rotateToken()
        +revoke()
    }

    User "1" -- "0..*" Course : owns
    User "1" -- "0..*" Task : creates
    Course "1" -- "0..*" Task : categorizes
    User "1" -- "0..1" CalendarSync : configures
```

---

## 5. Diagram Use Case & Sequence

### 5.1 Use Case

```mermaid
graph TD
    User((Mahasiswa))
    Cron((Cron Service))
    Bot((Telegram Bot))

    subgraph StudyHub
        UC1[Registrasi / Login]
        UC2[Kelola Jadwal Kuliah]
        UC3[Kelola Tugas & Deadline]
        UC4[Lihat Dashboard & Kalender]
        UC5[Hubungkan Telegram]
        UC6[Atur Pengingat & Timezone]
        UC7[Langganan Kalender iCal]
        UC8[Kirim Pengingat]
    end

    User --> UC1
    User --> UC2
    User --> UC3
    User --> UC4
    User --> UC5
    User --> UC6
    User --> UC7
    Cron --> UC8
    UC8 --> Bot
```

### 5.2 Sequence: Linking Telegram

```mermaid
sequenceDiagram
    autonumber
    actor User as Mahasiswa
    participant PWA as PWA
    participant API as Express API
    participant DB as SQLite
    participant Bot as Telegram Bot

    User->>PWA: Klik "Buat Link"
    PWA->>API: GET /api/telegram/link-token
    API->>DB: Simpan link_token + expiry 15 menit
    API-->>PWA: URL t.me/<bot>?start=LINK_...
    PWA-->>User: Buka Telegram
    User->>Bot: /start LINK_...
    Bot->>DB: Cari user dengan token valid
    alt token valid
        Bot->>DB: Set telegram_chat_id, hapus token
        Bot-->>User: "Akun berhasil terhubung"
    else token invalid/expired
        Bot-->>User: "Link tidak valid / kedaluwarsa"
    end
```

### 5.3 Sequence: Pengingat Deadline

```mermaid
sequenceDiagram
    autonumber
    participant Cron as node-cron
    participant DB as SQLite
    participant Bot as Bot Service
    participant TG as Telegram API
    actor User as Mahasiswa

    loop Setiap menit (overlap guard)
        Cron->>DB: Ambil task belum selesai, due ≤ 24 jam, reminder aktif
        DB-->>Cron: Daftar task + user + course
        loop Setiap task
            Cron->>Cron: Hitung target stage dari sisa waktu
            alt target stage > stage saat ini
                Cron->>Bot: Kirim pesan (bot user / global)
                Bot->>TG: sendMessage
                alt sukses
                    TG-->>User: Pengingat
                    Cron->>DB: Update stage, reminder_sent, last_reminded_at
                else gagal
                    Cron->>Cron: Biarkan stage, coba lagi nanti
                end
            else lewat deadline & semua stage habis
                Cron->>Bot: Kirim ulangan tiap 60 menit
            end
        end
    end
```

### 5.4 Sequence: Langganan iCal

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant PWA
    participant API
    participant DB
    participant Cal as Google/Apple Calendar

    User->>PWA: Buka Pengaturan → iCal
    PWA->>API: POST /api/calendar/token
    API->>DB: Upsert CalendarSync + token acak
    API-->>PWA: URL .ics
    PWA-->>User: Salin URL
    User->>Cal: Tambah langganan URL
    Cal->>API: GET /api/calendar/<token>.ics
    API->>DB: Cari user + courses + tasks
    API-->>Cal: text/calendar
    Cal-->>User: Event muncul & diperbarui berkala
```

---

## 6. Desain API

Prinsip:

- REST + JSON.
- Auth via `Authorization: Bearer <JWT>`.
- Validasi Zod `.strict()`; field tak dikenal → `422`.
- Error konsisten `{ message, errors? }`.
- Setiap operasi data memakai `user_id` dari token, bukan dari body.
- `Cache-Control: no-store` untuk semua response API.

Ringkasan endpoint:

| Grup | Endpoint |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/settings`, `PUT /api/auth/password`, `DELETE /api/auth/account` |
| Courses | `GET/POST /api/courses`, `PUT/DELETE /api/courses/:id` |
| Tasks | `GET/POST /api/tasks`, `PUT/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/complete`, `PATCH /api/tasks/:id/reopen` |
| Telegram | `GET /api/telegram/status`, `GET /api/telegram/link-token`, `POST /api/telegram/unlink`, `POST/DELETE /api/telegram/bot`, `POST /api/telegram/bot/test` |
| Calendar | `GET /api/calendar/status`, `POST/DELETE /api/calendar/token`, `GET /api/calendar/:token.ics` |
| Ops | `GET /api/health`, `POST /api/_cron-test` |

Dokumentasi lengkap: [`docs/API.md`](docs/API.md).

---

## 7. Keamanan

| Risiko | Mitigasi |
|---|---|
| Password bocor | bcrypt 12 rounds; hash tidak pernah dikembalikan. |
| IDOR / akses data user lain | Semua query memakai `user_id` dari JWT; `course_id` task diverifikasi kepemilikannya. |
| Mass assignment | Skema Zod `.strict()` + whitelist field update. |
| Brute force | Rate limit login/register 30/15 menit; API 600/menit. |
| XSS di pesan Telegram | `escapeHtml` untuk judul, deskripsi, nama course, username. |
| Token link disalahgunakan | TTL 15 menit, sekali pakai, unik, dihapus setelah linking. |
| Bot token ganda | Unique constraint + pengecekan konflik; chat lama dilepas saat ganti bot. |
| iCal URL bocor | Token acak 48 hex, dapat dirotasi/dicabut; tidak dapat ditebak. |
| Clickjacking / MIME sniffing | Helmet + CSP `frame-ancestors 'none'`. |
| Cache data sensitif | API `no-store`; service worker tidak meng-cache `/api/*`; cache klien dibersihkan saat logout. |
| Body besar / DoS | Body limit 100 kB; rate limit; cron overlap guard. |
| Secret di repo | `.env` di-ignore; `.env.example` hanya placeholder. |

Catatan: `bot_token` per user disimpan plaintext karena diperlukan untuk memanggil Telegram API. Jika database bocor, token harus direvoke via @BotFather.

---

## 8. Kualitas & Pengujian

### 8.1 Test Server

- Vitest + Supertest terhadap app Express nyata.
- Database test terpisah (`server/data/test.db`), dibuat ulang setiap run.
- Cakupan: auth, validasi, ownership/IDOR, mass-assignment, cron, iCal, calendar, Telegram.
- Rate limit di-skip saat `NODE_ENV=test`.

### 8.2 Test Client

- Vitest + Testing Library + jsdom.
- Cakupan: TaskList (render, aksi, empty state) dan util tanggal.

### 8.3 CI

GitHub Actions menjalankan:

- Server: install → prisma generate → typecheck → test → build.
- Client: install → lint → typecheck → test → build.

### 8.4 Standar Kode

- TypeScript strict.
- ESLint/oxlint bersih.
- Tidak ada `any` yang tidak perlu.
- Error API terpusat di middleware.
- Komponen UI kecil dan reusable.
- Route di-lazy-load agar bundle awal kecil.

---

## 9. Deployment

Target: **Render Web Service** dengan **Persistent Disk**.

```text
Build : npm ci && npm ci --prefix server && npm ci --prefix client && npm run build
Start : npm start   # prisma migrate deploy + node server/dist/app.js
Health: /api/health
Disk  : /var/data (1 GB)
DB    : file:/var/data/studyhub.db
```

Konfigurasi ada di [`render.yaml`](render.yaml). Detail operasional: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

**Batasan penting:**

- SQLite + disk hanya untuk **satu instance**; jangan horizontal scaling.
- Render free tier tidak mendukung persistent disk.
- Cron dan bot berjalan di proses API; jika service tidur, pengingat tertunda.
- Telegram long polling sebaiknya satu instance per token.

---

## 10. Keputusan Desain & Trade-off

| Keputusan | Alasan | Konsekuensi |
|---|---|---|
| SQLite, bukan PostgreSQL | Sederhana, tanpa server DB, cocok tugas. | Sulit scaling horizontal; butuh disk. |
| JWT di localStorage | Implementasi sederhana untuk SPA. | Rentan jika XSS; dimitigasi CSP + escape. |
| Cron di proses API | Tidak perlu worker terpisah. | Bergantung pada proses hidup; tidak multi-instance. |
| Bot long polling | Tidak perlu URL webhook publik. | Satu instance per token; update bisa tertunda saat restart. |
| TanStack Query persist | Data terakhir tetap tersedia offline. | Data tersimpan di localStorage; dibersihkan saat logout. |
| iCal token di URL | Kompatibel dengan semua aplikasi kalender. | URL bersifat bearer token; harus dirahasiakan. |
| Komponen UI internal | Ringan, tanpa dependency UI besar. | Perlu disiplin konsistensi desain. |

---

## 11. Status Implementasi

| Area | Status |
|---|---|
| Auth (register/login/me/profile/password/delete) | ✅ |
| CRUD courses + validasi + ownership | ✅ |
| CRUD tasks + filter/sort/complete/reopen | ✅ |
| Dashboard + kalender mingguan | ✅ |
| Pengingat Telegram berjenjang + timezone | ✅ |
| Bot global & per-user + linking aman | ✅ |
| iCal subscription + rotate/revoke | ✅ |
| PWA manifest, ikon, service worker | ✅ |
| Dark mode + responsive layout | ✅ |
| Error boundary, toast, confirm, skeleton | ✅ |
| Test server + client + CI | ✅ |
| Render blueprint + persistent disk | ✅ |
| Dokumentasi README/API/deployment/testing | ✅ |

### Rencana Pengembangan Lanjutan

- Notifikasi push browser (Web Push) sebagai alternatif Telegram.
- Tugas berulang (recurring tasks).
- Export CSV/PDF.
- E2E test dengan Playwright.
- Upgrade Prisma 7 saat stabil dan migrasi aman.
- Dukungan PostgreSQL untuk multi-instance.
- Mode kolaborasi kelas/kampus.

---

## 12. Struktur Folder

```text
StudyHub/
├── client/
│   ├── public/                  # favicon, ikon PWA
│   ├── src/
│   │   ├── components/          # Layout, Calendar, TaskList, CourseCard, UI
│   │   ├── hooks/               # useAuth, useTheme, useOnlineStatus
│   │   ├── lib/                 # queryClient, date, constants, errors
│   │   ├── pages/               # Dashboard, Courses, Tasks, Settings, auth
│   │   ├── services/            # api.ts (Axios + tipe)
│   │   └── test/                # setup test
│   ├── vite.config.ts           # PWA/Workbox
│   └── package.json
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/              # env, db
│   │   ├── controllers/
│   │   ├── lib/                 # http, time, html
│   │   ├── middlewares/         # auth, error, rate limit
│   │   ├── routes/
│   │   ├── services/            # bot, cron, ical
│   │   ├── test/
│   │   ├── validation/
│   │   └── app.ts
│   └── package.json
├── docs/                        # API, deployment, testing
├── scripts/                     # generate-icons.mjs
├── .github/workflows/ci.yml
├── render.yaml
├── Blueprint.md
└── README.md
```

---

## 13. Ringkasan

StudyHub adalah aplikasi full-stack yang menggabungkan PWA, REST API, SQLite, pengingat Telegram, dan langganan kalender. Fokusnya bukan hanya fitur, tetapi juga **integritas data, keamanan, pengalaman pengguna, pengujian, dan kesiapan deploy** — semuanya dapat diverifikasi langsung dari repository ini.
