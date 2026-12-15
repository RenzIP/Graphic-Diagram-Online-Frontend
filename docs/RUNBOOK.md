# RUNBOOK — GradiOl (final P12)

Aturan tertinggi: `../../gradiol-final-completion.md`. Inventaris kontrol final: `CONTROLS.md`. Riwayat dan hash commit: `PROGRESS.md`. Perubahan backend: `../../Graphic-Diagram-Online-Backend/docs/BACKEND-CHANGES.md`.

## 1. Lingkungan

- Windows/PowerShell: jangan memakai `&&`; jalankan satu perintah per baris atau pakai `if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`.
- Temp/cache: `D:\gradiol-temp`. Bila build kehabisan memori: `$env:NODE_OPTIONS="--max-old-space-size=4096"`.
- Browser e2e: Microsoft Edge/Chrome yang sudah terpasang. `playwright-core` hanya devDependency, tidak mengunduh browser.
- Docker CLI tidak ada di `PATH`, tetapi biner tersedia di `C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`. Simpan ke variabel `$docker` sebelum memakai `docker compose`.
- Jangan menampilkan atau menyimpan client id, client secret, connection string, kata sandi, atau token di dokumen/commit.

## 2. Frontend

Dari `Graphic-Diagram-Online-Frontend`:

```
$env:TEMP='D:\gradiol-temp'
$env:TMP='D:\gradiol-temp'
$env:npm_config_cache='D:\gradiol-temp\npm-cache'
npm install
npm run lint
npm run build
npm run test:unit
npm run test:e2e
```

Rute demo tanpa login: `http://localhost:3000/editor/demo`. Untuk backend development nyata pakai `http://localhost:3001` dan `.env.e2e.backend` (git-ignored; contoh tanpa kata sandi ada di `.env.e2e.backend.example`). Backend development harus dijalankan dengan `FRONTEND_URL=http://localhost:3000,http://localhost:3001`; jika hanya `3001` yang diizinkan, login/register dari `3000` gagal dengan `Failed to fetch` akibat CORS. `NEXT_PUBLIC_*` di-inline saat build, sehingga frontend harus di-build ulang sebelum `next start -p 3001` bila URL API/WS berubah. Setelah `npm run build`, restart **semua** proses `next start` (termasuk port `3000`) agar manifest dan chunk tidak basi; proses lama yang tetap hidup dapat memicu hydration mismatch dan kegagalan tur yang berganti-ganti. `node e2e/auth-cors.mjs` (dengan `E2E_BACKEND=1`) membuktikan login dari kedua port lewat backend `8081`.

Gerbang penuh:

```
$env:E2E_STRICT='1'
$env:E2E_BACKEND='1'
node e2e/run-all.mjs
```

`E2E_BACKEND=1` menjalankan tur nyata terhadap backend development `8081` + Postgres/Redis lokal. Tanpa itu, skrip terkait skip bersih. Artefak tetap ditulis ke `e2e/*-results.json`, tetapi berkasnya git-ignored dan tidak terlacak agar `git status` tidak noisy setelah setiap gerbang.

`e2e/w10-axe.mjs` ikut berjalan lewat pola `w\d+-` pada runner yang sama. Skrip ini memakai devDependency `@axe-core/playwright` + `axe-core` dan memindai sepuluh kombinasi halaman/tema/lebar dengan `E2E_BACKEND=1` (delapan rute lama ditambah `/admin` pada 1440 terang dan 375 gelap); pelanggaran `serious`/`critical`, error konsol, dan overflow horizontal menggagalkan tur. Item `incomplete` axe sengaja tidak dianggap lulus otomatis; rinciannya ada di `W10-REPORT.md`.

`e2e/admin-real.mjs` juga ikut berjalan pada gerbang `E2E_BACKEND=1`. Skrip ini memakai `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` dari lingkungan proses atau `.env.e2e.backend`, login lewat formulir browser nyata, membuat sepuluh pengguna uji beserta workspace/diagram, menguji guard server, pencarian/paginasi, dialog, persistensi setelah refresh, simulasi GET gagal, dan pencabutan akses setelah peran di DB berubah. Semua data uji dihapus di blok `finally`, termasuk bila uji gagal di tengah; hasil pembersihan dan rincian pemeriksaan ada di `e2e/admin-real-results.json` (git-ignored). Kata sandi tidak pernah dicetak atau ditulis ke artefak.

`e2e/b2-restore.mjs` memerlukan satu versi historis yang menyimpan `view.positions` pada dokumen uji `...e204`. `cmd/e2eseed` sengaja tidak menulis baris `document_versions`, jadi pada DB verifikasi yang dibuat baru saya menambahkan satu baris uji lokal (ID `...e205`, versi `9999`, `positions.user`) langsung di DB `15432` tanpa skema/migrasi. Ini hanya fixture lingkungan, bukan perubahan kode atau commit; jika DB dibuat ulang, baris itu harus dibuat lagi sebelum gerbang penuh.

Tangkapan layar untuk penilaian visual (landing, dashboard tamu/kosong/berisi, pengaturan, dan `/admin` pada 375/768/1440px, dark/light):

```
npm run shots
```

Perlu frontend dan backend development sudah berjalan. Skrip memakai akun uji dari `.env.e2e.backend` untuk kondisi berisi, membuat akun uji kosong yang disimpan hanya di `e2e/screens/empty-account.json`, dan selalu membuat satu dokumen sementara berisi dua node nyata lewat API development. Dokumen itu, beserta workspace sementara bila akun belum memiliki workspace, dihapus di blok `finally`; `manifest.json` mencatat hasil pembersihannya. Semua hasil ada di `e2e/screens/` (git-ignored); tidak ada tangkapan yang dikirim ke produksi. Tangkapan hanya mencakup 375/768/1440px; bukti overflow 1024px dan interaksi berasal dari tur e2e, bukan dari berkas PNG.

## 3. Backend

Dari `Graphic-Diagram-Online-Backend`:

```
$env:TEMP='D:\gradiol-temp'
$env:TMP='D:\gradiol-temp'
$env:GOCACHE='D:\gradiol-temp\go-build'
go test ./...
go build ./...
```

Backend development `8081` memakai DB/Redis lokal, JWT development, `GRADIOL_SKIP_AUTOMIGRATE=1`, `BACKEND_URL=http://localhost:8081`, `FRONTEND_URL=http://localhost:3000,http://localhost:3001`. Backend `8080` mewarisi `SUPABASE_DATABASE_URL` produksi dan **tidak pernah dipakai untuk uji tulis**. Seed uji: `$env:E2E_SEED_PASSWORD='<kata sandi uji lokal>'` lalu `go run ./cmd/e2eseed`; idempoten dan tidak menyentuh akun asli. Jangan menjalankan `go run ./cmd/seed`, `migrate reset`, atau `migrate drop` pada data yang ingin dipertahankan.

Akun admin development untuk `/admin` dibuat terpisah: siapkan `$env:E2E_ADMIN_PASSWORD='<kata sandi uji lokal>'` (atau kunci `E2E_ADMIN_PASSWORD` di `.env.e2e.backend` yang git-ignored; salin dari `.env.e2e.backend.example`), lalu dari folder backend jalankan `go run ./cmd/e2eadminseed` dengan lingkungan DB lokal yang sama seperti backend `8081` (host `localhost`/`127.0.0.1`). Akun `gradiol-e2e-admin@example.invalid` memakai UUID tetap `00000000-0000-0000-0000-00000000e210`, berperan `admin`, dan dibuat idempoten. Perintah **menolak** host DB selain `localhost`/`127.0.0.1` serta URL produksi/8080, tidak menjalankan migrasi, tidak menyentuh `cmd/seed`, dan tidak pernah mencetak kata sandi maupun hash. Kata sandi tidak ditulis ke dokumen, commit, atau hasil perintah.

## 4. Docker verifikasi terpisah (selesai)

Compose utama `Graphic-Diagram-Online-Backend/docker-compose.yml` memakai `env_file: .env` dan volume `postgres_data`. Untuk verifikasi dari nol, jangan memakai volume/port/container lama. Pakai proyek `gradiol-verify`, env file dan override di `D:\gradiol-temp\gradiol-verify`, serta port `15432`, `16379`, `18081`.

Setelah pengguna menulis `backup selesai`, seluruh stack dijalankan. Hasil: volume `gradiol-verify_postgres_data`, port `15432`/`16379`/`18081`, `migrate` exit **0**, `public_tables=6`, `GET http://localhost:18081/api/health` → **200** `{"status":"ok"}`. Pemeriksaan environment hanya menghasilkan boolean (tidak mencetak nilai): `SUPABASE_DATABASE_URL`/`DATABASE_URL` mengarah ke `db:5432/gradiol_verify`, `REDIS_URL=redis://redis:6379`, `GRADIOL_SKIP_AUTOMIGRATE=1`. Tidak ada koneksi ke produksi.

Gerbang backup (wajib, sebelum perintah schema-changing apa pun):

```
& 'C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe' exec gradiol-verify-db-1 pg_dump -U gradiol_verify gradiol_verify > D:\backup-gradiol-verify-2026-11-28.sql
```

Berhenti sampai pengguna menulis tepat **`backup selesai`**. Setelah konfirmasi:

```
$docker = 'C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe'
$envFile = 'D:\gradiol-temp\gradiol-verify\verify.env'
$base = 'D:\Document 14 september\xampp 14 sep\Gradiol Frontend\Graphic-Diagram-Online-Backend\docker-compose.yml'
$override = 'D:\gradiol-temp\gradiol-verify\verify-override.yml'
& $docker compose -p gradiol-verify --env-file $envFile -f $base -f $override up -d
```

Override memaksa `SUPABASE_DATABASE_URL`/`DATABASE_URL` ke layanan `db`, `REDIS_URL` ke `redis:6379`, `GRADIOL_SKIP_AUTOMIGRATE=1`, `GRADIOL_ENV_FILE=""`, dan membiarkan hanya `migrate setup` yang membuat skema di DB kosong baru. Jangan menjalankan `docker compose down -v` pada proyek lain.

## 5. Hasil gerbang final

- `npm run lint`: **0 error, 1 warning lama** (`postcss.config.mjs`).
- `npm run build`: sukses, Next.js 16.2.9, 12 halaman statis.
- `npm run test:unit`: seluruh test lulus, **0 gagal**, termasuk `test-p11-controls.mjs` **98/0** dan `test-w6-shots.mjs` **5/5**.
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, seluruh tur K1–K6, P2–P11, backend B1–B6, `admin-real` **29/0**, `w10-axe` **41/0**, `b6-pages` **21/0**, dan `oauth-smoke` **14/0**; 0 fail, hanya skip terdokumentasi. Dua percobaan sebelum hasil final gagal di `oauth-smoke` (placeholder OAuth belum ada di proses `8081`) dan `b6-pages` (reconnect menyalin API sebelum halaman tersimpan); keduanya diperbaiki di lingkungan/uji tanpa melemahkan test lama.
- P11 akhir: `p11-regression` **50/0/0**; `p11h-conflict-reload` **15/0**; `p11h-multi-page-restore` **23/0**; `p11h-ws-queue-limit` **18/0**; `p11i-shortcuts` **23/0/0**; `p11j-menu-dialogs` **24/0/0**; `p11k-layers-retry` **27/0/0**; `p11l-control-matrix` **54/0/1 skip**; `p11m-focus-audit` **28/0/3 skip**. Console/page error nol di dua tab.
- `go test ./...` dan `go build ./...`: lulus; `GET http://localhost:8081/api/health` → **200**.
- `CONTROLS.md`: 97 baris tabel, semuanya **berfungsi** dengan bukti browser nyata.

Skip yang jujur: `p11l` hanya status `"Tersimpan"` API pada dokumen lokal `demo` (penyimpanan API dibuktikan `p11-regression`/`p11i`); `p11m` hanya pembaca layar, papan ketik fisik, dan skor axe/WCAG. Keduanya bukan baris kontrol yang gagal.

## 6. Status jujur

Belum teruji: alur lengkap OAuth pada akun penyedia (**menunggu pengguna** mendaftarkan callback), login provider penuh, pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, dan skor axe/WCAG. `e2e/oauth-smoke.mjs` hanya membuktikan URL redirect ke host penyedia, `client_id` tidak kosong, dan callback mengarah ke `8081`; untuk gerbang lokal ini `8081` di-restart dengan nilai placeholder uji lokal pada lingkungan proses (tidak disimpan di `.env`, berkas, commit, atau balasan). `docker compose up` dari nol termasuk `migrate setup` sudah **teruji** dengan backup yang dikonfirmasi. B7 (tombol Bagikan), komentar tersimpan, unggah gambar ke server, dan template per-user sengaja tidak dikerjakan.

## 7. Commit

Frontend: P9 `0836af4`/`e172d5b`, P10 `90ef0a0`/`2f3544c`, P11 `f2ed97e`/`21c2341`, penutup P11 `5132d5c`/`b632cca`; audit admin `0b93aca`, ADM-0 `a675df1`, ADM-2 `a1b873b`, ADM-3 commit ini. Backend: ADM-0 `10b4826`, ADM-1 `2144013`, ADM-3 hanya `docs/BACKEND-CHANGES.md` pada commit ini. P11 dilakukan pada `editor-upgrade`; branch kerja saat ini `web-polish` (frontend, asal `editor-upgrade`) dan `main` (backend); `bridge/` tidak disentuh. Tidak ada push, PR, review, atau merge.
