# GraDiOl Frontend

Frontend aplikasi **GraDiOl (Graphic Diagram Online)**, platform editor diagram kolaboratif berbasis web. Menyediakan editor SVG realtime, manajemen workspace/proyek/dokumen, komentar dan chat dokumen, halaman admin, serta mode tamu.

## Anggota Kelompok

| NPM | Nama | GitHub |
| --- | --- | --- |
| 714240032 | Mochamad Fauzi Nur Fadilah | [@Fauzinrfdlh10](https://github.com/Fauzinrfdlh10) |
| 714240060 | Muhammad Bagus Tri Atmaja | [@BAGUS0630](https://github.com/BAGUS0630) |

## Tech Stack

| Teknologi | Fungsi |
| --- | --- |
| Next.js 16 (App Router) | React framework |
| React 19 | UI component layer |
| JavaScript | Bahasa aplikasi |
| Tailwind CSS v4 | Utility-first CSS framework |
| SVG | Rendering canvas diagram |
| WebSocket | Kolaborasi realtime (presence, kursor, kunci node, komentar) |

## Fitur

- Editor diagram: pan, zoom, infinite canvas, snap-to-grid, minimap, node/edge editing, DSL editor, undo/redo, ekspor PNG/SVG/PDF/DSL.
- Kolaborasi realtime: kursor rekan, presence indicator, node locking, komentar/chat diskusi per dokumen.
- Workspace, anggota (owner/editor/viewer), proyek, dokumen, riwayat versi dan restore.
- Halaman admin global (`/admin`) untuk pengguna, role, workspace, dokumen.
- Autentikasi lokal dan OAuth Google/GitHub; mode tamu menyimpan diagram di peramban (localStorage).

## Struktur Proyek

```text
frontend/
├── app/
│   ├── (app)/                  # halaman terautentikasi: admin, dashboard, editor, settings, team, workspace
│   ├── (auth)/                 # login, register, forgot-password
│   ├── auth/callback/          # callback OAuth
│   ├── demo/                   # editor demo/tamu
│   ├── layout.js, page.js      # landing
│   └── globals.css
├── components/                 # canvas, edges, editor (termasuk CommentsPanel), layout, nodes, ui
├── hooks/
├── lib/
│   ├── api/                    # client HTTP (Bearer token) dan endpoint
│   ├── stores/                 # state (auth, comments, dst.)
│   ├── ws/                     # client WebSocket
│   └── utils/                  # ekspor diagram, dsb.
├── e2e/                        # skrip uji end-to-end
├── test/                       # uji unit
├── docs/                       # dokumentasi proyek
├── proxy.js                    # proteksi rute (redirect ke /login tanpa cookie session_hint)
└── next.config.js
```

## Instalasi

```bash
npm install
```

## Environment Variables

Buat file `.env.local` di folder frontend:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080/ws
```

Nilai `NEXT_PUBLIC_*` **di-inline saat build**. Menjalankan `next start -p 3001` tidak mengubahnya; untuk backend dev di port lain (mis. 8081), ubah nilai di atas lalu jalankan ulang `npm run build` sebelum `npm run start`. Pastikan `BACKEND_URL` pada backend juga menunjuk ke port yang sama dan callback OAuth terdaftar persis di penyedia.

## Menjalankan

```bash
npm run dev      # development server di http://localhost:3000
npm run build    # build production
npm run start    # jalankan production server
npm run lint     # lint source code
```

Backend harus berjalan di `http://localhost:8080` (lihat repository backend). Untuk pengujian, port frontend yang diizinkan backend diatur lewat `FRONTEND_URL` (default `http://localhost:3000`).

## Database, Autentikasi, dan Akun Dummy

Frontend tidak memiliki database sendiri; schema PostgreSQL berada di repository backend (`supabase/schema.sql`, `migrations/`) dan dibuat dengan:

```bash
cd ../Graphic-Diagram-Online-Backend
go run ./cmd/migrate setup
go run ./cmd/migrate seed
```

Access token JWT hanya disimpan di memori (tidak di `localStorage` maupun cookie yang dapat dibaca JavaScript). Refresh token disimpan backend pada cookie `HttpOnly` `refresh_token` (`Path=/`, `SameSite=Lax` di development; `Secure; SameSite=None` di production) dan ditukar lewat `POST /api/auth/refresh` saat halaman dimuat ulang. `proxy.js` hanya memeriksa cookie penanda non-rahasia `session_hint=1`. Permintaan API mengirim header `Authorization: Bearer <access token>` dengan `credentials: include`.

Akun dummy untuk pengujian dibuat dari repository backend; password tidak pernah disimpan di repository:

| Command (di backend) | Akun | Variabel lingkungan | Keterangan |
| --- | --- | --- | --- |
| `go run ./cmd/e2eseed` | `gradiol_e2e` | `E2E_SEED_PASSWORD` | Akun user, workspace `E2E Workspace`, proyek, dan dokumen contoh. |
| `go run ./cmd/e2eadminseed` | `gradiol_e2e_admin` | `E2E_ADMIN_PASSWORD` (atau `.env.e2e.backend` yang di-ignore git) | Akun admin global untuk halaman `/admin`; hanya database lokal. |

## Konsumsi API

Semua endpoint terautentikasi memakai `Authorization: Bearer <token>`; detail lengkap ada di README backend dan `/docs/` (Swagger).

- Komentar/chat: `GET/POST /api/documents/:id/comments`, `PUT/DELETE /api/comments/:id`, `GET /api/documents/:id/comments/members`.
- Admin: `GET /api/admin/overview`, `GET /api/admin/users`, `PUT /api/admin/users/:id/role`, `DELETE /api/admin/users/:id`, `GET/DELETE /api/admin/workspaces`, `GET/DELETE /api/admin/documents`.
- WebSocket: klien meminta tiket sekali pakai via `POST /api/ws-ticket` (`{"document_id":"<uuid>"}`), lalu tersambung ke `ws://localhost:8080/ws/:documentId?ticket=<tiket>` (bukan JWT di query string).
- Catatan rate limit: endpoint login/register belum memiliki pembatasan percobaan (temuan F-01 pada LKM 06); perbaikan direncanakan di backend dengan rate limiter Redis.

## Dokumentasi

| File | Isi |
| --- | --- |
| `docs/RUNBOOK.md` | Cara menjalankan stack dan gerbang uji |
| `docs/UJI-MANUAL.md` | Uji manual 3-5 langkah per fitur |
| `docs/CONTROLS.md` | Inventaris kontrol editor |
| `docs/WEB-CONTROLS.md` | Inventaris kontrol halaman web |
| `docs/PROGRESS.md` | Riwayat pekerjaan per fase |
| `docs/ADMIN-AUDIT.md` | Audit halaman admin |
| `docs/*-PLAN.md`, `docs/*-REPORT.md` | Rencana fase dan laporan per gelombang pekerjaan |

## Deployment

Project ini dapat dideploy sebagai aplikasi Next.js. Pastikan root directory deployment mengarah ke folder frontend dan environment variable publik memakai prefix `NEXT_PUBLIC_`.
