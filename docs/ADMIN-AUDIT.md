# Audit Halaman Admin (`/admin`)

Tanggal: 2026-11-30

Sifat: **audit awal baca-saja**; temuan berikutnya ditindaklanjuti lewat ADM-0–ADM-3 (lihat Bagian 6). Tidak ada skema, migrasi, atau konfigurasi produksi yang diubah.

Lingkungan uji: frontend `http://localhost:3000` dan `http://localhost:3001`, backend development `http://localhost:8081`, Postgres/Redis lokal proyek `gradiol-verify` (port `15432`/`16379`), `GRADIOL_SKIP_AUTOMIGRATE=1`. Port `8080`, Supabase, dan produksi **tidak disentuh**. Skrip dan artefak sementara berada di `D:\gradiol-temp` dan tidak di-commit.

Tidak ada kata sandi, hash, token, JWT secret, atau isi `.env` yang dicetak atau ditulis. Nama variabel lingkungan dan alamat email akun dev lokal boleh disebut.

---

## 1. Ringkasan tiga jawaban

### Pertanyaan 1 — Apakah tampilan admin sudah mengikuti Quiet Luxury (graphite dan ivory)?

**Jawaban: SEBAGIAN.**

Sudah:

- Halaman admin masuk Batch 2. Riwayat: `3399962 Redesign Batch 2 app shell and pages with graphite and ivory tokens` menyentuh `app/(app)/admin/page.js`, `app/globals.css`, dan `components/layout/AppSidebar.js` (`e68f766` dan `5986aa8` adalah riwayat lebih lama).
- Halaman memakai shell bersama `page-shell app-v2`, `AppSidebar`, `page-header`, `app-tabs`, `metric-card`, `data-table`, `status-pill`, `skeleton`, dan `empty-state` (`app/(app)/admin/page.js:159-203`, `205-229`, `232-410`).
- Token graphite/ivory terdefinisi di `app/globals.css:19-31` dan `:root[data-theme='light']` pada `app/globals.css:95-110`. Judul dan angka memakai serif; angka memakai `tabular-nums` (`app/globals.css:1412-1419`, `1497-1505`). Baris tabel 56 px, hover memakai `--surface-hover` (`app/globals.css:1527-1535`, `373-375`).
- Bukti browser nyata: 32 tangkapan (4 lebar `375/768/1024/1440` × 2 tema × 4 tab) di `D:\gradiol-temp\admin-shots\`. Tidak ada horizontal overflow pada dokumen (`scrollX === lebar`); tabel lebar digulir di dalam `.overflow-x-auto`. Satu penggulir vertikal ada pada `.page-content` (`contentScrollY` sampai ~655 px), sementara `body` dan `.page-main` tetap 0. Warna latar hover teramati `rgba(255,255,255,0.04)` pada gelap dan `rgba(17,17,17,0.043)` pada terang.
- Modal hapus mempertahankan fokus di dalam dialog dan menutup dengan Escape, sesuai `components/ui/Modal.js:31-72`; ini teramati di dua tema.
- axe pada `1440` gelap/terang, tab Ringkasan dan Pengguna: **0 pelanggaran serius/kritis**, hanya 1 pelanggaran `region` (moderate) pada `#app-sidebar-toggle`.

Belum/ruang perbaikan:

- Label masih campur bahasa: `Actions`, `Description`, `Type`, `Delete`, `View`, serta `aria-label="Admin sections"` (`app/(app)/admin/page.js:187`, `246`, `253`, `264`, `332`, `358`, `389`, `397`).
- Konfirmasi ubah peran masih memakai `confirm()` native (`:117`), bukan `Modal` bersama yang dipakai penghapusan (`:415-428`). Pesan yang teramati: `Ubah role user ini menjadi ADMIN?`.
- Tombol tab tidak memiliki `role="tab"`/`aria-selected`; hasil pengukuran DOM: `role` dan `aria-selected` semuanya `null`.
- Tidak ada tampilan error untuk kegagalan GET. Simulasi `500` pada `/admin/overview` menghasilkan 2 `console.error` dan **0 petunjuk terlihat**; angka tetap menampilkan nilai/keadaan sebelumnya.
- Satu pengukuran baris diagram pada `375` gelap menghasilkan tinggi 99 px, sementara sebagian besar baris 54 px; perlu pemeriksaan wrapping pada kolom `Workspace / Project`.
- Belum ada otomasi `data-testid`, test, atau tangkapan admin di `npm run shots` (`e2e/shots.mjs` tidak memuat rute `/admin`).

### Pertanyaan 2 — Login admin memakai akun yang mana?

Peran server-side ditentukan oleh kolom `user_profiles.role` (`model/user.go:18`) dengan batasan nilai `admin`/`user` di skema (`cmd/migrate/main.go:111`, `146`). Saat login/OAuth, peran dibaca dari DB dan ditandatangani ke klaim JWT `role` (`handler/auth.go:288-296`, `305-331`). Middleware memverifikasi JWT HS256, mengambil `sub` dan `role` dari klaim (`middleware/auth.go:38-77`), lalu `RequireRole("admin")` memutus akses (`router/router.go:53-68`, `middleware/auth.go:100-116`). Frontend hanya memakai `user.role` dari `/auth/me` untuk navigasi dan redirect (`components/layout/AppSidebar.js:106-107`, `app/(app)/admin/page.js:43-48`, `155-157`); otoritas akhir ada di backend.

Akun dev:

- `cmd/e2eseed/main.go:71-74` membuat `gradiol_e2e` dengan email `gradiol-e2e@example.invalid` dan **peran `user`**. Seed ini idempoten (`on conflict (id) do nothing`, `:92-99`). Jadi **akun e2e bukan admin menurut sumber seed**.
- `cmd/seed/main.go:47-65` akan menetapkan peran `admin` pada akun `dummy1` (`dummy1@example.com`) bila seed umum dijalankan. Seed itu **tidak dijalankan** dalam audit ini.
- Database lokal `gradiol-verify` yang dipakai uji menghasilkan `users=0 workspaces=0 projects=0 documents=0`, sehingga **tidak ada akun admin aktual yang dapat dikonfirmasi secara langsung** pada DB uji. Status akun dev di luar DB uji ini dinyatakan **belum teruji**.

Jalur aman untuk menjadikan akun admin di dev (**tidak dijalankan**, hanya usulan):

1. Lebih aman: dari sesi admin yang sudah ada pada backend `8081`, panggil `PUT /api/admin/users/00000000-0000-0000-0000-00000000e201/role` dengan badan `{"role":"admin"}`. Ini memakai RBAC yang sama dengan produksi dan tidak menyentuh DB langsung.
2. Alternatif lokal saja: setelah backup DB dev, jalankan pernyataan SQL berikut **hanya** pada DB development `8081`:

   ```sql
   UPDATE user_profiles
   SET role = 'admin'
   WHERE id = '00000000-0000-0000-0000-00000000e201'
     AND email = 'gradiol-e2e@example.invalid'
     AND role = 'user';
   ```

3. Setelah perubahan peran, **logout dan login ulang**. Token berlaku 7 hari (`handler/auth.go:328`) dan peran dibaca dari klaim JWT, bukan dari DB pada setiap permintaan.

Jangan menjalankan `go run ./cmd/seed`, `migrate reset`, atau `migrate drop` pada data yang ingin dipertahankan.

### Pertanyaan 3 — Apakah semua fitur/logika admin sudah sesuai dan berfungsi?

**Jawaban: BELUM sepenuhnya.** Inti autentikasi, RBAC global, validasi ID/role, dan query ringkasan/list berfungsi pada uji nyata. Namun ada pengaman penting yang hilang, aksi destruktif belum diuji persistensinya karena batasan baca-saja, dan sejumlah celah UX/aksesibilitas/test coverage masih terbuka.

Bukti uji nyata backend `8081` (token uji ditandatangani dengan kunci sementara yang dibuat di memori, tidak disimpan/dicetak; ini menguji middleware dan handler, **bukan** alur login nyata):

| Uji | Status |
|---|---|
| `GET /admin/overview` tanpa header | 401 `missing Authorization header` |
| Token rusak | 401 `invalid or expired token` |
| Token ber-`role=user` | 403 `you do not have permission to perform this action` |
| Token tanpa klaim `role` | 401 `missing role information` |
| Token ber-`role=admin` | 200 |
| Token admin lewat header token mentah | 200 |
| `role=ADMIN` (huruf besar) | 200 (`EqualFold` diterima) |
| `GET /admin/users`, `/admin/workspaces`, `/admin/documents` sebagai admin | 200 |
| `GET /admin/users` sebagai user | 403 |
| `PUT /admin/users/bukan-uuid/role` | 400 `invalid user ID` |
| `PUT` role `superuser` | 400 `role must be 'admin' or 'user'` |
| `PUT` ke UUID valid namun tidak ada | 404 `user not found` |
| User biasa mencoba `PUT` dengan ID invalid | 403 (RBAC dicek sebelum validasi) |
| `DELETE` user/workspace/document dengan ID invalid | 400 masing-masing |

Aksi destruktif yang benar-benar mengubah data **tidak dijalankan** sesuai batasan baca-saja. Karena itu persistensi penghapusan, efek samping transaksi, dan perlindungan admin terakhir dinyatakan **belum teruji**. RBAC workspace (role `owner`/`editor`/`viewer` pada `workspace_members`) juga **belum teruji** terhadap endpoint admin; endpoint admin bersifat global dan tidak memakai `workspace_members`.

---

## 2. Inventaris UI → endpoint → handler → izin → uji → status

| UI / aksi | Endpoint | Handler | Izin | Uji | Status |
|---|---|---|---|---|---|
| Guard `/admin`, redirect non-admin | - (klien) | `app/(app)/admin/page.js:43-48`, `155-157` | `user.role === 'admin'` (klien) | Browser: pengguna biasa dialihkan ke `/dashboard` | Berfungsi di klien; server juga punya RBAC |
| Ringkasan | `GET /api/admin/overview` | `handler/admin.go:35-60` | `adminOnly` | 401/403/200 nyata; DB lokal mengembalikan 0 | Berfungsi |
| Daftar pengguna | `GET /api/admin/users` | `handler/admin.go:74-81` | `adminOnly` | 200 admin, 403 user | Berfungsi |
| Ubah peran | `PUT /api/admin/users/:id/role` | `handler/admin.go:99-128` | `adminOnly` | 400 ID/role invalid, 404 tidak ada; konfirmasi native teramati | Sebagian; persistensi dan guard self/last-admin belum teruji |
| Hapus pengguna | `DELETE /api/admin/users/:id` | `handler/admin.go:144-174` | `adminOnly` | 400 ID invalid; self-delete disembunyikan di UI `:325` | Belum teruji (destruktif) |
| Daftar workspace | `GET /api/admin/workspaces` | `handler/admin.go:188-208` | `adminOnly` | 200 admin | Berfungsi |
| Hapus workspace | `DELETE /api/admin/workspaces/:id` | `handler/admin.go:224-261` | `adminOnly` | 400 ID invalid | Belum teruji (destruktif) |
| Daftar diagram | `GET /api/admin/documents` | `handler/admin.go:275-298` | `adminOnly` | 200 admin | Berfungsi |
| Hapus diagram | `DELETE /api/admin/documents/:id` | `handler/admin.go:314-339` | `adminOnly` | 400 ID invalid | Belum teruji (destruktif) |
| Cari/filter tabel | - (klien) | `app/(app)/admin/page.js:78-112` | Mengikuti data yang sudah dimuat | Kode ditelaah; tidak diuji interaksinya | Belum teruji |
| Modal konfirmasi hapus | - (klien) | `app/(app)/admin/page.js:414-428`, `components/ui/Modal.js:31-72` | - | Fokus di dalam dialog, Escape menutup (2 tema) | Berfungsi |
| Loading/empty state | - (klien) | `app/(app)/admin/page.js:273-295` | - | Skeleton dan empty state tampil pada stub | Berfungsi |
| Error state GET | - (klien) | `app/(app)/admin/page.js:58`, `63`, `69`, `73` | - | Simulasi 500: 2 console error, 0 petunjuk terlihat | Tidak ada UI error |

Rute didefinisikan di `router/router.go:53-68`; pembungkus API ada di `lib/api/admin.js:3-12`. Tidak ada test atau e2e yang menyebut `admin` di direktori `test/` dan `e2e/` (grep 0 hasil), dan `e2e/shots.mjs` tidak memuat `/admin`.

---

## 3. Temuan diurutkan menurut keparahan

### Tinggi

1. **Tidak ada pengaman admin terakhir / self-demotion.**  
   UI mengizinkan tombol "Hapus admin" pada baris diri sendiri (`app/(app)/admin/page.js:317-324`); hanya tombol hapus pengguna yang disembunyikan untuk `item.id === user.id` (`:325`). Backend `UpdateUserRole` (`handler/admin.go:99-128`) dan `DeleteUser` (`:144-174`) tidak memeriksa apakah target adalah aktor atau admin terakhir. Risiko: administrator mengunci dirinya sendiri atau sistem kehilangan semua admin.

2. **Peran berasal dari klaim JWT dan tidak dicabut saat perubahan DB.**  
   `middleware/auth.go:74-77` memakai `claim.role`; `RequireRole` mempercayainya (`:100-116`). `handler/auth.go:328` memberi masa berlaku 7 hari. Bukti uji: token admin yang ditandatangani kunci uji diterima walau DB uji berisi 0 pengguna. Artinya penurunan peran tidak langsung mencabut hak admin pada token yang masih berlaku. (Penandatanganan oleh pihak luar tetap memerlukan secret; temuan ini tentang pencabutan/staleness, bukan klaim kerentanan forging eksternal.)

### Sedang

3. **Kegagalan memuat data tidak komunikatif.**  
   Semua `catch` pada pengambilan data hanya `console.error` (`app/(app)/admin/page.js:58`, `63`, `69`, `73`). Tidak ada banner, retry, atau toast. Simulasi HTTP 500 pada ringkasan menghasilkan 2 error konsol tanpa teks error yang terlihat.

4. **Daftar diambil tanpa paginasi/filter server.**  
   `ListUsers` memakai `Find(&users)` tanpa batas (`handler/admin.go:74-81`); pola sama dipakai workspace dan dokumen. Pencarian hanya `Array.filter` di klien (`app/(app)/admin/page.js:78-112`). Pada data besar, respons dan memori browser membengkak serta audit menjadi sulit.

5. **Konsistensi bahasa dan komponen konfirmasi.**  
   Kolom dan tombol memakai `Actions`, `Description`, `Type`, `Delete`, `View`; `aria-label` tab memakai `Admin sections`. Perubahan peran memakai `confirm()` native, sementara penghapusan memakai `Modal`. Ini menyimpang dari standar Quiet Luxury yang memakai komponen bersama dan bahasa Indonesia.

6. **Semantik tab belum lengkap.**  
   Tombol pada `nav.app-tabs` (`app/(app)/admin/page.js:187-203`) tidak memiliki `role="tab"`, `aria-selected`, ataupun pola navigasi keyboard roving. axe tidak menandainya, tetapi pengukuran DOM menunjukkan atribut tersebut `null`. axe menandai 1 pelanggaran `region` pada `#app-sidebar-toggle` di kedua tema.

### Rendah

7. **Detail tampilan minor.**  
   `View` memakai `window.location.href = ...` (`app/(app)/admin/page.js:387`) sehingga memuat ulang halaman penuh. `item.username` yang null dapat tampil kosong (`:305`). Pada `375` gelap tab Diagram, tinggi baris pertama terukur 99 px sementara umumnya 54 px; perlu cek wrapping pada kolom gabungan workspace/project.

8. **Tidak ada jaring pengaman otomatis untuk halaman admin.**  
   Tidak ada `data-testid`, test unit/e2e, atau tangkapan `npm run shots` untuk `/admin`. Regresi visual/RBAC admin tidak terdeteksi oleh gerbang yang ada.

### Belum teruji (akibat batasan baca-saja / data uji kosong)

9. **Aksi destruktif persistence, transaksi, dan efek samping.**  
   `DELETE` user/workspace/document hanya diuji sampai validasi UUID. Rantai penghapusan versi dokumen, keanggotaan workspace, dan `created_by = NULL` belum dibuktikan dengan data nyata.

10. **RBAC workspace vs admin global.**  
    Peran workspace (`owner`/`editor`/`viewer`) dan peran global `admin` adalah dua sistem. Endpoint admin tidak memakai `workspace_members`; interaksi keduanya belum diuji.

11. **Akun admin nyata dan alur login admin penuh.**  
    DB uji berisi 0 pengguna. Uji RBAC memakai token sintetis; login dengan akun admin asli belum dijalankan.

---

## 4. Usulan perbaikan (tindak lanjut ada di Bagian 6)

1. Tambahkan pengaman server-side: tolak demosi/ penghapusan diri sendiri dan tolak demosi/hapus jika itu membuat jumlah admin menjadi 0. Lakukan pengecekan di dalam transaksi yang sama dengan update/delete.
2. Validasi ulang peran dari DB pada permintaan admin, atau perkenalkan versi token/revokasi serta kurangi masa berlaku token setelah perubahan peran. Pastikan logout/login diwajibkan setelah peran berubah.
3. Tambahkan komponen error state yang terlihat (pesan + tombol coba lagi) untuk setiap kegagalan GET, dan samakan notifikasi dengan toast yang sudah dipakai aksi.
4. Tambahkan paginasi, pencarian, dan filter di server untuk daftar pengguna/workspace/diagram.
5. Seragamkan seluruh label ke bahasa Indonesia dan pakai `Modal` bersama untuk konfirmasi perubahan peran. Tambahkan `data-testid` yang stabil.
6. Perbaiki semantik tab (`role="tablist"`, `role="tab"`, `aria-selected`, navigasi panah) dan atasi pelanggaran axe `region` pada toggle sidebar.
7. Tambahkan test/e2e admin dan, bila diinginkan, perluas `npm run shots` dengan admin memakai akun dev yang disiapkan secara eksplisit—tanpa menulis kredensial ke berkas yang ter-commit.
8. Lengkapi audit log aksi admin dengan actor, target, dan hasil; saat ini log hanya mencatat ID target (`handler/admin.go:126`, `172`, `259`, `337`).

---

## 5. Bukti dan artefak

- Riwayat: `git log --oneline -- "app/(app)/admin" "app/globals.css" "components/ui/WebPrimitives.js"` → `3399962`, `e68f766`, `5986aa8`; `lib/api/admin.js` hanya `5986aa8`.
- Build frontend: `npm run build` sukses, 12 halaman, Next.js 16.2.9; tidak ada perubahan berkas produk.
- Database uji: query baca-saja pada Postgres lokal `gradiol-verify` → 6 tabel, 0 pengguna/workspace/project/dokumen.
- Probe backend: 18 kasus pada `8081`, ringkasan status pada Bagian 3; kunci JWT uji dibuat di memori dan tidak disimpan.
- Visual: `D:\gradiol-temp\admin-shots\` berisi 32 tangkapan tab/lebar/tema, 1 tangkapan error, dan `evidence.json` (pengukuran DOM, hover, dialog native, fokus modal, redirect, error).
- axe: `D:\gradiol-temp\admin-audit-axe.mjs`; hasil 4 konfigurasi (2 tema × 2 tab), masing-masing 1 pelanggaran `region` (moderate), tanpa pelanggaran kritis/serius.

Temuan di atas adalah keadaan saat audit baca-saja. Status perbaikan dan buktinya ada di Bagian 6.

---

## 6. Tindak lanjut ADM-0–ADM-3 (selesai)

Semua perbaikan dikerjakan berurutan, satu commit per sub-tugas, tanpa push/PR/merge. Backend: `10b4826` (ADM-0), `2144013` (ADM-1). Frontend: `a675df1` (dokumentasi ADM-0), `a1b873b` (ADM-2), dan commit ADM-3 pada cabang kerja saat ini. Tidak ada migrasi/skema baru, dependency baru, atau pelemahan auth/RBAC.

| Temuan audit | Status | Bukti |
|---|---|---|
| 1. Self-demotion / admin terakhir | **Diperbaiki** | `handler/admin_guard.go` + `handler/admin_store.go` mengunci baris admin dan menolak 422/409 dalam satu transaksi; `handler/admin_guard_test.go` mencakup balapan dua goroutine. E2E: `admin.diri.tombol.nonaktif`, `admin.diri.ditolak`, `admin.adminterakhir.ditolak`. |
| 2. Peran mengikuti klaim JWT lama | **Diperbaiki** | `middleware/admin_db.go` (`RequireDBAdmin`) membaca `role`/`status` dari DB setiap permintaan tanpa cache. E2E: `admin.db.berkuasa` (token lama → 403 sebelum kedaluwarsa) dan `admin.db.pesan`. |
| 3. Tidak ada UI galat GET | **Diperbaiki** | Banner galat + tombol `Coba lagi` pada `app/(app)/admin/page.js`. E2E: `admin.galat.tampil`, `admin.galat.cobalagi`. |
| 4. Pencarian/filter/paginasi klien | **Diperbaiki** | `handler/admin_query.go` dan `lib/api/admin.js` memakai `limit`, `offset`, `q`, `role`, `type`, `sort`, `order` dengan validasi; bentuk larik tanpa parameter tetap dipertahankan. E2E: `admin.cari.server`, `admin.paginasi.server`. |
| 5. Label campur + `confirm()` native | **Diperbaiki** | Modal bersama untuk ubah peran dan hapus, teks Indonesia, toast tiap aksi. E2E: `admin.peran.dialog.nama`, `admin.hapus.dialog.nama`. |
| 6. Semantik tab + axe `region` | **Diperbaiki** | `role="tablist"/"tab"`, `aria-selected`, roving panah/Home/End, fokus terlihat; pelanggaran `region` pada `#app-sidebar-toggle` dihilangkan. E2E: `admin.tab.panah`, `admin.tab.fokus`; `w10-axe` memindai `/admin` pada 1440 terang dan 375 gelap dengan 0 serious/critical. |
| 7. `window.location.href`, nama kosong, baris 99px | **Diperbaiki** | Tombol `Lihat` memakai `Button href`/`next/link`, nama memakai email atau `Tanpa nama`, kolom workspace/project dibungkus agar baris 375px konsisten tanpa overflow. E2E `w10.overflow.admin-*`, enam tangkapan `/admin` (375/768/1440 × gelap/terang) di `npm run shots` (74 berkas, 0 masalah). |
| 8. Tidak ada jaring pengaman otomatis | **Diperbaiki** | `test/test-admin-page.mjs` (10/0), `e2e/admin-real.mjs` (29/0), `/admin` masuk `e2e/run-all.mjs`, `e2e/w10-axe.mjs` (41/0, serious/critical 0), dan `e2e/shots.mjs` dengan `data-testid` stabil. |
| 9. Persistensi dan efek samping hapus | **Diperbaiki** | E2E menghapus diagram, workspace, dan pengguna uji lewat dialog, lalu memverifikasi 404/401 setelah refresh; `finally` membersihkan sisa data. Go test memeriksa rantai `created_by`, versi, keanggotaan, dan proyek. |
| 10. RBAC workspace vs admin global | **Diperbaiki** | `middleware/admin_db_test.go` membuktikan owner/editor/viewer non-admin tetap ditolak di endpoint admin. E2E: `admin.nonadmin.redirect`. |
| 11. Akun admin nyata + login penuh | **Diperbaiki** | ADM-0 menyiapkan `gradiol-e2e-admin@example.invalid` (UUID `...e210`); E2E login lewat formulir nyata, bukan token sintetis: `admin.login.api`, `admin.login.browser`. |

**Ditunda sengaja:** usulan butir 8 di Bagian 4 (audit log aksi admin dengan actor, target, dan hasil) membutuhkan tabel/migrasi baru, sehingga **tidak dikerjakan** sesuai instruksi. Statusnya: ditunda menunggu keputusan migrasi.

**Belum teruji:** produksi/staging, alur login OAuth penyedia penuh, pembaca layar fisik, dan perangkat sentuh. Perubahan backend baru hanya ada di `main` lokal dan **belum** diterapkan ke produksi. Detail gerbang akhir ada di `PROGRESS.md`, `RUNBOOK.md`, dan `docs/BACKEND-CHANGES.md`.

---

## 7. Penyempurnaan alur admin (ADM-4, 2026-12-02)

Pemeriksaan ulang setelah ADM-3 menunjukkan inti admin sudah benar, tetapi ringkasan masih terlalu pasif dan beberapa alur daftar belum punya jalan keluar. Penyempurnaan berikut **hanya menyentuh frontend**; tidak ada perubahan backend, skema, migrasi, dependency, atau RBAC.

| Area | Sebelum | Sesudah |
|---|---|---|
| Ringkasan | 4 angka statis | Kartu pengguna/ruang kerja/diagram dapat diklik menuju tab terkait; panel **Pendaftar terbaru** dan **Diagram terbaru** (5 data) memberi konteks cepat. |
| Kesegaran data | Hanya `Coba lagi` saat galat | Tombol **Muat ulang** selalu tersedia dan label **Diperbarui HH.MM** menunjukkan waktu muat terakhir. |
| Daftar pengguna | Peran + tanggal daftar | Tambahan kolom **Status** dan **Terakhir masuk** tanpa mengubah urutan `status-pill` peran yang dipakai E2E. |
| Daftar diagram | Hanya diperbarui | Tambahan kolom **Dibuat** di samping **Diperbarui**. |
| Daftar ruang kerja | Nama saja | Slug ditampilkan sebagai metadata sekunder di bawah nama. |
| Filter kosong | Empty state tanpa aksi | Tombol **Hapus pencarian & filter** muncul saat pencarian/filter aktif. |
| Hapus baris terakhir | Halaman bisa kosong | Halaman otomatis mundur satu tingkat bila baris terakhir di halaman itu dihapus. |
| Dialog hapus | Dampak generik | Dampak spesifik per jenis data (akun/ruang kerja/diagram) dijelaskan sebelum konfirmasi. |
| Galat aksi | Banner tanpa kontrol | Banner dapat ditutup; galat 403 pada muat data menawarkan **Kembali ke dashboard** alih-alih retry sia-sia. |
| Pindah tab | Query lama sempat terbawa 300 ms | `searchQuery` ikut direset langsung saat tab berganti. |

Bukti gerbang:

- `npm run lint` → 0 error (1 warning lama `postcss.config.mjs`).
- `npm run test:unit` → 155/155 lulus; `test/test-admin-page.mjs` → 10/10.
- `npm run build` → sukses, 12 rute.
- `e2e/admin-real.mjs` → 29/29 lulus (login, ubah peran, hapus diagram/workspace/pengguna, simulasi 500, retry).
- `E2E_BACKEND=1 node e2e/w10-axe.mjs` → 41/41 lulus.
- Tangkapan browser nyata: `C:\Users\Isep\AppData\Local\Temp\opencode\web-shots\admin-*-new.png` (Ringkasan, Pengguna, Ruang kerja, Diagram) pada 1440×950, tanpa error konsol.

**Masih butuh backend (belum dikerjakan):** filter status pengguna, aksi ubah status, hitungan anggota/proyek/diagram per ruang kerja, dan audit log aksi admin. Semua itu memerlukan endpoint/agregasi baru atau tabel audit, sehingga sengaja ditunda agar ADM-4 tetap frontend-only.

---

## 8. Navigasi khusus konteks admin (ADM-5, 2026-12-02)

Sebelumnya sidebar di `/admin` memakai navigasi global yang sama dengan halaman pengguna: **Dashboard**, **Anggota Tim**, daftar **Workspace pribadi**, plus tautan **Admin**. Menu itu tidak salah secara teknis, tetapi mencampur tugas pengelolaan sistem dengan pekerjaan diagram pengguna dan memakan ruang tanpa memberi alat admin apa pun.

Sekarang sidebar berubah mengikuti konteks halaman:

| Kondisi | Isi sidebar |
|---|---|
| Di `/admin` | **Admin** → Ringkasan, Pengguna, Ruang kerja, Diagram; **Aplikasi** → Kembali ke aplikasi, Pengaturan. |
| Di halaman aplikasi | Tetap seperti semula: Dashboard, Anggota Tim, Pengaturan, Admin (bila berperan admin), dan daftar workspace. |

Detail perilaku:

- Tab aktif di sidebar mengikuti `?tab=` pada URL, sehingga **Ringkasan/Pengguna/Ruang kerja/Diagram** menyala sesuai panel yang sedang dibuka.
- Klik tab di dalam halaman ikut memperbarui URL (`history.replaceState`) dan memancarkan `gradiol:admin-tab`, jadi sidebar dan panel tidak pernah berbeda keadaan.
- Daftar workspace pribadi tidak dimuat di `/admin`; permintaan `GET /workspaces` hanya terjadi di halaman aplikasi.
- Tidak ada endpoint, skema, migrasi, dependency, atau aturan RBAC baru. Penjaga akses tetap di server dan pengalihan non-admin tetap berjalan.

Bukti gerbang:

- `npm run lint` → 0 error (1 warning lama `postcss.config.mjs`).
- `test/test-admin-page.mjs` → 10/10; `npm run test:unit` → 155/155.
- `npm run build` → sukses, 12 rute.
- `e2e/admin-real.mjs` → 29/29 lulus.
- `E2E_BACKEND=1 node e2e/w10-axe.mjs` → 41/41 lulus.
- Verifikasi browser nyata: sidebar admin tidak lagi memuat **Dashboard**, **Anggota Tim**, atau daftar workspace pribadi; keenam tautan admin/aplikasi ada; tautan aktif berpindah benar saat tab diklik; halaman `/dashboard` kembali memakai navigasi aplikasi. Tangkapan: `C:\Users\Isep\AppData\Local\Temp\opencode\web-shots\admin-sidebar-new.png`.

---

## 9. Alat kerja admin: ekspor CSV, data terkait, dan URL yang bisa dibagikan (ADM-6, 2026-12-02)

Tiga kebutuhan operasional yang paling sering muncul saat mengelola sistem, semuanya dikerjakan **frontend-only** dengan endpoint admin yang sudah ada:

| Kebutuhan | Sebelum | Sesudah |
|---|---|---|
| Melaporkan data ke pihak lain | Data hanya bisa dibaca di layar atau disalin manual satu per satu | Tombol **Ekspor CSV** mengunduh seluruh hasil pencarian/filter aktif, bukan hanya halaman yang terlihat. |
| Menelusuri jejak satu pengguna | Harus menebak kata kunci dan berpindah tab manual | Klik nama pengguna membuka dialog metadata + tombol **Ruang kerja miliknya** dan **Diagram buatannya** yang langsung memfilter daftar tujuan. |
| Berbagi atau mengulang tampilan | Refresh selalu kembali ke Ringkasan tanpa filter | Tab, pencarian, peran/jenis, urutan, halaman, dan jumlah per halaman tersimpan di URL; refresh, bookmark, dan tombol back tetap konsisten. |

Detail perilaku:

- **Ekspor CSV** menghormati filter dan urutan yang sedang aktif, mengambil semua halaman dalam batch 100 baris (batas aman 10.000 baris), memakai UTF-8 BOM agar Excel membaca huruf beraksen dengan benar, meng-escape kutip, dan mencegah formula injection (`=`, `+`, `-`, `@`) dengan prefiks apostrof.
- Nama berkas: `gradiol-pengguna-YYYY-MM-DD.csv`, `gradiol-workspaces-YYYY-MM-DD.csv`, atau `gradiol-diagrams-YYYY-MM-DD.csv`. Kolom ID disertakan agar hasil ekspor bisa dipakai untuk dukungan teknis.
- **Dialog data terkait** hanya menampilkan data yang sudah ada di baris; tombol tujuan memakai parameter `q` server (`workspaces` mencari username/email pemilik, `diagrams` mencari username pembuat). Tombol **Salin ID** membantu saat berkomunikasi dengan pengguna atau tim backend.
- **URL state** memakai `history.replaceState`, jadi tidak menambah riwayat browser saat mengetik atau berpindah halaman. Tab tetap memancarkan `gradiol:admin-tab` agar sidebar ikut sinkron.
- Pintasan **`/`** memfokuskan kolom pencarian dari mana saja di halaman admin; **Esc** di kolom pencarian mengosongkan pencarian dan kembali ke halaman pertama.
- Tidak ada endpoint, skema, migrasi, dependency, atau aturan RBAC baru.

Bukti gerbang:

- `npm run lint` → 0 error (1 warning lama `postcss.config.mjs`).
- `test/test-admin-page.mjs` → 10/10; `npm run test:unit` → 155/155.
- `npm run build` → sukses, 12 rute.
- `e2e/admin-real.mjs` → 29/29 lulus.
- `E2E_BACKEND=1 node e2e/w10-axe.mjs` → 41/41 lulus.
- Verifikasi browser nyata (19/19 lulus): dialog terkait terbuka, filter ruang kerja terisi dari email pemilik, URL pulih setelah reload, pintasan `/` dan Esc bekerja, filter peran/urutan/limit bertahan setelah reload, serta CSV terunduh dengan nama, header, BOM, dan hanya berisi baris Admin sesuai filter. Tangkapan: `C:\Users\Isep\AppData\Local\Temp\opencode\web-shots\admin-related-new.png` dan `admin-export-new.png`.
- **0 error konsol** pada seluruh alur di atas.

---

## 10. Aksi massal untuk membersihkan data (ADM-7, 2026-12-02)

Membersihkan data satu per satu lewat tombol **Hapus** adalah pekerjaan yang lambat dan rawan salah klik. Panel admin standar biasanya menyediakan pilihan baris dan aksi massal; fitur itu sekarang ada di ketiga daftar.

| Bagian | Perilaku |
|---|---|
| Kolom pilih | Checkbox di setiap baris dan checkbox **pilih semua** di kepala tabel. |
| Cakupan pilih semua | Hanya baris di **halaman yang sedang terlihat**, bukan seluruh hasil filter, agar jumlah yang dihapus selalu jelas. |
| Bar aksi | Muncul saat ada baris terpilih: jumlah terpilih, **Hapus terpilih**, dan **Batal pilih**. |
| Konfirmasi | Dialog menyebut jumlah dan hingga lima nama data, plus dampak penghapusan sesuai jenis data. |
| Akun sendiri | Checkbox pengguna yang sedang login **dinonaktifkan**; pengaman server untuk admin terakhir tetap berlaku. |
| Kegagalan sebagian | Penghapusan dijalankan berurutan; data yang berhasil dihapus dibuang dari tabel, data yang gagal tetap terpilih agar bisa dicoba lagi, dan pesan galat menyebut penyebabnya. |
| Paginasi | Jika seluruh baris di halaman terakhir habis, halaman otomatis mundur satu tingkat. |

Catatan teknis:

- Tidak ada endpoint bulk baru. Setiap baris tetap dihapus lewat endpoint admin yang sudah ada (`DELETE /admin/users/{id}`, `/admin/workspaces/{id}`, `/admin/documents/{id}`), sehingga cascade, audit peran, dan pengaman server tidak berubah.
- Penghapusan dilakukan berurutan, bukan puluhan request paralel, agar backend development tidak dibanjiri.
- Pilihan otomatis dibersihkan saat tab, halaman, pencarian, filter, atau urutan berubah; pilihan juga dibersihkan untuk baris yang baru saja dihapus lewat tombol satuan.
- Tidak ada skema, migrasi, dependency, atau aturan RBAC baru.

Bukti gerbang:

- `npm run lint` → 0 error (1 warning lama `postcss.config.mjs`).
- `test/test-admin-page.mjs` → 10/10; `npm run test:unit` → 155/155.
- `npm run build` → sukses, 12 rute.
- `e2e/admin-real.mjs` → 29/29 lulus.
- `E2E_BACKEND=1 node e2e/w10-axe.mjs` → 41/41 lulus.
- Verifikasi browser nyata (12/12 lulus): checkbox akun sendiri nonaktif, pilih satu baris, pilih semua, bar menampilkan jumlah yang benar, dialog menyebut dua diagram dan dampaknya, kedua diagram terhapus dari tabel, daftar server kosong, dan kedua endpoint detail mengembalikan **404**. Tangkapan: `C:\Users\Isep\AppData\Local\Temp\opencode\web-shots\admin-bulk-bar-new.png` dan `admin-bulk-dialog-new.png`.
- **0 error konsol** pada seluruh alur di atas.

