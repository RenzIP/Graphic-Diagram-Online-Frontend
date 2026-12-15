# UJI-MANUAL — Checkpoint P8

Dokumen aturan tertinggi: `../../gradiol-final-completion.md`. Status dan bukti otomatis: `PROGRESS.md`. Inventaris selector: `CONTROLS.md`. Perubahan backend: `../../Graphic-Diagram-Online-Backend/docs/BACKEND-CHANGES.md`.

Semua perintah di bawah **PowerShell**. Jangan memakai `&&`: setiap baris dijalankan terpisah. Temp/cache memakai `D:\gradiol-temp`. Jangan menulis kata sandi, client secret, connection string, atau token ke dokumen maupun chat; nilainya hanya dibaca dari variabel lingkungan/berkas git-ignored saat perintah dijalankan.

---

## 1. Menyalakan stack uji

### 1.1 Variabel jalur (jalankan sekali per sesi PowerShell)

```powershell
$fe = 'D:\Document 14 september\xampp 14 sep\Gradiol Frontend\Graphic-Diagram-Online-Frontend'
$be = 'D:\Document 14 september\xampp 14 sep\Gradiol Frontend\Graphic-Diagram-Online-Backend'
$docker = 'C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe'
$tmp = 'D:\gradiol-temp'
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
```

### 1.2 Postgres + Redis lokal

```powershell
Push-Location $be
& $docker compose up -d db redis
& $docker ps --format '{{.Names}} {{.Status}} {{.Ports}}'
Pop-Location
```

**Hasil yang diharapkan:** container `<project>-db-1` dan `<project>-redis-1` berstatus `Up`/`healthy`, dengan port `127.0.0.1:5432` dan `127.0.0.1:6379`.

**Penting:** jangan menjalankan service `backend` atau `migrate` dari Compose untuk uji ini. Keduanya memakai `env_file: .env`, dan berkas `.env` itu mengarah ke Supabase produksi. Tabel sudah ada pada volume lokal `postgres_data` yang dipakai sesi ini. Bila volume benar-benar baru dan tabel belum ada: **berhenti**, ikuti gerbang backup `pg_dump` di `docs/BACKEND-CHANGES.md` bagian 6, dan tunggu konfirmasi tertulis `backup selesai` sebelum menjalankan perintah yang mengubah skema.

### 1.3 Menyiapkan kata sandi akun uji tanpa menampilkannya

Nama variabel yang menyimpan kata sandi: **`E2E_PASSWORD`** (dipakai untuk login di `.env.e2e.backend`) dan **`E2E_SEED_PASSWORD`** (dipakai `cmd/e2eseed`). Nilainya tidak ditulis di sini.

```powershell
$e2eFile = Join-Path $fe '.env.e2e.backend'
if (-not (Test-Path $e2eFile)) { Copy-Item (Join-Path $fe '.env.e2e.backend.example') $e2eFile }
```

Isi `E2E_EMAIL` dan `E2E_PASSWORD` pada `.env.e2e.backend` secara manual dengan kata sandi akun uji lokal. Berkas ini git-ignored. Lalu:

```powershell
foreach ($line in Get-Content $e2eFile -Encoding UTF8) { if ($line -match '^E2E_PASSWORD=(.*)$') { $env:E2E_SEED_PASSWORD = $Matches[1].Trim() } }
```

Perintah itu hanya menyalin nilai ke variabel lingkungan proses; tidak mencetaknya.

### 1.4 Build dan jalankan backend development di port 8081

```powershell
Push-Location $be
$env:TEMP = $tmp
$env:TMP = $tmp
$env:GOCACHE = Join-Path $tmp 'go-build'
$composeJson = & $docker compose config --format json | ConvertFrom-Json
$pgUser = $composeJson.services.db.environment.POSTGRES_USER
$pgPass = $composeJson.services.db.environment.POSTGRES_PASSWORD
$pgDb = $composeJson.services.db.environment.POSTGRES_DB
$localDb = "postgres://${pgUser}:${pgPass}@localhost:5432/${pgDb}"
$env:SUPABASE_DATABASE_URL = $localDb
$env:DATABASE_URL = $localDb
$env:REDIS_URL = 'redis://localhost:6379'
$env:PORT = '8081'
$env:ENV = 'development'
$env:BACKEND_URL = 'http://localhost:8081'
$env:FRONTEND_URL = 'http://localhost:3001'
$env:GRADIOL_SKIP_AUTOMIGRATE = '1'
Remove-Item Env:GRADIOL_ENV_FILE -ErrorAction SilentlyContinue
foreach ($line in Get-Content (Join-Path $be '.env') -Encoding UTF8) { if ($line -match '^\s*(GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET|GITHUB_CLIENT_ID|GITHUB_CLIENT_SECRET)\s*=\s*(.*)$') { Set-Item -Path "Env:$($Matches[1])" -Value $Matches[2].Trim() } }
go build -o (Join-Path $tmp 'gradiol-api-b6.exe') ./cmd/api
go run ./cmd/e2eseed
Get-NetTCPConnection -State Listen -LocalPort 8081 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
$api = Start-Process -FilePath (Join-Path $tmp 'gradiol-api-b6.exe') -WorkingDirectory $tmp -RedirectStandardOutput (Join-Path $tmp 'b6-api.out.log') -RedirectStandardError (Join-Path $tmp 'b6-api.err.log') -PassThru
Pop-Location
```

**Hasil yang diharapkan:** `go build` selesai tanpa error; seed mencetak `Seeded test account gradiol_e2e with document 00000000-0000-0000-0000-00000000e204` dan `Re-running this command is safe...`; `Get-NetTCPConnection` pada 8081 tidak lagi menampilkan proses lama; log `D:\gradiol-temp\b6-api.out.log` menampilkan GraDiOl API yang bind di port `8081`. Karena `SUPABASE_DATABASE_URL`/`DATABASE_URL` sudah disetel lebih dulu, `godotenv.Load` tidak menimpanya dengan URL produksi dari `.env`. Tidak ada nilai rahasia yang tercetak.

### 1.5 Build dan jalankan frontend di port 3001

`NEXT_PUBLIC_*` **di-inline saat build**. `next start -p 3001` tidak mengubahnya, jadi build ulang wajib setelah mengarahkan ke 8081.

```powershell
Push-Location $fe
Select-String -Path (Join-Path $fe '.env.local') -Pattern 'NEXT_PUBLIC_(API|WS)_URL'
$env:NEXT_PUBLIC_API_URL = 'http://localhost:8081'
$env:NEXT_PUBLIC_WS_URL = 'ws://localhost:8081/ws'
npm run build
Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
$nextBin = Join-Path $fe 'node_modules\next\dist\bin\next'
$web = Start-Process -FilePath 'node' -ArgumentList "`"$nextBin`" start -p 3001" -WorkingDirectory $fe -RedirectStandardOutput (Join-Path $tmp 'b6-next3001.out.log') -RedirectStandardError (Join-Path $tmp 'b6-next3001.err.log') -PassThru
Pop-Location
```

**Hasil yang diharapkan:** `Select-String` menampilkan `NEXT_PUBLIC_API_URL` dan `NEXT_PUBLIC_WS_URL` dengan port `8081` (bila masih `8080`, perbarui `.env.local` lalu ulangi `npm run build`); build sukses; port 3001 dimiliki proses `$web.Id`. Frontend `3000` dan backend `8080` tidak dipakai untuk uji tulis.

### 1.6 Login dengan akun `gradiol_e2e`

1. Buka `http://localhost:3001/login`.
2. Kolom **Email or Username**: isi `gradiol_e2e` (alternatif: `gradiol-e2e@example.invalid`). Kolom **Password**: isi nilai yang tersimpan di variabel **`E2E_PASSWORD`** pada `.env.e2e.backend` — jangan mengetiknya di dokumen atau chat.
3. Klik **Masuk**. Hasil: toast sukses dan halaman dialihkan ke dashboard; tidak ada pesan "Login failed".
4. Buka `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204`. Hasil: judul **Flowmap user (e2e)**, tiga node (`Pengguna`, `Kirim Email`, `Google atau GitHub`), dua edge, satu tab **Halaman-1**, dan indikator koneksi `Live`.
5. Tombol **Google**/**GitHub** di halaman login memakai alur OAuth yang terpisah dari akun ini; callback dev harus terdaftar di penyedia (lihat "Yang belum teruji").

---

## 2. Langkah klik-demi-klik P3–P8

Gunakan dokumen uji `...e204`. Matikan **Auto Save** saat menguji konflik dan kolaborasi agar hasilnya dapat diprediksi. `Ctrl+Z` di bawah berarti satu langkah undo.

### P3 — Kategori shape dan pustaka

1. Di toolbar klik **Panel Bentuk**; pastikan `editor-shape-panel` tampil di sidebar kiri.
2. Klik kolom `editor-shape-search` (atau tekan `/`), ketik `Organisasi`. **Hasil:** daftar hanya berisi bentuk kategori Organisasi, tanpa entri palsu. Hapus, ketik `Mind Map`. **Hasil:** kategori Mind Map menyaring daftar.
3. Buka accordion `editor-shape-category-{key}` untuk **Jaringan** dan **BPMN**. **Hasil:** jumlah pada header sesuai item yang tampil; klik satu bentuk dari masing-masing kategori.
4. Klik bentuk `editor-shape-{type}` (mis. lifeline). **Hasil:** node muncul di tengah viewport dengan ukuran registry (lifeline 60x140), bukan di sudut kanvas.
5. Seret pratinjau bentuk dari panel ke kanvas lalu lepas. **Hasil:** node muncul di titik drop dengan pratinjau SVG ukuran asli; `Ctrl+Z` menghapusnya dalam satu langkah.

### P4 — Multi-seleksi dan snap

1. Seret marquee pada `editor-canvas` mengelilingi dua node. **Hasil:** keduanya tersorot dan `editor-status-selection` menunjukkan dua objek.
2. Tekan panah kanan sekali; lalu `Shift`+panah kanan sekali. **Hasil:** kedua node bergeser satu langkah, lalu sepuluh langkah, bersama-sama.
3. Buka inspector tab **Kanvas**: aktifkan `editor-canvas-grid-visible`, set `editor-canvas-grid-size` = 20, aktifkan `editor-canvas-snap`. **Hasil:** menggeser node berhenti tepat di kelipatan 20.
4. Tekan `Ctrl+Z` sekali. **Hasil:** seluruh gestur multi-objek kembali dalam satu undo, bukan satu undo per node.

### P4 — Rotasi, flip, dan grup

1. Pilih satu node, buka tab **Arrange** (`editor-node-tab-arrange`), isi `editor-node-rotation` = 90 lalu aktifkan `editor-node-flip-h`. **Hasil:** node berputar dan tercermin horizontal; geometri sambungan mengikuti; masing-masing satu undo.
2. Pilih tiga node, klik **Rata atas** lalu **Distribusi horizontal** di toolbar. **Hasil:** ketiga node sejajar dan jaraknya sama; satu `Ctrl+Z` mengembalikan ketiganya sekaligus.
3. Buka tab **Object**, klik `editor-object-group`. **Hasil:** grup terbentuk. Klik `editor-object-select-group` lalu seret salah satu anggota: seluruh grup ikut bergeser.
4. Klik `editor-object-ungroup`. **Hasil:** field grup dihapus, field visual lain tetap ada; simpan/refresh tidak menambah field top-level baru.

### P4 — Panah hover pada node

1. Arahkan kursor ke node yang dipilih. **Hasil:** empat tombol panah kecil `editor-node-quick-arrow-{dir}` muncul di tepi node.
2. Klik panah kanan, lalu panah atas sambil menekan `Shift`. **Hasil:** node bergeser satu langkah lalu sepuluh langkah; panah mengikuti rotasi/flip node, bukan sumbu kanvas tetap.
3. Klik tombol dengan `aria-label="Putar bentuk"`. **Hasil:** nilai `editor-node-rotation` di inspector ikut berubah dan sambungan tetap menempel.
4. Arahkan ke titik koneksi `aria-label="Connect ..."`, seret ke node lain. **Hasil:** edge baru terbentuk; `Ctrl+Z` membatalkan satu gestur penuh.

### P5 — Edge: routing, waypoint, dan label

1. Pilih edge `editor-edge-{id}`, buka inspector garis, lalu ganti `editor-edge-type` (mis. orthogonal/curve). **Hasil:** jalur berubah sesuai tipe; menu konteks edge menyediakan tujuh opsi routing + reset rute.
2. Klik toolbar **Klik edge untuk menambah waypoint**, lalu klik pada edge. **Hasil:** waypoint baru muncul; seret `editor-edge-waypoint-drag-{n}` → polyline mengikuti; `editor-edge-canvas-reset-route` mengembalikan rute dasar.
3. Isi `editor-edge-label`, lalu ubah `editor-edge-label-offset` dan seret handle `editor-edge-label-drag`. **Hasil:** teks tampil di jalur dan menjauh dari tabrakan label lain; posisi handle selaras dengan label yang terlihat.
4. Ubah `editor-edge-corner-radius`, `editor-edge-curvature`, `editor-edge-jump-*`, dan aktifkan gaya putus-putus. **Hasil:** sudut melengkung, jembatan persilangan tampak pada dua edge yang bersilangan, dan animasi benar-benar mengubah pola garis.
5. Klik **Simpan**, refresh. **Hasil:** waypoint, label, radius, jembatan, dan gaya masih ada; GET `/api/documents/<id>` menyimpan perubahan di `content.edges[]` tanpa field top-level baru.

### P6 — Inspector

1. Klik toolbar **Panel Format**. **Hasil:** `editor-format-panel` tampil dengan tab `editor-node-tab-{style,text,arrange,object}` dan `role="tablist"`.
2. Pilih node, klik preset `editor-style-preset-{id}`. **Hasil:** isi/garis berubah. Klik `editor-style-copy`, pilih node lain, klik `editor-style-paste`: gaya tersalin; satu `Ctrl+Z` membatalkan.
3. Buka tab **Teks**, ubah `editor-node-label`, `editor-node-font-size`, dan `editor-node-text-bold`. **Hasil:** label di kanvas berubah langsung, tidak perlu refresh.
4. Lipat/buka `editor-fold-toggle-{id}` untuk Isi, Garis, Efek, dan Properti kustom. **Hasil:** hanya tampilan yang berubah. Tambah `editor-object-custom-prop-*` lalu simpan/refresh: properti tetap ada.
5. Buka tab **Kanvas**, ubah latar dan pilih tema `editor-template-theme-quiet`. **Hasil:** render berubah tetapi `content`/`view` tidak memperoleh kunci tema baru; `editor-canvas-node-count` tetap akurat.

### P6 — Tata letak otomatis

1. Pilih minimal dua node dengan marquee. **Hasil:** toolbar tombol **Terapkan tata letak otomatis** aktif.
2. Pada select **Jenis tata letak otomatis**, pilih `TB`, lalu klik tombol terapkan. **Hasil:** node tersusun atas→bawah dan edge mengikuti.
3. Tekan `Ctrl+Z` sekali. **Hasil:** semua posisi kembali ke susunan semula dalam satu langkah.
4. Pilih `LR`, terapkan lagi. **Hasil:** susunan berubah kiri→kanan; bila hanya satu cabang yang dipilih, hanya cabang itu yang berpindah.

### P6 — Template

1. Klik toolbar **Galeri Template**. **Hasil:** sembilan kartu `editor-template-{id}` tampil beserta pratinjau.
2. Klik salah satu kartu. **Hasil:** node/edge template masuk kanvas; `Ctrl+Z` membatalkan sel satu langkah.
3. Klik pratinjau tema `editor-template-theme-{blueprint,mono,pastel}`, lalu kembali ke **Quiet**. **Hasil:** hanya warna render yang berubah; tidak ada override data yang ditulis.
4. Simpan lalu refresh. **Hasil:** template bertahan; tema tetap menjadi preferensi tampilan, bukan perubahan konten dokumen.

### P7 — Ekspor PNG/SVG/PDF

1. Klik **Ekspor Diagram** (`editor-export-button`). **Hasil:** dialog berisi `editor-export-format-*`, `editor-export-scale`, `editor-export-background`, `editor-export-margin`, dan `editor-export-selection-only`.
2. Pilih PNG, skala `2x`, latar transparan, margin `40`, lalu klik `editor-export-format-png`. **Hasil:** berkas unduhan terbuka dengan resolusi dua kali dan latar transparan.
3. Pilih SVG lalu PDF. **Hasil:** SVG valid; PDF terunduh langsung dan awal berkas `%PDF-` (bukan dialog cetak browser).
4. Centang `editor-export-selection-only` dengan dua node terpilih; klik `editor-export-copy-image`. **Hasil:** berkas hanya memuat dua node; clipboard berisi `image/png`, atau browser tanpa `ClipboardItem` menampilkan alasan yang jujur, bukan tombol mati.

### P7 — Impor Mermaid dan draw.io

1. Klik toolbar **Import Diagram**; pada modal, tempel teks Mermaid:

   ```text
   flowchart LR
     A[Mulai] --> B[Selesai]
   ```

2. Klik **Terapkan**. **Hasil:** node `Mulai`, `Selesai`, dan edge-nya muncul di kanvas serta di DSL; panel cakupan menyebut bentuk yang didukung.
3. Ulangi dengan berkas `.drawio` yang berisi `<mxCell>`. **Hasil:** node/edge hasil konversi muncul; subgraf/sequence yang di luar cakupan dilaporkan di `editor-foreign-coverage`, tidak dibuat diam-diam.
4. Isi `editor-ascii-input` dengan diagram ASCII sederhana lalu klik `editor-ascii-import`. **Hasil:** node/edge masuk; `Ctrl+Z` membatalkan satu impor penuh.
5. Simpan lalu refresh. **Hasil:** hasil impor tetap ada dan ikut terekspor ke DSL.

### P8 — Konflik edit di dua tab

1. Buka dua tab pada URL dokumen uji; di kedua tab matikan Auto Save dan tunggu status `Live` dengan revisi yang sama.
2. Di tab B, geser satu node lalu klik **Simpan**. **Hasil:** versi naik satu; tab A menerima pembaruan WebSocket tanpa mengirim PUT balik.
3. Di tab A, geser node lain lalu klik **Simpan**. **Hasil:** dialog `editor-conflict-dialog` menampilkan revisi lokal dan revisi server; kanvas tab A masih memuat edit lokal dan server belum tertimpa.
4. Klik `.editor-conflict-reload`. **Hasil:** kanvas mengikuti versi server dan salinan draft tersimpan di `localStorage` kunci `diagram-<id>-conflict-backup`.
5. Ulangi konflik lalu klik `.editor-conflict-overwrite`. **Hasil:** versi naik lagi, edit tab A yang menang, dan tab pengamat tidak mengirim PUT balik.

### P8 — Riwayat versi

1. Klik toolbar **Version History**. **Hasil:** kartu `.editor-history-card` menampilkan `Versi <n>` serta jumlah node/edge, bukan daftar kosong.
2. Ubah posisi node, klik **Simpan**, buka lagi riwayat. **Hasil:** kartu versi baru muncul di atas.
3. Klik `.editor-history-restore` pada versi lebih lama dan terima konfirmasi. **Hasil:** panel tertutup, toast sukses muncul, node kembali ke posisi versi itu.
4. Refresh halaman. **Hasil:** posisi hasil restore tetap; GET `/api/documents/<id>` mengembalikan `content` **dan** `view` yang sama persis dengan versi yang dipulihkan.

### P8 — Jenis diagram

1. Buka menu **Ekstra**, pilih **Jenis diagram: Sequence**. **Hasil:** chip tipe menjadi `sequence`; node/edge tidak berubah.
2. Klik **Simpan**, lalu refresh. **Hasil:** GET menampilkan `diagram_type: "sequence"` dengan `version` naik satu, dan chip tetap `sequence`.
3. Tekan `Ctrl+Shift+D`, ubah baris pertama `.editor-dsl-code` menjadi `@erd "<judul dokumen>"`, lalu klik **Terapkan DSL**. **Hasil:** chip menjadi `erd`; setelah Simpan, GET mengembalikan `erd` tanpa kunci `diagram_type` di `content`/`view`.
4. Coba header `@gantt`. **Hasil:** ditolak sebelum Apply dengan pesan jujur; versi dokumen tidak berubah.

### P8 — Halaman

1. Buka dokumen uji. **Hasil:** hanya satu tab **Halaman-1**; GET `/api/documents/<id>` tidak memuat `pages` atau `pageId`.
2. Klik `page-add`. **Hasil:** tab **Halaman-2** muncul; di tab browser kedua daftar halaman ikut bertambah. Tambah satu node pada halaman 2.
3. Klik tab **Halaman-1**. **Hasil:** node halaman 2 tidak tampil. Klik tab **Halaman-2**: node itu tampil lagi.
4. Klik `page-rename`, ketik `Kedua`, tekan Enter; lalu klik `page-move-left`/`page-move-right`. **Hasil:** nama dan urutan tab berubah; setelah Simpan dan refresh keduanya bertahan, dan GET memuat `view.pages` serta `data.pageId`.
5. Pilih halaman itu lalu klik `page-delete`. **Hasil:** halaman hilang; bila tersisa satu halaman, tombol hapus mati; `Ctrl+Z` memulihkan satu langkah aksi halaman.

### P8 — Presence dan kolaborasi

1. Buka dua tab, tunggu `editor-connection-status` = `Live`. **Hasil:** avatar rekan muncul di `editor-presence`; tidak ada pesan `error` tentang `join_room`.
2. Di tab A buka **Panel Lapisan**, klik **Mundur satu langkah** pada baris paling atas. **Hasil:** urutan node berubah di kedua tab; tab B menerima frame `move_node_order` yang memuat daftar `node_ids` lengkap.
3. Putuskan sambungan WebSocket tab A, tambahkan satu node di tab A. **Hasil:** tab B belum berubah; setelah sambungan kembali tab B menerima node itu dan tab A tidak kehilangan edit lokalnya.
4. Dengan tab A terputus, ubah dokumen hanya lewat PUT API, lalu sambungkan kembali. **Hasil:** node baru muncul karena resync GET, bukan replay WS; tidak ada PUT autosave balik dari tab A.
5. Klik node yang sedang dikunci rekan. **Hasil:** status lock dikenali sebagai milik rekan; bila yang dikunci adalah node sendiri, lock dikenali sebagai milik sendiri.

---

## 3. Yang belum teruji

- `docker compose up --build` **dari nol** termasuk menjalankan migrasi: **belum teruji** pada mesin ini. Gerbang backup `pg_dump` belum menerima konfirmasi `backup selesai`; prosedur di bagian 1 hanya menyalakan `db` dan `redis` pada volume yang sudah bermigrasi.
- Konsent penuh Google/GitHub sampai callback nyata kembali ke `8081` dan sesi terbentuk: **belum teruji**. Yang teruji adalah perakitan URL: `client_id` tidak kosong, `state` hadir, dan `redirect_uri` persis `http://localhost:8081/api/auth/<provider>/callback` (`e2e/oauth-smoke.mjs` 14/0). Google masih perlu callback `8081` didaftarkan di Cloud Console; GitHub memerlukan OAuth App dev terpisah karena satu app hanya memiliki satu callback persis.
- Jalur dialog konflik **Muat ulang** serta cadangan `localStorage`: dibuktikan di unit test, **belum teruji otomatis di browser**; browser otomatis membuktikan jalur **Timpa**.
- Batas maksimal 200 pesan antrean offline: dibuktikan di unit test, **belum teruji dengan 200 pesan sungguhan di browser**.
- Putusnya WebSocket pada e2e dibuktikan dengan pembungkus `WebSocket` di harness, **belum teruji** dengan putusnya adapter jaringan sistem operasi.
- Restore versi pada dokumen yang sudah memiliki beberapa halaman: **belum teruji** secara khusus; yang teruji adalah restore `content` + `view` pada dokumen satu halaman dan round-trip halaman pada simpan/refresh.
- Baris `CONTROLS.md` yang masih bertanda **belum teruji** atau **teruji sebagian** sengaja tidak dinaikkan tanpa bukti baru.
- P9 (integritas DSL lanjutan): **selesai** (`0836af4`, 29 unit + 20 e2e lulus). P10 (performansi 300 node, aksesibilitas/responsif/kontras AA penuh), P11 (tur akhir dan pemindaian konsol menyeluruh), dan P12 (laporan akhir `git diff --stat`, dependency, dokumentasi final): **belum dikerjakan**. B7 (Bagikan) juga **tidak dikerjakan**.
- Tidak ada pengujian tulis ke backend `8080`, Supabase produksi, akun asli, atau kata sandi asli. Semua kredensial OAuth dev disuntikkan lewat variabel lingkungan proses dan tidak dicatat.
