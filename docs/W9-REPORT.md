# W9 - Laporan lanjutan W8

Laporan ini mencatat pekerjaan lanjutan yang diminta setelah W8 selesai. Lingkupnya sama: kode frontend dan konfigurasi lingkungan lokal. Tidak ada push, PR, review, merge, migrasi/skema DB, secret, atau data demo palsu baru.

## 1. Masalah login/register yang dilaporkan

Gejala: `TypeError: Failed to fetch` pada `POST /api/auth/register` dan `/api/auth/login`.

Akar masalah bukan W8 dan bukan bug `fetch` frontend, melainkan CORS backend development:

- Backend `8081` dijalankan dengan `FRONTEND_URL=http://localhost:3001`.
- Dari `http://localhost:3000`, browser mengirim preflight `OPTIONS`. Server membalas `204`, tetapi tanpa `Access-Control-Allow-Origin`, sehingga browser menolak respons dan melaporkan `Failed to fetch`.
- `http://localhost:3001` menerima header CORS dengan benar, sehingga semua E2E yang memakai port itu hijau.

Stack yang menampilkan `file://D:/.../.next/dev/static/chunks/...` adalah path source-map Next.js, bukan alamat yang perlu dibuka. Halaman tetap harus diakses lewat `http://localhost:<port>`.

Perbaikan: backend development direstart dengan `FRONTEND_URL=http://localhost:3000,http://localhost:3001`. Contoh `.env.example` dan README backend serta RUNBOOK frontend ikut diselaraskan. Nilai lingkungan tidak dicetak.

Bukti browser nyata:

- `http://localhost:3000/login` dan `http://localhost:3001/login` keduanya redirect ke `/dashboard`, 0 error console.
- `http://localhost:3000/register` dan `http://localhost:3001/register` keduanya mencapai backend dan mendapat 422 untuk email yang sudah terdaftar, bukan `Failed to fetch`.
- `e2e/auth-cors.mjs` mengulang pemeriksaan ini sebagai regression guard (4 pass, 0 fail).

## 2. Penyesuaian kode

- Drag waypoint dan label sambungan kini memakai `pointerdown`/`pointermove`/`pointerup`/`pointercancel` plus `setPointerCapture`, bukan event mouse. `pointercancel` mengembalikan rute ke snapshot semula. Handle diberi `touch-action: none`.
- Bukti W8 ditambah: waypoint menerima fokus dan `aria-label` `Geser waypoint ...`; PDF diunduh dengan signature `%PDF`; **Salin gambar** menghasilkan PNG dengan alpha 255 pada piksel pertama (latar opaque).

## 3. Gerbang yang stabil

Tur penuh sempat gagal berganti-ganti (`p10`, `k2`, `k6`, `p11j`, `w7-edges`, `control-tour`). Penyebabnya bukan regresi produk, melainkan snapshot yang diambil sebelum kanvas selesai ter-hydrate atau sebelum label header mount. Pemeriksaan kini menunggu kondisi stabil, bukan jeda tetap.

Sumber flakiness kedua: proses `next start` pada port `3000` masih memakai manifest lama setelah `npm run build` menimpa `.next`, yang memicu hydration mismatch. Kedua server produksi direstart setelah build.

Hasil akhir:

| Gerbang | Hasil |
| --- | --- |
| `npm run lint` | 0 error, 1 warning lama `postcss.config.mjs` |
| `npm run build` | sukses, 12 halaman, warning deprecation middleware |
| `npm run test:unit` | 94 assertion, 0 gagal |
| `node e2e/w8-waypoints.mjs` | 39 pass, 0 fail |
| `node e2e/auth-cors.mjs` | 4 pass, 0 fail |
| `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` | exit 0, seluruh tur 0 gagal |

## 4. Batas jujur

Tidak diuji pada W9: NVDA/JAWS/VoiceOver, papan ketik dan perangkat sentuh fisik, skor axe/WCAG otomatis (ditutup di W10 di bawah), perbandingan pixel-for-pixel dengan draw.io, alur OAuth penuh sampai akun penyedia, dan perilaku mesin lain. Tidak ada klaim "sudah cantik", "aksesibel universal", atau "setara draw.io" tanpa bukti tersebut.

## 5. Kurasi bukti dan gerbang ulang

Artefak `e2e/*-results.json` sekarang git-ignored dan tidak lagi terlacak, tetapi tetap ditulis di lokal sebagai bukti. Empat hasil lama `w2`–`w5` yang tidak terlacak dihapus. Ini menghilangkan noise pada `git status` setiap kali gerbang dijalankan.

Backend development `8081` beserta Postgres/Redis lokal dihidupkan ulang dan health check balas 200. Frontend di-build ulang, lalu `next start` pada `3000` dan `3001` direstart dari build yang sama. Backend `8080` dan database produksi tidak disentuh.

Gerbang diulang setelah kurasi dengan hasil: lint 0 error / 1 warning lama, build sukses 12 halaman, unit 94/0, dan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0 dengan seluruh tur 0 gagal. Commit hanya dibuat setelah gerbang hijau; tidak ada push, PR, review, atau merge.

## 6. Tindak lanjut W10 - audit WCAG otomatis

Laporan ini ditutup dengan catatan bahwa `e2e/w10-axe.mjs` kini menjalankan axe-core 4.14.1 lewat `@axe-core/playwright` 4.14.1 pada delapan kombinasi halaman/tema/lebar. Hasilnya **32 pass, 0 fail**: tidak ada pelanggaran `serious`/`critical` untuk tag `wcag2a`, `wcag2aa`, `wcag21a`, dan `wcag21aa`. Rincian di `W10-REPORT.md`. Beberapa item masih berstatus `incomplete` (butuh peninjauan manusia), jadi ini bukan klaim "AA universal".
