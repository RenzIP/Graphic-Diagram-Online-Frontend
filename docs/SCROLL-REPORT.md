# SCROLL-REPORT — W12: satu penggulir konten pada shell aplikasi

Laporan ini memakai pengukuran DOM dari Edge nyata (`playwright-core` + `msedge.exe`), bukan tangkapan layar. Tangkapan di `e2e/screens/` hanya pelengkap visual; assertion ada pada `e2e/w12-scroll.mjs`.

## Lingkup pengukuran

- Frontend produksi lokal dibangun ulang, lalu `next start` pada `3000` dan `3001` direstart dari build yang sama. Backend development `8081` sehat (`200`); `8080` dan database produksi tidak disentuh.
- Matriks: `/settings`, `/dashboard`, `/team`, `/workspace/[id]`; viewport `1920x930`, `1366x768`, `1024x768`, `768x1024`, `375x812`; tema gelap dan terang; skala `100%`, `125%`, `150%` disimulasikan sebagai viewport efektif `lebar/skala x tinggi/skala` (mis. `1920x930` pada `150%` menjadi `1280x620` CSS px). Total 120 kasus per tema, 240 kasus untuk dua tema.
- Skrip diagnostik: `e2e/x-scroll-probe.mjs` (ukuran awal/akhir dan rantai ancestor) dan `e2e/x-scroll-experiment.mjs` (isolasi penyebab dengan menyembunyikan satu elemen). Bukti mentah: `e2e/w12-scroll-evidence.json`, `e2e/export-debug/x-scroll-probe.json`, `D:\gradiol-temp\w12-*.log` (lokal, git-ignored).

## S0 — baseline merah sebelum perbaikan

`E2E_STRICT=1 node e2e/w12-scroll.mjs` pada build lama: **583 pass, 108 fail**, exit `1`. Kegagalan terkonsentrasi pada empat gejala nyata: dokumen ikut gulir (30), sidebar ikut gulir (18), header/menu bertabrakan (30), jangkar bagian tidak bersih (30). Tidak ada error konsol.

Contoh ukuran tema gelap, skala 100% (semua angka CSS px, `docSH` = `document.scrollingElement.scrollHeight`):

| Viewport | docSH / docCH | Window scrollY | Sidebar Y setelah window scroll | Desc bottom / header bottom | Nav top | Ekor setelah baris terakhir |
| --- | --- | --- | --- | --- | --- | --- |
| 1920x930 | 3364 / 930 | 2434 | -2434 | 77 / 56 | 74 | 33 |
| 1366x768 | 3364 / 768 | 2596 | -2596 | 77 / 56 | 74 | 33 |
| 1024x768 | 3459 / 768 | 2691 | -2691 | 77 / 56 | 74 | 33 |
| 768x1024 | 3658 / 1024 | 2634 | -2634 | 77 / 56 | 70 | 32 |
| 375x812 | 5038 / 812 | 4226 | 0 (sidebar off-canvas) | 73 / 56 | 70 | 32 |

Rantai ancestor `/settings` di `1920x930`: `main.page-main` (`overflow-y:auto`, `scrollHeight 3872`, `clientHeight 930`) → `div.page-shell` (`overflow:hidden`, `930/930`) → `body` (`930/930`) → `html` (`overflow:visible`, `3364/930`). Jadi dua penggulir benar-benar ada: `.page-main` dan dokumen.

## S1 — hasil hijau setelah perbaikan

`E2E_STRICT=1 node e2e/w12-scroll.mjs` pada build terbaru: **691 pass, 0 fail**, exit `0`, 0 error konsol. Matriks dan assertion tidak dikurangi.

| Viewport | docSH / docCH | Window scrollY | Sidebar Y setelah window scroll | Header bottom / desc bottom | Nav top | Ekor setelah baris terakhir | Penggulir konten |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1920x930 | 930 / 930 | 0 | 0 | 95 / 77 | 167 | 32 | 1 |
| 1366x768 | 768 / 768 | 0 | 0 | 95 / 77 | 167 | 32 | 1 |
| 1024x768 | 768 / 768 | 0 | 0 | 95 / 77 | 167 | 32 | 1 |
| 768x1024 | 1024 / 1024 | 0 | 0 | 95 / 77 | 150 | 32 | 1 |
| 375x812 | 812 / 812 | 0 | 0 (off-canvas) | 88 / 73 | 143 | 32 | 1 |

Catatan pada `1366x768`: catatan helper kini `y113..132`, deskripsi `y59..77`, nav `y167..428`, baris pertama `y198`; tidak ada irisan lagi. Delapan jangkar bagian pada 15 kombinasi viewport/skala per tema membuka bagian tanpa tertutup header/menu, hash/tautan aktif benar, dan klik tidak dicegat handle sidebar.

## S2 — artefak dan gerbang akhir

- `npm run shots` menghasilkan **48 berkas, 0 masalah**: 30 tangkapan lama + 18 tangkapan `/settings` baru (3 posisi × 3 lebar × 2 tema). `scrollTop` terukur: `375px` `0 / 2062 / 4123`, `768px` `0 / 1421 / 2841`, `1440px` `0 / 1282 / 2564` — keduanya tema gelap dan terang. Berkas masuk `e2e/screens/` (git-ignored). Masih memakai `fullPage:false`; ini **bukan** bukti perbaikan, hanya bantuan visual. Bukti adalah assertion ukuran DOM di `e2e/w12-scroll.mjs`.
- `npm run lint`: 0 error, 1 warning lama `postcss.config.mjs`.
- `npm run build`: sukses, 12 route.
- `npm run test:unit`: 101 test, 101 pass, 0 fail.
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, seluruh tur 0 fail; `W12 browser test: 691 pass, 0 fail`; `W10 axe audit: 32 pass, 0 fail` (0 pelanggaran `serious`/`critical`); 0 error konsol.
- Server `3000`/`3001` direstart dari build akhir; health backend development `8081` dan kedua frontend `200`. Tidak ada push, PR, review, atau merge.

## Akar penyebab yang dibuktikan

1. **Input berkas tersembunyi keluar dari penyangga gulir.** `<input type="file" accept="application/json">` pada `settings-file-button` memakai `position:absolute`, tetapi `.settings-file-button` tidak `position:relative`. Eksperimen di Edge menemukan input itu pada `top 3363, bottom 3364, height 1, position:absolute, offsetParent=body`. Karena induk berposisi terdekat tidak ada, containing block-nya adalah blok awal (dokumen), bukan `.page-main`; posisi statisnya di bawah daftar pengaturan panjang sehingga `html.scrollHeight` menjadi `3364`. Saat `settings-layout` disembunyikan satu per satu, `docSH` turun menjadi `768`. Inilah yang membuat toolbar/sidebar ikut naik saat roda mouse di luar area konten (`window.scrollY` `2434`, shell `y -2434`).
2. **Kunci tinggi shell tidak lengkap.** `.page-shell` hanya `height:100vh`, `body` `min-height:100vh`, dan tidak ada aturan yang mengunci `html`/`body` untuk halaman bershell. `.page-main` memakai `overflow-y:auto` tanpa `min-height:0`/`100dvh` pada rantai flex, sehingga penggulir dalam bergantung pada tinggi dokumen yang tidak stabil.
3. **Header dan catatan helper berbagi satu baris.** `.settings-header` adalah flex dengan deskripsi dan `.settings-storage-note` di baris yang sama. Ukurannya: deskripsi `y59..77`, catatan `y61..77`, sementara header berakhir di `y56`. Pada `<1366px`, `.settings-nav` mulai di `y74` sehingga memotong deskripsi (`y77`); pada `375px`, catatan juga melampaui tepi kanan viewport (`right 621`) dan terpotong oleh `overflow-x:hidden`. Ini sesuai laporan "menu menimpa deskripsi" dan "teks Tersimpan... menimpa konten".
4. **Offset jangkar bersifat tetap dan tidak mencerminkan header/menu.** `settings.css` memakai `--settings-sticky-offset: 4.5rem` (desktop) / `6.5rem` (mobile) untuk `top` nav dan `scroll-margin-top` section. Klik nav memakai anchor asli, tidak menggulir `.page-main`, tidak menandai tautan aktif, dan pada viewport sempit klik dicegat `.app-sidebar-handle`. Akibatnya judul bagian muncul di bawah sticky header/menu.
5. **Area hitam bukan padding ekor.** Jarak antara baris terakhir dan dasar `.page-main` hanya `32–33px`. Area kosong panjang muncul karena dokumen menggulir `2434–4226px` melampaui shell yang tingginya satu viewport; setelah penggulir dokumen hilang, area itu tidak lagi tercapai.

## File yang diubah

### S0

- `e2e/w12-scroll.mjs`: test browser merah baru, 691 assertion dengan pengukuran nyata (bukan screenshot). Termasuk pemeriksaan satu penggulir, sidebar tetap, tidak ada tabrakan, ekor ≤64px, dan delapan jangkar bagian.
- `e2e/x-scroll-probe.mjs`, `e2e/x-scroll-experiment.mjs`: skrip diagnosis lokal yang membuktikan butir 1–5 di atas.
- `test/test-w12-scroll.mjs`: kontrak statis untuk perbaikan (merah pada kode lama).
- `SCROLL-REPORT.md`, `PROGRESS.md`: catatan baseline dan langkah berikutnya.

### S1

- `app/globals.css`: kunci `html`/`body` hanya untuk halaman bershell via `:has(.page-shell)` dengan fallback `100vh`/`100dvh`; `.page-shell` `100dvh`, `.page-main` `min-height:0`, `.page-header` tidak menyusut, sidebar sticky setinggi shell, `.app-sidebar-scroll` `min-height:0`.
- `app/settings.css`: `.settings-file-button` `position:relative`; catatan helper masuk aliran `.settings-layout`; offset nav/jangkar memakai variabel terukur; chip nav tetap membungkus pada layar sempit.
- `app/(app)/settings/page.js`: refs header/nav/main, `ResizeObserver` untuk offset, klik jangkar menggulir `.page-main`, hash/tautan aktif diperbarui tanpa lompatan dokumen.
- `e2e/w12-scroll.mjs`: penyesuaian assertion jangkar menjadi pemeriksaan irisan geometris (nav berada di kolom terpisah pada desktop) tanpa melemahkan cakupan.
- `e2e/x-header-probe.mjs`: konfirmasi bahwa header menyusut sampai `56px` dan kontennya melampaui batas; dasar penambahan `flex:0 0 auto`.

### S2

- `e2e/shots.mjs`: tiga posisi gulir `/settings` (awal/tengah/akhir) pada 3 lebar × 2 tema, dengan pemeriksaan bahwa ketiga `scrollTop` benar-benar berbeda; total manifest 48 berkas.
- `test/test-w12-scroll.mjs`: kontrak statis tambahan untuk konfigurasi `flex:0 0 auto`, variabel jangkar, dan tiga posisi tangkapan.
- `SCROLL-REPORT.md`, `PROGRESS.md`: hasil hijau, gerbang akhir, dan batas pengukuran.

## Uji manual (3–5 langkah)

1. Buka `http://localhost:3001/settings` di Edge, amplitudo 100%, tema gelap. Gulir dengan roda di atas daftar pengaturan: hanya satu bilah gulir yang bergerak (konten), sidebar dan header tidak ikut naik.
2. Gulir sampai dasar: baris "Panduan pintasan" terlihat penuh, jarak ke batas bawah konten ≤64px, dan tidak ada area hitam kosong yang bisa digulir lagi.
3. Ulangi pada `1366x768` dan `375x812`: deskripsi "Sesuaikan profil..." tidak tertutup menu, teks "Tersimpan di browser ini..." berada di aliran konten dan tidak terpotong, chip bagian membungkus rapi.
4. Klik setiap tautan bagian (Profil ... Tentang): bagian yang dituju muncul di bawah header/menu, tautan aktif ditandai, dan tidak ada lompatan halaman.
5. Ulangi langkah 1–4 pada tema terang dan zoom browser `150%`; periksa juga `/dashboard`, `/team`, dan `/workspace/[id]` tidak menimbulkan gulir dokumen.

## Batas

- Pengukuran memakai viewport efektif untuk mensimulasikan zoom; tidak memakai preferensi zoom permanen Edge atau perangkat fisik dengan DPR nyata.
- Sidebar pada `<768px` sengaja off-canvas; assertion "sidebar tetap" memeriksa posisi vertikal/tinggi, bukan status terbuka.
- W11 ekspor dianggap selesai dan tidak dibuka kembali selama tidak ada regresi dari perubahan ini.
