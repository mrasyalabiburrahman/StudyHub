# StudyHub Client

Frontend React 19 + Vite untuk StudyHub. Dokumentasi utama ada di [README root](../README.md).

## Scripts

```bash
npm run dev        # Vite dev server (http://localhost:5173)
npm run build      # typecheck + build produksi + service worker
npm run preview    # preview hasil build
npm run typecheck  # TypeScript
npm run lint       # oxlint
npm test           # Vitest + Testing Library
```

## Struktur

- `src/pages/` — Dashboard, Courses, Tasks, Settings, Login, Register, NotFound.
- `src/components/` — Layout, Calendar, TaskList, CourseCard, modal, UI primitives.
- `src/hooks/` — auth, theme, online status, task toggle.
- `src/lib/` — query client/persistensi, util tanggal, konstanta, error.
- `src/services/api.ts` — Axios client, tipe, dan seluruh endpoint API.
- `public/` — ikon PWA, favicon, apple-touch-icon.

## Environment

Salin `.env.example` menjadi `.env.development` untuk dev lokal:

```env
VITE_API_URL=http://localhost:4000
```

Untuk production yang di-serve backend (same-origin), kosongkan `VITE_API_URL`.

## PWA

- Manifest + Workbox dikonfigurasi di `vite.config.ts`.
- Ikon dibuat dengan `node scripts/generate-icons.mjs` dari root repo.
- Service worker tidak meng-cache response `/api/*`.
- Data terakhir disimpan oleh TanStack Query di localStorage dan dibersihkan saat logout.
