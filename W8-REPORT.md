# W8 — Laporan akhir (jujur)

## Ringkasan

Fase W8 menambahkan waypoint sambungan yang benar-benar dapat diedit dan dipakai saat rendering, merapikan ekor halaman pengaturan serta screenshot, memperbaiki siluet beberapa bentuk secara additif, dan menajamkan seluruh format ekspor yang sudah ada. Pekerjaan selesai dalam satu commit implementasi lokal dan satu commit dokumentasi terpisah. Tidak ada push, pull request, review, atau merge.

## Commit

| Bagian | Commit |
|---|---|
| Implementasi, test unit, bukti browser W8 | `18e246f` (`feat(web): add editable edge waypoints and sharpen exports`) |
| Catatan `PROGRESS.md` dan laporan ini | dicatat dari `git log -1 --format=%h` setelah commit dokumentasi |

## Yang dihasilkan

- **Waypoint.** Data disimpan di `edges[].waypoints` sebagai data visual-only. `view.routing[edge.id]` tetap tidak dipakai untuk waypoint dan tidak muncul pada bukti browser. A* hanya menjadi fallback ketika waypoint kosong. Geometri, handle, inspector, dan klik pada rute memakai satu jalur proyeksi yang sama, sehingga titik ditaruh pada rute yang terlihat, bukan midpoint endpoint mentah.
- **Interaksi.** Handle tambah dirender sebelum handle geser; handle geser menang saat keduanya overlap. Handle tambah yang terlalu dekat dengan waypoint tersimpan disembunyikan. Waypoint dapat dipilih, digeser, ditambah lewat klik rute maupun inspector, dihapus, di-reset, di-nudge dengan panah (Shift = 10 px), dan dibatalkan dengan aman. Semua perubahan masuk batch document store sehingga refresh mempertahankan hasilnya.
- **Nama aksesibel.** Matriks P11L menemukan tabrakan antara tombol inspector “Tambah waypoint” dan handle kanvas. Label handle diubah menjadi `Sisipkan titik rute pada segmen N`. Testid, urutan elemen, payload drag, dan path exact yang dijaga test tidak berubah.
- **Ekspor.** `EXPORT_DEFAULTS = { scale: 2, background: null, margin: 40 }` dan `normalizeExportOptions()` tidak diubah. `exportOptionsFor()`/`resolveCloneTheme()` menyelesaikan pilihan “Ikuti tema” menjadi warna opaque, me-resolve token CSS secara bertingkat di klon SVG, mengganti `foreignObject` label menjadi `<text>` dengan ukuran terukur, memakai Blob URL, membatasi sisi raster maksimal 16384 px, dan menghitung bounds dari node terlihat plus waypoint. Default UI ekspor menjadi skala 2 dan margin 40; nilai invalid tetap jatuh ke 1. PNG, JPG, WebP, SVG, PDF, dan salin gambar memakai jalur yang diperbaiki; JPG tetap dikomposit di atas putih.
- **Pengaturan dan panel.** `.settings-page .page-main` tetap `overflow-y:auto`. Tail kosong dihilangkan lewat padding ekor dan screenshot viewport (`fullPage:false`), bukan dengan menghapus scroller. Perubahan panel bentuk bersifat additif: urutan bagian, testid, payload drag, ukuran, serta path exact `lifeline` `M 30 0 L 30 140 M 0 0 L 60 0 M 0 140 L 60 140` dan ukuran `60×140` tidak disentuh. Siluet `database`, `document`, `multi-document`, `class`, dan `cylinder` kini lebih mudah dikenali.
- **Batas ruang lingkup.** Tidak ada dependency baru, endpoint baru, migrasi atau perubahan skema DB, secret, data demo palsu, maupun kontrol mati. Backend yang dipakai hanya `http://localhost:8081/api/health`.

## Gerbang

- `npm run lint`: 0 error, 1 warning lama pada `postcss.config.mjs`.
- `npm run build`: sukses, 12 halaman; hanya warning deprecation middleware.
- `npm run test:unit`: 94 assertion lulus, 0 gagal. `test-w8-waypoints.mjs` 34/0 dan `test-w8-shapes.mjs` 14/0.
- `node e2e/w8-waypoints.mjs`: 36 pass, 0 fail. Bukti mencakup tambah, drag, klik-tambah, hapus, reset, reload, pengaturan, ekspor PNG/JPG/WebP/SVG, dan nol console/page error.
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: exit 0, seluruh tur 0 gagal. Tur W7, P11, backend, dan OAuth tetap hijau; `p11l` 54/0/1 skip dan `p11m` 28/0/3 skip sesuai batas lama.
- Responsif dan tema: tanpa overflow horizontal pada 375/768/1024/1440 px, baik dark maupun light, dengan dark direpresentasikan sebagai `data-theme=null` dan light sebagai `data-theme="light"`.
- Frontend dibangun ulang dan server `3000`/`3001` direstart sebelum putaran akhir. Isi `.env.e2e.backend` tidak dicetak.

## Cara uji manual

1. Buka `/editor/demo`, pilih sambungan, lalu klik `+` pada rute atau **Tambah titik** di inspector; titik baru harus muncul tepat di rute terlihat.
2. Seret titik itu, tekan panah untuk nudge, tekan `Delete` untuk menghapus, lalu simpan dan refresh; posisi harus bertahan.
3. Klik **Reset rute** pada kanvas; rute kembali ke perhitungan otomatis tanpa menulis `view.routing`.
4. Ekspor dengan latar **Ikuti tema** ke PNG/JPG/WebP/SVG; latar harus opak dan teks tidak memakai `foreignObject`. Pastikan PDF dan **Salin gambar** masih berfungsi.
5. Buka `/settings` pada 375/768/1024/1440 px di dark dan light; scroller tetap ada, tanpa ekor kosong panjang maupun gulir horizontal.

## Belum teruji dan batas klaim

Belum diuji dengan NVDA/JAWS/VoiceOver, perangkat sentuh atau papan ketik fisik, skor axe/WCAG otomatis, perbandingan pixel-for-pixel dengan draw.io, maupun alur OAuth penuh. Karena itu laporan ini tidak menyatakan hasil setara draw.io atau “sudah cantik”; bukti yang ada mencakup unit test, browser nyata, gerbang penuh, dan pemeriksaan responsif/console saja.

## Status akhir

Fase W8 selesai secara lokal. Tidak ada push, pull request, review, atau merge.
