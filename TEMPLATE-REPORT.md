# TEMPLATE-REPORT — Template, pratinjau, dan galeri (Kelompok C)

Laporan ini mengikuti `../TUGAS-GARIS-TILE-TEMPLATE.md`. Catatan B disertakan karena gerbang setiap sub-tugas juga mewajibkan laporan ini diperbarui; B sendiri tidak mengubah data atau pratinjau template.

## B — Tile sidebar dan warna efektif (selesai)

- **Akar:** grid item `.editor-shape-entry` tidak memiliki `min-width: 0`, sehingga label `white-space: nowrap` memaksa tile melebihi kolom `minmax(0, 1fr)`. Tombol Panel Bentuk juga terdorong keluar layar pada 240–320px karena grup toolbar ikut menyusut. Swatch Inspector jatuh ke putih karena resolver lama hanya membaca satu `var()` dari root dokumen, padahal variabel tema disuntikkan di `.editor-canvas-surface`.
- **File diubah:** `app/globals.css`, `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeStyleSection.js`, `components/editor/inspector/sharedControls.js`, `lib/utils/colorDisplay.js`, `lib/utils/effectiveColors.js`, `e2e/w14-tiles.mjs`, `test/test-b14-tiles.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Bukti:** `e2e/w14-tiles.mjs` 79 pass / 0 fail; `npm run test:unit` 113 pass; gerbang penuh hijau; 0 error konsol; tanpa overflow horizontal 375/768/1024/1440px. Tidak ada nilai gaya tersimpan yang ditulis ulang.
- **Uji manual:** (1) buka Panel Bentuk pada 240/280/320px; (2) pastikan tiga kolom sama lebar dan label tidak beririsan; (3) arahkan kursor ke “Server basis data” untuk tooltip nama lengkap; (4) pilih node baru dan bandingkan swatch Isi/Garis dengan warna yang tampil; (5) ubah jendela ke 375/768/1024/1440px dan pastikan tidak ada penggulir horizontal.
- **Belum teruji:** kombinasi tema terang/gelap untuk semua palet warna belum diukur satu per satu; pengukuran memakai tema default pada dokumen demo.
