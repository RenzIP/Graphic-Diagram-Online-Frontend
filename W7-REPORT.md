# W7 — Laporan akhir (jujur)

## Ringkasan

Fase W7 selesai pada branch `web-polish` dalam tiga commit implementasi terpisah, masing-masing dengan `PROGRESS.md` yang diperbarui, plus commit dokumentasi hash terpisah sesuai pola W1/W4/W5/W6. Pekerjaan ini merapikan halaman pengaturan, mengubah rute sambungan baru menjadi ortogonal bersudut bulat yang dihitung ulang dari node hidup, dan menyamakan tata letak serta payload drag panel Bentuk. Tidak ada push, pull request, review, atau merge.

## Commit

| Bagian | Commit implementasi | Catatan hash |
|---|---|---|
| W7a pengaturan | `1ab3e56` | `54dd96f` (bersama W7b) |
| W7b routing edge | `e452df9` | `54dd96f` (bersama W7a) |
| W7c panel shapes | `5cc6040` | `cfcd5e7` |

## Yang dihasilkan

- **W7a:** kerapian halaman pengaturan tanpa mengubah kunci, nilai, atau perilaku kontrol. Label ganda dihapus dan pemeriksaan form kata sandi tetap berada di alur login lokal.
- **W7b:** `getNewEdgeFields()` menjadi satu-satunya sumber tipe, radius, dan penanda untuk edge baru. Preview dan hasil drag memakai gaya ortogonal dengan tikungan `Q`; radius penuh 12 px dipakai bila geometri memberi ruang, dan klamp lama dipertahankan untuk tipe lama. Rute dihitung ulang saat render dari posisi node, tanpa menulis waypoint otomatis ke dokumen. `normalizeEdgeType` dan dokumen lama tidak berubah.
- **W7c:** panel kiri memakai judul `Bentuk` dan urutan tetap Papan coret → Dalam diagram ini → Alat → pustaka. Semua tombol bentuk kini `draggable`, memiliki `data-testid` stabil, dan tooltip ukuran. `buildShapeDragPayload()` dipakai oleh pustaka, diagram, alat, dan Papan coret; `style`/`data` hanya ikut pada entri Papan coret. Drop hasil drag memakai bounding box dan outline yang sama dengan preview.
- Bukti otomatis baru: `test/test-w7-edges.mjs` 20/0, `test/test-w7-shapes.mjs` 23/0, `e2e/w7-edges.mjs` 23/0, `e2e/w7-shapes.mjs` 28/0. Artefak hasil browser berada di `e2e/w7-edges-results.json` dan `e2e/w7-shapes-results.json`.

## Gerbang akhir

- `npm run lint`: **0 error**, 1 warning lama `postcss.config.mjs` yang sudah ada sebelum Fase W.
- `npm run build`: sukses, Next.js 16.2.9/Turbopack, 12 halaman, tanpa error build.
- `npm run test:unit`: seluruh test lulus, **0 gagal**, termasuk W7 edges 20/0, W7 shapes 23/0, P3 shape panel 30/0, dan U5 affordance 28/0.
- `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, 0 kegagalan. Tur W7: edges 23/0 dan shapes 28/0. Tur W4/W5: pengaturan 88/88 dan konsistensi 86/86. Regresi lama juga 0 gagal, termasuk `p11-regression` 50/0, `p11l-control-matrix` 54/0 dengan 1 skip kontekstual, dan `p11m-focus-audit` 28/0 dengan 3 skip kontekstual. Backend development dan alur OAuth smoke ikut lolos.
- Bukti browser W7 mencakup drag sambungan nyata, preview ortogonal, perubahan path saat node digeser, payload keempat sumber drag, 87 tombol bentuk semuanya `draggable` dan berukuran, drop dengan bounding box 60×140 serta outline lifeline yang sama dengan preview, nol error console dan halaman.
- Tidak ada overflow horizontal pada 375/768/1024/1440 px untuk tema gelap dan terang, dibuktikan oleh tur e2e W7.
- `git diff --check`: tidak ada whitespace error; hanya peringatan konversi LF→CRLF Git pada Windows. Status kerja bersih sebelum laporan ini ditulis.
- Backend development `http://localhost:8081/api/health` dan frontend `3000`/`3001` dalam keadaan `200` serta direstart dari build terakhir sebelum gerbang akhir.

## Yang sengaja tidak dibuat

- W7a tidak mengubah kunci atau perilaku pengaturan, tidak menambah kontrol mati, dan tidak mencampur copy Inggris baru.
- W7b tidak mengubah tipe edge lama, tidak menulis waypoint ke dokumen, dan tidak mengganti kontrak U5.
- W7c tidak membuang `style`/`data` pada entri Papan coret dan tidak mengubah selector yang dipakai tur lama.
- Tidak ada dependency baru, endpoint baru, migrasi/skema basis data, secret, data demo palsu, push, PR, review, atau merge. Backend yang dipakai hanya development `8081`.

## Yang belum teruji dan risikonya

- Pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh fisik, kapan ketik fisik, dan skor axe/WCAG otomatis belum teruji. Yang terukur adalah label ARIA, urutan fokus, keyboard, dan kontras token.
- Perbandingan pixel-for-pixel dengan draw.io belum dilakukan. Kesamaan yang dibuktikan adalah perilaku rute ortogonal bersudut bulat dan pengikutan node, bukan klaim visual identik.
- Saya tidak menilai estetika secara subjektif; tidak ada klaim "sudah cantik".
- Alur lengkap Google/GitHub OAuth masih bergantung pada callback development yang belum terdaftar di penyedia; ini keterbatasan lingkungan dan tidak diubah di W7.

## Cara melihat bukti

```
npm run lint
npm run test:unit
E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs
```

Hasil browser W7 ada di `e2e/w7-edges-results.json` dan `e2e/w7-shapes-results.json`. Catatan commit dan cara uji manual tiap bagian ada di `PROGRESS.md`.

## Status berhenti

Tidak ada langkah berikutnya dalam Fase W7. Berhenti di sini tanpa push, PR, review, atau merge.
