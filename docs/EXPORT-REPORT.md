# Laporan Ekspor W11

Tanggal: 2026-11-29. Lingkup: `3000` / `3001` (build produksi lokal), API dev `8081`, akun E2E yang sama dengan `RUNBOOK.md`. Tidak ada perubahan ke `8080`, produksi, atau basis data produksi.

## 1. Reproduksi E0 (sebelum perbaikan)

Harness lokal `e2e/x-export-diagnose.mjs` mengunduh berkas nyata dari Edge ke `e2e/export-debug/` (kini di-ignore git), lalu mendekode PNG/JPG/WebP di halaman dan mem-parse SVG. Bukti dari seed doc `00000000-0000-0000-0000-00000000e204` (`3` node, `2` edge):

| Kombinasi | PNG | JPG | WebP | SVG raster | Keterangan |
| --- | ---: | ---: | ---: | ---: | --- |
| gelap / transparan / 2x / 40 | `differentRatio=0.167`, 879 warna | `differentRatio=0`, 1 warna | `differentRatio=0.167`, 1591 warna | `opaqueRatio=0.168` | hanya JPG kosong |
| terang / putih / 1x / 0 | `0`, 1 warna | `0`, 1 warna | `0`, 1 warna | `opaqueRatio=1` | semua flat putih |
| gelap / ikuti tema / 3x / 16 | `0`, 1 warna | `0`, 1 warna | `0`, 1 warna | `opaqueRatio=1` | semua flat gelap |

File SVG yang diunduh berakhir dengan:

```xml
<rect x="304" y="180" width="396" height="260" fill="#ffffff" data-gradiol-export-background="true"/></svg>
```

Dokumen pengguna `1f3e02a8-9203-4ec5-946c-f87d34061b41` mengembalikan HTTP 403 untuk akun E2E, jadi konten aslinya tidak bisa diklaim sudah diuji. Pengganti dev dibuat di DB dev: alur 17 node/11 edge, dokumen besar 320 node/319 edge, dokumen dengan rotasi/flip/grup/waypoint/halaman ganda, dan dokumen kosong. Pengujian mencakup PNG/JPG/WebP/SVG/PDF/JSON/DSL, skala 1x/2x/3x (4x ditambahkan pada perbaikan), latar transparan/putih/ikuti tema, tema gelap/terang, margin 0/16/40, dan ekspor seleksi.

## 2. Root cause yang terbukti

1. **Latar ditulis setelah konten.** `prepareSvgForExport()` memasang `<rect data-gradiol-export-background>` di akhir clone. Karena SVG melukis sesuai urutan dokumen, latar putih/gelap menutup seluruh diagram. Ini menjelaskan semua kasus flat pada tabel di atas, termasuk JPG yang memang wajib dikomposit ke warna buram.
2. **JPG memaksa latar putih tanpa mengubah palet.** JPG selalu menerima `#ffffff`, sementara pilihan latar tetap dipakai untuk palet. Kombinasi latar putih + teks tema gelap berisiko teks putih di atas putih.
3. **Batas dihitung dari clone DOM, bukan model.** ViewBox memakai `clientWidth/clientHeight`, `getNodeBounds()` per node, dan `g[transform]` pertama. Pan/zoom, transform grup, rotasi/flip, bayangan, dan waypoint bisa terlepas dari batas aktual; node tersembunyi tidak konsisten perlakuannya.
4. **SVG tidak benar-benar mandiri.** CSS aplikasi disalin ke `defs` pertama yang ternyata berada di dalam grup grid `data-gradiol-ui="true"`, lalu grup itu dihapus. Atribut `class`/`style` dan token tema masih bergantung pada stylesheet host saat dibuka sebagai berkas terpisah.
5. **Default dialog memiliki fallback diam-diam.** `settingsEffects.exportOptions()` memakai `scale || 1` dan margin `16`, sedangkan skema menyimpan `2` dan `40`. Browser dengan preferensi lengkap menampilkan `2/theme/40`, jadi ini bukan penyebab flat, tetapi merupakan cacat laten saat kunci belum tersimpan.

Enam cacat lanjutan terbukti saat regression test dijalankan ulang pada build yang sudah diperbaiki, dan ikut diperbaiki sebelum hasil hijau:

6. **URL font diselesaikan terhadap halaman, bukan stylesheet.** `src` `@font-face` relatif (`../media/...`) di-resolve dengan `document.baseURI`, sehingga menjadikan `/media/...` 404 dan font tidak bisa disematkan ke SVG mandiri. Sekarang di-resolve terhadap `CSSFontFaceRule.parentStyleSheet.href`.
7. **Konversi label terjadi setelah handle UI dihapus.** `labelData` diindeks terhadap DOM asli yang menyisipkan `foreignObject` handle di antara label. Menghapus handle lebih dulu menggeser indeks sehingga sebagian besar label node hilang. Konversi sekarang dilakukan sebelum filter UI.
8. **Validasi teks menghitung label di luar seleksi.** Ekspor seleksi yang benar ditolak karena label objek yang tidak dipilih masih dihitung. Harapan teks sekarang memakai `nodeId`/`edgeId` dan mengikuti seleksi.
9. **PDF mengompresi PNG yang sudah dirender.** `jsPDF.addImage()` melakukan kompresi ulang sehingga byte PNG tidak bisa diperiksa. Image kini ditambahkan dengan alias kompresi `NONE`; stream gambar tetap valid dan dapat diverifikasi.
10. **Blob URL dicabut terlalu cepat.** `URL.revokeObjectURL()` dipanggil segera setelah `a.click()`, sehingga Chromium sesekali mencatat `net::ERR_FILE_NOT_FOUND` walaupun unduhan berhasil. Pencabutan ditunda 30 detik, termasuk untuk URL pratinjau.
11. **Parser PDF e2e terlalu agresif memotong EOL.** Satu EOL setelah kata `stream` adalah bagian dari sintaks; kode uji yang memotong semua newline menghilangkan satu baris piksel. Parser sekarang memotong tepat satu EOL dan satu EOL trailing sebelum `endstream`.

`e2e/w11-export.mjs` ditulis dan dijalankan pada build lama sebelum kode produk diubah sebagai regression test merah (`5 pass, 19 fail`); bukti kegagalannya disimpan lokal di `D:\gradiol-temp\w11-red.*`. Artefak `e2e/w11-export-results.json` dan `e2e/w11-export-evidence.json` tetap git-ignored.

## 3. Perbaikan E1

- `lib/utils/exportMath.js` (baru): bounds murni dari model, normalisasi opsi, palet, batas kanvas, validasi SVG, dan pengumpulan style inline. Semua fungsi dapat diuji tanpa browser.
- `lib/utils/export.js`: latar disisipkan sebagai anak pertama; batas dari `getExportBounds(state, margin)`; computed style di-inline ke atribut; class/style dihapus setelah filter UI; token, gradien, filter, marker, dan mask tetap berupa nilai literal/`url(#...)`; font same-origin disematkan sebagai `@font-face` data URL bila dipakai; `document.fonts.ready` dan `img.decode()` ditunggu; JPG mengikuti palet latar yang dipilih; PDF memakai raster minimal 2x dan halaman mengikuti konten+margin; raster kosong ditolak lalu dicoba ulang dengan gaya sederhana; kanvas dibatasi 16384 px sisi / 64 juta piksel dengan notifikasi; SVG divalidasi untuk `var()`, `NaN/undefined`, referensi tanpa definisi, `foreignObject`, dan jumlah node/edge/teks.
- `components/editor/Toolbar.js`: dialog memakai preferensi skema, menampilkan pratinjau dari pipeline yang sama, ukuran akhir, estimasi SVG, peringatan pengecilan, pesan diagram kosong, dan opsi 4x. Seleksi, JSON/DSL, copy-image, serta selector lama tidak diubah.
- `lib/web/settingsEffects.js`, `lib/web/settingsSchema.js`: fallback dialog mengikuti `SETTINGS_DEFAULTS`; 4x menjadi skala sah.
- `app/globals.css`: gaya pratinjau, estimasi, dan pesan kesalahan.
- `package.json`, `e2e/shots-export.mjs` (baru): `npm run shots:export` menyimpan 8 contoh PNG/JPG/SVG/PDF untuk tema gelap dan terang di `e2e/screens/export/` (di-ignore git).
- `e2e/w11-export.mjs`, `test/test-w11-export.mjs` (baru): regresi browser dan unit.

## 4. Langkah uji manual

1. Buka `http://localhost:3000/login` dengan kredensial dev yang sama seperti `RUNBOOK.md`, lalu buka dokumen berisi node dan edge. Di **Pengaturan → Ekspor**, pastikan bawaan `2x / Ikuti tema / 40`, lalu di dialog Ekspor pastikan pratinjau menampilkan diagram, bukan bidang kosong.
2. Pilih latar **Putih**, ekspor PNG, JPG, WebP, SVG, dan PDF. Buka setiap berkas: diagram harus terlihat di atas latar putih; SVG juga harus tampil saat dibuka di tab baru dan sebagai `<img>`.
3. Ulangi dengan latar **Ikuti tema** pada tema gelap dan terang, lalu **Transparan** pada PNG/WebP. Warna node buatan sendiri tidak boleh ditimpa palet ekspor.
4. Putar/flip node, buat grup, tambah waypoint, dan gunakan dokumen bertab. Ekspor hanya halaman aktif; tidak ada yang terpotong. Pada dokumen kosong, klik format ekspor harus menampilkan pesan dan tidak mengunduh berkas.
5. Centang sebagian objek lalu ekspor; hanya seleksi yang muncul. Pada dokumen besar dengan skala 4x, periksa peringatan ukuran dan ukuran hasil yang ditampilkan; tombol **Salin sebagai gambar** harus memakai palet dan batas yang sama dengan pratinjau.

## 5. Hasil verifikasi akhir

- `npm run lint`: 0 error, 1 warning lama di `postcss.config.mjs` (tidak diperkenalkan perubahan ini).
- `npm run build`: sukses, 12 route, Next.js 16.2.9. Kedua `next start` pada `3000` dan `3001` direstart dari build yang sama; `8081/api/health`, `3000/login`, dan `3001/login` balas 200.
- `npm run test:unit`: semua suite 0 failed, termasuk `test-w11-export.mjs` `45 passed, 0 failed`; kontrak lama W1/W4/W7c/W8/P7 tetap hijau.
- `E2E_STRICT=1 node e2e/w11-export.mjs`: **24 pass, 0 fail**, 0 error konsol/halaman. Matriks mencakup 7 format, 4 skala, 3 latar, 2 tema, 3 margin, seleksi, teks berputar/flip/grup/waypoint/multi-halaman, dokumen besar, dokumen kosong, dan seed doc.
- Bukti isi dari berkas nyata: flow17 `differentRatio=0.279` (341 warna), SVG `viewBox="-44 -44 208 148"` dengan 17 grup node/11 grup edge/28 `<text>`, PDF 1 halaman/1 image dengan raster `416×296`; special `0.139` (39 warna); large `0.476` (163 warna, SVG 320 node/319 edge); seed `0.185` (529 warna, SVG 3 node/2 edge/5 teks). Tidak ada satu pun kasus flat yang tersisa.
- `npm run shots:export`: 8 contoh tersimpan di `e2e/screens/export/` (git-ignored).
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, seluruh tur 0 fail, termasuk `W11 export browser test: 24 pass, 0 fail`, `W8 39/0`, `backend-real 12/0`, `p11l 54/0/1 skip`, `p11m 28/0/3 skip`, dan `oauth-smoke 14/0`.

## 6. Batas yang jujur

Tidak diklaim sudah diuji: renderer Inkscape/Figma/Illustrator, paritas font/outline lintas OS, isi asli dokumen pengguna (HTTP 403 untuk akun E2E), alur OAuth provider lengkap, NVDA/JAWS/VoiceOver, keyboard fisik/touch, dan kesetaraan piksel dengan draw.io. Font web same-origin disematkan bila aturan `@font-face` memberi URL lokal; font sistem tetap bergantung pada mesin pengguna. Hasil `incomplete` dari audit aksesibilitas W10 tidak berubah.
