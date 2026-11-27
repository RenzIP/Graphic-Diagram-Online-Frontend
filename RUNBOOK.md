# RUNBOOK — GradiOl (P0)

Dokumen aturan tertinggi: `../gradiol-final-completion.md`. Catatan fase: `PROGRESS.md`. Inventaris kontrol: `CONTROLS.md`. Perubahan backend: `../Graphic-Diagram-Online-Backend/BACKEND-CHANGES.md`.

## 1. Lingkungan

- Windows/PowerShell: jangan memakai `&&`.
- Temp/cache: `D:\gradiol-temp` (dibuat otomatis oleh skrip e2e).
- Bila build kehabisan memori: `$env:NODE_OPTIONS="--max-old-space-size=4096"`.
- Browser e2e: Microsoft Edge atau Chrome yang **sudah terpasang**. `playwright-core` hanya devDependency dan tidak mengunduh browser.

## 2. Frontend

Dari folder `Graphic-Diagram-Online-Frontend`:

```
npm install
npm run dev
```

Rute uji tanpa login: `http://localhost:3000/editor/demo`.

Gerbang:

```
npm run lint
npm run build
npm run test:unit
npm run test:e2e
npm run test:all
```

`npm run test:all` menjalankan seluruh `test/*.mjs` lalu tur kontrol browser. Set `E2E_STRICT=1` agar tur gagal bila ada kontrol yang gagal. Hasil tur: `e2e/tour-results.json`.

Konfigurasi e2e: salin `.env.e2e.example` menjadi `.env.e2e` (git-ignored) untuk tur demo. Variabel: `E2E_BASE_URL`, `E2E_DOCUMENT_ID`, `E2E_EMAIL`, `E2E_PASSWORD`, `E2E_API_URL`, `E2E_WS_URL`, `E2E_BROWSER_PATH`, `E2E_BROWSER`, `E2E_STRICT`. Jangan memasukkan kata sandi akun asli. Untuk rute demo, email/password tidak diperlukan.

Untuk uji backend nyata, salin `.env.e2e.backend.example` menjadi `.env.e2e.backend` (git-ignored), isi kata sandi akun uji lokal, lalu jalankan `$env:E2E_BACKEND='1'; npm run test:all`. Berkas ini sengaja dipisah supaya tur demo tidak ikut diarahkan ke dokumen seed. `E2E_BACKEND_ENV_FILE` dapat dipakai bila lokasi berkas diubah.

## 3. Backend

Dari folder `Graphic-Diagram-Online-Backend`:

```
$env:TEMP='D:\gradiol-temp'
$env:TMP='D:\gradiol-temp'
$env:GOCACHE='D:\gradiol-temp\go-build'
go test ./...
go build ./cmd/e2eseed
```

Docker Compose (Docker Desktop tersedia; CLI penuh ada di `C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`. Periksa dulu dengan `docker ps -a`):

```
docker compose up --build
```

Seed akun uji (idempoten, tidak menyentuh akun asli):

```
$env:E2E_SEED_PASSWORD='<kata sandi uji lokal>'
go run ./cmd/e2eseed
```

Kata sandi uji dibuat lokal dan tidak disimpan di git. Akun: `gradiol_e2e`, dokumen: `00000000-0000-0000-0000-00000000e204`. Jangan menjalankan `go run ./cmd/seed`, `migrate reset`, atau `migrate drop` pada data yang ingin dipertahankan: perintah lama itu tidak idempoten/destruktif.

Sebelum migrasi skema pertama: ikuti gerbang backup di `BACKEND-CHANGES.md` bagian 4 dan tunggu konfirmasi `backup selesai`.

## 4. Status verifikasi P0

- Frontend: `npm run lint`, `npm run build`, seluruh `test/*.mjs`, dan `node e2e/control-tour.mjs` dijalankan; hasil lengkap ada di `PROGRESS.md`.
- Backend: `go test ./...` dan `go build ./cmd/e2eseed` lulus.
- **Teruji setelah prasyarat P3:** `docker ps -a`, seed ke DB development lokal, koneksi frontend `3001` ke backend development `8081`, simpan→refresh pada dokumen nyata, dan kolaborasi dua tab (`e2e/backend-real.mjs` 12/0). Container backend `8080` memakai Supabase produksi dan tidak dipakai untuk uji tulis.
- **Belum teruji:** `docker compose up --build` dari nol pada mesin ini (container sudah berjalan sebelum sesi), migrasi skema apa pun, dan uji produksi. Tidak ada klaim baru di luar lingkungan development.
- Tidak ada akun asli, kata sandi, atau secret yang disimpan.
