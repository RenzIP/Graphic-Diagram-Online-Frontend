# W6 — Laporan akhir Fase W (jujur)

## Ringkasan

Fase W selesai berurutan dari `W0` sampai `W6` pada branch `web-polish`. W6 tidak mengubah perilaku aplikasi; pekerjaannya adalah membuktikan tampilan lewat tangkapan layar nyata, menutup status akhir inventaris kontrol, menjalankan gerbang terakhir, dan menulis laporan ini. Commit implementasi dan catatan hash dicatat di `PROGRESS.md`. Tidak ada push, pull request, review, atau merge.

## Yang dihasilkan W6

- `npm run shots` → `node e2e/shots.mjs` di `package.json`.
- `e2e/shots.mjs`: memakai `launchBrowser()` dari infrastruktur e2e yang sudah ada (Microsoft Edge/Chrome lokal, tanpa unduhan browser), menangkap halaman sungguhan pada 375/768/1440px untuk tema gelap dan terang.
- Keadaan yang diambil: landing, dashboard tamu, dashboard kosong, dashboard berisi, dan pengaturan. total 30 berkas PNG penuh halaman di `e2e/screens/` bersama `manifest.json`.
- Dashboard kosong memakai akun uji kosong pada backend development `8081`; kredensialnya hanya disimpan di `e2e/screens/empty-account.json`, yang git-ignored dan tidak masuk commit. Dashboard berisi memakai akun uji dari `.env.e2e.backend`. Skrip selalu membuat satu dokumen sementara berisi dua node dan satu edge lewat `POST /api/documents` + `PUT /api/documents/:id`, lalu menghapusnya lewat `DELETE /api/documents/:id` di blok `finally`; workspace sementara ikut dihapus bila akun belum memilikinya. `manifest.json` mencatat hasil pembersihan. Kartu dokumen itu diverifikasi memuat `g.dt-node` dan tidak memuat `rect.dt-fallback`, sehingga thumbnail benar-benar hasil render konten, bukan placeholder "Diagram kosong". Tidak ada data demo yang ditanam di akun pengguna.
- `.gitignore` kini mengabaikan `e2e/screens/`.
- `RUNBOOK.md` mendokumentasikan `npm run shots`, prasyarat server, dan lokasi artefak.
- `WEB-CONTROLS.md` bagian 10 menjadi status akhir: setiap kontrol yang ditampilkan **berfungsi** dengan bukti. Status lama di bagian 1–9 sengaja dipertahankan sebagai catatan audit W0, bukan klaim akhir.
- `test/test-w6-shots.mjs`: 5 pemeriksaan kontrak skrip, dokumentasi, dan pengabaian artefak.

## Bukti gerbang terakhir

- `npm run lint`: **0 error**, 1 warning lama `postcss.config.mjs` yang sudah ada sebelum Fase W.
- `npm run build`: sukses, Next.js 16.2.9/Turbopack, 12 halaman, tanpa error build.
- `npm run test:unit`: seluruh test lulus, **0 gagal**, termasuk `test/test-w6-shots.mjs` 5/5, `test/test-w5-consistency.mjs` 5/5, dan audit konsumen W4.
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, 0 kegagalan. Tur Fase W: `w2` 29/29, `w3` 32/32, `w4` 75/75, `w5` 86/86. Regresi editor dan backend juga 0 gagal, termasuk `p11-regression` 50/50, `p11l-control-matrix` 54/54 dengan 1 skip kontekstual, dan `p11m-focus-audit` 28/28 dengan 3 skip kontekstual.
- `npm run shots`: **30 berkas, 0 masalah**, `manifest.json` berisi `"masalah": []`. Nol error console pada sesi tangkapan layar.
- Tidak ada horizontal overflow pada 375/768/1024/1440px untuk dark dan light, dibuktikan oleh e2e W2–W5. Nol error console, halaman, dan HTTP pada tur strict.
- `git diff --check`: tidak ada whitespace error; hanya peringatan konversi LF→CRLF Git pada Windows.

## Yang sengaja tidak dibuat

- Tombol sesi, akun tertaut, dan hapus akun self-service: endpoint/alurnya tidak ada, jadi tidak ditambahkan sebagai tombol mati.
- Warna kursor/presence dari server: server menimpa nilai klien, maka kontrolnya dibuang dan warna klien dihitung deterministik dari `id`.
- Halaman lupa kata sandi tidak mengirim tautan atau mengklaim email terkirim; teksnya jujur dan mengarah ke pengaturan.
- Tidak ada dependency baru, migrasi basis data, perubahan skema, endpoint baru, atau secret yang masuk dokumen/commit. `playwright-core` sudah menjadi devDependency sejak fase sebelumnya.

## Yang belum teruji dan risikonya

- Saya tidak dapat menilai estetika tangkapan secara subjektif; berkas disediakan untuk Anda nilai. Tidak ada klaim "sudah cantik".
- `npm run shots` hanya merekam tampilan pada 375/768/1440px dan tidak menjalankan assertion overflow maupun interaksi; 1024px dan bukti interaksi berasal dari tur e2e, bukan dari PNG.
- Pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh fisik, dan skor axe/WCAG otomatis belum teruji. Yang terukur adalah label ARIA, urutan fokus, keyboard, dan kontras token.
- Alur lengkap Google/GitHub OAuth belum bisa diverifikasi sampai callback development `http://localhost:8081/api/auth/google/callback` dan `http://localhost:8081/api/auth/github/callback` didaftarkan pada penyedia. Ini keterbatasan lingkungan, bukan perbaikan kode yang bisa dilakukan tanpa kredensial Anda.
- Akun uji kosong untuk tangkapan layar tetap berada di database development `8081` karena tidak ada endpoint hapus akun; tidak ada koneksi ke produksi/Supabase.
- Penilaian visual akhir tetap subjektif dan menjadi keputusan Anda setelah melihat `e2e/screens/`.

## Cara melihat bukti

```
npm run shots
```

Lalu buka `e2e/screens/manifest.json` dan berkas PNG di folder yang sama. Artefak sengaja git-ignored agar tidak masuk commit.

## Status berhenti

Tidak ada langkah berikutnya dalam Fase W. Berhenti di sini tanpa push, PR, review, atau merge.
