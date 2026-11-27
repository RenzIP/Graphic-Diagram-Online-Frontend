# PROGRESS — Penataan Kerangka Editor Setara draw.io

Branch: `editor-upgrade`. Dokumen aturan: `../gradiol-editor-drawio-layout.md`, `../gradiol-editor-upgrade.md`, `../gradiol-luxury-redesign-prompt.md`, `F0-PLAN.md`.
Rencana audit: `U0-PLAN.md`. Catatan ini diperbarui setiap sub-fase.

## Ringkasan urutan

U0 → U1 → U2 → U3 → U4 → **CHECKPOINT A** → F2a → F2b → **CHECKPOINT B** → F4b → F1 → U5 → U6 → U7 → **CHECKPOINT C** → F5 → F6 → F7.
F4b (`8fcaa36`) dan F5 (`39d3f96`) sudah ada sebelum urutan ini; tidak di-revert, hanya direkonsiliasi bila phase memerlukannya.

---

## U0 — Audit (selesai)

- **Commit:** U0 (hash final: `git log -1 --format=%h` setelah commit U0)
- **File:** `U0-PLAN.md`, `PROGRESS.md` (dokumen saja; tidak ada kode aplikasi yang diubah).
- **Hasil:** pemetaan menu → handler existing/baru + fase, daftar komponen, risiko regresi, keputusan Ctrl+D, rekonsiliasi F4b/F5, daftar BLOCKED.
- **Sengaja tidak ditampilkan:** menu untuk fitur F1/F6/BLOCKED, tombol Bagikan, tab halaman.
- **Verifikasi visual:** tidak ada browser/screenshot tool; tidak ada klaim tampilan/AA.
- **Berikutnya:** U1 — command registry + header dua baris + menu bar + status simpan.

---

## U1 — Command registry + header dua baris + menu bar (selesai)

- **Commit:** U1 (hash final: `git log -1 --format=%h` setelah commit U1).
- **File baru:** `lib/editor/commands.js`, `lib/editor/editorActions.js`, `lib/editor/uiPreferences.js`, `components/editor/MenuBar.js`, `test/test-u-commands.mjs`, `test/test-u-preferences.mjs`.
- **File diubah:** `components/editor/Toolbar.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`.
- **Hasil:** registry satu arah untuk menu/toolbar/palette; header 44px + toolbar 40px; menu Berkas/Sunting/Lihat/Susun/Ekstra/Bantuan dengan navigasi keyboard; status simpan bisa diklik; toggle panel bentuk/format/DSL/minimap, grid, tema, autosave, fullscreen, zoom fit; aksi lama lewat `editorActions` (history + broadcast tetap sama).
- **Keputusan:** `Ctrl+D` sekarang Duplikat; toggle DSL dipindah ke `Ctrl+Shift+D` (tombol dock dan menu tetap ada). Menu Ekstra memakai label `Autosave` (bukan "Pengaturan editor") agar tidak menjanjikan dialog yang belum ada. Bantuan sengaja dinonaktifkan sampai U7.
- **Sengaja tidak ditampilkan:** ekspor PDF/seleksi, Mermaid/.drawio, cetak, potong/salin/tempel umum, cari dokumen, smart guides, presentasi, tab halaman, Bagikan, palet perintah (U7/F1/F6/BLOCKED).
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 commands 17, U1 prefs 10). Regresi DSL/save-load tercakup test f3/f4a. Tidak ada verifikasi visual.
- **Berikutnya:** U2 — toolbar satu baris kontekstual (warna, gaya sambungan, waypoint, sisip, presets kontrol).

## U2 — Toolbar kontekstual + waypoint + zoom (selesai)

- **Commit:** U2 (hash final: `git log -1 --format=%h` setelah commit U2).
- **File baru:** `lib/editor/styleUpdates.js`, `test/test-u2-toolbar.mjs`.
- **File diubah:** `components/editor/Toolbar.js`, `components/edges/BaseEdge.js`, `lib/editor/editorActions.js`, `lib/editor/commands.js`, `lib/stores/document.js`, `lib/stores/preferences.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`.
- **Hasil:** sisip bentuk cepat, duplikat, warna isi/garis node, bayangan, warna/jenis sambungan, Reset rute, mode waypoint (klik edge → `edge.waypoints`, handle `data-gradiol-ui="true"`), tata letak dengan pilihan jenis, zoom input + preset + fit seleksi, collapse toolbar. Semua lewat `commands.js` → `editorActions.js` → store/history/broadcast yang sama.
- **Perbaikan data:** helper multi-update sekarang menulis `node.data.visual` / `node.data.groupId` secara bersarang (sebelumnya salah menjadi field top-level); style tetap top-level `style`. `moveNodeOrder` kini broadcast `replace_document` memakai pola `stepNodeOrder`; tombol inspector tidak diubah.
- **Catatan:** `preferences.waypointMode` hanya preferensi lokal, bukan field dokumen. Satu impor `./base` diselaraskan jadi `./base.js` agar modul dapat diimpor Node ESM untuk test.
- **Verifikasi:** lint 0 error (1 warning lama), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 17+10, U2 19). Regresi DSL/save-load tercakup f3/f4a/f4b/f5. Tidak ada verifikasi visual.
- **Berikutnya:** U3 — panel Bentuk: cari `/`, Papan coret, \"Dalam diagram ini\", accordion tersimpan, hapus UI palsu tombol Koneksi.

## U3 — Panel Bentuk ala draw.io (selesai)

- **Commit:** U3 (hash final: `git log -1 --format=%h` setelah commit U3).
- **File baru:** `lib/editor/shapeLibrary.js`, `components/editor/ShapeScratchpad.js`, `test/test-u3-shape-library.mjs`.
- **File diubah:** `components/editor/Sidebar.js`, `components/canvas/Canvas.js`, `lib/editor/uiPreferences.js`, `app/globals.css`.
- **Hasil:** kotak cari dengan shortcut `/`; Papan coret lokal (tambah seleksi, klik/drag untuk menambah node, hapus item, menyimpan style/data); \"Dalam diagram ini\" turunan read-only dari node dokumen; accordion kategori tersimpan dengan jumlah `tabular-nums`; dialog \"+ Bentuk lainnya\" dengan toggle library tersimpan; tooltip nama + ukuran default. Tombol \"Koneksi\" ber-`alert` dihapus (UI palsu). Tidak ada shape/registry baru.
- **Perbaikan:** `Canvas.handleDrop` kini menerima snapshot opsional `style`/`data`/`width`/`height` dari drag Papan coret; drag library biasa tetap hanya `type`/`label`, jalur `documentStore.addNode` tidak berubah.
- **Verifikasi:** lint 0 error (1 warning lama), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 17+10, U2 19, U3 24). Tidak ada verifikasi visual/responsive/AA.
- **Berikutnya:** U4 — preset gaya 48 swatch, bagian lipat, Sunting/Salin/Tempel/Gaya Default, inspector kontekstual; tombol depan/belakang tetap ada.

## U4 — Panel Format ala draw.io (selesai)

- **Commit:** U4 (hash final: `git log -1 --format=%h` setelah commit U4).
- **File baru:** `lib/editor/stylePresets.js`, `components/editor/inspector/CollapsibleSection.js`, `test/test-u4-format-panel.mjs`.
- **File diubah:** `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeStyleSection.js`, `components/editor/inspector/ObjectSection.js`, `components/editor/inspector/sharedControls.js`, `lib/editor/uiPreferences.js`, `lib/editor/editorActions.js`, `components/editor/Sidebar.js`, `components/canvas/Canvas.js`, `lib/utils/geometry.js`, `app/globals.css`.
- **Hasil:** tab Gaya/Teks/Susun/Properti dengan underline aksen (tab `object` F4a tetap ada); 48 preset (6 halaman × 8) dari palet token yang sama, diterapkan lewat satu `documentStore.updateNodes` = satu undo; bagian Isi/Garis/Efek/Properti kustom bisa dilipat dan statusnya lokal; dropdown Sunting membuka tab Properti dan mengarahkan fokus ke Tautan/Tooltip/properti kustom yang sudah ada; Salin/Tempel Gaya tetap ada; "Gaya default" disimpan lokal dan hanya dipakai node baru (node lama tidak diubah). Inspector tetap kontekstual node/edge/kanvas, multi-seleksi memakai "Campuran"; tombol depan/belakang di tab Susun tidak diubah.
- **Perimeter:** `node.data.perimeter` (0–40 px) benar-benar menggeser titik sambung edge di geometri, termasuk handle tersemat dan self-loop; field lama tanpa perimeter tetap identik. Tidak ada field top-level baru; round-trip API mempertahankan nilai di `properties`.
- **Verifikasi:** lint 0 error (1 warning lama), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 17+10, U2 19, U3 24, U4 31). Regresi DSL/save-load tercakup f3/f4a/f4b/f5 dan test U4. Tidak ada verifikasi visual/responsive/kontras AA.
- **Berikutnya:** CHECKPOINT A — berhenti, lapor ringkas, tunggu kata "lanjut" sebelum F2a.

## CHECKPOINT A — selesai

- Semua sub-fase U0–U4 selesai dan ter-commit. Checkpoint dilaporkan; user meminta lanjut ke F2a.

## F2a — Registry + render shape existing (selesai)

- **Commit:** F2a (`572484f`).
- **Lingkup:** kuota tujuh kategori yang sudah ada diisi tanpa kategori baru. Pencarian sinonim/Recent/Favorit dan kategori wireframe/org/mindmap/sticky sengaja ditunda ke F2b.
- **File baru:** `lib/utils/shapeRegistry.js`, `lib/utils/shapePaths.js`, `test/test-f2a-shapes.mjs`.
- **File diubah:** `lib/utils/constants.js`, `components/editor/Sidebar.js`, `lib/utils/shapes.js`, `lib/utils/nodes.js`, `lib/utils/geometry.js`, `components/nodes/ShapeNode.js`, `lib/dsl/serializer.js`, `lib/dsl/transformer.js`.
- **Hasil:** 121 type id baru (Umum 25, Flowchart 25, UML 30, ERD 10, BPMN 40, Cloud/Jaringan 30, Konektor 15; total 169 unik). Semua id additif, type id lama tidak diganti. Tiap id punya path SVG lokal, ukuran default, ikon 24px, label Indonesia, perimeter yang memakai geometri siluet yang sudah ada, dan token DSL `\w+` yang round-trip lewat serializer/parser/transformer tanpa mengubah format data.
- **Perbaikan render:** `star` kini memakai jari-jari horizontal/vertikal terpisah sehingga tidak keluar dari bounding box 120×60; `arrow-left`/`arrow-right` akhirnya menggambar panah blok nyata, bukan kotak. Marker dalam BPMN/ERD/UML digambar sebagai path tambahan milik shape (bukan elemen UI), jadi tidak menambah field dokumen dan tidak menyentuh selector ekspor.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 17+10, U2 19, U3 24, U4 31, F2a 34). Test F2a memeriksa kuota path/ukuran/ikon, batas bounding box,DSL round-trip 121 tipe, dan regresi token lama. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim 375/768/1024/1440px, dark/light, atau kontras AA.
- **Catatan lingkungan:** lint pertama gagal ENOSPC pada cache npm di C:; diulang dengan cache/TEMP di `D:\gradiol-temp` dan lolos. Bukan kegagalan kode.

## F2b — kategori baru + pencarian + Recent/Favorit (selesai)

- **Commit:** F2b (commit ini; lihat `git log -1 --format=%h`).
- **File baru:** `lib/utils/shapeRegistryF2b.js`, `test/test-f2b-shape-library.mjs`.
- **File diubah:** `lib/utils/shapeRegistry.js`, `lib/utils/shapePaths.js`, `lib/utils/constants.js`, `lib/editor/shapeLibrary.js`, `lib/editor/uiPreferences.js`, `components/editor/Sidebar.js`, `components/editor/ShapeScratchpad.js`, `components/nodes/ShapeNode.js`, `app/globals.css`.
- **Hasil:** 46 type id additif: wireframe/mockup 27, organisasi 6, mind map 7, catatan tempel 6. `NODE_SHAPES` dan `ALL_SHAPES` (169) tidak diubah; `ALL_SHAPE_REGISTRIES` hanya untuk navigasi UI. Pencarian mencakup id, token DSL, sinonim Inggris/Indonesia, dan label tampilan lintas pustaka. Recent (maks. 12) dan Favorit (maks. 24) berupa daftar id di `localStorage` dengan `try/catch`, bukan field dokumen. Klik bentuk menambah node di tengah viewport yang terlihat; drag payload membawa ukuran asli sehingga preview kanvas memakai bounding box yang sama. Warna sticky memakai token CSS saat render, tanpa menulis `style`/`data`.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56, color 25, duplicate 12, f4b 45, f5 36, U1 17+10, U2 19, U3 24, U4 31, F2a 34, F2b 55). Test F2b memeriksa kuota/path/batas/ikon, alias pencarian, persistensi Recent/Favorit, konversi tengah viewport, payload ukuran, round-trip save/load tanpa field baru, dan 46 token DSL. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim 375/768/1024/1440px, dark/light, atau kontras AA.

## CHECKPOINT B — selesai

- F2b ter-commit. Menunggu kata "lanjut" sebelum F4b.

## F4b — rekonsiliasi Susun dengan registry/toolbar/inspector (selesai)

- **Commit:** F4b (commit ini; lihat `git log -1 --format=%h`). Implementasi asal tetap `8fcaa36`; phase ini hanya merekonsiliasi dengan kerangka U1–U4.
- **File baru:** `test/test-f4b-reconcile.mjs`.
- **File diubah:** `lib/editor/commands.js`, `lib/utils/nodeArrange.js`, `lib/stores/selection.js`, `components/editor/Toolbar.js`, `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeArrangeSection.js`, `components/editor/inspector/ObjectSection.js`, `app/globals.css`. `lib/editor/editorActions.js` dipakai ulang tanpa perubahan.
- **Perbaikan:** `assignGroup` tidak dipakai langsung oleh inspector karena patch-nya akan menulis `groupId` top-level; inspector kini memanggil `groupSelected()` yang menulis `node.data.groupId` lewat `updateNodes` satu batch. Align/distribute, satu langkah z-order, depan/belakang, rotasi absolut via patch yang sama, flip, sembunyi, kunci, grup/lepas grup lewat aksi bersama; tombol "Bawa ke depan" dan "Kirim ke belakang" tetap ada di tab Susun. `stepNodeOrder` kini mengembalikan array yang sama pada batas sehingga tidak membuat entri undo kosong. Perintah Susun yang hanya mengubah node tidak aktif untuk seleksi edge saja, dengan fallback `hasSelection` untuk konteks lama. Toolbar mendapat popover "Susun objek" yang memakai id registry yang sama dengan menu; tidak ada tombol baru untuk fitur yang belum ada. Impor `./base.js` di `selection.js` diselaraskan agar test Node ESM dapat mengimpor aksi editor.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56+25, f4b 45, f4b-reconcile 27, f5 36, U1 17+10, U2 19, U3 24, U4 31, F2a 34, F2b 55). Test baru memeriksa enablement registry, batas without-undo, `groupId` di `node.data`, hide/lock, dan round-trip save/load tanpa field top-level baru. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim responsive, dark/light, atau kontras AA.
- **Berikutnya:** F1 — interaksi inti; berhenti dan tunggu kata "lanjut".

## F1 / U5 / U6 / U7 / F5 / F6 / F7 — (belum)
