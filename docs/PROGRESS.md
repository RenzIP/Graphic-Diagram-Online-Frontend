# PROGRESS — Penataan Kerangka Editor Setara draw.io

Branch: `editor-upgrade`. Dokumen aturan: `../../gradiol-editor-drawio-layout.md`, `../../gradiol-editor-upgrade.md`, `../../gradiol-luxury-redesign-prompt.md`, `F0-PLAN.md`.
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

- **Commit:** `8a80ea3`. Implementasi asal tetap `8fcaa36`; phase ini hanya merekonsiliasi dengan kerangka U1–U4.
- **File baru:** `test/test-f4b-reconcile.mjs`.
- **File diubah:** `lib/editor/commands.js`, `lib/utils/nodeArrange.js`, `lib/stores/selection.js`, `components/editor/Toolbar.js`, `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeArrangeSection.js`, `components/editor/inspector/ObjectSection.js`, `app/globals.css`. `lib/editor/editorActions.js` dipakai ulang tanpa perubahan.
- **Perbaikan:** `assignGroup` tidak dipakai langsung oleh inspector karena patch-nya akan menulis `groupId` top-level; inspector kini memanggil `groupSelected()` yang menulis `node.data.groupId` lewat `updateNodes` satu batch. Align/distribute, satu langkah z-order, depan/belakang, rotasi absolut via patch yang sama, flip, sembunyi, kunci, grup/lepas grup lewat aksi bersama; tombol "Bawa ke depan" dan "Kirim ke belakang" tetap ada di tab Susun. `stepNodeOrder` kini mengembalikan array yang sama pada batas sehingga tidak membuat entri undo kosong. Perintah Susun yang hanya mengubah node tidak aktif untuk seleksi edge saja, dengan fallback `hasSelection` untuk konteks lama. Toolbar mendapat popover "Susun objek" yang memakai id registry yang sama dengan menu; tidak ada tombol baru untuk fitur yang belum ada. Impor `./base.js` di `selection.js` diselaraskan agar test Node ESM dapat mengimpor aksi editor.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua test lulus (geometry 17, ascii 2 skenario, f3 55, f4a 56+25, f4b 45, f4b-reconcile 27, f5 36, U1 17+10, U2 19, U3 24, U4 31, F2a 34, F2b 55). Test baru memeriksa enablement registry, batas without-undo, `groupId` di `node.data`, hide/lock, dan round-trip save/load tanpa field top-level baru. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim responsive, dark/light, atau kontras AA.
- **Berikutnya:** F1 selesai di bawah.

## F1 — interaksi inti (selesai)

- **Commit:** `366b151`.
- **File baru:** `lib/utils/snap.js`, `lib/utils/bounds.js`, `lib/utils/clipboard.js`, `components/editor/ContextMenu.js`, `components/editor/LayersPanel.js`, `test/test-f1-interactions.mjs`.
- **File diubah:** `lib/stores/selection.js`, `lib/editor/editorActions.js`, `lib/editor/commands.js`, `lib/editor/uiPreferences.js`, `components/editor/Toolbar.js`, `components/editor/PropertyPanel.js`, `components/canvas/Canvas.js`, `components/nodes/NodeItem.js`, `components/edges/BaseEdge.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`.
- **Seleksi & navigasi:** Ctrl/Cmd+klik kini menambah/menghapus seleksi node/edge; drag kotak pada kanvas kosong memilih node dan edge (Shift/Ctrl/Cmd untuk menambah); `Ctrl+A`, “pilih tipe yang sama”, dan `Tab`/`Shift+Tab` memakai aksi bersama. Drag multi-node memindahkan semua node tak-terkunci dalam satu history gesture, sedangkan `Esc` mengembalikan posisi dan membatalkan seleksi.
- **Pan/zoom/grid:** Space+drag dan tombol tengah melakukan pan; `Ctrl+wheel` tetap zoom ke kursor; preset 50/100/200%, zoom manual, Fit konten, dan Fit seleksi tetap tersedia. Grid sudah ada; toggle/snap kini benar-benar dipakai saat drag, resize, drop, dan panah. Smart guides digambar sebagai overlay UI-only (`data-gradiol-ui="true"`) dan tidak disimpan ke dokumen.
- **Clipboard & keyboard:** Potong/Salin/Tempel memakai payload localStorage lintas-tab dengan id baru dan offset +20; edge yang kedua ujungnya ikut disalin turut diremap. `Ctrl+D` menduplikat node beserta edge terpilih. Panah menggeser 1 px / `Shift`+panah 10 px, `Delete`/`Backspace`, `F2`/`Enter`, `Esc`, dan `Tab` kini aktif di kanvas tanpa membajak input/textarea/DSL. Tombol **Bawa ke depan** dan **Kirim ke belakang** tetap ada di inspector dan panel lapisan.
- **Menu & panel:** registry memuat perintah Sunting baru, Snap, Panel Lapisan, dan menu konteks node/edge/kanvas yang memanggil id perintah yang sama dengan menu/toolbar. Panel Lapisan menampilkan node termasuk yang tersembunyi, dengan kendali tampil/sembunyi, kunci, naik/turun, depan/belakang; status panel disimpan lokal. Tidak ada rute/URL, backend, API, env, auth, atau dependency baru; tidak ada field dokumen/top-level baru.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk F1 52/52, F4b-reconcile 27/27, F4b 45/45, F3 55/55, F4a 56+25, F5 36/36, F2a 34/34, F2b 55/55, U1–U4 lulus. Test baru memeriksa snap/guides murni, marquee, clipboard lintas-tab, history satu gestur, registry/menu konteks, dan round-trip DSL tanpa field baru. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim responsive 375/768/1024/1440, dark/light, atau kontras AA.
- **Berikutnya:** U5 selesai di bawah.

## U5 — affordance kanvas (selesai)

- **Commit:** `ba6f71c`.
- **File baru:** `lib/utils/affordance.js`, `components/editor/StatusBar.js`, `test/test-u5-affordance.mjs`.
- **File diubah:** `components/nodes/NodeItem.js`, `components/canvas/Canvas.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`.
- **Panah hover:** empat panah aksen muncul saat kursor di atas shape (`data-gradiol-ui="true"`); klik membuat node bertipe sama di arah itu plus edge lewat `addNode`/`addEdge` dalam satu `beginBatch`/`endBatch`; seret panah memakai `canvasStore.startConnection` sehingga edge dibuat alur koneksi yang sudah ada ke shape tujuan. Node terkunci tidak menampilkan affordance.
- **Titik koneksi & rotasi:** titik koneksi hover aksen sudah dipakai ulang tanpa perubahan format. Handle rotasi hanya muncul pada seleksi node setelah F4b; drag handle menulis `node.data.visual.rotation` lewat `buildVisualUpdates` satu gestur, `Esc` mengembalikan sudut awal, dan handle tidak tampil untuk node terkunci.
- **Latar/grid & status bar:** warna latar, tema, ukuran grid, dan toggle grid sudah mengikuti inspector kanvas/Lihat; tidak ada perubahan format data. Status bar 24px menampilkan jumlah seleksi, zoom, koordinat kursor (`tabular-nums`, dikirim dari kanvas lewat event `gradiol:cursor`), dan status koneksi kolaborasi.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk U5 28/28, F1 52/52, F4b-reconcile 27/27, F4b 45/45, F3 55/55, F4a 56+25, F5 36/36, F2a 34/34, F2b 55/55, U1–U4 lulus. Test baru memeriksa builder panah, satu entri undo, rotasi di `node.data.visual`, registry `view.grid`, dan round-trip DSL tanpa field baru. Tidak ada backend/API/route/env/auth/dependency baru; tidak ada verifikasi visual/screenshot/browser; tidak ada klaim responsive 375/768/1024/1440, dark/light, atau kontras AA.
- **Berikutnya:** U6 selesai di bawah.

## U6 — DSL tetap ada, ditata lebih baik (selesai)

- **Commit:** `4983f09`.
- **File baru:** `test/test-u6-dsl.mjs`.
- **File diubah:** `components/editor/DslEditor.js`, `lib/editor/uiPreferences.js`, `lib/editor/commands.js`, `app/globals.css`.
- **Dock bawah:** header 36 px berisi judul, dot status sinkron, `Auto apply`, `Apply`, dan `Tutup`. Pegangan resize menyimpan tinggi terakhir (120–500 px, dibulatkan) ke `localStorage` `gradiol-editor-ui` lewat kunci `dslHeight` dengan `try/catch`; tinggi ini tidak pernah masuk dokumen. Font mono dan gutter nomor baris redup tetap ada. Parser, serializer, dan merger tidak diubah: penanda error per baris tidak ditambahkan karena parser tidak menghasilkan informasi baris, dan pewarnaan token (opsional) tidak dipalsukan.
- **Menu:** `Ekstra → Edit DSL` dengan `Ctrl+Shift+D` dan `Lihat → Panel DSL` memanggil aksi `toggleDslPanel` yang sama. Label Berkas kini menyebut impor JSON/DSL, impor ASCII, dan ekspor DSL/JSON/gambar sesuai aksi yang memang sudah berfungsi; ekspor ASCII tidak ditambahkan karena belum tersedia.
- **Regresi:** mengetik DSL lalu `Apply` mengubah node/edge kanvas; mengubah kanvas mengubah teks DSL melalui serializer; status `modified`/`synced` tetap bekerja. `Apply` mempertahankan posisi/ukuran, gaya F4a, rotasi U5, serta tipe/gaya/waypoint/marker edge F3 tanpa field top-level baru; round-trip simpan/muat DSL lulus.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk U6 36/36, U5 28/28, F1 52/52, F4b-reconcile 27/27, F4b 45/45, F3 55/55, F4a 56+25, F5 36/36, F2a 34/34, F2b 55/55, U1–U4 lulus. Test baru memeriksa clamping/preferensi lokal, registry menu, arah sinkronisasi DSL, dan properti visual yang tidak tertimpa. Tidak ada backend/API/route/env/auth/dependency baru; tidak ada verifikasi visual/screenshot/browser; tidak ada klaim responsive 375/768/1024/1440, dark/light, atau kontras AA.
- **Berikutnya:** U7 selesai di bawah.

## U7 — Poles dan verifikasi (selesai)

- **Commit:** `9a8a717`.
- **File baru:** `components/editor/CommandPalette.js`, `components/editor/ShortcutSheet.js`, `lib/editor/keyboardNav.js`, `test/test-u7-polish.mjs`.
- **File diubah:** `app/(app)/editor/[id]/page.js`, `app/globals.css`, `components/editor/PropertyPanel.js`, `components/editor/Sidebar.js`, `components/editor/Toolbar.js`, `lib/editor/commands.js`.
- **Command palette:** tombol toolbar dan `Ctrl+K` membuka palette yang memakai `searchCommands()` dari registry yang sama dengan menu. Pencarian mencakup label, grup, dan shortcut; hanya perintah yang `enabled` yang tampil. Panah/Home/End memilih, Enter menjalankan, Esc menutup.
- **Bantuan:** menu `Bantuan → Pintasan keyboard` dan `?` membuka sheet berisi `KEYBOARD_SHORTCUTS` plus shortcut registry; tombol palette ikon memakai `aria-label` dari `title`, dan `:focus-visible` sudah ada pada elemen editor.
- **Navigasi keyboard:** helper murni `nextArrowIndex`/`arrowStep` dipakai toolbar, panel bentuk, dan inspector untuk panah dengan wrap-around; input/textarea/contenteditable tidak dicuri.
- **Layout:** panel samping menjadi drawer sementara pada layar sempit lewat atribut `data-mobile-drawer` yang hanya ada saat drawer terbuka; preferensi desktop tidak berubah, scrim menutup drawer, Esc menutupnya. CSS mencakup breakpoint 1279/1023/767 px dan token teks editor yang lebih kuat untuk tema gelap maupun terang (token global tidak diubah).
- **Test:** `test-u7-polish.mjs` (34/34) memeriksa registry palette/cheat sheet, serialisasi preferensi lokal tanpa field dokumen, “Dalam diagram ini” yang tetap diturunkan dari dokumen, preset gaya satu batch undo, dan wrap navigasi panah. Test lama tidak diubah.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk U7 34/34, U6 36/36, U5 28/28, F1 52/52, F4b 27/27 + 45/45, F3 55/55, F4a 56+25, F5 36/36, F2a 34/34, F2b 55/55, U1–U4 lulus. Tidak ada backend/API/route/env/auth/dependency baru, tidak ada field dokumen baru. Tidak ada verifikasi visual/screenshot/browser; tidak ada klaim terukur untuk 375/768/1024/1440 px, dark/light, atau kontras AA.
- **Berikutnya:** CHECKPOINT C selesai; F5 direkonsiliasi di bawah.

## F5 — Rekonsiliasi tata letak otomatis & template (selesai)

- **Commit:** `e8052fb` (F5 lama `39d3f96` tetap ada, tidak di-revert atau diduplikasi).
- **File baru:** `test/test-f5-reconcile.mjs`.
- **File diubah:** `components/editor/Toolbar.js`, `lib/editor/commands.js`, `lib/editor/uiPreferences.js`.
- **Tanpa duplikasi fitur:** `autoLayout`, galeri template, dan `AUTO_LAYOUT_TYPES` lama tetap dipakai. Yang ditambahkan hanya penyatuan jalur: menu `Susun`, menu konteks kanvas, dan command palette kini memanggil `arrange.autoLayout` dari registry yang sama dengan toolbar; `file.templates` juga tetap lewat registry.
- **Pilihan tata letak:** dropdown toolbar menyimpan tipe terpilih ke `localStorage` `gradiol-editor-ui` (kunci `layoutType`) dengan `try/catch` dan divalidasi terhadap `AUTO_LAYOUT_TYPES`; nilai rusah/kedaluwarsa jatuh ke `hierarchical-tb`. Tidak ada field dokumen/top-level baru.
- **Gating jujur:** `arrange.autoLayout` hanya tampil bila `nodeCount >= 2` pada context baru; pemanggil lama tanpa `nodeCount` tetap berperilaku seperti sebelumnya. Toolbar sudah menonaktifkan tombol pada kondisi yang sama.
- **Regresi:** satu `applyAutoLayout` = satu entri undo untuk semua node; data/notes, `data.visual.rotation`, ukuran, dan tipe tidak berubah; simpan/muat serta `serializeToText` → `parseDSL` tetap lulus; template tetap satu `replaceDocument` yang bisa di-undo.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk F5 lama 36/36 dan F5 rekonsiliasi 31/31, U7 34/34, U6 36/36, U5 28/28, F1 52/52, F4b 27/27 + 45/45, F3 55/55, F4a 56+25, F2a 34/34, F2b 55/55, U1–U4 lulus. Tidak ada backend/API/route/env/auth/dependency baru; test lama tidak diubah. Tidak ada verifikasi visual/screenshot/browser dan tidak ada klaim responsive/dark-light/kontras AA.
- **Berikutnya:** F6 selesai di bawah.

## F6 — Cari, impor asing, ekspor seleksi, cetak, presentasi (selesai)

- **Commit:** `736de81`.
- **Keputusan pengguna:** untuk PDF, pengguna memilih **dialog cetak** (`window.print()` + CSS `@media print`), bukan `jspdf`. Menu diberi label jujur `Cetak / Simpan sebagai PDF`; tidak ada tombol “Ekspor PDF” yang hanya membuka dialog.
- **File baru:** `components/editor/FindBar.js`, `components/editor/ForeignImportModal.js`, `lib/editor/search.js`, `lib/utils/exportSelection.js`, `lib/utils/foreignImport.js`, `test/test-f6-features.mjs`.
- **File diubah:** `app/(app)/editor/[id]/page.js`, `app/globals.css`, `components/editor/Toolbar.js`, `lib/editor/commands.js`, `lib/utils/export.js`.
- **Cari:** `Sunting → Cari` dan `Ctrl+F` membuka bilah pencarian murni (`searchObjects`) untuk label node, catatan node, dan label edge. Enter/↑/↓ mengganti hasil dan seleksi dijalankan lewat `selectionStore`; Esc menutup. Tidak ada field dokumen baru.
- **Impor Mermaid/.drawio:** konverter tanpa dependency membaca subset flowchart Mermaid dan mxGraph XML lalu menghasilkan DSL, sehingga tetap memakai `parseDSL`/`transformAST`/`mergeDSL` yang lama. UI menyatakan keterbatasan sintaks secara terbuka. Hasil impor memakai satu `replaceDocument`.
- **Ekspor seleksi:** `Berkas → Ekspor seleksi` membuka dialog ekspor yang sudah ada dengan opsi “Hanya objek terpilih”. `selectionExportState` membuat subset data (edge tanpa kedua ujungnya dibuang); `export.js` menerima filter opsional dan menghapus group `data-gradiol-node-id`/`data-gradiol-edge-id` yang tidak dipilih setelah konversi label, sehingga selector ekspor lama tidak berubah untuk ekspor penuh.
- **Cetak:** `Berkas → Cetak / Simpan sebagai PDF` memanggil `window.print()`; CSS cetak menyembunyikan chrome dan `[data-gradiol-ui='true']` serta membiarkan permukaan kanvas tercetak. Tidak ada dependency PDF baru.
- **Mode presentasi:** `Lihat → Mode presentasi` menambahkan kelas `is-presentation` yang menyembunyikan toolbar/panel/status; Esc atau tombol “Keluar presentasi” mengembalikan keadaan. Preferensi tersimpan tidak diubah.
- **Registry:** semua entri baru lewat `COMMANDS` yang sama dengan menu/palette; `file.exportSelection` hanya muncul saat ada seleksi dan `edit.find` hanya saat ada objek. Shortcut tetap unik.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk F6 41/41, F5 36/36 + 31/31, U7 34/34, U6 36/36, U5 28/28, F1 52/52, F4b 27/27 + 45/45, F3 55/55, F4a 56+25, F2a 34/34, F2b 55/55, U1–U4 lulus. Tidak ada backend/API/route/env/auth/dependency baru; test lama tidak diubah. Tidak ada verifikasi visual/browser/screenshot dan tidak ada klaim responsive/dark-light/kontras AA.
- **Berikutnya:** F7 — berhenti dan tunggu kata "lanjut".

## F7 — Poles, performa, kualitas (selesai)

- **Commit:** `1fd2e0b`.
- **File baru:** `lib/utils/raf.js`, `components/editor/CanvasStatusOverlay.js`, `test/test-f7-polish.mjs`.
- **File diubah:** `components/canvas/Canvas.js`, `components/nodes/NodeItem.js`, `components/edges/EdgeRenderer.js`, `lib/utils/geometry.js`, `lib/utils/labelLayout.js`, `lib/editor/commands.js`, `components/editor/MenuBar.js`, `components/editor/ContextMenu.js`, `components/editor/CommandPalette.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`.
- **Performa:** scheduler frame baru memakai `requestAnimationFrame` di browser (fallback timer di Node/SSR) dan menggabungkan pointer, wheel, serta gesture node menjadi satu tugas per frame; `flush()` dipakai sebelum batch history ditutup. `EdgeRenderer` kini membangun indeks bundle sambungan dalam satu lintasan O(E) lewat `getEdgeBundleIndexes`, dengan fallback ke helper lama; cache rute/label lama tetap dipakai dan diberi statistik read-only untuk test. Benchmark 300 node/299 edge menghasilkan geometri dan label tanpa mutasi dokumen; waktunya hanya dicatat sebagai informasi, bukan threshold.
- **Aksesibilitas:** setiap entri `COMMANDS` memiliki `ariaLabel` turunan label + shortcut, dan dipakai oleh MenuBar, ContextMenu, serta CommandPalette. Shortcut registry/cheat sheet tetap unik, semua aksi tetap dapat dijangkau lewat palette, dan tidak ada shortcut baru yang dipalsukan.
- **Empty/loading/error:** overlay kanvas UI-only (`data-gradiol-ui="true"`) untuk kondisi memuat, kosong, dan gagal memuat. Tombol “Coba lagi” hanya muncul untuk kegagalan muat yang benar-benar bisa diulang; data lokal yang rusak jatuh ke template bawaan tanpa tombol palsu.
- **Regresi:** test F7 baru 63/63 memeriksa scheduler, beban 300 node, cache rute/label, snap/align/distribute, semua `AUTO_LAYOUT_TYPES`, routing, round-trip DSL dengan `perimeter`/`visual.rotation`/waypoint, audit registry/shortcut/`aria-label`, status overlay, undo/redo, serta batas `replaceRemote` yang tidak menulis history.
- **Verifikasi:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses 1 worker, semua `test/*.mjs` lulus, termasuk F7 63/63, F6 41/41, F5 36/36 + 31/31, U7 34/34, U6 36/36, U5 28/28, F1 52/52, F4b 27/27 + 45/45, F3 55/55, F4a 56+25, F2a 34/34, F2b 55/55, U1–U4 lulus. `git diff --check` tidak menemukan whitespace error (hanya peringatan konversi LF→CRLF). Tidak ada backend/API/route/env/auth/dependency baru; test lama tidak diubah; tidak ada field dokumen/top-level baru. Tidak ada verifikasi visual/browser/screenshot dan tidak ada klaim responsive 375/768/1024/1440, dark/light, atau kontras AA.
- **Berikutnya:** urutan U0 → U1 → U2 → U3 → U4 → CHECKPOINT A → F2a → F2b → CHECKPOINT B → F4b → F1 → U5 → U6 → U7 → CHECKPOINT C → F5 → F6 → F7 selesai. Berhenti dan tunggu kata "lanjut" bila ada pekerjaan lanjutan.

## T0 — Diagnosis enam regresi browser (tahap diagnosis, belum ada perbaikan aplikasi)

- **Metode:** dokumen aturan dibaca ulang; `git status --short` bersih dan `git log --oneline -20` diverifikasi di HEAD `44d7ed5`. Uji browser sungguhan dijalankan memakai `playwright-core` yang dipasang sebagai devDependency dan Microsoft Edge yang sudah terpasang (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`), tanpa mengunduh browser. Rute `/editor/demo` terbuka lewat `middleware.js` sehingga tidak ada login/kata sandi yang diminta atau disimpan. Probe DOM, klik menu, dan `elementFromPoint` dijalankan dari `e2e/` pada viewport 1440x900; tidak ada screenshot yang diambil.
- **Batas jujur:** temuan user dianggap nyata dan memang tervalidasi di browser. Item yang belum diuji setelah perbaikan akan diberi catatan `"belum teruji di browser"` di commit T terkait.

### Akar 1 — Kategori sidebar berisi angka tetapi kosong (T1)

- `components/editor/Sidebar.js:221` memakai `matchesShapeQuery` sebagai filter grid pada `:430`. `lib/editor/shapeLibrary.js:29` mengembalikan `false` untuk `needle === ''`, sehingga query kosong menyaring semua shape. Header pada `:423` sengaja memakai panjang registri tanpa filter, jadi angka 25/30/40 tetap tampil.
- Browser: kategori "Dasar 25" dan "Flowchart 25" memiliki `aria-expanded="true"`, grid `display:grid`, tetapi `renderedButtons: 0`. "Dalam diagram ini 3" normal karena jalur berbeda.
- Regresi masuk di `436dfaa` (F2b). Test lama hanya menguji `filterShapeCategories` dengan matcher stub (`test/test-u3-shape-library.mjs:42-44`) dan `matchesShapeQuery` dengan needle non-kosong (`test/test-f2b-shape-library.mjs:117-128`), sehingga tidak pernah menguji grid saat query kosong.
- Arah perbaikan: pakai selector daftar `filterShapesByQuery` (sudah benar di `shapeLibrary.js:36-40`) untuk item dan jumlah, biarkan predikat `matchesShapeQuery` tidak diubah.

### Akar 2 — Menu tidak bisa dibuka (T2)

- `app/globals.css:2016` memberi `.editor-menu-bar` `overflow-x:auto`; CSS memaksa `overflow-y:auto`, sehingga bar setinggi 27 px menjadi scroll container yang memotong `.editor-menu-dropdown` (`position:absolute`, `top:calc(100% + 0.375rem)`, `z-index:60`) pada `:2048-2061`.
- Browser: klik "Berkas" mengubah `aria-expanded` menjadi `true` dan dropdown ada di DOM dengan 9 item, tetapi `elementFromPoint` di tengah item pertama jatuh ke `.editor-control-group` baris kedua, bukan ke item menu. Ini membuktikan clipping, bukan handler mati.
- Sekunder: `components/editor/MenuBar.js:108-114` menolak klik bila semua command tersaring oleh `enabled(context)`, sehingga "Sunting" dan "Susun" tampak mati pada dokumen tanpa seleksi.
- Test lama hanya membaca source sebagai teks (`test/test-f7-polish.mjs:36-39`); tidak ada uji DOM/hit-test.
- Arah perbaikan: hilangkan clipping pada bilah menu (atau portal dropdown) dan jangan samakan grup dengan nol item aktif sebagai tombol mati.

### Akar 3 — Kontrol header lama hilang (T3)

- Perbandingan `git show 39d3f96:components/editor/Toolbar.js` dengan HEAD: undo/redo, rata kiri/tengah/kanan, zoom masuk/keluar, dan ikon import masih ada, tetapi dipindahkan U1 ke baris alat kedua (`components/editor/Toolbar.js:472-473`, `:562-567`, `:591-616`, `:622-625`). Satu-satunya kontrol lama yang benar-benar hilang adalah tombol persentase zoom yang bisa diklik untuk reset 100%; sekarang menjadi input `.editor-zoom-input` bernilai `100` tanpa tanda `%` (`:593-600`) plus chevron preset (`:614`).
- Tema terang/gelap tidak pernah berupa tombol header lama; `handleTheme` (`:257`) hanya terpasang sebagai command `view.themeToggle` (`:322`) dan muncul di menu Lihat. Jika ingin tombol header, itu harus tombol nyata ke command yang sudah ada, bukan UI palsu.
- Avatar "N daring" dan status "Tersimpan" bergantung state: `components/collaboration/PresenceBar.js:9` return null bila tidak ada kolaborator, dan `Toolbar.js:402-405` hanya menampilkan "Tersimpan" setelah `lastSavedAt`. Demo tanpa kolaborasi dan belum disimpan karena itu menampilkan "Belum disimpan" serta tanpa avatar. Ini bukan regresi dan tidak boleh dipalsukan.
- Arah perbaikan: kembalikan tombol persentase zoom yang benar-benar menyetel 100%, pastikan kontrol lama tetap dapat ditemukan/dijangkau pada layout baru, dan biarkan status/presence mengikuti state nyata.

### Akar 4 — Inspector Kanvas menampilkan `var(--canvas)` mentah (T4)

- `components/editor/inspector/CanvasSection.js:45` mengirim string literal `var(--canvas)` sebagai nilai field saat preferensi kosong. `components/editor/inspector/sharedControls.js:162-183` (`ColorField`) meneruskannya ke `normalizeColor` (`lib/utils/nodeStyle.js:147-152`) yang hanya menerima hex, sehingga swatch jatuh ke `#ffffff` sementara text input menampilkan token mentah. Tidak ada resolver CSS var di jalur inspector. Pola sama ada di `EdgeSection.js:41` (`var(--text-muted)`).
- Browser demo tidak membuka panel Format secara default, jadi gejala ini diverifikasi lewat rantai kode dan nilai preferensi `canvasBackground: ''` (`lib/stores/preferences.js:13`), bukan lewatcreenshot.
- Arah perbaikan: pisahkan nilai tersimpan dari tampilan, resolusi warna token setelah mount, dan kembalikan preferensi ke `''` saat "bawaan tema" dipilih.

### Akar 5 — Label "Email" menimpa "Google atau GitHub" (T5)

- `lib/utils/labelLayout.js:50-51` membuat kandidat geser hanya `{ x, y }`; `toBox` (`:12-24`) memakai `width || 0`/`height || 0`, jadi kotak kandidat berukuran 0x0. `placed.push(chosenBox)` (`:60`) juga menyimpan titik, bukan rectangle. Collision pass membandingkan titik center, bukan ukuran label.
- Simulasi sesuai diagram user (edge dari node `user` sama, `step`, `sourceHandle:'left'`, `labelOffset:0.3`): "Email" lebar 44.5 dan "Google atau GitHub" lebar 129 berada di y sama dengan jarak center 38.7 px, sehingga rectangle akhir bertumpang tindih.
- Pendukung: offset 22 px lebih kecil dari `height 20 + padding 4 = 24`, sehingga assertion `>= 20` di `test/test-f3-edges.mjs:95` mengunci hasil yang masih bertabrakan; fallback `:57-58` menyimpan kandidat terakhir yang tetap tabrakan; ukuran layout `EdgeRenderer.js:36-37` berbeda dari render `BaseEdge.js:47-51` saat `labelFontSize` diubah; `EdgeHandleRenderer.js:180-189` masih memakai `labelPoint` mentah. Wiring layout sudah benar (`EdgeRenderer.js:47,60` → `BaseEdge.js:22`), jadi bukan bug pemanggilan.
- Arah perbaikan: kandidat membawa ukuran penuh, offset mengikuti padding, fallback tidak memilih kandidat yang tabrakan, dan satu fungsi ukuran label dipakai layout serta render.

### Akar 6 — Overlay Next.js "1 Issue" (T6)

- Console browser menunjukkan hydration mismatch: server merender `<rect width="1200" height="700">`, client merender `900`/`740` pada viewport 1440x900.
- Sumbernya `components/canvas/Minimap.js:46-47`: `viewportWidth`/`viewportHeight` bercabang pada `typeof window` saat render. Cabang server dan client berbeda nilai, thus React menandai satu issue di dev overlay. Tidak ada `pageerror` lain.
- Arah perbaikan: nilai SSR deterministik dan ukuran viewport diambil setelah mount lewat effect/state lokal, tanpa field dokumen baru.

### Catatan lingkungan uji

- `playwright-core` ditambahkan hanya sebagai devDependency; skrip di `e2e/` tidak diimpor aplikasi dan tidak masuk bundle. Tidak ada dependency lain, tidak ada browser yang diunduh, tidak ada kredensial yang disimpan.
- Belum ada perbaikan kode aplikasi, test lama, atau field dokumen yang diubah pada T0. Berikutnya: T1 dengan satu commit, lalu berhenti dan laporkan.

---

## P0 — Persiapan, inventaris, dan infrastruktur uji (selesai)

- **Commit:** frontend `0533c4c`, backend `b36c23e` (hash dicatat dalam commit dokumentasi lanjutan sesuai pola yang sudah dipakai sebelumnya). Branch tetap `editor-upgrade`; `bridge/` pada repo backend sengaja tidak disentuh.
- **Hash awal:** `44d7ed5`. `git status` sebelum P0 memuat diagnosis T0, perbaikan T1 partial, `playwright-core`, dan skrip diagnosis; semuanya dipertahankan, tidak dibuang.
- **File diubah:** `CONTROLS.md` (baru), `RUNBOOK.md` (baru), `.env.e2e.example` (baru), `.gitignore`, `package.json`, `package-lock.json`, `e2e/env.mjs`, `e2e/control-tour.mjs`, `e2e/run-all.mjs`, `e2e/tour-results.json` dan output diagnosis sebelumnya, `PROGRESS.md`; backend: `docs/BACKEND-CHANGES.md` (baru), `cmd/e2eseed/main.go` (baru), `cmd/e2eseed/main_test.go` (baru), `.env.example` (hanya nama variabel baru). Perbaikan T1 pada `Sidebar.js`, `shapeLibrary.js`, dan `test/test-t1-sidebar-selection.mjs` **sengaja tidak dikomit di P0** dan akan masuk P1/K1.
- **Inventaris:** `CONTROLS.md` memuat menu + seluruh id command registry, header/toolbar, sidebar, inspector, kanvas, context menu, modal, shortcut, dan tabel pemetaan kontrol lama sebelum U1. Item yang belum ada diberi status jujur `belum ada`, bukan tombol palsu.
- **Infra e2e:** `playwright-core` memakai Microsoft Edge terpasang lewat `executablePath`, fallback `channel: 'msedge'`/`chrome`; tidak ada browser yang diunduh. Konfigurasi lewat `.env.e2e` yang git-ignored; `.env.e2e.example` tidak memuat kata sandi. Semua artefak uji berada di `e2e/` di luar bundle.
- **Seed uji:** `go run ./cmd/e2eseed` membuat akun tetap `gradiol_e2e`, workspace, membership, project, dan dokumen contoh berisi dua edge berlabel dari node sumber yang sama. UUID tetap + `ON CONFLICT DO NOTHING`; idempoten dan tidak mengubah baris lama. Kata sandi uji hanya dibaca dari `E2E_SEED_PASSWORD`. Seed **belum dijalankan** terhadap database.
- **Backend:** B0 selesai dan ditulis di `docs/BACKEND-CHANGES.md` sebelum perubahan kode. Tidak ada endpoint/field/migrasi/auth/RBAC lama yang diubah. **Belum ada migrasi yang diterapkan**, sehingga gerbang backup `pg_dump` belum dipicu. Docker tidak tersedia di mesin ini (`docker` tidak dikenal): `docker compose up`, koneksi frontend-ke-backend, dan seed terhadap DB berjalan dinyatakan **belum teruji**.
- **Baseline browser nyata:** `node e2e/control-tour.mjs` pada Edge dan `http://localhost:3000/editor/demo` menghasilkan **24 lolos, 12 gagal, 2 dilewati**. Gagal: `chrome.user-select`, `overlay.no-issue`, `legacy.zoomPercent`, `header.save-status`, `inspector.no-raw-token`, `menu.Berkas`, `menu.Sunting`, `menu.Lihat`, `menu.Susun`, `menu.Ekstra`, `menu.Bantuan`, `console.no-error` (hydration mismatch Minimap). Dilewati: presence (tanpa kolaborasi aktif) dan pasangan label `Email`/`Google atau GitHub` (tidak ada di dokumen demo). Rincian: `e2e/tour-results.json`. Ini baseline yang diharapkan merah; perbaikannya masuk P1.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses (Next 16.2.9, Turbopack, 7 workers, 12 halaman statis); `npm run test:unit` → 24 file, 24/24 lulus (termasuk test T1 baru setelah perbaikan assertion selector); `go test ./...` → lulus termasuk 3 test `cmd/e2eseed`; `go build ./cmd/e2eseed` → lulus. `npm run test:all` tersedia dan menjalankan unit + tur browser tanpa `&&` shell.
- **Cara uji manual 3-5 langkah:**
  1. Jalankan `npm run dev`, buka `http://localhost:3000/editor/demo` di Edge/Chrome, tekan `/` dan pastikan pencarian bentuk fokus.
  2. Buka tiap kategori sidebar; pastikan jumlah pada header sama dengan jumlah tombol bentuk yang tampil dan klik satu bentuk menambah node.
  3. Klik enam label menu; semua dropdown harus terbuka dan item pertama benar-benar bisa diklik (tidak terpotong toolbar).
  4. Buka panel Format → Kanvas; warna latar harus menampilkan warna hasil resolve, bukan `var(--canvas)`.
  5. Tekan `F12` dan lihat Console; tidak boleh ada error hydration dari kode kita.
- **Langkah berikutnya:** P1/K1 — komit perbaikan K1 yang sudah ada di working tree, lalu lanjut K2–K7 dengan satu commit per sub-tugas; berhenti setelah P2 selesai.

---

## P1/K1 — Sidebar kategori kosong dan tombol bentuk mati (selesai)

- **Commit:** `88033b0`.
- **File diubah:** `components/editor/Sidebar.js`, `lib/editor/shapeLibrary.js`, `test/test-t1-sidebar-selection.mjs` (baru pada P0, dikomit di sini), `e2e/k1-sidebar.mjs` (baru), `e2e/k1-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** pemfilteran kategori memakai `matchesShapeQuery` yang mengembalikan `false` untuk query kosong, sehingga semua kategori tampil dengan jumlah 0 dan grid kosong. Selain itu `ShapeEntry` memanggil `onAdd(shape)` padahal `addShape(type, label)` menerima dua argumen; klik pada bentuk di kategori Terbaru/Favorit/Dasar menabrak error React `Objects are not valid as a React child` dan seluruh editor ikut mati. Ini ditemukan oleh tur browser K1, bukan hanya inspeksi kode.
- **Perbaikan:** `selectCategoryShapes` di `shapeLibrary.js` mengembalikan seluruh anggota kategori untuk query kosong/spasi dan tetap memfilter untuk query nyata. Header jumlah dan grid memakai satu sumber list yang sama. `ShapeEntry` kini mengirim `shape.type, shape.label` dan mendapat `data-testid` stabil; pencarian, tombol Kosongkan, kategori, favorit, dan drag payload lama tidak diubah.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 24/24 file lulus termasuk test T1 yang ditambah assertion `onAdd(shape.type, shape.label)`; `node e2e/k1-sidebar.mjs` pada Edge → **30 lolos, 0 gagal** (13 kategori: jumlah = item tampil, klik tiap kategori menambah node, pencarian menyaring/memulihkan, drag menambah node); `node e2e/control-tour.mjs` → tetap **24 lolos, 12 gagal, 2 dilewati** (tidak ada regresi; 12 gagal adalah K2–K6 + hydration yang belum diperbaiki). Backend tidak diubah pada K1; gerbang backend terakhir tetap lolos dari P0.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, kosongkan kolom `Cari bentuk`: 11+ kategori harus menampilkan jumlah dan tombol bentuk yang sama.
  2. Klik `Persegi` pada `Dasar`, lalu `Awal / Akhir` pada `Flowchart`: node bertambah, editor tidak error.
  3. Setelah node dibuat, buka `Terbaru` dan klik item pertamanya: node harus bertambah, bukan crash React.
  4. Ketik `process` di kolom cari: hanya bentuk relevan yang tersisa; hapus teks: semua bentuk kembali.
  5. Drag sebuah bentuk dari sidebar ke tengah kanvas: node baru muncul di posisi drop.
- **Langkah berikutnya:** P1/K2 — perbaiki dropdown menu ter-clip dan `user-select` pada chrome editor; sertakan uji hit-test browser nyata.

---

## P1/K2 — Dropdown menu terpotong dan pemilihan teks pada chrome (selesai)

- **Commit:** `c9a3b6a`.
- **File diubah:** `app/globals.css`, `components/editor/MenuBar.js`, `e2e/k2-menu.mjs` (baru), `e2e/k2-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** `.editor-menu-bar` memakai `overflow-x: auto`; ini menjadikan bar sebagai scroll container sehingga `.editor-menu-dropdown` ter-clip pada tinggi bar. Uji `elementFromPoint` menunjukkan klik pada item menu jatuh ke `.editor-control-group` di baris alat bawah. Chrome editor juga tidak memiliki `user-select: none`, jadi teks tombol bisa terseleksi saat mengklik cepat.
- **Perbaikan:** menu bar memakai `overflow: visible` (aturan scrollbar lama dihapus); `.editor-toolbar-shell` dan turunannya `user-select: none`, sementara `input`/`textarea` di dalamnya tetap `user-select: text`. Menu bar, trigger, dan item mendapat `data-testid` stabil sesuai `CONTROLS.md`; tidak ada label, shortcut, atau handler yang diubah.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 24/24 file lulus; `node e2e/k2-menu.mjs` pada Edge → **27 lolos, 0 gagal** (6 menu: buka, hit-test item, Escape, hover pindah grup, klik-luar, navigasi keyboard, viewport 900×700, tanpa page error); `node e2e/control-tour.mjs` → **31 lolos, 5 gagal, 2 dilewati** — perbaikan K2 menghilangkan 6 gagal menu + `chrome.user-select`, tanpa regresi. Lima gagal tersisa: hydration/overlay (K6), zoom `%` (K3), status simpan demo, warna mentah (K4). Backend tidak disentuh.
- **Cara uji manual 3-5 langkah:**
  1. Klik keenam label menu; dropdown harus tampil seluruhnya di atas toolbar dan item pertama benar-benar bisa diklik.
  2. Arahkan mouse dari `Berkas` ke `Sunting` saat menu terbuka: dropdown berganti ke `Sunting` tanpa perlu klik.
  3. Tekan `Escape` untuk menutup, lalu buka lagi dan klik kanvas: dropdown harus tertutup.
  4. Fokus trigger menu, tekan `ArrowDown`, `ArrowDown`, `Enter`: item menu menerima fokus dan aksinya berjalan.
  5. Klik berulang pada label menu dan pastikan teks tidak tersorot; klik kolom zoom lalu pilih teks dengan drag masih berfungsi.
- **Langkah berikutnya:** P1/K3 — kembalikan tombol persen zoom lama (klik = 100%) dan pastikan Preset+F2 alignment masih berfungsi.

---

## P1/K3 — Kontrol lama header dan toolbar (selesai)

- **Commit:** `09e87fd`.
- **File diubah:** `components/editor/Toolbar.js`, `app/globals.css`, `e2e/k3-legacy.mjs` (baru), `e2e/k3-results.json` (baru), `e2e/control-tour.mjs` (perbaikan pengambilan status simpan dari elemen nyata), `PROGRESS.md`.
- **Kontrol dipulihkan:** tombol `%` di samping input zoom kini benar-benar mengatur zoom ke 100% (`view.zoomReset`) dengan `aria-label="Atur zoom ke 100%"`; tombol tema terang/gelap ditambahkan ke toolbar (`view.theme`, sebelumnya hanya ada di menu); tombol langsung `Bawa ke depan`/`Kirim ke belakang` tersedia dengan disabled konteks. `Undo`, `Redo`, 6 tombol rata, impor, ekspor, dan status simpan sudah ada dan diverifikasi ulang. Presence sengaja tidak dipalsikan: tanpa koneksi kolaborasi, avatar tidak ditampilkan dan dinyatakan `skip` di uji.
- **Perbaikan uji:** `header.save-status` sebelumnya mengambil teks dari seluruh toolbar setelah tur kategori sehingga bisa kehilangan status; kini diambil dari `.editor-save-state` pada snapshot awal. Ini bukan pelonggaran: teks harus benar-benar `Belum disimpan`/`Tersimpan`/`Menyimpan...`.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 24/24 file lulus; `node e2e/k3-legacy.mjs` pada Edge → **23 lolos, 0 gagal, 1 dilewati** (presence tanpa kolaborasi); regresi `k1-sidebar.mjs` 30/30 dan `k2-menu.mjs` 27/27; `node e2e/control-tour.mjs` → **33 lolos, 3 gagal, 2 dilewati** — `legacy.zoomPercent` dan `header.save-status` kini lulus. Tiga gagal tersisa: K4 warna latar mentah, K6 hydration/overlay. Backend tidak disentuh.
- **Cara uji manual 3-5 langkah:**
  1. Ubah zoom ke 150% lewat kolom angka, lalu klik tanda `%`: tampilan kembali 100%.
  2. Klik `Zoom Out`/`Zoom In`: angka berubah sesuai arah, preset 50/75/100/125/150/200 masih berfungsi.
  3. Klik tombol tema di toolbar kanan: tema aplikasi berubah; klik lagi kembali.
  4. Tambah dua node, tekan `Ctrl+A`: tombol rata kiri/tengah/kanan, depan, dan belakang aktif; klik masing-masing tanpa error.
  5. Klik `Import Diagram`: modal unggah muncul, `Escape` menutupnya; status `Belum disimpan` terlihat di header dan tidak mengklaim `Tersimpan`.
- **Langkah berikutnya:** P1/K4 — resolve token warna kanvas menjadi warna tampilan tanpa mengubah nilai tersimpan, dan uji tombol "Kembalikan ke bawaan".

---

## P1/K4 — Warna latar kanvas menampilkan token mentah (selesai)

- **Commit:** `e37e69f`.
- **File diubah:** `lib/utils/colorDisplay.js` (baru), `components/editor/inspector/CanvasSection.js`, `components/editor/inspector/sharedControls.js`, `test/test-k4-color-display.mjs` (baru), `e2e/k4-canvas-color.mjs` (baru), `e2e/k4-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** `CanvasSection` memakai `'var(--canvas)'` sebagai nilai field ketika preferensi kosong, sehingga kotak hex menampilkan token CSS, bukan warna. Swatch tidak bisa merepresentasikan token dan tombol reset mengikuti nilai tampilan, bukan nilai tersimpan.
- **Perbaikan:** utilitas `colorToHex`/`resolveColorForDisplay` mengubah hex/rgb menjadi hex kanonik dan me-resolve `var(--...)` dari `getComputedStyle(document.documentElement)`. Nilai tersimpan tetap kosong/apa adanya; hanya tampilan yang di-resolve setelah mount (SSR dan hydration aman). `ColorField` kini menerima `displayValue` terpisah, memiliki draft lokal saat mengetik, dan swatch memakai warna hasil resolve. Tombol `Kembalikan ke bawaan` mengikuti nilai tersimpan dan tetap menghapus preferensi.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 25/25 file lulus (18 assertion baru); `node e2e/k4-canvas-color.mjs` pada Edge → **10 lolos, 0 gagal** (hex tampilan/swatch, input kustom, reset, update setelah ganti tema, tanpa page error); regresi K1 30/30, K2 27/27, K3 23/23 + 1 skip; `node e2e/control-tour.mjs` → **34 lolos, 2 gagal, 2 dilewati** — `inspector.no-raw-token` kini lulus. Dua gagal tersisa keduanya K6 (hydration/overlay). Backend tidak disentuh.
- **Cara uji manual 3-5 langkah:**
  1. Buka Inspector → Kanvas pada `/editor/demo`; kolom `Hex Warna latar kanvas` harus berisi `#...`, bukan `var(--canvas)`.
  2. Ketik `#123456`, tekan `Tab`: swatch dan warna latar kanvas berubah, tombol `Kembalikan ke bawaan` aktif.
  3. Klik `Kembalikan ke bawaan`: kolom kembali ke warna default tema, tombol redup.
  4. Ganti tema terang/gelap dari toolbar: warna default yang tampil ikut berubah tanpa menulis preferensi latar baru.
  5. Simpan/refresh: nilai tersimpan tidak berubah ketika hanya melihat default (tidak ada normalisasi paksa ke data dokumen).
- **Langkah berikutnya:** P1/K5 — perbaiki tabrakan label `Email`/`Google atau GitHub` pada `Flowmap user` dengan fixture dua edge dari satu sumber.

---

## P1/K5 — Tabrakan label edge dari satu sumber (selesai)

- **Commit:** `c373796`.
- **File diubah:** `lib/utils/labelLayout.js`, `lib/utils/edgeLabelSize.js` (baru), `components/edges/EdgeRenderer.js`, `components/edges/BaseEdge.js`, `test/test-k5-label-collision.mjs` (baru), `e2e/k5-label-overlap.mjs` (baru), `e2e/k5-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** kandidat pergeseran label memakai kotak 0×0 karena `toBox(candidate)` tidak membawa `width`/`height`, sementara offset tetap 22 px lebih kecil dari tinggi label + padding (24 px), dan fallback menyimpan kandidat terakhir yang tetap bertabrakan. Layout mengira lebar `length * 6.5 + 12`, sedangkan SVG merender `length * fontSize * 0.6 + 12`; keduanya bisa berbeda saat `labelFontSize` diubah.
- **Perbaikan:** candidate box sekarang memakai ukuran label penuh; jarak langkah dihitung dari `height + 2 * padding` sehingga satu langkah benar-benar bebas tabrakan; bila semua kandidat terhalang node, dipilih kotak dengan total overlap terkecil, bukan kandidat terakhir. Ukuran label dipindahkan ke `getEdgeLabelSize` dan dipakai bersama oleh pas collision (`EdgeRenderer`) dan render SVG (`BaseEdge`). Fungsi tetap murni: tidak menulis balik ke dokumen, cache memoization tidak berubah.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 26/26 file lulus (10 assertion baru, test F3/F7 lama tetap lulus); `node e2e/k5-label-overlap.mjs` pada Edge dengan fixture DSL dua edge dari node `user` → **4 lolos, 0 gagal** (kedua label hadir, tumpang tindih 0 px², terpisah vertikal, tanpa page error); regresi K1 30/30, K2 27/27, K3 23/23 + 1 skip, K4 10/10; `node e2e/control-tour.mjs` → 34 lolos, 2 gagal, 2 dilewati (dua gagal tersisa K6). Backend `go test ./...` lulus, tidak ada perubahan backend.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, tekan `Ctrl+Shift+D`, ganti DSL dengan fixture dua edge dari node `user` berlabel `Email` dan `Google atau GitHub`, klik `Apply`.
  2. Tutup panel DSL: kedua label harus terlihat terpisah, tidak ada teks yang menimpa kotak label lain.
  3. Geser salah satu node agar label masih berdekatan: label otomatis pindah ke baris lain, bukan menimpa.
  4. Ubah `Ukuran font label` salah satu edge di Inspector → jarak antarlabel ikut menyesuaikan karena layout dan render memakai ukuran yang sama.
  5. Simpan dan refresh: posisi label tetap hasil perhitungan visual; tidak ada field dokumen baru yang ditulis.
- **Langkah berikutnya:** P1/K6 — hilangkan hydration mismatch Minimap dan Next.js dev overlay `1 Issue` tanpa mengubah ukuran kanvas yang tersimpan.

---

## P1/K6 — Hydration mismatch Minimap / overlay Next.js (selesai)

- **Commit:** 37b50c (ix(editor): make Minimap render deterministic across SSR and hydration).
- **File diubah:** `components/canvas/Minimap.js`, `test/test-k6-minimap.mjs` (baru), `e2e/k6-hydration.mjs` (baru), `e2e/k6-results.json` (baru), `e2e/run-all.mjs` (jalankan seluruh test unit + browser), `PROGRESS.md`.
- **Akar masalah:** `Minimap.js` memilih `viewportWidth`/`viewportHeight` dari `typeof window` saat render. Server menghasilkan `1200×700`, client pertama menghasilkan ukuran jendela nyata `900×740`, sehingga React menandai atribut `rect` tidak cocok, memunculkan console error dan badge `1 Issue` di dev overlay.
- **Perbaikan:** render awal memakai konstanta deterministik yang sama di server dan client. Ukuran jendela nyata dibaca di `useEffect` setelah mount dan diperbarui pada event `resize`; listener dibersihkan saat unmount. Tidak ada field dokumen atau preferensi baru.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `npm run test:unit` → 27/27 file lulus (7 assertion baru); `node e2e/k6-hydration.mjs` pada Edge → **6 lolos, 0 gagal** (tanpa issue overlay, tanpa console/page error, ukuran minimap sesuai jendela setelah mount); `node e2e/control-tour.mjs` → **36 lolos, 0 gagal, 2 dilewati** — `overlay.no-issue` dan `console.no-error` kini lulus. Regresi K1 30/30, K2 27/27, K3 23/23 + 1 skip, K4 10/10, K5 4/4. Backend `go test ./...` lulus tanpa perubahan backend.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo` di Edge dan pastikan tidak ada badge `1 Issue` di pojok kanan bawah overlay Next.js.
  2. Buka DevTools → Console: tidak ada pesan hydration mismatch maupun atribut server/client yang berbeda.
  3. Lihat minimap di kiri bawah kanvas: kotak viewport mengikuti ukuran jendela setelah halaman termuat.
  4. Ubah ukuran jendela browser: kotak viewport minimap menyesuaikan tanpa error.
  5. Simpan/refresh: tidak ada preferensi atau field dokumen baru yang muncul hanya karena perbaikan ini.
- **Langkah berikutnya:** P2 — verifikasi kerangka UI lengkap (header dua baris, toolbar, menu, status bar, dock DSL, panel bentuk/format, context menu, palette) dan tutup tabel pemetaan kontrol lama di `CONTROLS.md`.

---

## P2 — Kerangka UI lengkap setara draw.io (selesai)

- **Commit:** 30bf3be (	est(e2e): verify draw.io-style editor shell and expand gate runner).
- **File diubah:** `e2e/p2-shell.mjs` (baru), `e2e/p2-results.json` (baru), `e2e/run-all.mjs` (menjalankan seluruh test unit dan seluruh test browser `k*` dan `p*`), `CONTROLS.md`, `PROGRESS.md`.
- **Ruangan yang diverifikasi:** header baris 1 (kembali, judul, chip tipe, status simpan, menu bar, koneksi/presence nyata, Ekspor, Simpan), toolbar baris 2, panel Bentuk, panel Format, dock DSL, status bar, minimap, context menu klik kanan, dan command palette `Ctrl+K`. Panel kiri/kanan dapat dibuka/ditutup dari toolbar tanpa kehilangan handler. Context menu benar-benar menjalankan perintah registry (`Pilih semua` mengubah jumlah seleksi di status bar). Palette mencari perintah dari registry yang sama dan menjalankannya dengan `Enter`. Tidak ada overflow horizontal pada 375/768/1024/1440 px.
- **Status `CONTROLS.md`:** baris yang sudah dibuktikan ditandai **berfungsi** (K1–K6 dan P2). Item yang memang belum ada (dialog pengaturan, rename/duplicate dokumen dari menu, selectNodes/selectEdges/clearSelection, rotate90, template di Ekstra, panduan/Tentang, minimap interaktif, ekspor PDF langsung) tetap dinyatakan **belum ada** dan menjadi cakupan P3–P11. Presence dan kolaborasi dua tab tetap **belum teruji** karena backend/Docker tidak tersedia; tidak ada avatar palsu.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `node e2e/run-all.mjs` → 27/27 file unit lulus dan seluruh browser test lulus: `control-tour` **36 lolos, 0 gagal, 2 dilewati**, K1 30/30, K2 27/27, K3 23/23 + 1 skip, K4 10/10, K5 4/4, K6 6/6, `p2-shell` **21 lolos, 0 gagal**; backend `go test ./...` lulus. Saat gerbang P2 ditemukan `run-all.mjs` hanya menjalankan `control-tour` karena regex filter terlalu sempit (`k1-sidebar.mjs` tidak cocok); filter diperbaiki dan dijalankan ulang hingga semua skrip browser tercatat. Regresi diagram lama, DSL dua arah, dan simpan/refresh tercakup oleh test F/U lama yang tetap lulus. Kolaborasi dua tab **belum teruji**.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`: baris judul/menu dan baris toolbar terlihat, status bar di bawah menampilkan `0 dipilih`, zoom, koordinat, dan status koneksi `Lokal`.
  2. Klik tombol `Panel Bentuk` dan `Panel Format` di toolbar: masing-masing panel tampil/sembunyi; klik lagi untuk mengembalikan.
  3. Tekan `Ctrl+Shift+D`: dock DSL muncul dengan `Auto apply`, `Apply`, `Tutup`; tutup dengan shortcut yang sama.
  4. Klik kanan area kosong kanvas: context menu muncul; pilih `Pilih semua` dan perhatikan angka seleksi di status bar berubah.
  5. Tekan `Ctrl+K`, ketik `Rata tengah`, tekan `Enter`: palette menutup dan perintah dijalankan; narrowkan jendela ke 375 px tanpa scroll horizontal.
- **Langkah berikutnya:** Berhenti di checkpoint P2. Lanjut ke P3 hanya setelah perintah `lanjut` diterima; sebelum migrasi pertama, tampilkan perintah `pg_dump` dan tunggu `"backup selesai"`.

---

## P3 prasyarat — Backend development nyata, simpan→refresh, dan kolaborasi dua tab (selesai)

- **Commit:** frontend `fe03870` (test(e2e): prove real backend save and two-tab collaboration), backend `286a10e` (feat(backend): let e2e processes skip already-applied automigrate). Hash kedua commit dicatat di sini; commit dokumentasi ini menyusul sesuai pola yang sudah dipakai.
- **File diubah (frontend):** `next.config.js` (`NEXT_DIST_DIR` untuk server kedua), `eslint.config.js` (abaikan `.next-e2e`), `.gitignore`, `.env.e2e.example`, `.env.e2e.backend.example` (baru), `e2e/env.mjs` (`apiUrl`/`wsUrl` dan env file yang bisa dipilih), `e2e/backend-real.mjs` (baru), `e2e/backend-real-results.json` (baru), `e2e/run-all.mjs` (opt-in `E2E_BACKEND=1`), `components/editor/Sidebar.js`, `components/editor/Toolbar.js`, `components/editor/PropertyPanel.js`. Backend: `docs/BACKEND-CHANGES.md`, `app/app.go`, `app/app_test.go` (baru).
- **Harness nyata:** Docker CLI ditemukan di `C:\Users\Isep\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`. Seed `go run ./cmd/e2eseed` dijalankan **hanya** ke DB development lokal (`127.0.0.1:5432/gradiol`) dengan `SUPABASE_DATABASE_URL` di-overrides; verifikasi SQL: 1 user, 1 dokumen, 1 membership. Backend development berjalan di `8081` dengan `GRADIOL_SKIP_AUTOMIGRATE=1` (tidak ada migrasi/skema baru; default AutoMigrate tidak diubah). Frontend kedua berjalan di `3001` dengan `NEXT_PUBLIC_API_URL=http://localhost:8081` dan `NEXT_PUBLIC_WS_URL=ws://localhost:8081/ws`. Container backend `8080` yang memakai Supabase produksi **tidak dipakai** untuk uji tulis. Tidak ada `"backup selesai"` yang diperlukan karena tidak ada migrasi yang dijalankan.
- **Bukti uji nyata:** `e2e/backend-real.mjs` → **12 lolos, 0 gagal** (`e2e/backend-real-results.json`): login API, dua tab dengan token cookie+localStorage yang sama, status `Live`, presence 2 daring dengan avatar nyata (menutup skip `header.presence`), remote `add_node` dari tab 1 ke tab 2, klik `Simpan` → `Tersimpan`, verifikasi API memiliki 4 node, refresh → 4 node, label `Email`/`Google atau GitHub` tidak bertabrakan (menutup skip `labels.no-overlap`), tanpa page error. Dokumen seed dikembalikan ke konten awal di `finally` agar uji berulang.
- **Perbaikan yang diperlukan:** hidrasi gagal saat halaman asli (bukan demo) dibuka karena `Sidebar`, `Toolbar`, dan `PropertyPanel` membaca `localStorage` pada render pertama. Ketiganya sekarang merender deterministik dari `DEFAULT_UI_PREFERENCES`, lalu menerapkan preferensi lokal di `useEffect`. Tidak ada field dokumen/preferensi baru. Konfigurasi real-backend dipisah dari `.env.e2e` demi tur demo yang tetap stabil; `.env.e2e.backend` git-ignored dan contohnya tidak memuat kata sandi.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `go test ./...` → semua paket lulus; `E2E_BACKEND=1 node e2e/run-all.mjs` → 27/27 file unit lulus, `control-tour` **36 lolos, 0 gagal, 2 dilewati** (demo tetap jujur), K1 30/0, K2 27/0, K3 23/0 + 1 skip, K4 10/0, K5 4/0, K6 6/0, P2 21/0, `backend-real` **12/0**. Satu run antara gagal `header.save-status` karena HMR dev server saat file sedang diedit; diulang setelah file stabil dan lolos. Regresi diagram lama/DSL/simpan-refresh tetap tercakup test F/U lama dan backend-real.
- **Cara uji manual 3-5 langkah:**
  1. Pastikan backend dev `http://localhost:8081/api/health` dan frontend `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204` merespons; jangan gunakan `8080`.
  2. Salin `.env.e2e.backend.example` ke `.env.e2e.backend`, isi kredensial akun uji lokal, lalu jalankan `E2E_BACKEND=1 npm run test:all` (PowerShell: `$env:E2E_BACKEND='1'; npm run test:all`).
  3. Buka dokumen seed di dua tab Edge dengan akun `gradiol_e2e`; header kanan harus menampilkan `Live` dan jumlah presence 2 dengan avatar, bukan placeholder.
  4. Tambah satu bentuk di tab pertama; tab kedua harus menerima node yang sama tanpa refresh. Klik `Simpan`, refresh tab pertama, node tetap ada.
  5. Perbesar kanvas pada label `Email` dan `Google atau GitHub`; kotak keduanya tidak saling menimpa, lalu refresh: tidak ada field dokumen baru yang muncul.
- **Langkah berikutnya:** P3 - shape library/kuota/kategori/registry test sesuai `gradiol-final-completion.md` dan `gradiol-editor-drawio-layout.md`; jalankan gerbang penuh sebelum pindah ke P4.

---

## P3/a - Registry lengkap: path, ikon, ukuran, perimeter, tanpa fallback kotak (selesai)

- **Commit:** `1849271`.
- **File diubah:** `lib/utils/shapeRegistry.js`, `lib/utils/nodes.js`, `lib/utils/shapeCatalog.js` (baru), `test/test-p3-shape-registry.mjs` (baru), `PROGRESS.md`.
- **Akar masalah:** audit terhadap 215 tipe terdaftar menemukan `input-output` dan `interface` tidak punya ikon eksplisit sehingga `Sidebar` diam-diam menggambar kotak; 36 tipe lama bergantung pada ukuran generik 120×60; tidak ada uji Node yang menyapu seluruh registry; lookup ketat untuk tipe tidak dikenal tidak tersedia.
- **Perbaikan:** tabel ikon eksplisit (`LEGACY_ICON_PATHS`/`SHAPE_ICON_PATHS`/`getShapeIconPath`) kini mencakup semua 215 tipe, termasuk `input-output` dan `interface`. Semua ukuran default dibuat eksplisit (`LEGACY_SHAPE_SIZES` + `EXPLICIT_NODE_SIZES`) dengan nilai lama tidak berubah. `shapeCatalog.js` menyediakan `getRegisteredShapePath` yang mengembalikan `null` untuk id tidak terdaftar; renderer lama `getShapePath` sengaja mempertahankan kotak aman untuk dokumen lama, tetapi tidak ada tipe terdaftar yang jatuh ke fallback itu. Uji baru menyapu semua kategori, kuota, 48 id lama, lifeline (path garis 60×140, bukan kotak), awan generik, 26/40 marker BPMN, dan ketiadaan logo vendor.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `go test ./...` → semua paket lulus; `node --test test/test-p3-shape-registry.mjs` → **33 lolos, 0 gagal**. Gerbang penuh frontend/backend/browser dicatat di bagian P3/b.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, cari `Input / Output` dan `Interface` di panel Bentuk: keduanya menampilkan ikon masing-masing, bukan kotak polos.
  2. Tambah `Lifeline` dari kategori UML: bentuknya tiga garis vertical/horizontal, bukan persegi 60×140.
  3. Tambah `XOR gateway` dan `Start Timer` dari BPMN: keduanya punya marker dalam yang berbeda dari kotak task biasa.
  4. Buka kategori Cloud/Jaringan: 30 bentuk tampil dengan silhouette awan/generic, tanpa logo vendor.
  5. Simpan lalu refresh: id tipe lama tidak berubah dan node masih terbuka dengan ukuran semula.
- **Langkah berikutnya:** P3/b - pencarian nama kategori/sinonim, klik di tengah viewport, dan pratinjau drag ukuran asli.

---

## P3/b - Pencarian kategori, klik tengah viewport, pratinjau drag ukuran asli (selesai)

- **Commit:** `636b6af`.
- **File diubah:** `lib/editor/shapeLibrary.js`, `components/editor/Sidebar.js`, `test/test-p3-shape-panel.mjs` (baru), `e2e/p3-shape-library.mjs` (baru), `e2e/p3-results.json` (baru), `CONTROLS.md`, `PROGRESS.md`.
- **Akar masalah:** pencarian hanya memasukkan `type`, label, dan sinonim sehingga nama kategori (`Organisasi`, `Cloud / Jaringan`, `Mind Map`, `BPMN`) tidak cocok; `canvasViewport()` memakai `rect.left/top` absolute sementara `canvasStore` menyimpan pan relatif terhadap SVG, sehingga klik-tambah melenceng sebesar offset panel; belum ada uji browser yang membuktikan posisi tengah dan ukuran pratinjau drag.
- **Perbaikan:** `SHAPE_CATEGORY_NAMES`, `SHAPE_CATEGORY_SEARCH_ALIASES`, `matchesCategoryQuery`, `resolveCategorySearch`, dan `visibleCategoriesForQuery` ditambahkan secara aditif di `shapeLibrary.js`. Sidebar menampilkan seluruh pustaka yang namanya cocok sambil mempertahankan filter label/id/sinonim untuk query biasa. `canvasViewport()` sekarang memakai origin SVG (`left:0, top:0`) agar sesuai `screenToSvg`; fungsi `getViewportCenterPoint` lama tidak diubah sehingga test F2b lama tetap lulus. Uji browser nyata memverifikasi empat query kategori, klik lifeline tepat di tengah viewport, payload drag 60×140, dan pratinjau path lifeline yang sama.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `go test ./...` → lulus; `E2E_BACKEND='1'; node e2e/run-all.mjs` → **29/29 file unit lulus**, `control-tour` 36/0/2, K1 30/0, K2 27/0, K3 23/0 + 1 skip, K4 10/0, K5 4/0, K6 6/0, P2 21/0, **P3 12/0**, `backend-real` **12/0**. Regresi diagram lama, DSL, simpan→refresh, dan kolaborasi dua tab terhadap backend development tetap lulus.
- **Cara uji manual 3-5 langkah:**
  1. Di panel Bentuk ketik `Organisasi`: kategori Organisasi terbuka dengan 6 bentuk, kategori lain kosong; hapus query untuk memulihkan semua.
  2. Ketik `jaringan`: kategori Cloud/Jaringan terbuka dengan 30 bentuk; ketik `Mind Map` dan `BPMN` dan perhatikan hasil yang sesuai.
  3. Klik `Lifeline` di UML: node baru muncul tepat di tengah area kanvas yang terlihat, dengan ukuran 60×140.
  4. Seret `Lifeline` ke kanvas: bayangan berbentuk tiga garis 60×140 mengikuti kursor sebelum dilepas, bukan kotak generik.
  5. Zoom/menggeser kanvas lalu klik lagi: node tetap muncul di tengah viewport yang terlihat, bukan di koordinat tetap 200,150.
- **Langkah berikutnya:** P4 - interaksi inti F1/F4b (multi-seleksi, marquee, snap, smart guides, clipboard, rotasi nyata, undo per gesture) dengan gerbang penuh sebelum P5. Tidak ada migrasi/skema baru, sehingga perintah `pg_dump` dan `"backup selesai"` belum diperlukan.

---

## P4/a - Geometri rotasi/flip dan affordance mengikuti bentuk (selesai)

- **Commit:** `3291965`.
- **File diubah:** `lib/utils/geometry.js`, `lib/utils/bounds.js`, `lib/utils/affordance.js`, `components/nodes/NodeItem.js`, `components/edges/BaseEdge.js`, `test/test-p4-rotation-geometry.mjs` (baru), `PROGRESS.md`.
- **Akar masalah:** rotasi/flip hanya mengubah `transform` visual. Titik sambung edge, handle koneksi, hit-test handle terdekat, perimeter, marquee bounds, knob rotasi, dan panah hover masih memakai kotak axis-aligned, sehingga interaksi tidak mengikuti bentuk yang terlihat. U5 juga memakai helper lama yang kontraknya tidak boleh berubah.
- **Perbaikan:** helper `getVisualTransform`/`toShapeFrame`/`fromShapeFrame`/`hasVisualTransform` ditambahkan; `getShapeConnectionPoint`, `getHandlePoint`, `getNearestHandle`, `getBorderPoint`, dan `getShapePerimeterPoint` membungkus fungsi lama dan memetakan ke frame bentuk lalu kembali. Branch nol-transform eksak dipertahankan agar angka dokumen lama identik. `getNodeBounds` memakai bounding box silhouette yang diputar. `computeSnapGuides` kini juga punya guide equal-spacing visual-only. Helper U5 lama (`arrowHandle`, `buildAdjacentNode`, `buildAdjacentEdge`, `rotationHandlePoint`) sengaja tetap axis-aligned; varian `visual*` baru dipakai `NodeItem`. Arrow tip, selection border, resize handle, connector dot, rotation knob, dan editor teks mengikuti rotasi/flip. `BaseEdge` menutup editor label dengan `Esc` tanpa menimpa event global.
- **Gerbang:** `node --test test/test-p4-rotation-geometry.mjs` → **5 lolos, 0 gagal** (nol-transform eksak, rotasi 90°, flip horizontal, endpoint edge, dan affordance visual). `node --test test/test-u5-affordance.mjs` → **28 lolos, 0 gagal** (kontrak U5 lama tidak berubah). Gerbang lint/build/unit/browser/backend penuh dijalankan setelah seluruh kode P4 selesai dan dicatat di bagian P4/b.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, pilih node, seret knob putar: garis batas seleksi, empat titik resize, dan empat titik koneksi ikut berputar.
  2. Sambungkan sisi kanan node yang sudah diputar: edge mulai dari sisi yang terlihat, bukan dari sisi kotak lama.
  3. Aktifkan flip horizontal lalu arahkan koneksi ke sisi kanan visual: handle tersimpan tetap `left`, tetapi titiknya berada di sisi kiri pandangan.
  4. Seret node di antara dua node lain: dua garis panduan jarak sama muncul bersama snap biasa.
  5. Klik label edge, ketik, lalu tekan `Esc`: editor label tertutup dan nilai lama kembali tanpa error.
- **Langkah berikutnya:** P4/b - command registry salin/tempel gaya, nudge saat snap, Tab/fokus panel, zoom preset berjangkar, grup/drag satu riwayat, inspector typing satu undo, dan pembuktian browser nyata.

---

## P4/b - Interaksi inti, riwayat per gesture, dan bukti browser nyata (selesai)

- **Commit:** `98e9b1d`.
- **File diubah:** `app/(app)/editor/[id]/page.js`, `components/canvas/Canvas.js`, `components/editor/Toolbar.js`, `components/editor/inspector/sharedControls.js`, `lib/editor/commands.js`, `lib/editor/editorActions.js`, `lib/stores/canvas.js`, `test/test-p4-guides-and-style.mjs` (baru), `e2e/p4-interactions.mjs` (baru), `e2e/p4-results.json` (baru), `e2e/p4-undo-gestures.mjs` (baru), `e2e/p4-undo-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** `Salin gaya`/`Tempel gaya` hanya ada sebagai tombol inspector, bukan entri registry/menu; nudge dengan snap aktif bisa no-op karena pembulatan grid; Tab global mencuri fokus dari panel; zoom preset hanya mengubah `k` tanpa jangkar kursor; klik satu anggota grup tidak memilih seluruh grup; mengetik angka inspector menghasilkan satu entri undo per digit. Belum ada bukti browser untuk gestur inti P4.
- **Perbaikan:** `edit.copyStyle`/`edit.pasteStyle` ditambahkan ke registry dan dihubungkan ke `copyStyleSelection`/`pasteStyleSelection` lewat clipboard gaya lokal yang sama dengan inspector. Nudge jatuh ke satu langkah grid bila snap membuatnya no-op. Shortcut kanvas (Tab/arrow/F2/Enter) kini hanya aktif bila fokus ada di kanvas/body, sehingga navigasi keyboard panel tidak dicuri. `canvasStore.zoomTo` menambahkan preset berjangkar titik SVG terakhir yang dilacak di luar state agar tidak re-render toolbar setiap gerakan mouse. Klik anggota grup memilih seluruh grup dan drag grup menjadi satu batch undo. `SharedNumber`/`SharedSlider` mengelompokkan seluruh episode ketik/drag menjadi satu `documentStore.beginBatch()`/`endBatch()`.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/*.mjs` → **38/38 file lulus** (termasuk 5 test geometri P4/a dan 4 test P4/b); `node e2e/run-all.mjs` dengan `E2E_STRICT=1` → seluruh browser test lulus: `control-tour` **36/0/2**, K1 30/0, K2 27/0, K3 23/0 + 1 skip, K4 10/0, K5 4/0, K6 6/0, P2 21/0, P3 12/0, **P4 interaksi 15/0**, **P4 undo 14/0**; `$env:E2E_BACKEND='1'; node e2e/run-all.mjs` → sama plus `backend-real` **12/0**; `go test ./...` → lulus tanpa perubahan backend. Regresi diagram lama, DSL dua arah, simpan→refresh, dan kolaborasi dua tab tetap lulus. Tidak ada migrasi/skema baru.
- **Bukti browser nyata baru:** `e2e/p4-interactions.mjs` 15/0 membuktikan Shift/Ctrl toggle, marquee, `Ctrl+A`, Tab cycle vs fokus panel, nudge, `F2`+`Esc`, knob rotasi + satu `Ctrl+Z`, wheel zoom ke kursor, clipboard antar tab dengan payload tepat satu node, dan nol page error. `e2e/p4-undo-gestures.mjs` 14/0 membuktikan drag, resize, nudge, rotasi, ketik inspector, dan drag grup masing-masing satu undo.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`: Shift+Klik dan Ctrl+Klik node; lalu seret pada area kosong untuk marquee; `Ctrl+A` memilih semua.
  2. Tekan `Tab` pada kanvas untuk berpindah objek; lalu fokus tombol toolbar dan tekan `Tab` lagi: fokus berpindahnya normal, seleksi tidak berubah.
  3. Putar node lewat knob, lalu `Ctrl+Z` sekali: rotasi hilang. Seret/groupkan dua node, klik salah satu: keduanya terseleksi; seret lalu `Ctrl+Z` sekali: keduanya kembali.
  4. Di Inspector → Susun, ketik `777` pada `Posisi X` lalu tekan `Tab`; `Ctrl+Z` sekali mengembalikan nilai semula.
  5. Salin satu node dengan `Ctrl+C` di tab pertama, pindah ke tab kedua, tekan `Ctrl+V`: tepat satu node baru muncul dengan id berbeda; `Ctrl+wheel` menjaga titik di bawah kursor tetap diam.
- **Langkah berikutnya:** P4/c - tutup status `CONTROLS.md`, finalisasi hash/ringkasan bukti, lalu lanjut P5 (edge dan inspector) hanya setelah gerbang P4 hijau.

---

## P4/c - Dokumentasi status dan bukti final P4 (selesai)

- **Commit:** P4/c (hash dicatat setelah commit).
- **File diubah:** `CONTROLS.md`, `PROGRESS.md`.
- **Hasil:** hash P4/a `3291965` dan P4/b `98e9b1d` dicatat permanen. `CONTROLS.md` kini menandai baris kanvas/node/shortcut yang dibuktikan P4 sebagai **berfungsi**, memisahkan `copyStyle`/`pasteStyle` (berfungsi, P4) dari `editTooltip`/`editProperties` (masih **belum ada**), dan menambahkan ringkasan bukti 5/0 + 28/0 + 4/0 + 15/0 + 14/0 serta backend-real 12/0. Tidak ada klaim baru: fitur yang belum diuji tetap **teruji sebagian** atau **belum ada**.
- **Gerbang:** dokumentasi saja; seluruh gerbang kode P4 sudah dijalankan pada P4/b dan tetap hijau: lint 0 error / 1 warning lama, build sukses, 38/38 file unit, seluruh browser test `E2E_STRICT=1` lulus (termasuk P4 15/0 dan 14/0), `E2E_BACKEND=1` + `backend-real` 12/0, `go test ./...` lulus. Tidak ada migrasi/skema baru, jadi perintah `pg_dump` dan `"backup selesai"` tidak diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka `CONTROLS.md` dan cocokkan ringkasan P4 dengan angka pada `e2e/p4-results.json` (15/0) dan `e2e/p4-undo-results.json` (14/0).
  2. Pastikan baris `editor-menu-item-edit.copyStyle`/`.pasteStyle` bertanda **berfungsi**, sementara `.editTooltip`/`.editProperties` tetap jujur **belum ada**.
  3. Jalankan `node e2e/run-all.mjs` dengan `E2E_STRICT=1`: semua hasil JSON harus angka yang sama dengan ringkasan.
  4. Jalankan `$env:E2E_BACKEND='1'; node e2e/run-all.mjs`: `backend-real` tetap 12/0 tanpa mengubah dokumen seed secara permanen.
  5. Periksa `git log -3`: tiga commit P4 memiliki hash yang tercatat di atas dan `PROGRESS.md` ikut berubah di masing-masing commit.
- **Langkah berikutnya:** P5 - audit kelengkapan edge dan inspector (F3/F4a): routing lima gaya, waypoint, marker ujung, label geser, jump line opsional, radius/kelengkungan, serta field inspector "Campuran" satu batch undo. Gerbang penuh wajib diulang sebelum P6.

---

## P5/a — Routing lengkap, radius efektif, animasi, dan latar label (selesai)

- **Commit:** P5/a `2fa42e2`.
- **File diubah:** `lib/utils/constants.js`, `lib/utils/geometry.js`, `lib/utils/edgeVisuals.js` (baru), `lib/editor/commands.js`, `components/editor/MenuBar.js`, `components/editor/Toolbar.js`, `components/editor/PropertyPanel.js`, `components/editor/inspector/EdgeSection.js`, `components/edges/BaseEdge.js`, `components/canvas/Canvas.js`, `test/test-p5-routing-visuals.mjs` (baru), `PROGRESS.md`.
- **Akar masalah:** routing hanya ada di inspector/toolbar, bukan context menu; `Radius sudut` menampilkan 8 pada edge ortogonal yang dirender dengan radius 0; mengaktifkan `Garis bergerak` setelah pola `Solid` tersimpan sebagai `none` membuat animasi tidak terlihat; latar label memakai permukaan panel, bukan warna kanvas;dan straight legacy tidak menghindari node.
- **Perbaikan:** gaya `straight-avoid` ditambahkan secara aditif: `straight` lama tetap garis lurus persis seperti dokumen/test lama, sementara gaya baru memakai detour A* dengan segmen lurus. Tujuh perintah routing + reset rute masuk command registry dan context menu edge, tersembunyi dari menu bar tetapi tetap ada di palette. `getEffectiveEdgeCornerRadius` menampilkan nilai yang benar-benar dirender. `getAnimatedEdgePatch` menulis `5,5` saat animasi diaktifkan, dan renderer memakai `getEffectiveStrokeDasharray` sebagai jaring pengaman. Latar label dan `--canvas` kini mengikuti warna latar kanvas kustom. Toggle `Jembatan persilangan` sudah tersimpan di `style.jumpLine` untuk dirender di P5/b.
- **Gerbang:** `node --test test/test-p5-routing-visuals.mjs` → **28/0**; `node --test test/*.mjs` → **39 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk `control-tour` 36/0/2, K1–K6, P2, P3, P4 15/0 dan 14/0. Tidak ada perubahan backend atau skema, sehingga `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Pilih satu edge, klik kanan: menu konteks memuat tujuh gaya routing dan `Reset rute otomatis`, tanpa duplikat di menu bar.
  2. Ganti ke `Rute ortogonal`, lihat Inspector → Routing: `Radius sudut` menampilkan 0, sesuai bentuk siku yang dirender.
  3. Aktifkan `Garis bergerak`: garis menjadi putus-putus bergerak walaupun sebelumnya `Pola garis` bernilai Solid.
  4. Ubah warna latar kanvas lalu perhatikan latar label edge ikut menyatu dengan kanvas.
  5. Pilih `Lurus hindar node` pada edge yang melewati shape lain: garis memutar dengan segmen lurus; `straight` lama tetap lurus.
- **Langkah berikutnya:** P5/b — render jump line pada persilangan, titik koneksi tambahan pada node, dan uji unit baru untuk keduanya.

---

## P5/b — Jump line, titik koneksi tambahan, label selaras, dan satu undo per gestur (selesai)

- **Commit:** P5/b `78e6a3d`.
- **File diubah:** `lib/utils/edgeJumps.js` (baru), `lib/utils/edgeLabelLayout.js` (baru), `lib/utils/geometry.js`, `hooks/useGestureBatch.js` (baru), `components/edges/EdgeRenderer.js`, `components/edges/EdgeHandleRenderer.js`, `components/edges/BaseEdge.js`, `components/nodes/NodeItem.js`, `components/editor/inspector/NodeArrangeSection.js`, `components/editor/inspector/sharedControls.js`, `test/test-p5-jumps-and-handles.mjs` (baru), `test/test-p5-label-and-gestures.mjs` (baru), `e2e/p5-edges.mjs` (baru), `e2e/p5-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** jump line belum dirender; handle `Geser`/`Reset rute` menghitung ulang titik label mentah sehingga meleset setelah collision avoidance menggeser label; `SharedText`, `ColorField`, dan label inline menulis satu entri riwayat per ketukan; node hanya punya empat titik koneksi kartinal.
- **Perbaikan:** `getEdgeJumpMarks` menghitung jembatan persilangan secara visual dari polyline yang sudah dirender (hanya edge yang mengaktifkan toggle; tidak digandakan bila dua edge sama-sama aktif; tidak pernah ditulis ke dokumen). Titik koneksi tambahan disimpan sebagai rasio 0..1 di `node.data.customHandles`, mengikuti rotasi visual, tersedia di hit-test reconnect, dot kanvas, dan opsi `Awal`/`Akhir` inspector. `getEdgeLabelLayout` menjadi satu-satunya sumber posisi label untuk renderer **dan** handle. `useGestureBatch` dipakai oleh `SharedText`, `ColorField`, slider, dan label inline: satu entri undo untuk seluruh gestur, batch dibuka pada perubahan pertama (fokus tanpa edit tidak menyisakan riwayat kosong).
- **Gerbang:** `node --test test/test-p5-jumps-and-handles.mjs` → **18/0**, `test/test-p5-label-and-gestures.mjs` → **19/0**; `node --test test/*.mjs` → **41 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk `control-tour` 36/0/2, K1–K6, P2–P4, dan P5 **12/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend atau skema, jadi `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Pilih dua edge yang bersilang, aktifkan `Jembatan persilangan` pada keduanya: hanya satu jembatan yang terlihat, dan garis tetap tersambung.
  2. Pilih satu node → tab Susun → `Tambah titik koneksi`: dot tambahan muncul di kanvas dan menjadi opsi `Awal`/`Akhir` saat edge dipilih.
  3. Ketik beberapa karakter pada `Nama titik 1`, lalu `Ctrl+Z`: seluruh ketikan kembali dalam satu langkah.
  4. Terapkan diagram dengan dua label bertabrakan, pilih salah satu edge: tombol `Geser` berada tepat di atas label yang sudah digeser, bukan di tengah geometri mentah.
  5. Edit label edge secara inline lalu `Ctrl+Z`: label kembali utuh dalam satu langkah.
- **Langkah berikutnya:** P5/c — tutup status `CONTROLS.md` untuk F3/F4a, catat hash permanen, lalu lanjut P6 dengan gerbang penuh.

---

## P5/c — Penutup status F3/F4a (selesai)

- **Commit:** P5/c `b2f1e13`.
- **File diubah:** `CONTROLS.md`, `PROGRESS.md`.
- **Hasil:** hash P5/a `2fa42e2` dan P5/b `78e6a3d` dicatat permanen. `CONTROLS.md` kini menandai baris inspector edge, kanvas edge, dan menu konteks edge sebagai **berfungsi** (P5), dengan rincian bukti 28/0 + 18/0 + 19/0 + 12/0. Ringkasan status menambahkan gerbang penuh P5 (lint 0 error / 1 warning lama, build sukses, 41 file unit, seluruh browser test `E2E_STRICT=1` dan `E2E_BACKEND=1`, `go test ./...`). P11 tetap tercatat sebagai langkah penutup matrix; tidak ada klaim baru untuk fitur yang belum diuji.
- **Gerbang:** dokumentasi saja; seluruh gerbang kode P5 sudah dijalankan pada P5/b dan tetap hijau: lint 0 error / 1 warning lama `postcss.config.mjs`, build sukses, 41/41 file unit, `E2E_STRICT=1 node e2e/run-all.mjs` lulus (termasuk `control-tour` 36/0/2, K1–K6, P2–P4, P5 12/0), `E2E_BACKEND=1 node e2e/run-all.mjs` lulus + `backend-real` 12/0, `go test ./...` lulus. Tidak ada migrasi/skema baru, sehingga perintah `pg_dump` dan `"backup selesai"` tidak diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka `CONTROLS.md` dan cocokkan ringkasan P5 dengan angka pada `e2e/p5-results.json` (12/0).
  2. Pastikan baris `editor-edge-*`, `editor-edge-*` kanvas, dan `editor-context-menu` bertanda **berfungsi** (P5), bukan **teruji sebagian**.
  3. Pastikan `editor-export-format-pdf` masih **belum ada** (P7) dan interaksi minimap masih **belum ada** (P6): tidak ada status yang dinaikkan tanpa bukti.
  4. Jalankan `node e2e/p5-edges.mjs` dan verifikasi 12/0 dengan `E2E_STRICT=1`.
- **Langkah berikutnya:** P6 — interaksi minimap, panel lapisan, dan status bar; gerbang penuh wajib diulang, satu commit per sub-tugas, `PROGRESS.md` diperbarui tiap commit.

---

## P6/a — Auto-layout hierarki berbasis dagre, cakupan seleksi, dan undo satu langkah (selesai)

- **Commit:** P6/a `2555041`.
- **File diubah:** `package.json`, `package-lock.json`, `lib/utils/autoLayout.js`, `lib/editor/editorActions.js`, `test/test-p6-layout.mjs` (baru), `e2e/p6-layout.mjs` (baru), `e2e/p6-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** auto-layout F5 memakai pembagian level buatan sendiri sehingga tata letak hierarki tidak memakai mesin graph yang disetujui dan tidak bisa dibuktikan bebas tabrakan; selain itu `applyAutoLayout` selalu menyusun seluruh dokumen walaupun user sudah memilih beberapa node.
- **Perbaikan:** `dagre@0.8.5` (MIT, versi eksak) dipakai untuk mode `hierarchical-tb`, `hierarchical-lr`, dan `tree`; radial/sirkular/tidy tetap tanpa dependency. Dagre memberi peringkat dan urutan deterministik, dikonversi dari pusat ke `position` kiri-atas dan digeser ke origin dokumen lama. `applyAutoLayout` kini memakai seleksi multi-node bila ada dan hanya mempertimbangkan edge yang kedua ujungnya ikut terpilih; satu/no seleksi tetap mempertahankan perilaku lama. Tidak ada field dokumen baru yang ditulis.
- **Gerbang:** `node --test test/test-p6-layout.mjs` → **22/0** (termasuk 300 node dalam 134 ms); `node --test test/*.mjs` → **42 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk P6 **9/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend atau skema, jadi `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Klik kanvas kosong, tekan `Ctrl+A`, pilih `Hierarki kiri ke kanan` pada dropdown tata letak, lalu klik tombol auto-layout: node tersusun mengikuti arah edge tanpa tumpang tindih.
  2. Tekan `Ctrl+Z`: semua posisi kembali dalam satu langkah.
  3. Pilih dua node dengan klik + `Shift`-klik, pilih `Radial`, lalu jalankan auto-layout: hanya kedua node itu yang bergeser.
  4. Ubah mode ke `Pohon` dan jalankan lagi: kedalaman pohon tampil sebagai baris berbeda, data node tidak hilang.
  5. Simpan, refresh, dan buka DSL: posisi baru bertahan dan DSL tetap sinkron.
- **Langkah berikutnya:** P6/b — container/swimlane dengan collapse/expand dan tabel sederhana; gerbang penuh diulang sebelum commit berikutnya.

---

## P6/b — Kontainer/swimlane lipat dan tabel sederhana yang bisa diedit (selesai)

- **Commit:** P6/b `ab9fca2`.
- **File diubah:** `lib/utils/containers.js` (baru), `lib/utils/tableData.js` (baru), `components/nodes/NodeRenderer.js`, `components/nodes/ShapeNode.js`, `components/nodes/NodeItem.js`, `components/canvas/Minimap.js`, `lib/utils/edgeLabelLayout.js`, `components/editor/inspector/ObjectSection.js`, `components/editor/PropertyPanel.js`, `test/test-p6-structure.mjs` (baru), `e2e/p6-structure.mjs` (baru), `e2e/p6-structure-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** bentuk `container`/swimlane hanya gambar, tidak bisa melipat isi; tidak ada tabel yang benar-benar bisa diisi, sehingga wireframe `wireframe-table` hanya berupa grid statis 2×2.
- **Perbaikan:** `data.container`, `data.collapsed`, dan `data.parentId` bersifat opt-in pada `node.data`, sehingga diagram lama dengan bentuk bernama `container` tetap render identik. `getVisibleNodes` menyatukan filter `isNodeHidden` lama dengan keturunan kontainer yang dilipat (termasuk bersarang dan siklus), dan dipakai konsisten oleh kanvas, minimap, serta layout label edge. Toggle lipat pada node memakai `data-gradiol-ui="true"` dan menampilkan jumlah anggota; inspector menyediakan `Jadikan kontainer`, `Lipat isi`, dan `Induk kontainer`. Tabel `wireframe-table` kini merender sel SVG (tahan ekspor PNG/SVG/PDF) dengan default 2×2 untuk node lama; inspector mengatur baris (1–12), kolom (1–8), dan isi tiap sel. Semua perubahan lewat `documentStore` sehingga satu undo per aksi dan DSL apply/save mempertahankan field baru.
- **Gerbang:** `node --test test/test-p6-structure.mjs` → **16/0**; `node --test test/*.mjs` → **43 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk P6-layout **9/0** dan P6-structure **15/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend atau skema, jadi `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Cari `tabel` di library bentuk, klik bentuk **Tabel**, lalu pilih node itu: tab **Properti** menampilkan jumlah baris/kolom dan input sel.
  2. Ubah baris menjadi 3 dan isi sel B1K1; grid SVG bertambah dan teks tampil di node; `Ctrl+Z` mengembalikan satu perubahan.
  3. Pilih node lain, centang **Jadikan kontainer**, lalu pada node tabel pilih kontainer itu sebagai **Induk kontainer**.
  4. Klik toggle `−` di sudut kontainer: node tabel hilang dari kanvas/minimap dan badge berubah menjadi `+1`; klik lagi untuk membuka.
  5. Simpan, refresh, dan terapkan DSL: status kontainer, lipatan, dan isi tabel tetap ada.
- **Langkah berikutnya:** P6/c — perluas galeri template dan kunci tema; gerbang penuh diulang sebelum commit berikutnya.

---

## P6/c — Galeri template lengkap dan pratinjau tema render-only (selesai)

- **Commit:** P6/c `b9f56dd`.
- **File diubah:** `lib/utils/templates.js`, `lib/utils/templateGallery.js`, `components/editor/TemplateGalleryModal.js`, `app/globals.css`, `test/test-p6-templates.mjs` (baru), `e2e/p6-templates.mjs` (baru), `e2e/p6-templates-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** galeri baru memuat lima template sehingga flowchart, org chart, jaringan, BPMN, dan wireframe tidak bisa dipilih dari UI; tema diagram hanya bisa diatur lewat inspector dan tidak ada pratinjau yang membuktikan tema tidak menimpa warna manual.
- **Perbaikan:** menambahkan empat template baru (`orgchart`, `network`, `bpmn`, `wireframe`) dengan bentuk yang sudah terdaftar di registry P3; kelima id lama tidak diubah. Galeri kini menampilkan sembilan kartu (delapan sesuai spesifikasi + `usecase` lama) dengan thumbnail SVG berbasis geometri dan tombol pratinjau Quiet/Blueprint/Mono/Pastel yang menyimpan preferensi `diagramTheme`. Tema tetap hanya menyuntikkan default render `fill`/`stroke`; Quiet memakai palet lama tanpa override, dan tidak ada field gaya yang ditulis ke dokumen.
- **Gerbang:** `node --test test/test-p6-templates.mjs` → **42/0**; `node --test test/*.mjs` → **44 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk P6-templates **11/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend atau skema, jadi `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka menu **Galeri Template**: sembilan kartu tampil dengan pratinjau, termasuk Org chart, Jaringan, BPMN, dan Wireframe.
  2. Klik pratinjau **Blueprint**: tombol menjadi aktif dan preferensi tersimpan; node dengan warna manual tidak berubah.
  3. Klik kartu **BPMN**: kanvas berisi task/gateway/event BPMN; `Ctrl+Z` mengembalikan dokumen semula.
  4. Klik pratinjau **Mono**, lalu **Quiet**: status aktif berpindah dan palet lama kembali tanpa menulis gaya node.
  5. Simpan dan refresh; buka DSL untuk memastikan template dan tema tetap sinkron tanpa field baru.
- **Langkah berikutnya:** P6/d — tutup matriks `CONTROLS.md` untuk F5/F6 dan jalankan gerbang penuh; lalu P7 memakai `jspdf` versi eksak untuk unduhan PDF langsung.

---

## P6/d — Penutupan matriks kontrol F5/F6 (selesai)

- **Commit:** P6/d `9b416a8`.
- **File diubah:** `CONTROLS.md`, `PROGRESS.md`.
- **Akar masalah:** baris matriks untuk auto-layout, tabel/kontainer, galeri template, dan tema masih bertanda **teruji sebagian** walaupun P6/a–P6/c sudah membuktikannya; sebaliknya interaksi minimap keliru ditargetkan P6, padahal spesifikasi final menempatkannya di P7.
- **Perbaikan:** ringkasan status P6 ditambahkan dengan angka test nyata. Baris toolbar auto-layout, `arrange.autoLayout`, `file.templates`, inspector objek/tabel, tema kanvas/galeri, dan entri galeri dinaikkan menjadi **berfungsi** hanya jika ada bukti. Minimap tetap tampilan **berfungsi** tetapi interaksi **belum ada** dan diperbaiki menjadi target P7. Baris yang masih belum dibuktikan sengaja tidak dinaikkan. Bagian "Langkah berikutnya" kini merangkum P6 dan menyerahkan sisa item ke P7/P11.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/*.mjs` → **44 file lulus, 0 gagal**; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus (P6 9/0 + 15/0 + 11/0); `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend/skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka `CONTROLS.md` dan cocokkan ringkasan P6 dengan angka di `e2e/p6-results.json`, `p6-structure-results.json`, dan `p6-templates-results.json`.
  2. Pastikan baris auto-layout, kontainer/tabel, galeri, dan tema bertanda **berfungsi** dengan test yang disebut, bukan **teruji sebagian**.
  3. Pastikan baris minimap interaktif, PDF unduhan langsung, presentasi, cari, palette, dan cheat sheet tetap **belum ada** (P7).
  4. Pastikan tidak ada angka atau status yang diubah tanpa bukti test di direktori `test/` dan `e2e/`.
- **Langkah berikutnya:** P7 — pasang `jspdf` versi eksak untuk unduhan PDF langsung (item "Cetak" tetap memanggil dialog cetak), lalu minimap interaktif, presentasi, cari `Ctrl+F`, palette `Ctrl+K`, dan cheat sheet `?`; gerbang penuh diulang per commit.

---

## P7/a — Unduh PDF langsung via jspdf, opsi ekspor, salin gambar (selesai)

- **Commit:** P7/a `2c05f86`.
- **File diubah:** `package.json`, `package-lock.json`, `lib/utils/export.js`, `components/editor/Toolbar.js`, `app/globals.css`, `test/test-f6-features.mjs` (satu asersi usang diperbarui sesuai persetujuan pengguna), `test/test-p7-export.mjs` (baru), `e2e/p7-export.mjs` (baru), `e2e/p7-export-results.json` (baru), `PROGRESS.md`.
- **Keputusan & supersesi:** spesifikasi final P7 menggantikan keputusan F6 lama ("cetak saja, tanpa pustaka PDF"). Sesuai persetujuan, hanya baris `no PDF library was added` di `test-f6-features.mjs` yang diperbarui menjadi penjaga yang lebih ketat: `jspdf` ter-pin eksak dan PDF memakai jalur `exportPDF`, sementara seluruh asersi cetak/presentasi lama tetap utuh. Berkas `Cetak / Simpan sebagai PDF` masih memanggil `window.print()`, bukan unduhan.
- **Dependency:** `jspdf@4.2.1` (lisensi MIT, dicek dari `node_modules/jspdf/package.json`) ter-pin eksak tanpa `^`/`~`, dimuat malas lewat `import('jspdf')` hanya saat PDF diminta. `dagre@0.8.5` tidak berubah. Tidak ada dependency lain.
- **Akar masalah:** ekspor PNG/JPG/WebP/SVG menghardcode skala 2x dan margin 40px, tidak ada opsi latar/margin, tidak ada kartu PDF, dan "Salin sebagai gambar" belum ada. Menu `Cetak` sebelumnya satu-satunya jalur PDF.
- **Perbaikan:** `export.js` kini menerima opsi `{scale:1|2|3, background:null|#ffffff, margin:0..200}` dengan default yang persis sama seperti perilaku lama; JPG tetap selalu komposit putih. `exportPDF` merasterisasi SVG ke PNG lalu memakai `jsPDF` (satuan pt, 96px→72pt, orientasi mengikuti dokumen) dan `doc.save()`. `copyImageToClipboard` memakai `ClipboardItem` dan mengembalikan `false` plus toast jujur bila browser tidak mendukung. Toolbar menambah kartu `pdf`, kontrol skala/latar/margin dengan `data-testid`, tombol salin gambar, dan meneruskan `filter` ekspor seleksi ke semua format. Semua selector lama (`filterExportSelection(clone, selection)`, `data-gradiol-ui="true"`, marker node/edge, garis putus user) tetap ada.
- **Gerbang:** `node --test test/test-p7-export.mjs` → **22/0**; `node --test test/test-f6-features.mjs` → **43/0**; `node --test test/*.mjs` → **45 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk P7-export **11/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend/skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka **Ekspor Diagram**: kartu PNG/JPG/WebP/SVG/**PDF**/JSON/DSL tampil, plus kontrol Skala 1x/2x/3x, Latar Transparan/Putih, dan Margin.
  2. Pilih 1x + Putih + margin 12, klik **PDF**: berkas `.pdf` terunduh langsung dan valid (`%PDF-`), tanpa dialog cetak.
  3. Pilih satu node, centang **Hanya objek terpilih**, klik **PDF** lagi: berkas `-seleksi.pdf` terunduh.
  4. Klik **Salin sebagai gambar**: toast sukses dan clipboard berisi `image/png`; pada browser tanpa dukungan muncul alasan, bukan tombol mati.
  5. Buka **Berkas → Cetak / Simpan sebagai PDF**: dialog cetak browser tetap muncul, bukan unduhan PDF.
- **Langkah berikutnya:** P7/b — buktikan impor Mermaid/.drawio lewat browser dan laporkan cakupan bentuk yang didukung/tidak; lalu P7/c minimap interaktif, presentasi, cari, palette, cheat sheet, layar penuh, dan status bar.

---

## P7/b — Cakupan impor Mermaid/.drawio yang jujur (selesai)

- **Commit:** P7/b `e3db6f5`.
- **File diubah:** `lib/utils/foreignImport.js`, `components/editor/ForeignImportModal.js`, `app/globals.css`, `test/test-p7-import.mjs` (baru), `e2e/p7-import.mjs` (baru), `e2e/p7-import-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** dialog impor mengatakan hanya "sintaks di luar subgraf dasar diabaikan" tanpa merinci cakupan, dan parser memiliki tiga celah nyata: label bentuk `(teks)` gugur menjadi id, deklarasi bentuk kemudian menimpa bentuk eksplisit sebelumnya, serta isi `subgraph` tetap diimpor meski header dilewati.
- **Perbaikan:** parser kini membaca grup label ke-6, menjaga deklarasi bentuk eksplisit pertama (placeholder dari edge tidak menimpa), dan melewati seluruh blok `subgraph` sampai `end`. Dialog menampilkan panel `<details>` berisi daftar node/edge Mermaid dan `mxCell` draw.io yang didukung plus daftar yang tidak didukung (diagram sequence/class, subgraf bersarang, geometri/tata letak, grup/swimlane tanpa semantik kontainer, gambar, metadata). Stabil `data-testid` ditambahkan pada panel cakupan, pilihan format, teks sumber, tombol impor, dan pesan error. Impor tetap memakai `mergeDSL` + `documentStore.replaceDocument`.
- **Gerbang:** `node --test test/test-p7-import.mjs` → **16/0**; `node --test test/*.mjs` → **46 file lulus, 0 gagal**; `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus termasuk P7-import **8/0**; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend/skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka **Berkas → Impor Mermaid / .drawio** dan buka panel **Cakupan impor yang didukung**: daftar Mermaid, draw.io, dan "Tidak didukung" terbaca jelas.
  2. Tempel flowchart dengan `A[Mulai] --> B{Keputusan}`, `B -- ya --> C[Selesai]`, dan blok `subgraph` berisi node tambahan; klik **Impor ke kanvas**: tiga node dan tiga edge muncul, node di dalam subgraf tidak muncul.
  3. Buka DSL (`Ctrl+Shift+D`): label dan edge tampil sinkron dengan kanvas, termasuk label `: ya`.
  4. Ganti format ke draw.io, tempel XML dengan `mxCell` ellipse/rhombus/edge; impor: bentuk dan label edge terbaca, geometri tidak ditambahkan ke dokumen.
  5. Tempel `sequenceDiagram`; klik impor: muncul pesan error jujur, dokumen tidak berubah.
- **Langkah berikutnya:** P7/c — jadikan minimap interaktif (klik/geser viewport) dan buktikan mode presentasi, `Ctrl+F`, `Ctrl+K`, cheat sheet `?`, layar penuh, dan status bar di browser nyata.

---

## P7/c — Minimap interaktif dan kendali tampilan (selesai)

- **Commit:** P7/c `611d337`.
- **File diubah:** `lib/utils/minimap.js` (baru), `components/canvas/Minimap.js`, `components/editor/FindBar.js`, `components/editor/CommandPalette.js`, `components/editor/ShortcutSheet.js`, `components/editor/StatusBar.js`, `app/(app)/editor/[id]/page.js`, `test/test-p7-view.mjs` (baru), `e2e/p7-view.mjs` (baru), `e2e/p7-view-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** minimap hanya berupa pratinjau `pointer-events-none`, tidak bisa dipakai untuk memindahkan tampilan. Kontrol `Ctrl+F`, `Ctrl+K`, `?`, presentasi, layar penuh, dan status bar sudah ada tetapi belum punya bukti browser dan stabil `data-testid`-nya belum lengkap.
- **Perbaikan:** geometri minimap diekstrak ke `lib/utils/minimap.js` (murni, tanpa DOM/doc write) untuk memetakan titik klien → koordinat dokumen, menghitung translasi pusat, dan menderivasi persegi viewport dari `canvas.x/y/k` yang sudah ada. `Minimap` sekarang menangani `pointerdown/move/up` dengan pointer capture dan memanggil `canvasStore.update` — klik/geser benar-benar menggeser kanvas. Kontrak K6 dipertahankan: konstanta SSR `{1200,700}`, ukuran diukur setelah mount memakai rumus `window-540`/`window-160`, efek dideklarasikan sebelum perhitungan viewport, dan persegi viewport tetap menjadi `<rect>` terakhir di SVG. Elemen UI diberi `data-testid` stabil (find bar + input + prev/next/close, palette search/list/item, shortcut sheet, status selection/zoom/coords/connection, exit presentasi). Tidak ada dependency baru.
- **Gerbang:** `node --test test/test-p7-view.mjs` → **17/0**; `node --test test/*.mjs` → **47 file lulus, 0 gagal** (termasuk `test-k6-minimap.mjs` 7/0 yang tetap utuh); `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus (K6 **6/0**, P7-view **14/0**, P7-export **11/0**, P7-import **8/0**); `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend/skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Klik di sembarang titik minimap: tampilan kanvas langsung terpusat ke titik itu; geser (drag) di minimap: tampilan mengikuti terus.
  2. Pilih satu node lalu zoom lewat tombol zoom: status bar menampilkan `1 dipilih`, persentase zoom yang berubah, dan koordinat kursor yang hidup — bukan angka palsu.
  3. Tekan `Ctrl+F`, ketik `data`: jumlah hasil cocok muncul; tombol panah berikutnya/sebelumnya bergerak di dalam daftar hasil; `×` menutup.
  4. Tekan `Ctrl+K`, ketik `Mode presentasi`, jalankan perintah: mode presentasi aktif dengan tombol keluar; `Esc` mengembalikan editor.
  5. Tekan `?`: sheet pintasan menampilkan `Ctrl+F`, `Ctrl+K`, dan `?`. Klik **Layar penuh**: dokumen masuk fullscreen; keluar dengan `Esc` / API browser.
- **Langkah berikutnya:** P7/d — tutup matriks `CONTROLS.md` untuk seluruh cakupan P7 (ekspor PDF/opsi/salin gambar, impor Mermaid/.drawio + cakupan, minimap interaktif, presentasi, cari, palette, cheat sheet, layar penuh, status bar) dengan bukti angka nyata, lalu lanjut ke P8 sesuai `gradiol-final-completion.md`.

---

## P7/d — Penutupan matriks kontrol P7 (selesai)

- **Commit:** P7/d (hash dicatat setelah commit).
- **File diubah:** `CONTROLS.md`, `PROGRESS.md`.
- **Akar masalah:** setelah P7/a–P7/c, matriks `CONTROLS.md` masih menyebut PDF unduhan langsung, salin gambar, minimap interaktif, cari, palette, cheat sheet, dan status bar sebagai **belum ada** atau **teruji sebagian**, serta memakai `data-testid` yang tidak pernah dipasang (`editor-foreign-format`, `editor-minimap-hitbox`).
- **Perbaikan:** ditambahkan paragraf **Status setelah P7** dengan angka test nyata; baris minimap dinaikkan menjadi **berfungsi** (P7/c) tanpa mengubah kontrak K6; baris ekspor dipecah menjadi opsi/PDF/salin gambar dengan testid yang benar (`editor-export-scale`, `editor-export-background`, `editor-export-margin`, `editor-export-selection-only`, `editor-export-copy-image`, `editor-export-format-pdf`) dan dicatat bahwa **Cetak / Simpan sebagai PDF** tetap dialog cetak; baris impor memakai testid yang benar (`editor-foreign-coverage`, `editor-foreign-kind`, `editor-foreign-text`, `editor-foreign-apply`, `editor-foreign-error`) dan cakupan yang dinyatakan jujur; baris find/palette/cheat sheet/presentasi/status bar dipisah menjadi **berfungsi** dengan bukti P7/c, sementara riwayat/lapisan/retry dan shortcut yang belum dibuktikan sengaja dibiarkan **belum teruji**. Bagian "Langkah berikutnya" kini memuat P7 dan menyerahkan sisa baris ke P8–P12.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/*.mjs` → **47 file lulus, 0 gagal**; `E2E_STRICT=1 node e2e/run-all.mjs` → seluruh browser test lulus; `E2E_BACKEND=1 node e2e/run-all.mjs` → semua lulus + `backend-real` 12/0; `go test ./...` → lulus. Tidak ada perubahan backend/skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka `CONTROLS.md`, bagian **Status setelah P7**: angka `22/0`, `11/0`, `16/0`, `8/0`, `17/0`, `14/0` tercantum dan sesuai file hasil e2e.
  2. Di bagian 5, baris `editor-minimap` kini berstatus **berfungsi** dengan bukti `e2e/p7-view.mjs` (14/0); baris ekspor dan impor tidak lagi bertanda **belum ada**.
  3. Periksa `data-testid` di tabel terhadap kode: `editor-export-*` dan `editor-foreign-*` benar-benar ada di `Toolbar.js` / `ForeignImportModal.js`; tidak ada `editor-foreign-format` atau `editor-minimap-hitbox`.
  4. Baris cari/palette/cheat sheet/presentasi/status bar terbaca **berfungsi** (P7/c); baris riwayat/lapisan/retry tetap **belum teruji**, tidak dinaikkan tanpa bukti.
  5. Bagian 6 kini memuat item P7 dengan ringkasan capaian dan langkah berikutnya P8–P12.
- **Langkah berikutnya:** P8 sesuai `gradiol-final-completion.md` — baca spesifikasi P8 dan kerjakan sub-tugas pertama dengan satu commit per sub-tugas, gerbang penuh, dan `PROGRESS.md` yang diperbarui.

---

## P8/B0 — Audit backend dan rencana aditif (selesai)

- **Commit:** backend `c08c5a8` (`docs(backend): refresh B0 audit and additive B1-B5 plan`); hash commit dokumentasi frontend ini dicatat setelah commit. B0 awal sudah ada di backend `b36c23e` → `286a10e` → `8898ad0`; tinjauan ulang ini memperbaiki dua referensi lama dan menambah celah yang baru terpetakan.
- **File diubah:** backend `docs/BACKEND-CHANGES.md`; frontend `PROGRESS.md`. **Tidak ada kode backend, skema, endpoint, auth, RBAC, atau migrasi yang diubah.**
- **Akar masalah:** rencana B0 lama memuat dua kekeliruan (`join_room_room state`, referensi `app/app.go:48-51`) dan belum merangkum celah nyata yang ditemukan audit mendalam: `VersionHistory.js` salah membaca envelope API yang sudah unwrapped dan mengabaikan `view`; PUT membuang field top-level tak dikenal; `join_room` dibalas error oleh WS; tidak ada tipe wire `move_node_order`; tidak ada `If-Match`/ETag; dan snapshot versi mengambil keadaan setelah penimpaan.
- **Perbaikan:** `docs/BACKEND-CHANGES.md` kini memuat peta rute + middleware, skema `documents`/`document_versions`, perilaku `JSONB` dan `UpdateDocumentReq`, semantik versi/restore, protokol WS + reconnect, auth/RBAC, jalur PUT frontend, tabel celah BLOCKED F0, dan rencana konkret B1–B5 dengan dampak/test/rollback. B3 dikunci **memakai kolom `version` yang sudah ada** agar tidak perlu migrasi; B6/B7 ditunda; komentar/unggah gambar/template per-user tidak dikerjakan. Gerbang backup `pg_dump` tetap tercantum dan **belum dipicu**.
- **Gerbang:** `go test ./...` → lulus (3 test lama, tidak ada test baru pada tinjauan ini); `go build ./...` → lulus; `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; `node --test test/*.mjs` → 47 file lulus; `E2E_STRICT=1` dan `E2E_BACKEND=1 node e2e/run-all.mjs` → seluruh browser test lulus, `backend-real` 12/0; `go test ./...` backend → lulus. Tidak ada perubahan skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka `docs/BACKEND-CHANGES.md` dan cocokkan tabel rute dengan `router/router.go:26-99`; semua method/path dan middleware tercantum.
  2. Periksa Bagian 1.3–1.6: perilaku PUT, versi, WS, dan `VersionHistory.js` sesuai kode yang terbaca, bukan dugaan.
  3. Di Bagian 4, setiap fase B1–B5 memuat perubahan aditif, test baru di file baru, dan rollback; tidak ada rencana `DROP`/rename destruktif.
  4. Pastikan Bagian 6 masih memuat perintah `pg_dump` dan syarat user menulis **backup selesai** sebelum migrasi apa pun.
  5. Jalankan `go test ./...` dan `go build ./...` dari direktori backend: keduanya lulus tanpa perubahan kode.
- **Langkah berikutnya:** B1 — kontrak data: pertahankan `content`/`view` apa adanya pada `PUT /api/documents/:id` dengan batas ukuran aman, tambah test backend baru di file baru, buktikan simpan→refresh di browser, dan commit terpisah.

---

## P8/B1 — Kontrak data `content`/`view` (selesai)

- **Commit:** backend `601c15a` (`feat(backend): keep document content and view opaque on PUT`); hash commit dokumentasi frontend ini dicatat setelah commit. Branch backend tetap `main`; `bridge/` sengaja tidak disentuh.
- **File diubah:** backend `docs/BACKEND-CHANGES.md`, `service/document_contract.go` (baru), `service/document_contract_test.go` (baru), `model/document_test.go` (baru), `dto/document_test.go` (baru), `service/document_service.go`; frontend `e2e/b1-contract.mjs` (baru), `e2e/b1-contract-results.json` (baru), `e2e/run-all.mjs`, `PROGRESS.md`. **Tidak ada skema, migrasi, endpoint, auth, atau RBAC yang diubah.**
- **Akar masalah:** `PUT /api/documents/:id` memakai `json.RawMessage` sehingga properti di dalam `content`/`view` sebenarnya sudah dipertahankan, tetapi tidak ada batas ukuran dan tidak ada bukti otomatis bahwa bytes asli tidak berubah setelah disimpan dan dibaca kembali. Payload salah bentuk juga tidak diberi pesan yang jelas.
- **Perbaikan:** `validateDocumentSection` memeriksa objek JSON valid dan membatasi 2 MiB per bagian sebelum penulisan; payload ditolak `400 BAD_REQUEST` dengan pesan jelas. Bytes asli tidak dinormalisasi, field opsional/`null` tetap berarti "tidak diubah", DTO dan respons lama tidak berubah. Test Go baru membuktikan passthrough `JSONB`, decode DTO, dan penolakan array/scalar/empty/malformed/oversized. E2E browser nyata `b1-contract.mjs` (10/0) membuktikan properti masa depan bertahan di PUT → respons → GET, payload buruk ditolak, dokumen contoh dipulihkan, diagram lama tetap terbuka identik, dan tidak ada page error. `run-all.mjs` menjalankan E2E ini hanya saat `E2E_BACKEND=1`.
- **Gerbang:** backend `go test ./...` → lulus (termasuk 3 file test baru); `go build ./...` → lulus; backend development `8081` dijalankan ulang dari biner baru dengan DB lokal + Redis + `GRADIOL_SKIP_AUTOMIGRATE=1`, `/api/health` → 200; frontend `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; seluruh unit test → lulus; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → semua browser test lulus, `backend-real` 12/0, `b1-contract` 10/0, test lama 0 fail. Tidak ada perubahan skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Jalankan `go test ./service ./model ./dto` di backend: test passthrough dan penolakan payload lulus tanpa database.
  2. Login ke backend development `8081`, PUT `content` dengan properti `x_future_node_field`; GET `/documents/<id>` kembali dengan properti itu masih utuh.
  3. PUT `content: []` dan `content` > 2 MiB: keduanya ditolak `400` dengan pesan `must be a JSON object` / `exceeds`; dokumen tidak berubah.
  4. Buka `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204`: diagram `Flowmap user (e2e)` terbuka dengan jumlah node sama seperti sebelum uji dan tanpa error konsol.
  5. Jalankan `E2E_BACKEND=1 node e2e/run-all.mjs`: `backend-real` 12/0 dan `b1-contract` 10/0; file `e2e/b1-contract-results.json` berisi bukti lengkap.
- **Langkah berikutnya:** B2 — riwayat lengkap: perbaiki `VersionHistory.js` agar membaca envelope API yang sudah unwrapped dan memulihkan `content` **dan** `view`, tambah test unit/e2e baru, buktikan ubah posisi → simpan → restore → refresh, lalu commit terpisah.

---

## P8/B2 — Riwayat versi dipulihkan lengkap (selesai)

- **Commit:** backend `aa5d059` (`test(backend): pin version list and restore response contract`); hash commit dokumentasi frontend ini dicatat setelah commit. Tidak ada perubahan kode server pada B2.
- **File diubah:** frontend `lib/utils/versionHistory.js` (baru), `components/editor/VersionHistory.js`, `lib/stores/document.js`, `test/test-p8-b2-version-history.mjs` (baru), `e2e/b2-restore.mjs` (baru), `e2e/b2-restore-results.json` (baru), `e2e/run-all.mjs`, `CONTROLS.md`, `PROGRESS.md`; backend `docs/BACKEND-CHANGES.md`, `dto/document_version_test.go` (baru). **Tidak ada skema, migrasi, endpoint, auth, atau RBAC yang diubah.**
- **Akar masalah:** `VersionHistory.js` membaca `res.data?.data` padahal API client sudah mengembalikan body JSON tanpa lapisan tambahan, sehingga daftar versi selalu kosong dan restore tidak pernah menjalankan pemulihan. Selain itu restore hanya memakai `content.nodes/edges` dan mengabaikan `view`, jadi posisi/style/routing tidak kembali.
- **Perbaikan:** helper murni `extractVersionList`/`extractRestoredDocument` menerima array, `{data:[...]}`, dan `{data:{data:[...]}}` serta doc telanjang/terbungkus. Restore kini memakai `fromApiDocument(content, view)` dan `documentStore.replaceDocument(next, view)`; `buildReplaceDocumentMessage` menyertakan `view` pada broadcast `replace_document` bila tersedia, sementara pemanggil lama tetap memakai bentuk pesan lama. `CONTROLS.md` menaikkan riwayat menjadi **berfungsi** dan memperbaiki selector yang tidak ada (`editor-toolbar-version-history`, `editor-history-restore-{version}`).
- **Gerbang:** backend `go test ./...` → lulus (termasuk `dto/document_version_test.go`); `go build ./...` → lulus; frontend `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses; seluruh unit test → lulus termasuk `test-p8-b2-version-history.mjs` 15/0; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → semua browser test lulus, `backend-real` 12/0, `b1-contract` 10/0, `b2-restore` 12/0. Tidak ada perubahan skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka editor dokumen uji `...e204`, klik tombol **Version History**: kartu versi menampilkan `Versi <n>` dan jumlah Node/Edge, bukan daftar kosong.
  2. Lewati API, PUT `view` dengan posisi node berbeda (mis. 910,610), lalu muat ulang editor: node bergeser ke posisi itu.
  3. Klik **Pulihkan versi ini** pada versi yang lebih lama dan terima dialog konfirmasi: panel tertutup, node kembali ke posisi versi tersebut, dan toast sukses muncul.
  4. Segarkan halaman: posisi hasil restore tetap ada; GET `/documents/<id>` mengembalikan `content` dan `view` yang sama persis dengan versi yang dipulihkan.
  5. Jalankan `E2E_BACKEND=1 node e2e/run-all.mjs`: `b2-restore` 12/0 dan seluruh test lama tetap lulus; dokumen contoh dipulihkan otomatis di akhir test.
- **Langkah berikutnya:** B3 — konkurensi: pakai kolom `version` yang sudah ada sebagai revisi opsional, terima `If-Match` tanpa memaksa klien lama, konflik `409` dengan pilihan jujur muat ulang/timpa, plus test Go dan e2e dua tab; commit terpisah.

---

## P8/B3 — Concurrency dengan revisi opsional (selesai)

- **Commit:** backend `39381af` (`feat(backend): enforce optional If-Match on document writes`), backend `159716b` (`fix(backend): allow If-Match header in browser CORS preflight`); frontend B3 `428a39a` (`feat(editor): guard saves with optional If-Match revisions`). Branch backend tetap `main`, frontend `editor-upgrade`; `bridge/` sengaja tidak disentuh.
- **File diubah:** backend `docs/BACKEND-CHANGES.md`, `middleware/cors.go`, `dto.UpdateDocumentReq.IfMatch`, `handler/document.go`, `service/document_service.go`, `repository/document_repo.go`, `service/document_concurrency.go` (baru), `service/document_concurrency_test.go` (baru); frontend `lib/utils/concurrency.js` (baru), `lib/stores/document.js`, `lib/api/documents.js`, `components/editor/VersionHistory.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`, `test/test-p8-b3-concurrency.mjs` (baru), `e2e/b3-conflict.mjs` (baru), `e2e/b3-conflict-results.json` (baru), `e2e/run-all.mjs`, `CONTROLS.md`, `PROGRESS.md`. **Tidak ada skema, migrasi, endpoint baru, auth, atau RBAC yang diubah.**
- **Akar masalah:** autosave dan tombol Simpan mengirim PUT tanpa revisi, sehingga dua tab yang mengedit dokumen yang sama bisa menimpa pekerjaan lain secara diam-diam. Di browser, PUT pertama juga ditolak preflight karena `If-Match` tidak ada dalam daftar header CORS yang diizinkan.
- **Perbaikan:** kolom `version` yang sudah ada dipakai sebagai ETag. Handler mengirim `ETag` pada GET/PUT/restore, menerima `If-Match` (`"17"`, `W/"17"`, `17`, daftar, atau `*`), dan menjawab `409 CONFLICT` dengan `current_version`/`expected_version` bila basi; tanpa header perilaku lama tetap diterima. Update DB bersyarat `WHERE id = ? AND version = ?` dan `version` naik untuk setiap perubahan nyata, termasuk title/project. Frontend menyimpan revisi terakhir di store, mengirimnya sebagai `If-Match`, dan menandai update WS sebagai `remote` agar tidak memicu autosave balik. Konflik `409` membuka dialog **Muat ulang / Timpa**: muat ulang menyalin draft lokal ke `diagram-<id>-conflict-backup` sebelum memuat versi server; timpa mengirim `If-Match` terhadap revisi konflik, sehingga penulis ketiga tetap dapat memicu konflik. Autosave dihentikan saat dialog terbuka. `middleware/cors.go` mengizinkan `If-Match` pada preflight.
- **Gerbang:** backend `gofmt`, `go test ./...`, `go build ./...` → lulus; smoke API development `8081`: `If-Match: "23"` → `200`/versi `24`, `If-Match` basi → `409` dengan detail revisi, tanpa header → `200`/versi `25`. Frontend `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/*.mjs` → **49 file lulus, 0 gagal** termasuk `test-p8-b3-concurrency.mjs` **18/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → **0 fail**, `backend-real` **12/0**, `b1-contract` **10/0**, `b2-restore` **12/0**, `b3-conflict` **16/0**, seluruh test lama tetap lulus. Tidak ada perubahan skema; `pg_dump` belum diperlukan.
- **Cara uji manual 3-5 langkah:**
  1. Buka dua tab pada dokumen uji yang sama di `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204` dengan Auto Save mati; pastikan keduanya memuat revisi yang sama.
  2. Di tab B, geser node lalu klik **Simpan**: versi naik satu dan posisi baru terbaca lewat GET `/api/documents/<id>`.
  3. Di tab A, geser node lalu klik **Simpan**: dialog `Dokumen berubah di tempat lain` menampilkan revisi lama dan revisi server; kanvas tab A masih menunjukkan edit lokal dan server belum tertimpa.
  4. Klik **Muat ulang**: kanvas kembali ke versi server dan salinan edit lokal tersimpan di `localStorage` kunci `diagram-<id>-conflict-backup`.
  5. Ulangi konflik, lalu klik **Timpa**: versi naik lagi dan posisi tab A yang menang; dengan Auto Save aktif pada tab pengamat, geser node di tab aktor — kanvas pengamat ikut berubah tanpa PUT balik dan tanpa dialog konflik.
- **Langkah berikutnya:** B4 — izinkan `diagram_type` diubah lewat PUT dengan validasi enum yang sudah ada, sambungkan perubahan `@meta`/menu DSL, tambah test backend/frontend baru di file baru, buktikan simpan→refresh, lalu commit terpisah.

---

## P8/B4 — `diagram_type` dari menu dan header DSL (selesai)

- **Commit:** backend `c116f64` (`feat(backend): accept optional diagram_type on document PUT`); frontend B4 `4f9fae5` (`feat(editor): write diagram_type from menu and DSL header`). Branch backend tetap `main`, frontend `editor-upgrade`; `bridge/` sengaja tidak disentuh.
- **File diubah:** backend `docs/BACKEND-CHANGES.md`, `docs/docs.go`, `docs/swagger.json`, `docs/swagger.yaml`, `dto/document.go`, `dto/document_diagram_type_test.go` (baru), `repository/document_repo.go`, `service/document_service.go`, `service/document_diagram_type.go` (baru), `service/document_diagram_type_test.go` (baru); frontend `app/(app)/editor/[id]/page.js`, `components/editor/DslEditor.js`, `components/editor/Toolbar.js`, `lib/dsl/merger.js`, `lib/editor/commands.js`, `lib/stores/document.js`, `lib/utils/constants.js`, `e2e/run-all.mjs`, `test/test-p8-b4-diagram-type.mjs` (baru), `e2e/b4-diagram-type.mjs` (baru), `e2e/b4-diagram-type-results.json` (baru), `CONTROLS.md`, `PROGRESS.md`. **Tidak ada skema, kolom, migrasi, endpoint baru, auth, atau RBAC yang diubah.**
- **Akar masalah:** `diagram_type` hanya bisa ditetapkan saat dokumen dibuat. UI menampilkan chip tipe yang hanya mencerminkan nilai lama, dan header DSL serta menu tidak punya penulis nyata, sehingga tipe tidak bisa diubah dan tidak ada bukti perubahan bertahan setelah simpan/refresh.
- **Perbaikan:** backend menerima `diagram_type *string` opsional pada `UpdateDocumentReq`; `nil`/`null` mempertahankan tipe tersimpan, nilai di luar `flowchart|erd|usecase|sequence|mindmap|blank` ditolak `400 BAD_REQUEST` sebelum penulisan. Perubahan tipe menaikkan `version`/ETag tetapi tidak membuat snapshot `document_versions` (tabel itu tidak punya kolom tipe); `UpdateIfVersion` ikut menulis `diagram_type` di dalam `WHERE id = ? AND version = ?`, sehingga tetap dilindungi `If-Match` dari B3. Frontend menambah enam command `diagram.set*` di grup Ekstra dan menjadikan header `@<tipe> "<judul>"` penulis kedua; keduanya hanya mengubah metadata top-level, tidak menyuntikkan field ke `content`/`view`. `buildDocumentSavePayload` hanya mengirim `diagram_type` bila valid, sehingga klien lama dan dokumen demo memakai payload lama. DSL tanpa header mempertahankan tipe/judul berlaku; dokumen lokal menyimpan tipe di `diagram-<id>-type`. Tidak ada literal `@meta` di kode. Swagger untuk `UpdateDocumentReq` mengikuti enum yang sama.
- **Gerbang:** backend `gofmt` tidak menemukan masalah pada file B4, `go test ./...` lulus (test baru di `dto/document_diagram_type_test.go` dan `service/document_diagram_type_test.go`), `go build ./...` lulus. Smoke API development `8081`: PUT `diagram_type: "mindmap"` → `200`, versi `58→59`, GET mengembalikan `mindmap`; PUT `"gantt"` → `400 {"code":"BAD_REQUEST","message":"invalid diagram_type"}` tanpa perubahan versi; tipe awal dipulihkan. Biner development di-rebuild sebagai `D:\gradiol-temp\gradiol-api-b4.exe` dan `/api/health` → `200`. Frontend `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` sukses; `node --test test/*.mjs` → **50 file lulus, 0 gagal**, termasuk `test-p8-b4-diagram-type.mjs` **11/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → **0 fail**, `backend-real` **12/0**, `b1-contract` **10/0**, `b2-restore` **12/0**, `b3-conflict` **16/0**, `b4-diagram-type` **15/0**, seluruh tur lama tetap lulus (`control-tour` 36/0/2, K1 30/0, K2 27/0, K3 23/0/1 skip, K4 10/0, K5 4/0, K6 6/0, P2 21/0, P3 12/0, P4 15/0 + undo 14/0, P5 12/0, P6 9/0 + structure 15/0 + templates 11/0, P7 export 11/0 + import 8/0 + view 14/0). Artefak JSON e2e lama yang berubah karena dijalankan ulang dikembalikan; hanya `e2e/b4-diagram-type-results.json` yang disimpan sebagai bukti baru. Tidak ada skema/migrasi; `pg_dump` belum dipicu.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204`, lihat chip tipe mencerminkan `diagram_type` dari GET `/api/documents/<id>`, lalu buka menu **Ekstra** dan pilih **Jenis diagram: Sequence**; chip berubah menjadi `sequence` tanpa node/edge berubah.
  2. Klik **Simpan**, lalu GET `/api/documents/<id>`: `diagram_type` menjadi `sequence` dan `version` naik satu; segarkan halaman dan chip tetap `sequence`.
  3. Tekan `Ctrl+Shift+D`, ubah hanya baris pertama DSL menjadi `@erd "<judul dokumen>"`, klik **Apply**, lalu **Simpan**: chip menjadi `erd`, GET mengembalikan `erd`, dan `content`/`view` tidak memperoleh kunci `diagram_type` baru.
  4. PUT `{"diagram_type":"gantt"}` ke `/api/documents/<id>` dengan header otorisasi yang valid: respons `400 BAD_REQUEST` dan GET berikutnya menunjukkan versi serta tipe tidak berubah. Hapus/paksa `null` field itu pada PUT lain: tipe tersimpan tetap dipertahankan.
  5. Jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: `b4-diagram-type` **15/0**, empat test backend sebelumnya tetap hijau, dan dokumen contoh dipulihkan otomatis di akhir test.
- **Langkah berikutnya:** B5 — WebSocket: tangani `join_room` sebagai no-op yang sah, sertakan `user_id` asli pada `room_state`, dan tambah tipe `move_node_order` ke protokol/relay tanpa memutus klien lama; test backend/frontend baru di file baru, commit terpisah. Gerbang backup `pg_dump` tetap wajib sebelum perintah yang mengubah skema dijalankan.



---

## P8/B5 — WebSocket identity, layer order, offline queue (selesai)

- **Commit:** backend `7ed7342` (`feat(ws): add B5 identity, join no-op and order relay`); frontend `afc4cf8` (`feat(editor): add B5 identity, layer order, offline queue and resync`). Branch backend tetap `main`, frontend `editor-upgrade`; `bridge/` tidak disentuh.
- **File diubah:** backend `ws/protocol.go`, `ws/handlers.go`, `ws/protocol_b5_test.go` (baru), `ws/handlers_b5_test.go` (baru), `docs/BACKEND-CHANGES.md`; frontend `lib/ws/client.js`, `lib/stores/document.js`, `lib/stores/collaboration.js`, `app/(app)/editor/[id]/page.js`, `components/nodes/NodeItem.js`, `e2e/run-all.mjs`, `test/test-p8-b5-collaboration.mjs` (baru), `e2e/b5-collaboration.mjs` (baru), `e2e/b5-collaboration-results.json` (baru), `CONTROLS.md`, `PROGRESS.md`. **Tidak ada skema, kolom, migrasi, endpoint baru, auth, atau RBAC yang diubah.**
- **Akar masalah:** `join_room` dibalas `error` oleh server walaupun klien mengirimnya saat connect; `room_state` tidak membawa identitas pengguna nyata sehingga lock milik sendiri tidak dikenali; urutan lapisan hanya dikirim lewat `replace_document` dan tidak punya tipe pesan khusus; pesan saat socket putus dibuang, dan reconnect hanya melakukan GET tanpa membedakan edit lokal yang belum tersimpan.
- **Perbaikan:** backend menjadikan `join_room` no-op yang sah, menambahkan `move_node_order` ke enum protokol (juga dianggap mutasi untuk viewer), meneruskan `node_ids` ke rekan ruangan, dan menyertakan `user_id` (JWT `sub`), `client_id` (id koneksi untuk lock lama), serta `user` pada `room_state` secara aditif; semua tipe lama tetap bernilai sama. Frontend mengantrikan hanya mutasi saat socket tidak OPEN (maksimal 200 pesan, cursor dan handshake tidak diantrikan), memutar ulang antrean setelah `join_room`, lalu melakukan resync yang mempertahankan kanvas lokal bila ada edit yang baru diputar (autosave dipasang kembali lewat event), atau memuat ulang dari API bila tidak ada antrean. Perubahan urutan lapisan mengirim `move_node_order` lebih dulu lalu tetap `replace_document` untuk klien lama; penerima memakai `reorderNodesRemote` yang ditandai `remote`, sehingga tidak memicu autosave balik. Identitas dari `room_state` dipakai NodeItem untuk membedakan lock sendiri. Tidak ada secret yang ditulis ke dokumen; string koneksi development di `docs/BACKEND-CHANGES.md` sudah diganti placeholder dalam commit dokumentasi terpisah.
- **Gerbang:** backend `gofmt` bersih pada file B5, `go test ./...` lulus (test baru `ws/protocol_b5_test.go` dan `ws/handlers_b5_test.go`), `go build ./...` lulus; biner development `D:\\gradiol-temp\\gradiol-api-b5.exe` melayani `/api/health` `200`. Frontend `npm run lint` `0 error, 1 warning lama`; `npm run build` sukses; unit **51 file lulus, 0 gagal** dengan `test-p8-b5-collaboration.mjs` **20/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **exit 0**, `backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5-collaboration` **23/0** (dua tab nyata: identitas `room_state`, tanpa error `join_room`, urutan lapisan + frame `move_node_order`, edit offline yang baru terkirim setelah reconnect, perubahan hanya lewat API yang hanya bisa masuk lewat resync GET, tanpa autosave balik); seluruh tur lama tetap hijau. Artefak JSON e2e lama yang berubah karena dijalankan ulang dikembalikan; hanya `e2e/b5-collaboration-results.json` yang disimpan sebagai bukti baru. Tidak ada migrasi; `pg_dump` belum dipicu.
- **Cara uji manual 3-5 langkah:**
  1. Buka dua tab di `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204`, tunggu keduanya `Live`, lalu pastikan masing-masing memperlihatkan avatar rekan; tidak ada pesan `error` tentang `join_room` di konsol WebSocket.
  2. Di tab A buka **Panel Lapisan**, klik **Mundur satu langkah** pada baris paling atas: urutan node berubah di kedua tab dan tab B menerima pesan `move_node_order` yang berisi daftar `node_ids` lengkap.
  3. Tutup sementara koneksi WebSocket tab A, tambahkan satu node di tab A: tab B belum berubah; saat koneksi kembali, tab B menerima node itu dan tab A tidak kehilangan edit lokalnya, lalu **Simpan** di tab A.
  4. Dengan tab A terputus lagi, ubah dokumen hanya lewat PUT API (tanpa pesan WS), lalu sambungkan kembali tab A: node baru muncul karena resync melakukan GET, bukan karena replay WS; tidak ada PUT autosave dari tab A sebagai respons.
  5. Jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: `b5-collaboration` **23/0** dan seluruh tur backend/legacy tetap lulus; dokumen contoh dipulihkan otomatis di akhir.
- **Langkah berikutnya:** B6 — multi-halaman sebagai struktur aditif di `view.pages` plus `data.pageId`, tanpa migrasi SQL; dokumen lama tanpa `view.pages` tetap satu halaman dan byte-identical. Jika batas implementasi mengharuskan skema/endpoint baru, lewati dan catat alasannya; B7 tidak dikerjakan.

---

## P8/B6 - multi-halaman aditif (selesai)

- **Commit:** frontend `137fc72` (`feat(editor): add B6 page tabs and page-scoped rendering`); dokumentasi penutup frontend `2e04dcd`. Branch frontend `editor-upgrade`; backend tidak berubah; `bridge/` tidak disentuh.
- **File diubah:** frontend `lib/utils/pages.js` (baru), `lib/stores/page.js` (baru), `components/editor/PageTabs.js` (baru), `lib/stores/document.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`, `components/canvas/Canvas.js`, `components/canvas/Minimap.js`, `components/edges/EdgeRenderer.js`, `components/edges/EdgeHandleRenderer.js`, `components/nodes/NodeRenderer.js`, `components/editor/LayersPanel.js`, `components/editor/FindBar.js`, `components/editor/Toolbar.js`, `components/editor/DslEditor.js`, `lib/editor/editorActions.js`, `test/test-p8-b6-pages.mjs` (baru), `e2e/b6-pages.mjs` (baru), `e2e/b6-pages-results.json` (baru), `e2e/run-all.mjs`, `CONTROLS.md`, `PROGRESS.md`. **Tidak ada skema, kolom, migrasi SQL, endpoint baru, auth, atau RBAC yang diubah.**
- **Akar masalah:** dokumen lama hanya memiliki satu kanvas implisit; tidak ada struktur halaman yang dapat disimpan, dan menambah halaman mustahil tanpa menaruh informasi itu di dalam `content`/`view` yang sudah opak.
- **Perbaikan:** `view.pages = [{id, name}]` menjadi sumber kebenaran daftar halaman, sedangkan keanggotaan node disimpan sebagai `data.pageId` **hanya** saat mode multi-halaman aktif. `lib/utils/pages.js` menyediakan `normalizePages`, `getPageScopedState`, dan pembuat id/nama; `pageStore` menyimpan halaman aktif sebagai state UI lokal sehingga berpindah tab tidak menandai dokumen kotor. `PageTabs` memasang tab ber-`data-gradiol-ui="true"` dengan aksi tambah, ganti nama, pindah kiri/kanan, dan hapus (halaman terakhir dilindungi). Semua aksi lewat `documentStore` sehingga masuk history, autosave, dan broadcast `replace_document` yang sudah ada—tanpa tipe wire baru. Node baru mengikuti halaman aktif; edge disembunyikan bila salah satu ujungnya tidak ada di halaman aktif. `getPageScopedState` dipakai renderer node/edge, handle label, panel lapisan, marquee kanvas, minimap, pencarian, seleksi, ekspor/gambar, dan DSL (merge DSL mempertahankan `pages`). Untuk dokumen tanpa `view.pages`, helper mengembalikan objek state apa adanya sehingga `Flowmap user` tetap satu halaman dan `content`/`view`-nya tidak berubah.
- **Gerbang:** frontend `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` sukses; `npm run test:unit` → **52 file lulus, 0 gagal** dengan `test-p8-b6-pages.mjs` **34/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit **0** dengan `b6-pages` **18/0** pada dua tab Edge nyata dan seluruh tur lama 0 fail (hanya skip terdokumentasi). Backend `go test ./...` dan `go build ./...` tetap lulus; biner development `D:\gradiol-temp\gradiol-api-b6.exe` melayani `/api/health` 200. Uji hanya memakai backend development `8081` + Postgres/Redis lokal; `8080`/Supabase produksi tidak dipakai. Artefak JSON e2e lama yang berubah karena dijalankan ulang dikembalikan; hanya `e2e/b6-pages-results.json` yang disimpan sebagai bukti baru. Tidak ada migrasi; `pg_dump` belum dipicu.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204`: dokumen lama `Flowmap user (e2e)` memperlihatkan satu tab **Halaman-1** dan node/edge yang sama seperti sebelum B6; GET `/api/documents/<id>` tidak mengandung kunci `pages` maupun `pageId`.
  2. Klik **+** pada bilah tab: tab **Halaman-2** muncul di kedua tab yang sedang dibuka, lalu tambah satu node pada halaman 2; kembali ke **Halaman-1** dan pastikan node itu tidak tampil.
  3. Ganti nama tab menjadi **Kedua**, pindahkan ke kiri, klik **Simpan**, lalu segarkan halaman: nama dan urutan tab bertahan; GET `/api/documents/<id>` menampilkan `view.pages` berisi dua entri dan `data.pageId` pada node.
  4. Hapus salah satu halaman sampai tersisa satu: tombol **Hapus** menjadi mati dan `Ctrl+Z` memulihkan satu langkah aksi halaman.
  5. Jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: `b6-pages` **18/0**, `backend-real` 12/0, dan seluruh tur lama tetap hijau; dokumen contoh dipulihkan otomatis di akhir.
- **Langkah berikutnya:** perbaiki alur login Google/GitHub yang gagal "error otorisasi": pastikan kredensial dan callback dev `8081` terbaca saat backend dimulai, frontend di-build ulang dengan `NEXT_PUBLIC_*` `8081`, dan buktikan redirect penyedia lewat e2e baru; commit terpisah. B7 tetap tidak dikerjakan.

---

## P8/OAuth - redirect Google/GitHub ke backend dev (selesai)

- **Commit:** backend `e3641ce` (`fix(auth): make OAuth callbacks configurable and stop logging state`); frontend `ef8a1e6` (`test(e2e): prove OAuth redirect wiring from login buttons to provider`); dokumentasi penutup frontend `2e04dcd`, backend `c450665`. Branch backend `main`, frontend `editor-upgrade`; `bridge/` tidak disentuh.
- **File diubah:** backend `config/config.go`, `handler/auth.go`, `config/config_oauth_test.go` (baru), `handler/auth_oauth_test.go` (baru), `.env.example`, `render.yaml`, `.github/workflows/deploy-gcf.yml`, `docs/BACKEND-CHANGES.md`; frontend `e2e/oauth-smoke.mjs` (baru), `e2e/oauth-smoke-results.json` (baru), `e2e/run-all.mjs`, `.env.example`, `README.md`, `PROGRESS.md`, `CONTROLS.md`. **Tidak ada nilai rahasia yang ditulis ke repo; tidak ada perubahan skema, endpoint, auth, atau RBAC.**
- **Akar masalah:** backend development dijalankan dari `D:\gradiol-temp`, sehingga pencarian `.env` relatif tidak menemukan berkas dan `client_id` menjadi kosong; `BACKEND_URL` juga menunjuk `8080`, sehingga `redirect_uri` yang dikirim ke penyedia memakai port `8080`. Google/GitHub menolak sebelum callback backend dipanggil, dan pesan "akses di blokir : error otorisasi" berasal dari halaman penyedia, bukan dari repo. Selain itu log callback mencatat nilai `state` CSRF yang seharusnya rahasia.
- **Perbaikan:** `config.Config` menerima `GOOGLE_REDIRECT_URI` dan `GITHUB_REDIRECT_URI` opsional; `oauthRedirectURI()` memakainya bila diisi dan akan jatuh ke `BackendURL + /api/auth/<provider>/callback` persis seperti sebelumnya bila kosong. `GRADIOL_ENV_FILE` mengizinkan proses dev memuat `.env` absolut; `godotenv.Load` tidak menimpa variabel yang sudah ada, jadi kredensial yang disuntikkan runner tetap menang. Log kegagalan CSRF tidak lagi memuat `state`/cookie. Dokumentasi deployment memperbaiki nama secret GitHub dari `G_CLIENT_ID`/`G_CLIENT_SECRET` menjadi `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET` dan mendaftarkan override callback opsional. Frontend `.env.example`/`README.md` menjelaskan bahwa `NEXT_PUBLIC_*` di-inline saat build dan harus di-build ulang untuk `8081`.
- **Gerbang:** backend `go test ./...` lulus termasuk test baru `config/config_oauth_test.go` dan `handler/auth_oauth_test.go`; `go build ./...` lulus; biner `D:\gradiol-temp\gradiol-api-b6.exe` dijalankan ulang dengan env eksplisit (kredensial disuntikkan, tidak dicetak), DB/Redis lokal, `GRADIOL_SKIP_AUTOMIGRATE=1`, `BACKEND_URL=http://localhost:8081`, `FRONTEND_URL=http://localhost:3001`. Probe langsung: GET `/api/auth/google` dan `/api/auth/github` → 307, `client_id` hadir, `state` hadir, callback persis `http://localhost:8081/api/auth/<provider>/callback`. Frontend di-build ulang dengan `.env.local` `8081`, lalu `next start -p 3001`/`3000`; `E2E_STRICT=1 node e2e/oauth-smoke.mjs` **14/0** (tombol login sungguhan mengarah ke penyedia dengan callback `8081`). Rangkaian penuh `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0, `oauth-smoke` 14/0, `b6-pages` 18/0, seluruh tur lama 0 fail. Penerimaan penuh di konsol penyedia (konsent dan callback nyata) **belum teruji** karena memerlukan akun Google/GitHub dan callback terdaftar; yang dibuktikan adalah URL/redirect yang dikirim frontend dan backend. Tidak ada kredensial yang ditampilkan atau dicatat.
- **Cara uji manual 3-5 langkah:**
  1. Pastikan backend dev berjalan dari biner `gradiol-api-b6.exe` dengan `BACKEND_URL=http://localhost:8081` dan variabel OAuth disuntikkan lewat lingkungan proses (jangan menempelkan nilai rahasia ke dokumentasi atau chat).
  2. Buka `http://localhost:3001/login`, klik tombol **Google**; alamat yang dikunjungi harus `accounts.google.com` dengan `redirect_uri=http://localhost:8081/api/auth/google/callback` dan `client_id` tidak kosong. Ulangi dengan tombol **GitHub** di halaman baru.
  3. Untuk Google, daftarkan callback `http://localhost:8081/api/auth/google/callback` di Cloud Console; untuk GitHub, pakai OAuth App dev terpisah karena satu app hanya memiliki satu callback persis.
  4. Setelah penyedia mengalihkan kembali ke `8081`, backend harus membuat sesi dan mengarahkan ke frontend `3001` tanpa halaman "error otorisasi"; nilai `state` tidak boleh muncul di log backend.
  5. Jalankan `E2E_STRICT=1 node e2e/oauth-smoke.mjs`: **14/0**, dan periksa `e2e/oauth-smoke-results.json` untuk bukti status 307, host penyedia, `client_id`, `state`, dan port callback.
- **Langkah berikutnya:** lanjut ke P9 (integritas DSL lanjutan) hanya bila diminta; B7 (Bagikan) tetap tidak dikerjakan. Untuk produksi, daftarkan callback sesuai `BACKEND_URL` dan isi override hanya bila callback berbeda; jangan pernah menyalin kredensial dev ke dokumentasi.

---

## Checkpoint P8 — laporan lengkap (berhenti; menunggu "lanjut")

- **Posisi akhir:** P0–P7/F0 dan P8/B0–B5 selesai. Commit backend B5 `7ed7342`, commit frontend B5 `afc4cf8`; commit dokumentasi penutup dicatat terpisah. Branch backend `main`, frontend `editor-upgrade`; `bridge/` tidak disentuh; tidak ada push, review, atau merge.
- **Gerbang yang sudah dijalankan:** backend `gofmt` bersih pada file B5, `go test ./...` lulus, `go build ./...` lulus, biner development `8081` menjawab `/api/health` `200`. Frontend `npm run lint` `0 error, 1 warning lama`, `npm run build` sukses, `node --test test/*.mjs` `51 file lulus, 0 gagal` (`test-p8-b5-collaboration.mjs` `20/0`), `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit `0` dengan `backend-real` `12/0`, `b1` `10/0`, `b2` `12/0`, `b3` `16/0`, `b4` `15/0`, `b5-collaboration` `23/0` dan seluruh tur lama tetap hijau. Uji hanya memakai backend development `8081` + Postgres/Redis lokal; backend `8080` dan Supabase produksi tidak disentuh.
- **Regresi kunci yang tetap dijaga:** selector `lib/utils/export.js` dan `data-gradiol-ui="true"` tidak dihapus; diagram lama `Flowmap user` tetap satu halaman; DSL dua arah, simpan → refresh, dan kolaborasi dua tab tetap lulus; `join_room` dipakai sesuai wire nyata, bukan literal `join`; tidak ada koneksi string, kata sandi, atau JWT secret yang ditulis ke dokumentasi atau commit.
- **Belum teruji / sengaja tidak dikerjakan (daftar jujur):**
  - `docker compose up` bersih dari nol termasuk migrasi: **belum teruji**. Gerbang backup `pg_dump` belum dipicu karena B1–B5 tidak memerlukan migrasi.
  - B6: **selesai** (`137fc72`, 34 unit + 18 e2e lulus); perbaikan redirect OAuth dev: **selesai** (backend `e3641ce`, frontend `ef8a1e6`, 14 e2e lulus). Penerimaan konsent penuh di akun Google/GitHub **belum teruji**; B7: **tidak dikerjakan**.
  - Jalur dialog konflik **Muat ulang** hanya dibuktikan di unit test; browser nyata membuktikan jalur **Timpa**.
  - Batas maksimal 200 antrean offline dibuktikan di unit test, belum diuji dengan 200 pesan di browser.
  - Putusnya WebSocket di e2e dibuktikan dengan menutup soket sungguhan melalui pembungkus `WebSocket` di harness, bukan dengan memutus adapter jaringan sistem operasi.
  - Baris `CONTROLS.md` yang masih bertanda **belum teruji** atau **teruji sebagian** tidak dinaikkan statusnya tanpa bukti baru.
  - P9 (integritas DSL lanjutan), P10 (performasi 300 node, audit aksesibilitas/responsif/kontras AA penuh), P11 (skenario tur akhir dan pemindaian konsol menyeluruh), dan P12 (laporan akhir `git diff --stat`, dependency, dokumentasi final) **belum dikerjakan**.
- **Cara uji manual 3–5 langkah per fitur P3–P8:**
  - **P3 — Pustaka shape:** (1) buka `http://localhost:3001/editor/00000000-0000-0000-0000-00000000e204` dan buka **Panel Bentuk**; (2) ketik nama bentuk di kolom cari dan pastikan daftar menyaring, bukan menambah entri palsu; (3) klik satu bentuk dari kategori Dasar dan satu dari kategori UML, lalu pastikan keduanya muncul di kanvas dengan tipe berbeda; (4) seret pratinjau bentuk ke kanvas, lepas, lalu `Ctrl+Z`: node hilang satu langkah; (5) jalankan `e2e/p3-shape-library.mjs` dan pastikan 0 fail.
  - **P4 — Gestur dan geometri:** (1) pilih satu node, tekan panah untuk nudge satu langkah dan `Shift`+panah untuk sepuluh langkah; (2) putar node 90° lalu balik horizontal, undo sekali per gestur; (3) pilih tiga node, terapkan rata atas dan distribusi horizontal, lalu undo sekali untuk mengembalikan ketiganya; (4) tekan Tab di panel dan di kanvas bergantian: fokus tidak dicuri kanvas; (5) salin gaya dari node berwarna ke node lain dan undo, pastikan gaya lama kembali.
  - **P5 — Sambungan:** (1) tarik dari handle sambung dua node dan beri label; (2) ubah routing lewat menu konteks, lalu geser waypoint dan perhatikan jalur mengikuti; (3) atur radius/label offset pada sambungan yang sama dan pastikan label tidak bertabrakan; (4) buat dua sambungan yang bersilangan dan pastikan jembatan persilangan terlihat; (5) simpan, refresh, dan pastikan waypoint serta gaya garis masih ada.
  - **P6 — Layout, struktur, template:** (1) pilih beberapa node, terapkan tata letak hierarki TB lalu LR, undo sekali per penerapan; (2) buat kontainer/swimlane, tambahkan anak, lalu lipat dan buka lagi; (3) sunting satu sel tabel, simpan, refresh, dan pastikan isi sel bertahan; (4) terapkan satu template dan satu tema, pastikan tema hanya mengubah render bukan data; (5) jalankan `e2e/p6-structure.mjs` dan `e2e/p6-templates.mjs`, keduanya 0 fail.
  - **P7 — Ekspor/impor/tampilan:** (1) ekspor PNG 2x dengan latar transparan dan margin, lalu ekspor PDF; (2) ekspor JSON dan DSL, hapus satu node, lalu impor kembali berkas tersebut dan pastikan node/edge kembali; (3) impor contoh Mermaid dan `.drawio`, catat bentuk yang didukung dan yang tidak; (4) buka mode presentasi, tekan `Ctrl+F`, `Ctrl+K`, `?`, lalu layar penuh; (5) jalankan `e2e/p7-export.mjs`, `e2e/p7-import.mjs`, dan `e2e/p7-view.mjs`, semuanya 0 fail.
  - **P8 - Backend/data (B1-B5):** (1) dengan Auto Save mati, PUT `content`/`view` yang berisi kunci tambahan lalu refresh: kunci itu masih terbaca (B1); (2) ubah posisi node, buka **Riwayat versi**, pulihkan versi lama, dan pastikan posisi serta routing kembali (B2); (3) buka dua tab, simpan versi basi di tab A, lalu pilih **Timpa** pada dialog konflik dan pastikan tab pengamat tidak mengirim PUT balik (B3); (4) ubah tipe diagram lewat **Ekstra → Jenis diagram** dan lewat header `@<tipe> "<judul>"`, simpan, refresh, lalu coba nilai `gantt` dan pastikan ditolak `400` tanpa versi berubah (B4); (5) ulangi lima langkah manual di entri P8/B5 untuk identitas, urutan lapisan, antrean offline, dan resync (B5).
  - **P8 - B6 dan OAuth:** (1) dokumen lama tetap satu tab **Halaman-1** tanpa kunci `pages`/`pageId` di API; (2) tambah halaman di satu tab, node halaman 2 tidak tampil di halaman 1, dan tab lain menerima daftar halaman; (3) ganti nama, pindah, simpan, refresh, lalu cek GET `/api/documents/<id>`; (4) hapus sampai satu halaman dan pastikan tombol hapus mati; (5) dari `/login` klik **Google** dan **GitHub** di halaman terpisah, pastikan `redirect_uri` memakai port `8081` dan `client_id` tidak kosong, lalu jalankan `e2e/oauth-smoke.mjs` 14/0.
- **Status berhenti:** seluruh gerbang P8/B0-B6 dan perbaikan redirect OAuth hijau; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0 dengan 0 fail. Kerja dilanjutkan atas permintaan pengguna; B7 tetap tidak dikerjakan.

---

## P8 - UJI-MANUAL.md (dokumentasi)

- **Tugas:** menyediakan prosedur manual checkpoint P8 yang dapat dijalankan ulang: perintah PowerShell untuk menyalakan Postgres/Redis lokal, backend dev `8081`, frontend `3001`, login `gradiol_e2e`, serta langkah klik-demi-klik P3-P8 dan daftar jujur "Yang belum teruji".
- **File diubah:** `UJI-MANUAL.md` (baru), `PROGRESS.md`.
- **Hash commit:** `9c92baa` (`docs: add P8 manual test runbook`); pekerjaan dihentikan sesuai permintaan dan menunggu `"lanjut"`.
- **Gerbang:** dokumentasi saja; tidak ada kode, skema, endpoint, atau konfigurasi yang diubah. Perintah dan selector mengikuti bukti yang sudah tercatat di entri P3-P8, `RUNBOOK.md`, dan `CONTROLS.md`. Tidak ada kata sandi atau nilai rahasia yang ditulis; hanya nama variabel `E2E_PASSWORD` dan `E2E_SEED_PASSWORD` yang disebut.
- **Cara uji manual 3-5 langkah:** lihat `UJI-MANUAL.md` bagian 1.2-1.6 untuk menyalakan stack dan login, lalu bagian 2 untuk P3-P8; setiap fitur memuat 3-5 klik dengan hasil yang diharapkan.
- **Langkah berikutnya:** jalankan prosedur manual bila diminta dan catat hasilnya; P9-P12 dan B7 tetap belum dikerjakan.

---

## P9 - integritas DSL lanjutan (selesai)

- **Tugas:** buktikan round-trip DSL yang aman untuk label duplikat, baris yang dihapus, sunting label, dan sambungan lama + baru dalam satu Apply; tinggi dock dapat diubah; penanda baris error; status sinkron yang akurat. Parser lama sengaja tidak diubah.
- **File diubah:** `lib/dsl/diagnostics.js` (baru), `lib/dsl/merger.js`, `lib/dsl/transformer.js`, `lib/dsl/serializer.js`, `components/editor/DslEditor.js`, `app/globals.css`, `test/test-p9-dsl-integrity.mjs` (baru), `e2e/p9-dsl.mjs` (baru), `e2e/p9-dsl-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** parser membuang nomor baris dan diam-diam mengabaikan pernyataan yang tidak dikenal; `transformer` membuat himpunan node dari `labelToId` sehingga label duplikat kehilangan deklarasi pertama; `merger` memakai satu node lama per label sehingga dua label sama mendapat id yang sama; serializer selalu menulis `->` sehingga `<->`/`-..->` berubah setiap kali Apply; label sambungan tidak bisa dikosongkan; status `Sinkron` bisa menulis ulang teks yang sedang diketik pengguna.
- **Perbaikan:** modul diagnostik teks mentah baru melaporkan tipe diagram tidak dikenal, blok atribut tak tertutup, baris asing (error, menghentikan Apply), serta label duplikat dan sambungan ke label yang tidak dideklarasikan (peringatan, tetap mengizinkan Apply) lengkap dengan nomor baris fisik. `transformer` menyusun himpunan node dari semua deklarasi, bukan dari nilai `labelToId`, dan meneruskan penanda `bidirectional`/`dotted` ke field dokumen yang sudah ada. `merger` menyimpan semua kandidat node per label sehingga tiap deklarasi memakai identitas berbeda, mengizinkan label sambungan dikosongkan, dan mempertahankan gaya serta waypoint untuk sambungan yang cocok. `serializer` menulis `<->` atau `-..->` dari field yang tersimpan sehingga text → canvas → text stabil. Dock memiliki penanda error/warning di gutter, `aria-invalid`, `aria-describedby`, banner yang menyebut baris, pengubahan tinggi lewat mouse dan keyboard (`role="separator"`), serta penyimpanan tinggi di preferensi lokal. Timer re-serialize kini tidak menimpa teks yang sedang diketik, dan Apply menampilkan teks kanonik yang benar-benar diterapkan sehingga chip sinkron jujur. Selector `data-gradiol-ui="true"` dan `lib/utils/export.js` tidak diubah; DSL dua arah tetap kompatibel.
- **Gerbang:** frontend `npm run lint` **0 error, 1 warning lama**; `npm run build` sukses; `npm run test:unit` **53 file lulus, 0 gagal** dengan `test-p9-dsl-integrity.mjs` **29/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit **0** dengan `p9-dsl` **20/0** pada browser Edge nyata dan seluruh tur lama tetap 0 fail (`backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5` 23/0, `b6-pages` 18/0, `oauth-smoke` 14/0). Backend `go test ./...` dan `go build ./...` tetap lulus; uji hanya memakai backend development `8081` + Postgres/Redis lokal. Artefak JSON e2e lama yang berubah karena dijalankan ulang dikembalikan; hanya `e2e/p9-dsl-results.json` yang disimpan sebagai bukti baru. Tidak ada migrasi SQL, endpoint, atau perubahan backend; `pg_dump` belum dipicu.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/demo`, tekan `Ctrl+Shift+D`, lalu pastikan teks DSL awal berstatus **Sinkron**, tanpa penanda merah/kuning di gutter.
  2. Tambahkan satu baris `baris yang tidak dikenal` di akhir: gutter baris tersebut berubah merah, banner menyebut nomor baris, chip menjadi **Error**, dan tombol **Terapkan DSL ke kanvas** menolak mengubah kanvas.
  3. Hapus baris tersebut, tambahkan `start "Start Request"` kedua: muncul peringatan kuning pada baris duplikat; Apply tetap berhasil dan kanvas memiliki satu node tambahan dengan id berbeda.
  4. Seret penggaris atas panel DSL atau fokuskan lalu tekan `ArrowUp`/`ArrowDown`: tinggi berubah, tersimpan di `gradiol-editor-ui`, dan tidak masuk ke dokumen saat **Simpan**.
  5. Setelah Apply, ketik satu baris node baru: chip berubah menjadi **Diubah** dan tidak kembali ke **Sinkron** oleh timer lama; jalankan `E2E_STRICT=1 node e2e/p9-dsl.mjs` untuk bukti 20/0.
- **Langkah berikutnya:** P10 (performansi 300 node, aksesibilitas, responsif, tema/kontras AA, empty/loading/error), lalu P11 (tur akhir dan pemindaian konsol); B7 tetap tidak dikerjakan.
- **Hash commit:** `0836af4` (`feat(dsl): harden integrity, diagnostics and sync status`).

---

## P10 - kualitas, performa, aksesibilitas, responsif, tema (selesai)

- **Tugas:** buktikan kanvas tetap mulus pada 300 node, operasi utama dapat dicapai dengan keyboard, dialog/toast/drawer memiliki semantik yang benar, tema terang/gelap tidak berkedip, kontras memenuhi AA, dan empat lebar layar tidak memiliki overflow horizontal. Tidak boleh ada error console dari kode kita.
- **File diubah:** `app/layout.js`, `app/globals.css`, `app/(app)/settings/page.js`, `app/(app)/editor/[id]/page.js`, `components/canvas/Canvas.js`, `components/canvas/Minimap.js`, `components/nodes/NodeItem.js`, `components/nodes/NodeRenderer.js`, `components/edges/BaseEdge.js`, `components/edges/EdgeRenderer.js`, `components/ui/Modal.js`, `components/ui/Toast.js`, `components/editor/DslEditor.js`, `test/test-p10-quality.mjs` (baru), `e2e/p10-quality.mjs` (baru), `e2e/p10-quality-results.json` (baru), `PROGRESS.md`.
- **Akar masalah:** minimap menulis store pada setiap `pointermove`; `NodeItem` menerima `children` yang selalu baru sehingga `memo()` tidak efektif; `BaseEdge` menerima array jump-mark baru pada setiap render; wheel handler React bersifat passive sehingga `preventDefault()` memicu error console; fokus dialog tidak masuk ke dialog; Tab dari badan halaman dicegat shortcut kanvas, tetapi Tab setelah klik kanvas justru keluar ke chrome; nilai tema diterapkan setelah hydration sehingga preferensi terang sempat menampilkan gelap.
- **Perbaikan:** drag minimap memakai `createFrameScheduler()` dengan `flush()` saat pointer dilepas; node dan edge membungkus komponen dengan `memo()`, bentuk dirender langsung di dalam `NodeItem`, dan `NO_JUMP_MARKS` menjaga identitas array. Wheel listener dipindah ke `addEventListener('wheel', … , { passive: false })` tanpa `onWheel` React. Kanvas dan node kini mengambil fokus keyboard saat diklik, Tab hanya mengitari objek bila kanvas benar-benar memiliki fokus, dan tombol panah/rotasi/sambungan/resize memiliki aktivasi Enter/Space (resize juga Arrow). `Modal` memiliki `role="dialog"`, `aria-modal`, label dari judul, focus trap, Escape, dan pemulihan fokus; drawer narrow-screen memakai semantik yang sama. `Toast` memakai live region, diagnostik DSL memakai `role="alert"` saat error, `Suspense` memiliki fallback terlihat, dan `html` memakai `lang="id"`. Tema disuntik sebelum hydration; Pengaturan menawarkan pilihan `Terang`; token teks redup dan warna status dinaikkan ke rasio AA. Target 40 px hanya diterapkan pada `(pointer: coarse)` agar geometri desktop tidak berubah. Selector `lib/utils/export.js`, `data-gradiol-ui="true"`, dan format dokumen lama tidak diubah; tidak ada dependency, endpoint, migrasi, atau field dokumen baru.
- **Gerbang:** frontend `npm run lint` **0 error, 1 warning lama** (`postcss.config.mjs`); `npm run build` sukses (Next.js 16.2.9, 12 halaman statis); `npm run test:unit` **54 file lulus, 0 gagal** dengan `test-p10-quality.mjs` **36/0**; `E2E_STRICT=1 node e2e/p10-quality.mjs` **17 pass, 0 fail** dengan 300 node ter-render, median frame zoom **16.7 ms**, dialog fokus/Escape benar, tema terang tersimpan, overflow **0 px** pada 375/768/1024/1440 px, dan console **0 error**. `E2E_STRICT=1 node e2e/p4-interactions.mjs` **15/0** membuktikan perbaikan fokus Tab tidak merusak regresi P4. `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit **0**: Control tour **36 pass/0 fail/2 skip**, P10 **17/0**, serta seluruh tur K1–K6, P2–P9, backend dan B1–B6 + OAuth tetap **0 fail**. Backend `go test ./...` dan `go build ./...` lulus; uji hanya memakai backend development `8081` + Postgres/Redis lokal. Artefak JSON lama yang berubah karena dijalankan ulang dikembalikan; hanya `e2e/p10-quality-results.json` yang disimpan sebagai bukti baru. `git diff --check` bersih kecuali peringatan konversi LF→CRLF yang sudah ada.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/demo`, tekan `Tab` dari badan halaman: fokus pergi ke menu/toolbar, bukan mengubah seleksi objek.
  2. Klik sebuah node, tekan `Tab`: fokus tetap di kanvas dan seleksi berpindah ke objek berikutnya; `Esc` membatalkan dan mengembalikan keadaan.
  3. Buka dialog impor/ekspor: fokus berada di dalam dialog, `Tab` tidak keluar, `Escape` menutup, lalu fokus kembali ke tombol pembuka.
  4. Muat diagram 300 node, geser minimap dan lakukan `Ctrl+wheel`: transform kanvas berubah, tidak ada `Unable to preventDefault`, dan panel console tetap kosong.
  5. Pilih tema **Terang** di Pengaturan, refresh, lalu periksa 375/768/1024/1440 px: tidak ada scroll horizontal dan teks redup tetap terbaca.
- **Belum teruji:** pembaca layar nyata, perangkat sentuh fisik dengan `(pointer: coarse)`, dan penelusuran keyboard satu per satu untuk seluruh kontrol `CONTROLS.md` (direncanakan di P11). Konsent penuh OAuth, `docker compose up` dari nol, konflik **Muat ulang** di browser, batas 200 antrean, putus adapter jaringan OS, dan restore multi-halaman tetap **belum teruji** dari fase sebelumnya. B7 sengaja tidak dikerjakan.
- **Langkah berikutnya:** P11 — tur kontrol penuh, skenario end-to-end login sampai pulihkan versi, dan pemindaian console; berhenti di checkpoint P11 dan menunggu `"lanjut"` sebelum P12.
- **Hash commit:** `90ef0a0` (`perf(ui): improve canvas quality and accessibility`).

---

## P11 — regresi penuh dan tur akhir (checkpoint, belum dinyatakan selesai)

- **Tugas:** jalankan skenario akhir login → buat diagram → bentuk tiap kategori → sambung → format → DSL → simpan → refresh → ekspor semua format → undo/redo → dua tab → riwayat versi → pulihkan → console nol error, lalu tutup celah inventaris `CONTROLS.md` yang menghalang klaim "setiap baris lulus". Berhenti di checkpoint P11 dan menunggu `"lanjut"` sebelum P12.
- **File diubah:** `lib/editor/commands.js`, `lib/editor/duplicateDocument.js` (baru), `lib/stores/preferences.js`, `components/editor/Toolbar.js`, `components/editor/EditorInfoModals.js` (baru), `components/editor/ShortcutSheet.js`, `components/editor/PropertyPanel.js`, `components/editor/Sidebar.js`, `components/editor/LayersPanel.js`, `components/editor/ContextMenu.js`, `components/editor/CanvasStatusOverlay.js`, `components/editor/AsciiImportModal.js`, `components/editor/ImportModal.js`, `components/canvas/Canvas.js`, `components/ui/Modal.js`, `app/(app)/editor/[id]/page.js`, `app/globals.css`, `test/test-p11-controls.mjs` (baru), `e2e/p11-regression.mjs` (baru), `e2e/p11-regression-results.json` (baru), `CONTROLS.md`, `PROGRESS.md`.
- **Akar masalah:** audit baris-demi-baris menemukan 14 command yang tercantum di matriks `CONTROLS.md` tetapi tidak terdaftar di registry (`file.rename`, `file.duplicateDocument`, lima command seleksi/properti, dua toggle view, dua rotasi 90°, `extra.templates`, dua command bantuan); `extra.settings` hanya toggling autosave tanpa dialog; 23 baris shortcut tidak punya `data-testid` per-id; beberapa target selector matriks belum terpasang; judul dokumen lokal tidak tersimpan sehingga duplikasi lokal tidak punya nama yang bisa dipertahankan.
- **Perbaikan:** 14 command ditambahkan secara aditif ke registry dan diberi aksi nyata di `Toolbar.js`/halaman editor. `Pengaturan editor`, `Panduan singkat`, dan `Tentang/versi` menjadi dialog nyata memakai `Modal` yang sudah memiliki focus trap dan Escape. `smartGuides` dan `statusBarVisible` menjadi preferensi browser yang tidak pernah masuk dokumen; rotasi 90° memakai aksi `rotate` yang sudah ada; `file.duplicateDocument` memakai `buildDocumentSavePayload` dan `documentsApi.create` tanpa endpoint/skema baru, dengan jalur lokal pada kunci `diagram-local-*`. `ShortcutSheet` kini memberi `editor-shortcut-<id>` untuk 23 baris. Selector aditif ditambahkan pada header, toolbar, panel bentuk/format, tab inspector, lapisan, retry kanvas, dan modal impor ASCII/JSON. Judul lokal kini ikut tersimpan di `diagram-<id>-title`. Selector `lib/utils/export.js`, `data-gradiol-ui="true"`, format dokumen lama, dan seluruh test lama tidak diubah atau dilemahkan. Audit lanjutan juga menemukan tiga kerapuhan: status bar dibaca langsung dari store saat render sehingga preferensi tersimpan `false` bisa memicu hydration mismatch, duplikasi API belum membawa `project_id` dan bisa mengirim tipe di luar enum, serta `Modal` menimpa `onMouseDown` pemanggil. Ketiganya diperbaiki: status bar memakai render pertama deterministik lalu berlangganan preferensi setelah mount, duplikasi menyalin `project_id` dan memvalidasi tipe sebelum `create`, dan `Modal` menggabungkan `onMouseDown` pemanggil tanpa menimpa atribut aksesibilitasnya. Input judul juga tidak lagi `autoFocus` ganda dan kini memilih teks lama saat dibuka dari menu.
- **Gerbang:** frontend `npm run lint` **0 error, 1 warning lama** (`postcss.config.mjs`); `npm run build` sukses (Next.js 16.2.9, 12 halaman statis); `npm run test:unit` **55 file lulus, 0 gagal** dengan `test-p11-controls.mjs` **98/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/p11-regression.mjs` **50 pass, 0 fail, 0 skip** (console dan pageerror nol di dua tab). Gerbang penuh final `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **exit 0**: unit 55/55 file; `control-tour` 36/0/2, K1 30/0, K2 27/0, K3 23/0/1 skip, K4 10/0, K5 4/0, K6 6/0, P10 17/0, **P11 50/0/0**, P2 21/0, P3 12/0, P4 15/0, P4-undo 14/0, P5 12/0, P6-layout 9/0, P6-structure 15/0, P6-templates 11/0, P7-export 11/0, P7-import 8/0, P7-view 14/0, P9 20/0, `backend-real` 12/0, B1 10/0, B2 12/0, B3 16/0, B4 15/0, B5 23/0, B6 18/0, OAuth 14/0. Backend `go test ./...` dan `go build ./...` lulus. Uji hanya memakai backend development `8081` + Postgres/Redis lokal; tidak ada migration SQL, endpoint baru, atau penulisan ke `SUPABASE_DATABASE_URL`.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/demo`, buka menu **Berkas**: klik **Ganti nama dokumen** → input judul header fokus; ketik nama baru dan tekan Enter.
  2. Masih di menu **Berkas**, klik **Duplikat dokumen**: editor berpindah ke `local-*`/dokumen baru dengan judul `(salinan)` dan kanvas yang sama; refresh tetap mempertahankan judul.
  3. Buka menu **Sunting** dengan satu node terpilih: **Pilih semua node**, **Pilih semua sambungan**, **Batalkan pilihan**, **Edit tooltip**, dan **Edit properti** masing-masing memberi efek yang teramati di kanvas/inspector.
  4. Buka menu **Lihat**: toggling **Panduan pintar** menghilangkan/ menampilkan garis panduan saat drag, **Status bar** menyembunyikan/menampilkan bilah bawah; keduanya bertahan refresh dan tidak muncul di DSL.
  5. Buka menu **Ekstra → Pengaturan editor** dan **Bantuan → Panduan singkat/Tentang**: ketiga dialog terbuka, Escape menutup, fokus kembali; `Ctrl+Shift+D` tetap sinkron dua arah seperti P9.
- **Status pada checkpoint:** bukti 14 command baru dan tiga dialog baru masih berhenti di inventaris/source-level (`test-p11-controls.mjs` 98/0), bukan eksekusi browser per item. Celah tersebut ditutup di bagian **P11 penutup** di bawah; catatan checkpoint ini sengaja dipertahankan sebagai riwayat jujur, bukan dihapus.
- **Langkah berikutnya pada checkpoint:** lengkapi bukti per baris; lihat bagian penutup untuk hasilnya.
- **Hash commit:** `f2ed97e` (`feat(controls): close P11 inventory gaps`); bukti checkpoint dan status jujur dicatat pada commit dokumentasi `21c2341`.

---

## P11 — penutup: setiap baris kontrol lulus (selesai)

- **Tugas:** menutup seluruh celah yang masih menghalang klaim "setiap baris `CONTROLS.md` lulus" dengan eksekusi browser nyata, bukan hanya inventaris kode; hanya setelah itu P12 boleh dimulai.
- **Hash commit kode:** `5132d5c` (`feat(controls): finish P11 browser evidence and gates`); hash commit dokumentasi ini dapat dibaca dari `git log -1 --format=%h` setelah commit.
- **File diubah:** `app/(app)/editor/[id]/page.js`, `components/editor/PropertyPanel.js`, `lib/stores/document.js`, `e2e/run-all.mjs`, `e2e/p11h-conflict-reload.mjs`, `e2e/p11h-multi-page-restore.mjs`, `e2e/p11h-ws-queue-limit.mjs`, `e2e/p11i-shortcuts.mjs`, `e2e/p11j-menu-dialogs.mjs`, `e2e/p11k-layers-retry.mjs`, `e2e/p11l-control-matrix.mjs`, `e2e/p11m-focus-audit.mjs` dan artefak `*-results.json` masing-masing; `CONTROLS.md`, `PROGRESS.md`.
- **Akar masalah:** `updateCustomProps` menulis `node.customProps` di level teratas sehingga tombol **Tambah properti kustom** tidak membuat baris yang tersimpan; `documentStore.load` menelan error sehingga tombol **Coba lagi** tidak pernah muncul saat muat gagal; runner `e2e/run-all.mjs` belum memanggil enam tur lanjutan; dan sejumlah baris matriks baru hanya dibuktikan oleh inventaris source-level.
- **Perbaikan:** `updateCustomProps` kini memakai `applyNodePatch({ data: { customProps: next } })`; `documentStore.load(id, { rethrow: true })` dipakai oleh overlay retry pada halaman editor sementara jalur konflik tetap memakai perilaku lama; `run-all.mjs` memanggil `p11h-*` dan `p11i`–`p11m`. Tidak ada backend, endpoint, migrasi SQL, field dokumen lama, selector `lib/utils/export.js`, atau atribut `data-gradiol-ui="true"` yang diubah. Test lama tidak diubah atau dilemahkan; test baru seluruhnya berada di file `e2e/p11h-*`, `p11i`–`p11m`.
- **Gerbang:** `npm run lint` **0 error, 1 warning lama** (`postcss.config.mjs`); `npm run build` sukses (Next.js 16.2.9, 12 halaman statis); `npm run test:unit` **55 file lulus, 0 gagal**; `test/test-p11-controls.mjs` **98/0**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **exit 0** (seluruh tur lama tetap 0 fail). Tur lanjutan pada bundle final: `p11-regression` **50/0/0**, `p11h-conflict-reload` **15/0**, `p11h-multi-page-restore` **23/0**, `p11h-ws-queue-limit` **18/0**, `p11i-shortcuts` **23/0/0**, `p11j-menu-dialogs` **24/0/0**, `p11k-layers-retry` **27/0/0**, `p11l-control-matrix` **54/0/1 skip** (skip hanya status `"Tersimpan"` API pada dokumen lokal `demo`; penyimpanan API dibuktikan oleh `p11-regression` dan `p11i`), `p11m-focus-audit` **28/0/3 skip** (pembaca layar, papan ketik fisik, skor axe/WCAG — bukan baris kontrol). Console/page error nol di dua tab. Backend `go test ./...` dan `go build ./...` lulus; `8081/api/health` **200**. Uji hanya memakai backend development `8081` + Postgres/Redis lokal, tidak ada penulisan ke `SUPABASE_DATABASE_URL` atau backend `8080`.
- **Status `CONTROLS.md`:** 97 baris tabel diperiksa; semua baris kontrol berstatus **berfungsi** dengan bukti browser nyata, tidak ada baris `gagal`, `teruji sebagian`, `teruji inventaris`, atau `belum teruji`. P11 dengan demikian **selesai** menurut aturan tertinggi.
- **Cara uji manual 3-5 langkah:**
  1. Buka `http://localhost:3001/editor/<id>` dengan backend `8081`, pilih node, buka **Format → Properti kustom**, klik **Tambah properti kustom**, isi kunci `p11-key` dan nilai `p11-value`; baris harus muncul dan tetap ada setelah refresh.
  2. Pada dokumen yang sama, buka tab lain, ubah judul dari tab A, lalu di tab B klik **Muat ulang** pada peringatan konflik: draft tersimpan, versi bertambah, dan kanvas memakai versi terbaru tanpa menimpa draft.
  3. Jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/p11i-shortcuts.mjs` dan `node e2e/p11k-layers-retry.mjs`: `Ctrl+D`, `Ctrl+S`, lapisan kunci/sembunyi/urutan, dan retry soket harus lolos tanpa skip.
  4. Tekan `Tab` dari badan halaman lalu dari kanvas, buka menu dengan `ArrowDown`/`Enter`, tutup dengan `Escape`, dan pastikan fokus terlihat; jalankan `node e2e/p11m-focus-audit.mjs` untuk bukti 28/0/3.
  5. Jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`; semua tur harus exit 0, lalu buka dua tab dan pastikan Console kosong.
- **Belum teruji di luar baris kontrol:** pembaca layar NVDA/JAWS/VoiceOver, papan ketik/perangkat sentuh fisik, skor axe/WCAG, konsent penuh OAuth (menunggu pendaftaran callback oleh pengguna), login provider penuh, dan `docker compose up` dari nol (menunggu konfirmasi `"backup selesai"`). B7 (tombol Bagikan) sengaja tidak dikerjakan.
- **Langkah berikutnya:** P12 — tampilkan perintah `pg_dump`, tunggu `"backup selesai"`, jalankan stack verifikasi terpisah `gradiol-verify`, lalu tulis `RUNBOOK.md`, `docs/BACKEND-CHANGES.md` final, `CONTROLS.md` final, dan laporan akhir; berhenti setelah laporan tanpa push/PR/review/merge.

---

## P12 — dokumentasi final dan pagar verifikasi Docker (selesai)

- **Tugas:** menyelesaikan `RUNBOOK.md`, `docs/BACKEND-CHANGES.md` final, `CONTROLS.md` final, dan laporan akhir dengan `git diff --stat`, dependency baru, seluruh gerbang, daftar jujur belum teruji/sengaja tidak dikerjakan, serta risiko tersisa.
- **Hash commit:** commit dokumentasi backend `e8d4b0e` (`docs(backend): finalize P12 backend change record`) dan `969250d` (`docs(backend): record verified clean docker migration`); kode backend tetap `c450665`. Commit dokumentasi frontend sebelumnya `4f049ce` (`docs(p12): finalize runbook and progress gate`); commit penutup ini dibaca dari `git log -1 --format=%h` setelah commit.
- **File diubah:** `RUNBOOK.md`, `CONTROLS.md` (final pada commit `b632cca`), `PROGRESS.md`; backend `docs/BACKEND-CHANGES.md`.
- **Gerbang:** frontend lint 0 error / 1 warning lama, build sukses, 55 file unit lulus, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0; backend `go test ./...` dan `go build ./...` lulus, `8081/api/health` 200. Docker verifikasi: `migrate` exit **0**, `public_tables=6`, `18081/api/health` **200**, volume `gradiol-verify_postgres_data`, URL DB/Redis lokal (pemeriksaan Boolean tanpa mencetak nilai), backup `D:\backup-gradiol-verify-2026-11-28.sql` dibuat setelah konfirmasi pengguna.
- **Cara uji manual 3-5 langkah:**
  1. Buka `RUNBOOK.md` dan ikuti gerbang frontend dengan `$env:E2E_STRICT='1'`, `$env:E2E_BACKEND='1'`, lalu `node e2e/run-all.mjs`.
  2. Periksa `CONTROLS.md`: semua baris kontrol berstatus **berfungsi**; hanya batas jujur di luar baris yang bertanda menunggu pengguna/belum teruji.
  3. Dari repo backend jalankan `go test ./...` dan `go build ./...`; pastikan tidak ada perubahan kontrak lama.
  4. Untuk Docker, pakai `$docker` penuh ke `docker.exe`, proyek `gradiol-verify`, `--env-file D:\gradiol-temp\gradiol-verify\verify.env`, dan override `verify-override.yml`; jangan pakai volume `postgres_data` lama.
  5. Jalankan perintah `pg_dump` di `RUNBOOK.md` bagian 4 dan tunggu tepat `"backup selesai"` sebelum menjalankan perintah schema-changing.
- **Belum teruji:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG, konsent penuh OAuth (menunggu pendaftaran callback), dan login provider penuh. Docker dari nol sudah teruji dan tidak lagi masuk daftar ini.
- **Langkah berikutnya:** tidak ada; P12 selesai. Berhenti setelah laporan akhir, tanpa push/PR/review/merge.

---

## W0 — Audit landing, dashboard, dan pengaturan (selesai)

- **Commit:** W0 `dabc05a`.
- **File diubah:** `WEB-CONTROLS.md` (baru), `PROGRESS.md`. **Tidak ada kode aplikasi yang diubah.**
- **Tugas:** inventaris setiap kontrol landing, dashboard, dan pengaturan; petakan endpoint yang sudah ada; petakan field daftar dokumen dan konsumen preferensi; periksa template dan dasar klaim landing; catat kontrol mati dan rencana W1–W6.
- **Hasil utama:** cuplikan DSL landing memakai sintaks yang tidak dikenal parser; baris bentuk pada mockup memiliki affordance hover tanpa efek; nav jangkar, tab Kanvas/DSL, template, cara kerja, FAQ, dan menu mobile belum ada. Dashboard memiliki CTA duplikat, sidebar `+` tidak membuka pembuatan workspace, statistik tampil saat kosong, belum ada kisi/thumbnail/favorit/urut/aksi massal/banner tamu, dan masih ada string Inggris. Pengaturan hanya memuat profil, tema, notifikasi, autosave, dan ukuran grid; tidak ada `schemaVersion`/migrasi, dan preferensi hanya lokal. Endpoint profil, ganti kata sandi, dokumen, workspace, project, versi, dan WebSocket sudah ada; endpoint preferensi, sesi, akun tertaut, dan hapus akun self-service tidak ada. Daftar dokumen tidak mengembalikan `content`, sehingga thumbnail W3 harus mengambil `documentsApi.get(id)` secara malas.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `npm run test:unit` → 55/55 file lulus; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser **0 gagal** (`backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5` 23/0, `b6` 18/0, `p11h` 15/23/18/0, `p11i` 23/0, `p11j` 24/0, `p11k` 27/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0). Backend tidak disentuh; commit `2d18714` (`bridge/` YAML) sengaja dibiarkan.
- **Cara uji manual 3–5 langkah:**
  1. Buka `/` dan bandingkan cuplikan DSL di `WEB-CONTROLS.md` §1 dengan grammar `lib/dsl/parser.js`; pastikan tidak ada `node`/`edge`/`style` sebagai pernyataan.
  2. Arahkan kursor ke baris `Flowchart` pada panel pratinjau; perhatikan hover tanpa aksi — dicatat sebagai kontrol mati, bukan dianggap berfungsi.
  3. Buka `/dashboard` tanpa masuk; perhatikan CTA pembuatan yang berulang dan label `Mode tamu` tanpa penjelasan.
  4. Buka `/settings`; ubah tema, lalu refresh — efek nyata, tetapi tidak ada tombol `Kembalikan ke bawaan`.
  5. Periksa tabel endpoint dan kunci preferensi di `WEB-CONTROLS.md` §4–§5 terhadap kode; semua status masih jujur, belum ada klaim selesai.
- **Belum teruji pada W0:** pembaca layar, perangkat sentuh fisik, skor axe/WCAG, dan konsent OAuth penuh. Tidak ada perubahan UI yang dinilai secara visual pada W0.
- **Langkah berikutnya:** W1 — kamus teks Indonesia, komponen bersama, `renderDiagramThumbnail`, `formatRelativeTime`, skema pengaturan berversi + migrasi nilai lama, dan test unit.

---

## W1 — Fondasi konten dan komponen bersama (selesai)

- **Commit:** W1 `466ed3d` (catatan hash ini menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `lib/web/copy.js`, `lib/web/settingsSchema.js`, `lib/web/diagramThumbnail.js`, `lib/web/formatRelativeTime.js`, `test/test-w1-foundations.mjs` (baru); `lib/stores/preferences.js`, `lib/editor/uiPreferences.js`, `components/ui/WebPrimitives.js` (baru), `components/ui/Modal.js`, `components/ui/BrandLogo.js`, `components/editor/VersionHistory.js`, `app/globals.css`, `e2e/p7-export.mjs`, `e2e/p7-view.mjs`, `WEB-CONTROLS.md`, `PROGRESS.md`.
- **Tugas:** kamus teks Indonesia tunggal; komponen bersama `SectionHeader`, `FeatureCard`, `TemplateCard`, `EmptyState`, `Toast` (existing), `ConfirmDialog`, `SettingRow`, `SegmentedControl`, `Toggle`, `Select`, `Kbd`, `Skeleton`; util murni `renderDiagramThumbnail(content)` dan `formatRelativeTime`; skema pengaturan berversi dengan migrasi nilai lama.
- **Hasil utama:** 29 kunci pengaturan didefinisikan sekali di `settingsSchema.js` dengan `schemaVersion: 1`, normalisasi tipe, alias nilai lama (`auto` → `system`, `default` → `quiet`, string boolean/angka), dan pelestarian kunci tak dikenal. Tiga pilihan aksen memenuhi kontras AA di dark dan light menurut test. Thumbnail memakai `getShapePath` dan `getDefaultNodeSize` yang sama dengan editor; sembilan template menghasilkan jumlah node/edge yang sama dengan data aslinya. `gradiol-editor-ui.gridVisible` yang mati dibuang, bukan dijadikan kontrol. Label tutup modal dan subtitle brand kini bahasa Indonesia; selector e2e lama diperbarui tanpa melemahkan assertion.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `npm run test:unit` → 65/65 file lulus (10 test W1 baru); `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser 0 gagal (`backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5` 23/0, `b6` 18/0, `p11h` 15/23/18/0, `p11i` 23/0, `p11j` 24/0, `p11k` 27/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0); console/page error nol. Percobaan pertama gagal karena server frontend tidak sengaja terhenti; ini kegagalan infrastruktur uji, bukan kode, dan diulang setelah server dinyalakan kembali.
- **Cara uji manual 3–5 langkah:**
  1. Jalankan `node --test test/test-w1-foundations.mjs`; pastikan 10/10 lulus.
  2. Di browser, buka editor dan modal mana pun; tombol tutup kini berlabel `Tutup` untuk pembaca layar.
  3. Simpan `user_settings` lama berisi `{"theme":"auto","gridSize":"32"}` di `localStorage`, refresh halaman, lalu periksa nilainya menjadi `theme: "system"`, `gridSize: 32`, dan `schemaVersion: 1`.
  4. Simpan `gradiol-editor-ui` lama berisi `gridVisible:false`; setelah editor dibuka kunci itu tidak lagi ikut terbaca, sementara `dslHeight` tetap dipertahankan.
  5. Periksa `components/ui/WebPrimitives.js`; dua belas komponen bersama tersedia sebagai ekspor bernama untuk dipakai W2–W5.
- **Belum teruji pada W1:** konsumen nyata untuk kunci pengaturan baru (target W3/W4), efek visual komponen pada halaman akhir, pembaca layar, perangkat sentuh fisik, skor axe/WCAG, dan konsent OAuth penuh. Belum ada klaim "sudah cantik".
- **Langkah berikutnya:** W2 — landing dengan jangkar dan menu mobile, hero dua kolom, mockup token, DSL dari serializer asli, enam kartu fitur dari registry, delapan template thumbnail, cara kerja, FAQ, CTA/footer, dan metadata.

---

## W2 — Landing (selesai)

- **Commit:** W2 `a4083b0` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/page.js`, `app/landing.css` (baru), `app/layout.js` (metadata), `lib/web/landingData.js` (baru), `test/test-w2-landing.mjs` (baru), `e2e/w2-landing.mjs` (baru), `e2e/run-all.mjs` (pola `w\d+-`), `WEB-CONTROLS.md`, `PROGRESS.md`.
- **Tugas:** nav lengket dengan jangkar dan menu seluler, hero dua kolom dengan mockup editor berbasis token, bagian DSL/kanvas dengan cuplikan nyata, enam kartu fitur dari registry, delapan template dengan thumbnail dari data, tiga langkah, FAQ, CTA penutup, footer, metadata, dan uji responsif 375/768/1024/1440 pada dark/light.
- **Hasil utama:** `LANDING_DSL` dibuat dari `serializeToText`, diparse ulang dengan `parseDSL`, dan test unit menyamakan jumlah node/edge dengan pratinjau. Jumlah bentuk dihitung dari `registeredShapeTypes()`, bukan ditulis tangan. Delapan template memakai `DIAGRAM_TEMPLATES` dan `renderDiagramThumbnail`; tautan template memakai `?template=<key>` yang dikonsumsi dashboard W3. Semua jangkar, tab, accordion, drawer, dan CTA memiliki efek nyata; elemen dekoratif tanpa affordance dibuang; label dan tahun bahasa Indonesia/dinamis. Metadata mencakup `lang="id"`, deskripsi, dan Open Graph.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/test-w1-foundations.mjs test/test-w2-landing.mjs` → 15/15; `npm run test:unit` → 70/70 file lulus; `node e2e/w2-landing.mjs` → 29/29, 0 gagal; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser 0 gagal; console/page error nol. Tidak ada overflow pada 375/768/1024/1440px, baik dark maupun light.
- **Cara uji manual 3–5 langkah:**
  1. Buka `/`, klik **Fitur**, **Cara kerja**, **Template**, dan **FAQ**; jangkar menggulir ke bagian yang benar dan menu seluler menutup setelah pilih.
  2. Pada bagian **Satu diagram, dua cara menulis**, ganti tab **Kanvas | DSL**; cuplikan DSL dapat diparse ulang dan jumlah node/edge sama dengan pratinjau.
  3. Periksa kartu **Pustaka bentuk lengkap**: angka bentuk berasal dari registry, bukan teks statis.
  4. Klik kartu template; alamat menuju `/dashboard?template=<key>` dan dashboard W3 langsung memilih template itu di dialog pembuatan.
  5. Perkecil jendela ke 375px dan ganti tema Terang/Gelap; tidak ada gulir horizontal dan seluruh teks tetap terbaca.
- **Belum teruji pada W2:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG, dan konsent OAuth penuh. Tidak ada klaim visual "sudah cantik"; penilaian diserahkan pada tangkapan layar W6.
- **Langkah berikutnya:** W3 — dashboard dengan CTA tunggal, mode tamu, empty state, kisi/daftar, thumbnail malas, pencarian/filter/urut, favorit, aksi nyata, aksi massal, palet perintah, dan sinkron selector regresi P11.

---

## W3 — Dashboard (selesai)

- **Commit:** W3 `00b42e0` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/(app)/dashboard/page.js`, `app/dashboard.css` (baru), `app/layout.js`, `e2e/w3-dashboard.mjs` (baru), `e2e/p11-regression.mjs`, `e2e/run-all.mjs`, `lib/web/dashboard.js` (baru), `lib/web/thumbnailQueue.js` (baru), `test/test-w3-dashboard.mjs` (baru), `WEB-CONTROLS.md`, `PROGRESS.md`.
- **Tugas:** CTA pembuatan tunggal, banner tamu, empty state enam template, kisi/daftar, thumbnail malas, pencarian/`Ctrl+K`, filter tipe/workspace, urutan, favorit, aksi kartu, aksi massal, impor JSON/DSL/teks, dan selector regresi P11 yang stabil.
- **Hasil utama:** `?template=<key>` dari landing langsung memilih template di dialog. Thumbnail diambil dari `GET /api/documents/:id` dengan antrean dua paralel dan cache memori, tanpa `IntersectionObserver` yang ternyata tidak merender pada ukuran uji. Guard auth menunggu hidrasi token agar akun nyata tidak salah masuk cabang tamu. Preferensi `dashboardView` dan `dashboardFavorites` bertahan setelah refresh. `e2e/p11-regression.mjs` memakai testid stabil dengan assertion dan cakupan yang sama, bukan selector teks lama. Label dan pesan dialog diterjemahkan ke bahasa Indonesia; konfirmasi memakai komponen bersama.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/test-w2-landing.mjs test/test-w3-dashboard.mjs` → 21/21; `npm run test:unit` → 71/71 file lulus; `node e2e/w3-dashboard.mjs` → 32/32, 0 gagal; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser 0 gagal (`w2` 29/0, `w3` 32/0, `backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5` 23/0, `b6` 18/0, `p11h` 15/23/18/0, `p11i` 23/0, `p11j` 24/0, `p11k` 27/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0); console/page error nol; tidak ada overflow 375/768/1024/1440px pada dark/light. Percobaan pertama gagal karena server frontend berhenti pada batas waktu proses uji; ini kegagalan infrastruktur, bukan kode, dan diulang setelah server dinyalakan dengan batas waktu lebih panjang.
- **Cara uji manual 3–5 langkah:**
  1. Buka `/dashboard?template=flowchart` saat sudah masuk; dialog pembuatan langsung memilih **Diagram alur**.
  2. Tanpa akun, perhatikan banner tamu yang menjelaskan batasan; tombol masuk menuju `/login`.
  3. Buat beberapa diagram, lalu pakai pencarian/`Ctrl+K`, filter tipe, urutan, kisi/daftar, dan favorit; refresh untuk melihat preferensi bertahan.
  4. Buka menu kartu lalu coba ganti nama, duplikat, pindah, sematkan, dan hapus; semua memanggil endpoint nyata dan menampilkan pesan hasil.
  5. Perkecil jendela ke 375px pada tema gelap dan terang; tidak ada gulir horizontal dan thumbnail tetap termuat.
- **Belum teruji pada W3:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, dan skor axe/WCAG. Tidak ada klaim visual "sudah cantik"; penilaian diserahkan pada tangkapan layar W6.
- **Langkah berikutnya:** W4 — halaman pengaturan delapan bagian dengan konsumen nyata untuk 29 kunci, audit otomatis, dan e2e ubah → efek → refresh → bawaan.

---

## W4 — Pengaturan (selesai)

- **Commit:** W4 `07745ad` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/(app)/settings/page.js`, `app/settings.css` (baru), `app/(app)/editor/[id]/page.js`, `app/globals.css`, `app/layout.js`, `components/canvas/Canvas.js`, `components/editor/Toolbar.js`, `components/layout/ThemeProvider.js`, `hooks/useStore.js`, `lib/api/auth.js`, `lib/api/client.js`, `lib/stores/preferences.js`, `middleware.js`, `lib/web/buildInfo.js` (baru), `lib/web/settingsAudit.js` (baru), `lib/web/settingsEffects.js` (baru), `test/test-w4-settings.mjs` (baru), `test/test-p10-quality.mjs`, `test/test-p7-export.mjs`, `e2e/w4-settings.mjs` (baru), `e2e/w3-dashboard.mjs`, `WEB-CONTROLS.md`, `PROGRESS.md`.
- **Tugas:** halaman pengaturan delapan bagian, tiap kunci punya konsumen nyata, simpan otomatis dengan umpan balik, `Kembalikan ke bawaan` per bagian, profil dan kata sandi lewat endpoint yang benar, cadangan nyata, mode tamu, audit konsumen, dan bukti browser ubah → efek → refresh → bawaan.
- **Hasil utama:** delapan bagian (Profil, Tampilan, Editor, Kolaborasi, Ekspor dan impor, Akun, Data, Tentang). Preferensi disimpan seketika dan menampilkan `Tersimpan`; profil memakai `PUT /api/auth/profile`; ganti kata sandi hanya untuk akun `local` lewat `PUT /api/change-password` dengan payload `current_password`/`new_password` dan `skipAuthRedirect` agar 401 karena kata sandi salah tidak menghapus sesi. Ekspor/impor cadangan memakai konten dan tampilan dokumen nyata; hapus data lokal memakai konfirmasi. Tombol sesi, akun tertaut, warna kursor/presence, dan hapus akun **sengaja tidak ditampilkan** karena alur/endpoint tidak ada; klien menimpa warna presence dari hash `id` yang deterministik. Audit `findSettingConsumers` mengabaikan halaman pengaturan, skema, `e2e`, `test`, dan `public`, serta **gagal** bila ada dari 29 kunci tanpa pemakai. Sembilan kunci yang sebelumnya belum terpakai kini dikonsumsi: presensi dan nama kursor di `Canvas.js`, aksen/densitas/ukuran teks/kurangi animasi di `ThemeProvider` + CSS, jeda autosave di editor, panel terbuka dan minimap lewat sinkronisasi `preferencesStore.save` → `writeUIPreferences`, serta format dan pola nama ekspor di dialog `Toolbar.js`. `useStore` memakai `getServerSnapshot` dan store preferensi menyediakannya untuk menghilangkan error hidrasi #418. `e2e/w3-dashboard.mjs` kini menunggu kanvas editor terpasang sebelum berpindah halaman; ini memperbaiki race condition sesi yang sesekali membuat dashboard jatuh ke mode tamu.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses; `node --test test/test-w4-settings.mjs` → 6/6; `npm run test:unit` → 80/80 file lulus; `node e2e/w4-settings.mjs` → 75/75, 0 gagal, nol error console/halaman/HTTP; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser 0 gagal (`w2` 29/0, `w3` 32/0, `w4` 75/0, `backend-real` 12/0, `b1` 10/0, `b2` 16/0+12/0, `b3` 18/0+16/0, `b4` 11/0+15/0, `b5` 20/0+23/0, `b6` 34/0+18/0, `p11h` 15/23/18/0, `p11i` 23/0, `p11j` 24/0, `p11k` 27/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0); tidak ada overflow 375/768/1024/1440px pada dark/light. Skenario kata sandi salah sengaja tidak memicu 401 di browser: e2e membuktikan dua perubahan kata sandi yang berhasil (sementara lalu pulih) dengan pemulihan cadangan lewat HTTP jika langkah kedua gagal; nilai kata sandi tidak dicetak.
- **Cara uji manual 3–5 langkah:**
  1. Buka `/settings` tanpa akun: delapan bagian tetap dapat dibuka, profil/cadangan/kata sandi tidak menulis ke server, dan catatan penyimpanan lokal terlihat.
  2. Saat masuk, ubah aksen, densitas, ukuran teks, kurangi animasi, jeda autosave, panel/minimap, format ekspor, lalu refresh: efek dan nilainya bertahan; klik **Kembalikan ke bawaan** pada bagian terkait dengan konfirmasi.
  3. Ubah nama lengkap/username, tunggu toast `Tersimpan`, refresh, lalu periksa sidebar menampilkan nilai baru dari `/auth/me`.
  4. Unduh cadangan, buat diagram baru, lalu impor berkas cadangan itu; dokumen baru harus berisi konten dan tampilan yang sama.
  5. Untuk akun `local`, ubah kata sandi ke nilai sementara lalu kembali ke nilai semula; pesan sukses nyata muncul dan sesi tidak terputus. Jalankan `node --test test/test-w4-settings.mjs` dan `node e2e/w4-settings.mjs` untuk bukti otomatis.
- **Belum teruji pada W4:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, dan skor axe/WCAG. Tidak ada klaim visual "sudah cantik"; penilaian diserahkan pada tangkapan layar W6.
- **Langkah berikutnya:** W5 — samakan bahasa, header, empty state, dan komponen bersama pada halaman Tim, Workspace, Login, dan Daftar tanpa mengubah logika.

---

## W5 — Konsistensi Tim, Workspace, Masuk, dan Daftar (selesai)

- **Commit:** W5 `f384d88` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/(app)/team/page.js`, `app/(app)/workspace/[id]/page.js`, `app/(auth)/forgot-password/page.js`, `app/(auth)/layout.js`, `app/(auth)/login/page.js`, `app/(auth)/register/page.js`, `app/globals.css`, `components/layout/AppSidebar.js`, `e2e/p11-regression.mjs`, `e2e/w3-dashboard.mjs`, `e2e/w4-settings.mjs`, `lib/web/copy.js` (sudah ada, diperluas), `test/test-w5-consistency.mjs` (baru), `e2e/w5-consistency.mjs` (baru), `WEB-CONTROLS.md`, `PROGRESS.md`.
- **Tugas:** samakan bahasa dan komponen pada halaman masuk, daftar, lupa kata sandi, Tim, dan Workspace tanpa mengubah alur autentikasi/API; sediakan selector stabil agar regresi lama tidak bergantung pada placeholder bahasa Inggris.
- **Hasil utama:** `WEB_COPY.auth`, `WEB_COPY.tim`, dan `WEB_COPY.workspace` menjadi satu sumber teks Indonesia. Halaman lupa kata sandi tidak lagi memalsukan pengiriman tautan; teksnya menyatakan tidak ada tautan yang dikirim dan mengarahkan ke pengaturan. `confirm()` bawaan browser diganti `ConfirmDialog`; daftar kosong memakai `EmptyState`, daftar memuat memakai `Skeleton`, dan peran ditampilkan sebagai `Pemilik`/`Editor`/`Pembaca`. `AppSidebar` memakai subtitle Indonesia. Tema gelap direpresentasikan dengan menghapus `data-theme` dan tema terang dengan `data-theme="light"`. E2e membuat workspace/proyek uji melalui backend dev `8081`, membuktikan proyek muncul setelah refresh, lalu menghapusnya; tidak ada data uji yang ditinggalkan dan tidak ada kredensial yang dicetak. Tombol Google/GitHub tetap memakai alur OAuth yang sudah ada; pendaftaran callback `8081` masih menjadi catatan lingkungan, bukan klaim selesai.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses (Next.js 16.2.9, Turbopack); `node --test test/test-w5-consistency.mjs` → 5/5; `npm run test:unit` → 85/85 file lulus; `node e2e/w5-consistency.mjs` → 86/86, 0 gagal; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh skrip browser 0 gagal (`w2` 29/0, `w3` 32/0, `w4` 75/0, `w5` 86/0, `backend-real` 12/0, `b1` 10/0, `b2` 12/0, `b3` 16/0, `b4` 15/0, `b5` 23/0, `b6` 18/0, `p11h` 15/23/18/0, `p11i` 23/0, `p11j` 24/0, `p11k` 27/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0); nol error console/halaman/HTTP; tidak ada overflow horizontal pada 375/768/1024/1440px, dark dan light. Putaran e2e pertama memperoleh 83/86 karena tiga assertion tema/bahasa gagal; ketiga masalah diperbaiki, frontend dibangun ulang dan server `3000`/`3001` direstart, lalu putaran akhir 86/86.
- **Cara uji manual 3–5 langkah:**
  1. Buka `/login`, `/register`, `/forgot-password`: seluruh label dan pesan berbahasa Indonesia; tombol tampilkan kata sandi sungguh mengubah `type` input; halaman lupa kata sandi tidak mengklaim tautan terkirim.
  2. Saat masuk, buka `/tim`, pilih workspace nyata, undang anggota uji, lalu batalkan; peran memakai `Pemilik`/`Editor`/`Pembaca` dan dialog tidak memakai `confirm()` bawaan browser.
  3. Buka `/workspace/[id]`, buat proyek uji, refresh untuk melihat proyek tetap ada, lalu hapus dengan dialog konfirmasi berbahasa Indonesia.
  4. Ganti tema Terang/Gelap dan perkecil jendela ke 375/768/1024/1440px; tidak ada gulir horizontal pada halaman W5.
  5. Jalankan `node --test test/test-w5-consistency.mjs` dan `node e2e/w5-consistency.mjs`; regresi `p11-regression.mjs`, `w3-dashboard.mjs`, dan `w4-settings.mjs` tetap memakai testid login yang sama dengan assertion yang tidak dilemahkan.
- **Belum teruji pada W5:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, dan skor axe/WCAG otomatis. Konsen OAuth penuh masih menunggu pendaftaran callback `8081`. Tidak ada klaim visual "sudah cantik"; penilaian diserahkan pada tangkapan layar W6.
- **Langkah berikutnya:** W6 — tambahkan `npm run shots`, hasilkan bukti tangkapan layar yang git-ignored, jalankan gerbang penuh terakhir, pastikan semua kontrol berstatus **berfungsi**, tulis laporan jujur, lalu berhenti tanpa push/PR/review/merge.

---

## W6 — Bukti visual akhir dan penutup Fase W (selesai)

- **Commit:** W6 `6ac607e` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `.gitignore`, `RUNBOOK.md`, `WEB-CONTROLS.md`, `package.json`, `e2e/shots.mjs` (baru), `test/test-w6-shots.mjs` (baru), `W6-REPORT.md` (baru), `PROGRESS.md`.
- **Tugas:** tambahkan `npm run shots` dengan browser nyata, hasilkan 30 tangkapan landing/dashboard tamu/kosong/berisi/pengaturan pada 375/768/1440px dark/light, tutup status akhir inventaris kontrol, jalankan gerbang terakhir, tulis laporan jujur, lalu berhenti.
- **Hasil utama:** `e2e/shots.mjs` memakai `launchBrowser()` dan API backend development `8081`, bukan data tiruan. Akun kosong dibuat sekali dan kredensialnya hanya ada di `e2e/screens/empty-account.json` (git-ignored). Untuk dashboard berisi, skrip membuat dokumen sementara berisi dua node dan satu edge lewat `POST` + `PUT /api/documents`, memastikan kartunya memuat `g.dt-node` dan bukan `rect.dt-fallback`, lalu menghapus dokumen (dan workspace bila dibuat) di `finally`; `manifest.json` mencatat `pembersihan`. Artefak `e2e/screens/` git-ignored. `WEB-CONTROLS.md` bagian 10 menjadi status akhir: kontrol yang ditampilkan **berfungsi**, dengan bukti e2e untuk assertion dan tangkapan hanya sebagai bukti visual. `W6-REPORT.md` mencatat batas yang belum teruji dan keputusan yang sengaja tidak dibuat. Tidak ada perubahan kode aplikasi, dependency, skema, atau secret.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses (Next.js 16.2.9, Turbopack, 12 halaman); `npm run test:unit` → seluruh test lulus, 0 gagal, termasuk `test-w6-shots.mjs` 5/5 dan `test-w5-consistency.mjs` 5/5; `npm run shots` → 30 berkas, 0 masalah, `"masalah": []`, nol error console; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, 0 gagal (`w2` 29/0, `w3` 32/0, `w4` 75/0, `w5` 86/0, regresi P11 dan backend 0 gagal); nol error console/halaman/HTTP; tanpa overflow 375/768/1024/1440px dark/light dari tur e2e. Build ulang dan restart `3000`/`3001` dilakukan sebelum gerbang akhir.
- **Cara uji manual 3–5 langkah:**
  1. Pastikan backend development `8081` dan frontend `3001` berjalan, lalu jalankan `npm run shots`.
  2. Buka `e2e/screens/manifest.json`: harus ada 30 entri, `"masalah": []`, dan `pembersihan.dokumen` berstatus `dihapus`.
  3. Periksa `e2e/screens/dashboard-berisi-berisi-1440-terang.png`: kartu dokumen uji menampilkan pratinjau dua node, bukan kotak "Diagram kosong".
  4. Bandingkan `landing-*`, `dashboard-tamu-*`, `dashboard-kosong-*`, `dashboard-berisi-*`, dan `pengaturan-*` pada 375/768/1440px untuk gelap dan terang; nilai estetika tetap keputusan Anda.
  5. Jalankan `node --test test/test-w6-shots.mjs` dan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`; regresi Fase W dan editor tetap 0 gagal.
- **Belum teruji pada W6:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG otomatis, dan alur lengkap OAuth menunggu callback `8081` didaftarkan. Tangkapan tidak mencakup 1024px dan tidak menjalankan assertion interaksi; bukti tersebut berasal dari e2e. Tidak ada klaim visual "sudah cantik".
- **Langkah berikutnya:** tidak ada. Fase W selesai; berhenti tanpa push, pull request, review, atau merge.

---

## W7a - Kerapian halaman pengaturan (selesai)

- **Commit:** W7a `1ab3e56` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/settings.css`, `app/(app)/settings/page.js`, `e2e/w4-settings.mjs`, `PROGRESS.md`.
- **Tugas:** merapikan tata letak halaman pengaturan yang berantakan tanpa mengubah kunci, nilai, atau perilaku kontrol.
- **Hasil utama:** isi halaman kini benar-benar bisa di-scroll di dalam `page-main`, dengan padding yang sejajar dengan header dan lebar maksimal yang menjaga ritme dua kolom. Border atas ganda pada `.setting-row` dan margin ganda pada deskripsi dihapus; label di dalam `Toggle` disembunyikan hanya saat berada di `SettingRow` karena label sudah ada di kolom kiri. Tujuh `Select` yang sudah diberi `htmlFor` tidak lagi membuat label tersembunyi kedua, sehingga setiap kontrol punya satu nama aksesibel. Form kata sandi mengikuti grid dua kolom yang sama dengan baris lain dan kembali satu kolom pada layar sempit. Navigasi bagian memakai offset sticky yang diukur dari tinggi header nyata, jadi tautan tidak tertutup header. Tidak ada dependency, endpoint, skema, atau kredensial baru.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses, 12 halaman; `npm run test:unit` → seluruh unit test lulus, 0 gagal; `node e2e/w4-settings.mjs` dengan `E2E_BACKEND=1` → 88/88, 0 gagal, termasuk scroll nyata, satu garis per baris, jarak deskripsi, label toggle/select tunggal, jangkar terlihat, dan form sandi sejajar; nol error console/halaman/HTTP; tanpa overflow horizontal 375/768/1024/1440px. Frontend dibangun ulang dan server `3000`/`3001` direstart sebelum e2e. Tur penuh `run-all` dijalankan setelah ketiga sub-tugas W7.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/settings` pada 1440px; gulir sampai bagian Data dan Tentang—keduanya kini dapat dibaca dan tidak terpotong.
  2. Klik tautan **Editor** di navigasi kiri; judul bagian harus mendarat di bawah header, bukan tertutupnya.
  3. Perhatikan setiap baris: satu garis pemisah, deskripsi dekat dengan label, dan sakelar tidak mengulang teks label di kanan.
  4. Untuk akun lokal, buka **Akun dan keamanan**; dua kolom kata sandi sejajar dengan baris lain. Pada 375px, semua kolom menjadi satu kolom.
- **Belum teruji pada W7a:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, dan skor axe/WCAG otomatis. Tidak ada klaim visual "sudah cantik".
- **Langkah berikutnya:** W7b - buat rute garis ortogonal bersudut bulat sebagai bawaan baru dan pastikan garis dihitung ulang mengikuti node saat digeser.

---

## W7b - Rute sambungan ortogonal bersudut bulat (selesai)

- **Commit:** W7b `e452df9` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `components/canvas/Canvas.js`, `components/nodes/NodeItem.js`, `lib/utils/constants.js`, `lib/utils/geometry.js`, `test/test-w7-edges.mjs` (baru), `e2e/w7-edges.mjs` (baru), `e2e/w7-edges-results.json` (baru), `PROGRESS.md`.
- **Tugas:** jadikan sambungan baru sebagai rute ortogonal dengan sudut bulat seperti draw.io, samakan preview dengan hasil akhir, dan pastikan rute dihitung ulang dari geometri node hidup saat node digeser.
- **Hasil utama:** `getNewEdgeFields()` menjadi satu-satunya sumber tipe, radius, dan penanda untuk edge baru. Jalur pembuatan dari dot koneksi maupun panah cepat kini memakai helper itu; tipe lama, `normalizeEdgeType`, dan data lama tidak berubah. Preview koneksi memakai gaya edge yang disunting bila sedang menyambung ulang, otherwise gaya bawaan baru. `orthogonal-rounded` memakai radius 12 px penuh pada tikungan yang cukup ruang; klamp lama ~1 px sengaja dipertahankan untuk `step`/`orthogonal`/`entity-relation` agar dokumen lama identik. Saat A* menaruh waypoint dekat pegangan, tikungan mengikuti ruang yang ada dan tidak pernah melewati batas segmen; unit test membuktikan radius penuh 12 px bila geometri memungkinkan. Rute selalu dihitung ulang dari posisi node saat render, tanpa menulis waypoint otomatis ke dokumen. Tidak ada dependency, endpoint, skema, atau kredensial baru.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses, 12 halaman; `npm run test:unit` → 91 file lulus, 0 gagal, termasuk `test-w7-edges.mjs` 20/0 dan U5 28/0 yang tetap memakai kontrak lama; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0 dengan `w7-edges` 23/0, `w4-settings` 88/0, dan seluruh tur lama 0 gagal. Bukti browser mencakup drag sambungan nyata, preview ortogonal, dua tikungan `Q`, radius yang terklamp aman, perubahan `d` saat node digeser, nol error console/halaman/HTTP, serta tanpa overflow horizontal 375/768/1024/1440 px pada dark dan light. Backend dev `8081` dan frontend `3000`/`3001` direstart/dibangun ulang sebelum gerbang.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, tambahkan dua bentuk, arahkan ke salah satunya, lalu tarik titik sambungan ke bentuk kedua.
  2. Garis pratinjau dan hasil akhir harus sama-sama ortogonal dengan tikungan bulat, bukan kurva bezier.
  3. Geser salah satu node; garis harus langsung mengikuti posisi baru tanpa waypoint tersimpan.
  4. Ubah routing edge lama ke `Step` atau `Orthogonal`; tampilannya tetap seperti sebelum W7.
  5. Ulangi pada 375/768/1024/1440 px serta dark/light, lalu jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`.
- **Belum teruji pada W7b:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG otomatis, dan perbandingan pixel-for-pixel dengan draw.io. Tidak ada klaim visual "sudah cantik".
- **Langkah berikutnya:** W7c - rapikan panel shapes dan samakan payload drag, ukuran, serta bentuk hasil drop.

---

## W7c - Panel shapes rapi dan payload drag konsisten (selesai)

- **Commit:** W7c `5cc6040` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/globals.css`, `components/editor/ShapeScratchpad.js`, `components/editor/Sidebar.js`, `lib/editor/shapeLibrary.js`, `test/test-w7-shapes.mjs` (baru), `e2e/w7-shapes.mjs` (baru), `e2e/w7-shapes-results.json` (baru), `PROGRESS.md`.
- **Tugas:** rapikan tata letak dan urutan panel Bentuk, lalu samakan payload drag, ukuran preview, serta bentuk hasil drop untuk semua sumber bentuk.
- **Hasil utama:** `buildShapeDragPayload()` sekarang dipakai pustaka, bentuk "Dalam diagram ini", alat Teks, dan Papan coret. Payload selalu berisi `type`, `label`, `width`, `height` dari `getDefaultNodeSize`/ukuran tersimpan; `style`/`data` hanya ikut untuk entri Papan coret, sehingga payload pustaka biasa tidak berubah. Semua tombol bentuk kini `draggable`, punya `data-testid` stabil, dan menampilkan ukuran asli di tooltip. Judul panel diganti dari `SHAPES` menjadi `Bentuk`; urutan bagian dibuat tetap: Papan coret → Dalam diagram ini → Alat → pustaka. CSS menambahkan pemisah atas bagian pertama, perataan baris grid, batas lebar tombol, dan line box label yang stabil. Tidak ada dependency, endpoint, skema, kredensial, atau kontrol mati baru.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses, 12 halaman; `npm run test:unit` → seluruh file lulus, 0 gagal, termasuk `test-w7-shapes.mjs` 23/0, `test-p3-shape-panel.mjs` 30/0, dan `test-u5-affordance.mjs` 28/0; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0 dengan `w7-shapes` 28/0, `w7-edges` 23/0, `w4-settings` 88/0, `w5-consistency` 86/0, dan seluruh tur lama 0 gagal. Bukti browser mencakup payload keempat sumber drag, 87 tombol semuanya `draggable` dan berukuran, drop pustaka ke kanvas dengan bounding box 60×140 serta path lifeline yang sama dengan preview, nol error console/halaman, dan tanpa overflow horizontal 375/768/1024/1440 px pada dark dan light. Backend dev `8081` serta frontend `3000`/`3001` direstart dari build terbaru sebelum gerbang.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo` dan periksa panel kiri: judulnya `Bentuk`, Papan coret di atas, lalu "Dalam diagram ini", "Alat", dan pustaka bentuk.
  2. Arahkan ke tombol bentuk mana pun; tooltip harus mencantumkan ukuran aslinya dalam px.
  3. Klik bentuk untuk menambah node, lalu seret tombol yang sama ke kanvas; preview dan node akhir harus memakai bentuk serta ukuran yang sama.
  4. Pilih node, klik "Tambah seleksi" di Papan coret, lalu seret entri tersebut; ukuran, warna, dan data salinan harus tetap terbawa.
  5. Ulangi pada 375/768/1024/1440 px serta dark/light, lalu jalankan `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`.
- **Belum teruji pada W7c:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG otomatis, dan perbandingan pixel-for-pixel dengan draw.io. Tidak ada klaim visual "sudah cantik".
- **Langkah berikutnya:** gerbang akhir W7 dan laporan ringkas yang jujur selesai; lihat `W7-REPORT.md`. Berhenti tanpa push, PR, review, atau merge.

---

## W8 - Waypoint sambungan, ekspor tajam, dan siluet bentuk (selesai)

- **Commit:** W8 `18e246f` (hash dicatat menyusul dalam commit dokumentasi terpisah karena hash tidak dapat ditulis di dalam commit yang sama).
- **File diubah:** `app/globals.css`, `app/settings.css`, `components/edges/BaseEdge.js`, `components/edges/EdgeHandleRenderer.js`, `components/editor/PropertyPanel.js`, `components/editor/Toolbar.js`, `e2e/shots.mjs`, `lib/utils/export.js`, `lib/utils/geometry.js`, `lib/utils/shapePaths.js`, `lib/utils/shapes.js`, `lib/web/settingsSchema.js`, `test/test-w8-shapes.mjs` (baru), `test/test-w8-waypoints.mjs` (baru), `e2e/w8-waypoints.mjs` (baru), `e2e/w8-waypoints-results.json` (baru), `PROGRESS.md`.
- **Tugas:** tambahkan waypoint sambungan yang benar-benar bisa dipilih, digeser, ditambah, dihapus, di-reset, dan tersimpan; rapikan pengaturan serta panel bentuk tanpa memutus kontrak lama; tajamkan dan opaqkan semua format ekspor yang sudah ada.
- **Hasil utama:** waypoint disimpan di `edges[].waypoints` sebagai data visual-only dan dipakai langsung oleh geometri rendering; `view.routing[edge.id]` tidak dipakai untuk waypoint dan tidak muncul pada bukti browser. A* tetap menjadi fallback saat waypoint kosong. Handle tambah dirender sebelum handle geser tetapi handle geser menang saat overlap; `getWaypointAddPoints()` menyembunyikan handle yang terlalu dekat dengan waypoint tersimpan. Klik pada rute memakai proyeksi ke polyline nyata, bukan midpoint endpoint mentah; drag, hapus, reset, dan nudge papan ketik semuanya memakai jalur store yang sama dan bertahan refresh. Label handle addition diganti menjadi `Sisipkan titik rute pada segmen N` setelah matriks P11L menemukan tabrakan nama aksesibel dengan tombol inspector; testid, urutan, payload drag, dan path exact yang dijaga test tidak diubah. `EXPORT_DEFAULTS` dan `normalizeExportOptions()` tetap apa adanya; `exportOptionsFor()`/`resolveCloneTheme()` mengubah “Ikuti tema” menjadi warna opaque, me-resolve token CSS di klon SVG, mengganti `foreignObject` label menjadi `<text>` terukur, memakai Blob URL, membatasi sisi raster maksimal 16384 px, dan menghitung batas dari node terlihat plus waypoint. Default UI ekspor menjadi skala 2 dan margin 40; fallback nilai invalid tetap 1. Scroller `.settings-page .page-main` tetap `overflow-y:auto`; tail kosong dihapus dengan padding dan tangkapan `fullPage:false`. Siluet `database`, `document`, `multi-document`, `class`, dan `cylinder` diperbaiki secara additif; path exact serta ukuran `lifeline` `60×140` tidak disentuh. Tidak ada dependency, endpoint, migrasi/skema, secret, atau kontrol mati baru.
- **Gerbang:** `npm run lint` → 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` → sukses, 12 halaman, hanya warning deprecation middleware; `npm run test:unit` → 94 assertion lulus, 0 gagal, termasuk `test-w8-waypoints.mjs` 34/0 dan `test-w8-shapes.mjs` 14/0; `node e2e/w8-waypoints.mjs` → 36/0; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0 dengan seluruh tur 0 gagal (`w8` 36/0, `w7-edges` 23/0, `w7-shapes` 28/0, `p11-regression` 50/0/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0). Bukti mencakup add/drag/klik-tambah/hapus/reset/reload waypoint, ekspor PNG/JPG/WebP/SVG dengan latar opak, regresi PDF/clipboard, nol error console/halaman, serta tanpa overflow horizontal 375/768/1024/1440 px pada dark dan light. Frontend dibangun ulang dan server `3000`/`3001` direstart sebelum gerbang penuh; backend hanya `http://localhost:8081/api/health`.
- **Cara uji manual 3-5 langkah:**
  1. Buka `/editor/demo`, pilih sambungan, lalu klik tanda `+` pada rute atau tombol **Tambah titik** di inspector; titik baru harus muncul tepat di rute yang terlihat.
  2. Seret titik tersebut, tekan panah untuk nudge, tekan `Delete` untuk menghapus, lalu simpan dan refresh; posisi waypoint harus bertahan di `edges[].waypoints`.
  3. Klik **Reset rute** pada kanvas untuk menghapus waypoint; rute kembali ke perhitungan otomatis tanpa menulis `view.routing`.
  4. Buka dialog ekspor, pilih latar **Ikuti tema**, unduh PNG/JPG/WebP/SVG; latar harus opak dan teks tidak memakai `foreignObject`. Periksa pula PDF dan **Salin gambar** masih berfungsi.
  5. Buka `/settings` pada 375/768/1024/1440 px di dark dan light; area gulir tetap ada tetapi tidak ada ekor kosong panjang atau gulir horizontal.
- **Belum teruji pada W8:** pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh/kapan ketik fisik, skor axe/WCAG otomatis, perbandingan pixel-for-pixel dengan draw.io, dan alur OAuth penuh. Tidak ada klaim setara draw.io atau “sudah cantik” tanpa bukti tersebut.
- **Langkah berikutnya:** tidak ada; lihat `W8-REPORT.md`. Berhenti tanpa push, PR, review, atau merge.
---

## W9 - Lanjutan W8: CORS dua port, drag pointer, dan gerbang anti-flap (selesai)

- **File diubah (frontend):** `RUNBOOK.md`, `app/globals.css`, `components/edges/EdgeHandleRenderer.js`, `e2e/auth-cors.mjs` (baru), `e2e/auth-cors-results.json` (baru), `e2e/control-tour.mjs`, `e2e/k2-menu.mjs`, `e2e/k6-hydration.mjs`, `e2e/p10-quality.mjs`, `e2e/p11j-menu-dialogs.mjs`, `e2e/run-all.mjs`, `e2e/w7-edges.mjs`, `e2e/w8-waypoints.mjs`, `e2e/w8-waypoints-results.json`, `test/test-w8-waypoints.mjs`.
- **File diubah (backend):** `.env.example`, `README.md` - contoh `FRONTEND_URL` mengizinkan `3000` dan `3001`, serta `BACKEND_URL` development `8081`.
- **Masalah yang ditutup:** backend development `8081` sebelumnya hanya mengizinkan origin `http://localhost:3001`. Dari `http://localhost:3000`, preflight `OPTIONS /api/auth/register` balas 204 tanpa `Access-Control-Allow-Origin`, sehingga browser mengubahnya menjadi `TypeError: Failed to fetch` saat login/register. Backend development direstart dengan `FRONTEND_URL=http://localhost:3000,http://localhost:3001`; kedua origin kini menerima header CORS yang benar. Ini konfigurasi lingkungan, bukan perubahan kode atau skema.
- **Hasil utama:** drag waypoint dan label sambungan dipindah dari `mousemove`/`mouseup` ke `pointermove`/`pointerup`/`pointercancel` dengan `setPointerCapture`, sehingga target sentuh nyata tidak lagi bergantung pada event mouse. CSS menambah `touch-action: none` pada handle. Bukti browser W8 bertambah: waypoint benar-benar menerima fokus dengan `aria-label` `Geser waypoint ...`, PDF diunduh dengan tanda tangan `%PDF`, dan **Salin gambar** menghasilkan PNG dengan alpha piksel 255. `e2e/auth-cors.mjs` menjadi regression guard baru: login dari `3000` dan `3001` harus sampai `/dashboard` tanpa `Failed to fetch`, dan register dengan email yang sudah ada harus sampai ke backend (422) tanpa `Failed to fetch`; kredensial dibaca dari `.env.e2e.backend` dan tidak pernah dicetak.
- **Perapian gerbang:** beberapa tur lama mengambil snapshot sebelum kanvas selesai ter-hydrate (jumlah node bertahap 4 lalu 7) atau sebelum label header sempat mount, sehingga gerbang penuh sesekali gagal berganti-ganti tur. `p10-quality`, `k2-menu`, `k6-hydration`, `p11j-menu-dialogs`, `w7-edges`, dan `control-tour` kini menunggu kondisi stabil, bukan tidur tetap. Akar flakiness lain ditemukan: proses `next start` lama pada port `3000` masih memakai manifest sebelum `npm run build` ditimpa, menghasilkan hydration mismatch; kedua server produksi direstart setelah build sebelum gerbang dijalankan.
- **Gerbang:** `npm run lint` - 0 error, 1 warning lama `postcss.config.mjs`; `npm run build` - sukses, 12 halaman, hanya warning deprecation middleware; `npm run test:unit` - 94 assertion, 0 gagal, termasuk `test-w8-waypoints.mjs` 39/0 dan `test-w8-shapes.mjs` 14/0; `node e2e/w8-waypoints.mjs` - 39/0; `node e2e/auth-cors.mjs` - 4/0; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` - exit 0, seluruh tur 0 gagal (`auth-cors` 4/0, `w8` 39/0, `p11j` 24/0/0, `p11l` 54/0/1 skip, `oauth-smoke` 14/0). Verifikasi browser nyata: login dari `3000` dan `3001` keduanya redirect ke `/dashboard` dengan 0 error console; register dari kedua port menghasilkan 422 validasi (bukan `Failed to fetch`).
- **Belum teruji pada W9:** NVDA/JAWS/VoiceOver, papan ketik/perangkat sentuh fisik, skor axe/WCAG otomatis, pixel-for-pixel draw.io, alur OAuth penuh sampai konsent penyedia, dan inferensi bahwa semua flakiness hilang pada mesin lain. Perbaikan ini tidak membuktikan "sudah cantik" atau aksesibilitas universal.
- **Langkah berikutnya:** tidak ada dalam lingkup ini; lihat `W9-REPORT.md`. Berhenti tanpa push, PR, review, atau merge.

---

## W9 - Catatan berhenti rapi hari ini

### Yang selesai

- CORS backend development diperbaiki: `FRONTEND_URL=http://localhost:3000,http://localhost:3001`, sehingga login/register dari kedua port tidak lagi menghasilkan `Failed to fetch`. Contoh `.env.example`, README backend, dan RUNBOOK frontend diselaraskan. Backend dijalankan ulang pada `8081` dengan DB/Redis lokal dan `GRADIOL_SKIP_AUTOMIGRATE=1`.
- Drag waypoint dan label sambungan memakai pointer events + `setPointerCapture`; `touch-action: none` ditambahkan pada handle.
- Bukti browser W8 diperluas: fokus/aria waypoint, signature PDF, dan alpha PNG clipboard = 255 (latar opak). `e2e/auth-cors.mjs` ditambahkan sebagai regression guard login/register dua port.
- Tur yang mengambil snapshot terlalu awal (`p10`, `k2`, `k6`, `p11j`, `w7-edges`, `control-tour`) diubah menunggu kondisi stabil. Penyebab flakiness lain: proses `next start` lama setelah `npm run build`; kedua frontend direstart setelah build.
- Gerbang terakhir: `npm run lint` 0 error / 1 warning lama, `npm run build` sukses 12 halaman, `npm run test:unit` 94/0, `node e2e/w8-waypoints.mjs` 39/0, `node e2e/auth-cors.mjs` 4/0, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0 dengan seluruh tur 0 gagal. Tidak ada commit hari ini; tidak ada push/PR/review/merge.

### Yang tertunda (file sedang diubah, belum di-commit)

- Frontend - sumber perilaku: `app/globals.css`, `components/edges/EdgeHandleRenderer.js`.
- Frontend - pengujian: `test/test-w8-waypoints.mjs`; `e2e/auth-cors.mjs` (baru), `e2e/control-tour.mjs`, `e2e/k2-menu.mjs`, `e2e/k6-hydration.mjs`, `e2e/p10-quality.mjs`, `e2e/p11j-menu-dialogs.mjs`, `e2e/run-all.mjs`, `e2e/w7-edges.mjs`, `e2e/w8-waypoints.mjs`.
- Frontend - dokumentasi: `PROGRESS.md`, `RUNBOOK.md`, `W9-REPORT.md` (baru).
- Frontend - artefak hasil uji yang ikut berubah setiap gerbang: seluruh `e2e/*-results.json` yang terlacak, plus belum terlacak `e2e/auth-cors-results.json`, `e2e/w2-landing-results.json`, `e2e/w3-dashboard-results.json`, `e2e/w4-settings-results.json`, `e2e/w5-consistency-results.json`. Perlu dikurasi/dikecualikan sebelum commit agar working tree tidak noisy.
- Backend - dokumentasi: `.env.example`, `README.md`.

### Langkah berikutnya

1. Kurasi artefak `e2e/*-results.json`: simpan hanya bukti yang dibutuhkan atau pindahkan ke evidence yang git-ignored, lalu hapus hasil `w2`-`w5` yang tidak terlacak.
2. Jalankan ulang lint/build/unit/gerbang penuh dari server yang baru direstart, lalu commit perubahan di atas jika masih hijau. Jangan commit kode yang gagal lint atau build.
3. Baru setelah itu lanjut ke pekerjaan terpisah (belum dimulai hari ini): skor axe/WCAG otomatis, uji papan ketik/perangkat sentuh fisik, font/outline ekspor SVG lintas OS, dan alur OAuth penuh. Tidak ada klaim "sudah cantik" atau setara draw.io tanpa bukti tersebut.

### Perintah menyalakan server dev

```powershell
# 1. Dependensi lokal backend (Postgres 5432 + Redis 6379)
cd "D:\Document 14 september\xampp 14 sep\Gradiol Frontend\Graphic-Diagram-Online-Backend"
docker compose up -d db redis

# 2. Backend development 8081 (kredensial/OAuth disuntikkan skrip, tidak dicetak)
powershell -NoProfile -ExecutionPolicy Bypass -File D:\gradiol-temp\start-dev-api-both.ps1
# Skrip menetapkan FRONTEND_URL=http://localhost:3000,http://localhost:3001,
# BACKEND_URL=http://localhost:8081, GRADIOL_SKIP_AUTOMIGRATE=1.

# 3. Frontend: build dulu, lalu nyalakan KEDUA port dari build yang sama
cd "D:\Document 14 september\xampp 14 sep\Gradiol Frontend\Graphic-Diagram-Online-Frontend"
npm run build
npx next start -p 3000
npx next start -p 3001
# Setelah build, restart semua proses next start yang lama agar manifest tidak basi.

# 4. Cek kesehatan lalu gerbang
Invoke-WebRequest http://localhost:8081/api/health   # harus 200
$env:E2E_STRICT='1'; $env:E2E_BACKEND='1'; node e2e/run-all.mjs
```

---

## W9 - Kurasi bukti dan penutup gerbang (lanjutan)

### Yang selesai

- Melanjutkan "Langkah berikutnya" di atas: artefak `e2e/*-results.json` dikecualikan lewat `.gitignore` dan tidak lagi terlacak di git, tetapi tetap dihasilkan lokal sebagai bukti. Empat hasil lama `w2`–`w5` yang tidak terlacak dihapus.
- Backend development `8081` beserta Postgres/Redis lokal dihidupkan ulang; `GET http://localhost:8081/api/health` → 200. Frontend di-build ulang, lalu `next start` pada port `3000` dan `3001` direstart dari build yang sama; keduanya balas 200 untuk `/login` dan `/editor/demo`. Backend `8080` dan database produksi tidak disentuh.
- Gerbang diulang setelah kurasi: `npm run lint` → 0 error, 1 warning lama; `npm run build` → sukses 12 halaman; `npm run test:unit` → 94/0; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` → exit 0, seluruh tur 0 gagal (`auth-cors` 4/0, `w8-waypoints` 39/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip, `oauth-smoke` 14/0).
- Commit dibuat hanya setelah lint, build, unit, dan gerbang penuh hijau. Tidak ada push, PR, review, atau merge.

### Yang tertunda

- Belum teruji: NVDA/JAWS/VoiceOver, papan ketik dan perangkat sentuh fisik, skor axe/WCAG otomatis (ditutup di W10 di bawah), font/outline ekspor SVG lintas OS, alur OAuth sampai konsent penyedia, serta klaim estetika atau kesetaraan pixel-for-pixel dengan draw.io.

### Langkah berikutnya

1. Setelah commit W9, lanjut ke pekerjaan terpisah yang belum dimulai: skor axe/WCAG otomatis (selesai di W10), uji papan ketik/sentuh fisik, font/outline ekspor SVG lintas OS, dan alur OAuth penuh.
2. Ulangi gerbang penuh setelah perubahan kode apa pun; hasil `e2e/*-results.json` tetap lokal dan git-ignored.

---

## W10 - Audit WCAG otomatis dengan axe-core (selesai)

### Yang selesai

- Menambah devDependency eksak `@axe-core/playwright@4.14.1` dan `axe-core@4.14.1` (MPL-2.0; `playwright-core` 1.65.1 sudah ada). Tidak ada dependency runtime aplikasi baru; keduanya hanya dipakai skrip di `e2e/`.
- `e2e/w10-axe.mjs` memindai delapan kombinasi: `/` 375 light dan 1440 dark, `/login` 1280 light, `/register` 1280 dark, `/settings` 375 light dan 1440 dark, `/editor/demo` 1440 light dan 375 dark. Tag yang diuji: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. Pelanggaran `serious`/`critical` menggagalkan gerbang; konsol/page error dan overflow horizontal > 1 px juga menggagalkan. Artefak `e2e/w10-axe-results.json` git-ignored seperti artefak lain.
- Axe menemukan pelanggaran nyata, semuanya diperbaiki di akar masalah tanpa menonaktifkan aturan: nama aksesibel pada kartu template, logo auth, judul dokumen, pemicu DSL, dan tombol reset latar kini memuat teks terlihat; `role="tablist"` hanya berisi tab (tombol aksi dipindah ke luar); `aria-label` pada `<label>` sidebar dihapus; tautan "Masuk" pada teks pengaturan diberi underline; header editor pada 375px membungkus bilah menu ke baris sendiri sehingga tidak lagi menimpa tombol aksen "Simpan". `e2e/w2-landing.mjs` diselaraskan untuk membaca nama aksesibel dari konten, bukan atribut `aria-label` yang sudah dihapus.
- Hasil audit terakhir: **32 pass, 0 fail**; tidak ada pelanggaran `serious`/`critical`, 0 error konsol, 0 overflow horizontal pada delapan kombinasi. Item `incomplete` tetap dicatat sebagai perlu peninjauan manusia.

### Yang tertunda

- `incomplete` axe (mis. kontras yang bergantung gambar/animasi) belum ditinjau manual. NVDA/JAWS/VoiceOver, papan ketik/perangkat sentuh fisik, font/outline ekspor SVG lintas OS, alur OAuth penuh, dan klaim estetika atau pixel-for-pixel draw.io masih belum teruji.

### Langkah berikutnya

1. Tinjau item `incomplete` secara manual bila diperlukan, lalu lanjut ke uji papan ketik/sentuh fisik atau font/outline SVG lintas OS bila prasyarat perangkat/akun tersedia.
2. Gerbang penuh diulang setelah perubahan ini; lihat `W10-REPORT.md`. Tetap tanpa push, PR, review, atau merge.

---

## W11 - Perbaikan ekspor blank/flat dan pembuktian browser nyata

### Yang selesai

- E0: diagnosis dengan `e2e/x-export-diagnose.mjs` pada Edge nyata membuktikan latar ditulis setelah konten sehingga menutup diagram; JPG flat `differentRatio=0`, 1 warna; PNG/WebP/PDF flat pada tema terang/ikuti tema. Bukti asli disimpan lokal di `e2e/export-debug/` dan `e2e/x-export-diagnose.json` (git-ignored). Dokumen pengguna `1f3e02a8-9203-4ec5-946c-f87d34061b41` balas 403 untuk akun E2E, jadi fixture dev yang setara dipakai dan batas ini dicatat jujur.
- Regression test `e2e/w11-export.mjs` dibuat lebih dulu dan dijalankan pada build lama: `5 pass, 19 fail`. Ini adalah bukti merah sebelum kode produk diubah.
- E1: `lib/utils/exportMath.js` ditambahkan untuk bounds murni dari model, palet, batas kanvas, validasi SVG, dan normalisasi opsi. `lib/utils/export.js` ditulis ulang: latar pertama, style computed di-inline, tanpa CSS host/`var()`, token/gradien/marker literal, font same-origin disematkan, `fonts.ready`/`img.decode()` ditunggu, JPG mengikuti palet, PDF minimal 2x dengan halaman sesuai konten, raster kosong ditolak, kanvas dibatasi 16384 px/64 MP dengan notifikasi, dan SVG divalidasi terhadap jumlah node/edge/teks.
- Cacat lanjutan yang ditemukan saat iterasi hijau juga diperbaiki: URL font relatif terhadap stylesheet, konversi label sebelum penghapusan handle UI, validasi teks sadar seleksi, PDF `addImage(..., "NONE")` agar raster bisa diperiksa, dan penundaan `revokeObjectURL` untuk menghilangkan `ERR_FILE_NOT_FOUND`.
- `components/editor/Toolbar.js` memakai pipeline yang sama untuk pratinjau dan copy-image, menampilkan ukuran/estimasi/peringatan, pesan diagram kosong, default dari Settings, dan opsi 4x. `lib/web/settingsEffects.js`, `lib/web/settingsSchema.js`, dan `app/globals.css` mengikuti perubahan ini tanpa mengubah kontrak normalizer lama.
- E2: `test/test-w11-export.mjs` `45/0`; `e2e/w11-export.mjs` `24/0` dengan 0 error konsol; `npm run shots:export` menyimpan 8 contoh di `e2e/screens/export/`; `EXPORT-REPORT.md` mendokumentasikan root cause, perubahan, 5 langkah manual, dan batas yang tidak diuji.
- Gerbang: `npm run lint` 0 error/1 warning lama; `npm run build` sukses 12 route; `npm run test:unit` semua suite 0 failed; server `3000`/`3001` direstart dari build terakhir dan health 200; P7 browser `11/0` tetap hijau.
- Gerbang penuh akhir `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs`: **exit 0**, seluruh tur 0 fail. Termasuk `W11 export browser test: 24/0`, `W7 edges 23/0`, `W7 shapes 28/0`, `W8 waypoints 39/0`, `auth-cors 4/0`, `backend-real 12/0`, `B1 10/0`, `B2 12/0`, `B3 16/0`, `B4 15/0`, `B5 23/0`, `B6 18/0`, `p11h 15/23/18/0`, `p11i 23/0`, `p11j 24/0`, `p11k 27/0`, `p11l 54/0/1 skip`, `p11m 28/0/3 skip`, dan `oauth-smoke 14/0`.

### Yang tertunda

- Belum teruji: isi asli dokumen pengguna (403), renderer Inkscape/Figma/Illustrator, paritas font/outline lintas OS, alur OAuth provider penuh, NVDA/JAWS/VoiceOver, keyboard fisik/touch, dan pixel-parity draw.io. Item `incomplete` W10 juga tetap perlu tinjauan manusia.

### Langkah berikutnya

1. Commit per sub-task: perbaikan E1, regression E2, dan dokumentasi. Tidak ada push, PR, review, atau merge. (Semua sudah dibuat: `2f02427`, `164f3fd`, `ddb7a84`.)
2. Lanjut ke pekerjaan terpisah yang belum teruji hanya bila prasyarat perangkat/akun tersedia; jangan klaim parity atau aksesibilitas penuh tanpa bukti.

---

## W12 - Satu penggulir konten pada shell aplikasi (S0–S2 selesai)

### Yang selesai

- S0: build produksi dibangun ulang; `next start` `3000`/`3001` direstart dari build yang sama; backend development `8081` sehat. Diagnosis Edge nyata di `e2e/x-scroll-probe.mjs` dan `e2e/x-scroll-experiment.mjs` membuktikan akar utama: input berkas `position:absolute` di dalam `.settings-file-button` tanpa `position:relative`, containing block-nya menjadi dokumen, sehingga `html.scrollHeight` `3364` dan shell ikut bergeser `2434px`.
- Regression test `e2e/w12-scroll.mjs` ditulis lebih dulu dan dijalankan pada kode lama: **583 pass, 108 fail**, exit `1`. Matriks: 4 halaman × 5 viewport × 3 skala × 2 tema, 691 assertion, 0 error konsol. `test/test-w12-scroll.mjs` sengaja merah sebagai kontrak perbaikan.
- `SCROLL-REPORT.md` berisi ukuran baseline, akar penyebab terbukti, dan 5 langkah uji manual.

### S1

- `app/globals.css`: `html:has(.page-shell)`/`body` dikunci `100dvh` + `overflow:hidden` (fallback `100vh`), `.page-main` `min-height:0`, `.page-header` `flex:0 0 auto`, sidebar sticky setinggi viewport, dan `.app-sidebar-scroll` `min-height:0`.
- `app/settings.css`: input berkas absolut ditahan `.settings-file-button { position:relative }`; catatan helper pindah ke aliran `.settings-layout`; offset nav/jangkar dipakai dari variabel yang diukur; chip nav tetap membungkus di layar sempit.
- `app/(app)/settings/page.js`: `ResizeObserver` mengukur header/menu, klik nav menggulir `.page-main` dan menandai tautan aktif tanpa lompatan dokumen.
- Build ulang dan kedua `next start` direstart; `e2e/w12-scroll.mjs` hijau **691/0** dengan 0 error konsol. Ukuran sesudah perbaikan dicatat di `SCROLL-REPORT.md`.

### S2

- `e2e/shots.mjs` kini menyimpan `/settings` pada posisi awal, tengah, dan akhir gulir untuk 375/768/1440px pada kedua tema. `scrollTop` diverifikasi berbeda; `npm run shots` menghasilkan 48 berkas, 0 masalah di `e2e/screens/` (git-ignored). Screenshot tetap bukan bukti; assertion memakai ukuran DOM (`e2e/w12-scroll.mjs`).
- Gerbang akhir setelah build terakhir dan restart `3000`/`3001`: lint 0 error/1 warning lama; build sukses 12 route; unit 101/101; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0; W12 browser 691/0; W10 axe 32/0 tanpa pelanggaran `serious`/`critical`; 0 error konsol.
- `SCROLL-REPORT.md` memuat akar penyebab terbukti, ukuran sebelum/sesudah, file yang diubah, dan 5 langkah uji manual.

### Yang tertunda

- Di luar W12: uji papan ketik/sentuh fisik, NVDA/JAWS/VoiceOver, isi asli dokumen pengguna (403), paritas font/outline SVG lintas OS, alur OAuth penuh, item `incomplete` axe, dan klaim estetika/parity draw.io. Tidak ada yang diklaim selesai oleh W12.

### Langkah berikutnya

1. Berhenti dan menunggu pengguna. Tidak ada push, PR, review, atau merge.
2. Ulangi gerbang penuh bila ada perubahan kode berikutnya.

---

## A0 — Diagnosis garis aksen saat node dipilih (tahap test merah)

- Dokumen tugas: `../../TUGAS-GARIS-TILE-TEMPLATE.md` (dibaca seluruhnya, 50 baris). Aturan Bagian 1 `final-completion.md` tetap berlaku. Branch frontend `web-polish`, backend `main`; backend tidak disentuh.
- **Build dan server:** `npm run build` sukses 12 route; kedua `next start` (3000/3001) direstart dari build yang sama; health 3000/3001/8081 = 200.
- **Bukti browser nyata:** `e2e/x-line-probe.mjs` pada Edge mengukur 21 kombinasi (7 node × zoom 66/100/150). Garis adalah `<line class="editor-rotate-stem">` di dalam `<g class="editor-rotate-handle" data-gradiol-ui="true">` milik `components/nodes/NodeItem.js:496-509`, berujung `<circle class="editor-rotate-knob">`. Untuk node `translate(400 50)`: `x1,y1=70,0 → x2,y2=470,22`; kotak layar 400×22 px di zoom 100%, 264×14.5 px di 66%, 600×33 px di 150%. `previewCount=0`, `invalidEdges=[]`, tanpa waypoint, 0 error konsol. Akar: helper `rotationHandlePoint` mengembalikan koordinat dokumen absolut yang ditambahkan di dalam grup yang sudah ditranslasikan oleh posisi node (lihat `LINE-REPORT.md`).
- **Test merah lebih dulu:** `e2e/w13-line.mjs` dan `test/test-w13-line.mjs` ditulis sebelum perbaikan aplikasi. Unit: `SyntaxError` karena `rotationHandleGeometry` belum ada (0/1 file). Browser: `e2e/w13-line.mjs` **9 pass, 109 fail**, exit 1 — garis UI 264–739px, tangkai putar tidak tetap 24px, event pembatalan belum lengkap, dan modul validasi edge belum ada. `lint`/`build` tetap hijau; gerbang penuh sengaja **belum** dijalankan sampai A1 karena A0 adalah tahap pembuktian merah (bukan klaim lulus).
- **File:** `LINE-REPORT.md`, `e2e/w13-line.mjs`, `e2e/x-line-probe.mjs`, `test/test-w13-line.mjs`, `PROGRESS.md`.
- **Berikutnya:** A1 — perbaiki koordinat handle putar menjadi 24px layar, lengkapi cleanup state sementara, validasi edge tanpa mengubah data tersimpan; lalu jalankan gerbang penuh.

---

## A1 — Perbaikan akar garis aneh

- **Akar yang diperbaiki:** `rotationHandlePoint` menghasilkan koordinat dokumen absolut yang ditambahkan di dalam `<g transform="translate(node.position.x node.position.y)">`. Helper baru `rotationHandleGeometry(node, zoom)` mengembalikan koordinat lokal grup dengan jarak layar tetap `24 / zoom`; helper lama sengaja dipertahankan untuk kontrak U5.
- **Akar regresi yang ditemukan saat uji:** `lostpointercapture` dari `EdgeHandleRenderer` memicu siaran `gradiol:cancel-interaction` global sehingga drag putar dibatalkan (`p4.rotate.handle` merah). Sekarang siaran hanya terjadi bila ada pratinjau koneksi aktif. Knob yang kini berada dekat node juga tertutup latar bilah alat mengambang; latar bilah dibuat click-through sementara tombolnya tetap aktif.
- **File diubah:** `lib/utils/affordance.js`, `components/nodes/NodeItem.js`, `components/canvas/Canvas.js`, `lib/stores/canvas.js`, `lib/utils/edgeValidation.js` (baru), `components/edges/EdgeRenderer.js`, `components/edges/BaseEdge.js`, `app/globals.css`, `e2e/w13-line.mjs`, `LINE-REPORT.md`, `PROGRESS.md`.
- **Gerbang A1:** `npm run lint` 0 error (1 warning lama `postcss.config.mjs`); `npm run build` sukses 12 route; kedua server `3000`/`3001` direstart dari build terbaru (health 200, backend 8081 sehat); `npm run test:unit` 105/105; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` lolos sampai skrip terakhir; `e2e/w13-line.mjs` 130 pass/0 fail; `e2e/p4-interactions.mjs` 15 pass/0 fail; `w10-axe` 0 serious/critical; 0 error konsol; tanpa overflow pada 375/768/1024/1440.
- **Uji manual A1:** (1) pilih node di zoom 66/100/150 dan ukur tangkai ±24px layar; (2) seret knob putar pada node dekat tepi atas; (3) mulai sambungan lalu tekan Escape / batalkan dengan pointercancel / lepas di luar jendela; (4) pindah seleksi saat pratinjau aktif; (5) ekspor SVG dengan node terpilih dan pastikan tidak ada `editor-rotate-stem`.
- **Belum teruji di A1:** variasi jenis node persegi/belah ketupat/elips/aktor/silinder/berputar/grup untuk A2; dokumen pengguna dengan edge cacat (hanya unit dan console-dev yang diuji).
- **Berikutnya:** A2 — perluas e2e zoom/jenis node/pembatalan dan unit geometri/validasi edge.

---

## A2 — Test garis dan handle putar

- **Cakupan browser:** `e2e/w13-line.mjs` 130 pass/0 fail; zoom 66/100/150 untuk 5 node demo dan 7 jenis bentuk (persegi, belah ketupat, elips, aktor, silinder, grup, berputar); tidak ada garis UI-only > 48px atau keluar kotak node + 40px; tangkai 16–30px layar; pratinjau hilang setelah Escape, pointercancel, blur, visibilitychange, lepas di luar jendela, perubahan seleksi, dan reload.
- **Cakupan unit:** `test/test-a2-line.mjs` baru berisi 5 test murni (zoom 0.1–3, rotasi 0–270° dan 45/−30°, flip vertikal, zoom cacat, validasi endpoint, edge cacat tanpa mutasi). `test/test-u5-affordance.mjs` dan `test/test-w13-line.mjs` tetap hijau.
- **File diubah:** `lib/utils/affordance.js` (flip-aware), `e2e/w13-line.mjs`, `test/test-a2-line.mjs` (baru), `LINE-REPORT.md`, `PROGRESS.md`.
- **Gerbang A2:** lint 0 error (1 warning lama), build 12 route, kedua server direstart dari build terbaru, unit hijau, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` lolos sampai akhir, `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow pada 375/768/1024/1440.
- **Uji manual A2:** (1) pilih tiap jenis bentuk pada zoom 66/100/150; (2) bandingkan panjang tangkai dengan penggaris layar ±24px; (3) batalkan sambungan dengan Escape; (4) batalkan dengan pointercancel dan dengan melepas di luar jendela; (5) reload lalu pilih ulang node.
- **Belum teruji:** pelepasan di luar jendela disimulasikan (bukan pointer fisik); flip vertikal hanya di unit.
- **Berikutnya:** B — perbaiki tile sidebar dan warna efektif Inspector.

---

## B — Tile sidebar dan warna efektif Inspector (selesai)

- **Commit:** `fix(b): keep sidebar tiles equal and resolve effective colours` — `5b6b0a1`.
- **Akar tumpang tindih (dibuktikan di browser):** `.editor-shape-grid` sudah memakai `repeat(3, minmax(0, 1fr))`, tetapi grid item langsungnya, `.editor-shape-entry`, tidak punya `min-width: 0`. Label `white-space: nowrap` membuat `min-content` entry lebih lebar dari kolom, sehingga tombol ikut melebar keluar sel. Pada viewport 240px kolom terukur `59.5 / 59.5 / 59.5px`, sementara tile "Server basis data" berakhir di x=150.55 dan tile "Awan" mulai di x=134.75 (irisan 15.8px). Perbaikan: `min-width: 0` pada entry, `width: 100%` pada tombol; label satu baris dengan `text-overflow: ellipsis` dan `title` nama lengkap tetap dipertahankan.
- **Akar tombol panel tak terjangkau pada 240–320px:** grup kontrol toolbar menyusut menjadi 34px sehingga tombol inline terbungkus menjadi kolom 314px. Karena baris alat ber tinggi 2.5rem dan `align-items: center`, tombol "Panel Bentuk" berada di y=-38.25px pada 280/320px. Perbaikan: pada breakpoint ≤1023px, `.editor-toolbar-center > *` memakai `flex: 0 0 auto`, sehingga grup tetap selebar kontennya dan bilah menggulir horizontal di dalamnya.
- **Akar swatch putih:** warna efektif ditempatkan sebagai variabel bertingkat (`var(--node-default-fill, var(--surface-elevated))`) yang disuntikkan pada `.editor-canvas-surface`, sedangkan resolver lama hanya membaca satu `var()` dari dokument root. `resolveCssColor` baru mengikuti `var()` bertingkat dan fallback inline; `resolveEffectiveNodeColors` meniru urutan prioritas renderer (gaya tersimpan → palet lama → default bentuk → tema). Inspector sekarang mengambil `getComputedStyle()` dari permukaan kanvas. Tidak ada nilai tersimpan yang ditulis ulang; penanda "Efektif" hanya muncul bila tampilan berbeda dari nilai tersimpan.
- **File baru:** `lib/utils/effectiveColors.js`, `test/test-b14-tiles.mjs`, `e2e/w14-tiles.mjs`.
- **File diubah:** `lib/utils/colorDisplay.js`, `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeStyleSection.js`, `components/editor/inspector/sharedControls.js`, `app/globals.css`, `PROGRESS.md`, `LINE-REPORT.md`.
- **Bukti browser:** `e2e/w14-tiles.mjs` **79 pass, 0 fail** — 11 kategori × lebar 240/280/320px, kolom sama lebar, tiap tile memenuhi `min-height`, label tidak keluar/beririsan, `title` hadir; warna isi/garis swatch sama dengan `fill`/`stroke` yang dilukis; `style.fill`/`style.stroke` tidak muncul di dokumen tersimpan; overflow horizontal 375/768/1024/1440px nol; 0 error konsol/page.
- **Gerbang B:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, kedua server 3000/3001 direstart dari build terbaru, `npm run test:unit` 113/113, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` lolos sampai akhir, `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440.
- **Uji manual B:** (1) buka editor pada 240/280/320px, buka Panel Bentuk dan lipat/buka semua kategori; (2) bandingkan lebar tiga kolom dan pastikan label tidak saling menimpa; (3) arahkan kursor ke "Server basis data" untuk melihat nama lengkap di tooltip; (4) pilih node tanpa gaya tersimpan, buka Panel Format dan bandingkan swatch Isi/Garis dengan warna yang tampil; (5) ubah lebar jendela ke 375/768/1024/1440px dan pastikan tidak ada penggulir horizontal.
- **Belum teruji:** warna efektif belum diukur untuk semua kombinasi tema tempat gelap/terang; pengukuran browser memakai tema default dan satu node baru. Label sengaja satu baris, bukan dua baris, karena itu masih memenuhi syarat clamp/ellipsis tanpa irisan.

---

## C0 — Audit template, pratinjau, dan pemakainya (selesai)

- **Commit:** `audit(c0): map template consumers and prove sequence representation` — `56bb45b`.
- **Akar:** data P6 di `lib/utils/templates.js` belum mewakili judulnya (label Inggris, `sequence` 8 node/0 edge, ERD memakai node atribut berserakan, BPMN satu end event, wireframe kotak acak); metadata galeri/landing tidak punya filter, tipe, deskripsi, atau ikon; `renderDiagramThumbnail` memakai padding tetap, edge lurus tanpa panah/label, font 7px tanpa knock-out, dan isi node yang kontrasnya ≈1,05–1,09:1 terhadap latar. Alur klik `/` → `/dashboard?template=id` → dialog → editor sudah benar dan tidak diubah.
- **Keputusan urutan:** empat `lifeline` berlabel Indonesia + kotak aktivasi `process` 16×28 pada ketinggian pesan + edge `straight` berlabel dengan handle kanan–kiri/kiri–kanan dan `markerEnd: arrow`. Tipe `activation` tidak dipakai karena glyph `bar`-nya menggambar batang horizontal pendek, bukan kotak vertikal. `serializeToText` → `parseDSL` dan `mergeDSL` terbukti mempertahankan node, posisi, dan label pesan. Pasangan `lifeline ↔ activation` sengaja beririsan dan akan dikecualikan dalam pemeriksaan geometri C1.
- **File baru:** `test/test-c0-templates.mjs` (3 test: shape/edge/marker, geometri pesan horizontal, round-trip DSL).
- **Stabilisasi gerbang yang ditemukan saat C0 (bukan perubahan fitur):**
  - `lib/utils/colorDisplay.js`: `colorToHex` kini menerima hex alfa 8 digit (`#ffffff24`) dan 4 digit. Akar kegagalan `w14`: `--border-strong` pada permukaan kanvas berbentuk `#ffffff24`, sehingga resolver lama mengembalikan `''` dan swatch jatuh ke `#ffffff`. `test/test-b14-tiles.mjs` diperkuat dengan dua asersi hex alfa.
  - `e2e/w14-tiles.mjs`: pointer dipindah ke sudut netral sebelum mengukur `stroke`; hover memang melukis `--accent` di atas outline sehingga pengukuran sebelumnya bisa membaca warna hover, bukan warna node.
  - `e2e/w11-export.mjs`: batas tunggu unduhan dinaikkan 20→60 detik; unduhan tetap wajib ada, hanya toleransi beban penuh yang ditambah.
  - `e2e/w12-scroll.mjs`: pengukuran ekor menunggu `.page-main` benar-benar berada di bawah (baris bisa tumbuh belakangan); asersi celah ekor tidak dilemahkan.
  - Prosedur restart diperbaiki: proses lama masih memiliki port 3000/3001 sehingga proses baru `EADDRINUSE` dan server lama menyajikan `.next` yang sudah ditimpa build baru (500 + hidrasi rusak). Server kini dihentikan berdasarkan PID pemilik port, lalu dimulai ulang dari build terbaru.
- **File diubah:** file stabilisasi di atas, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tidak ada data template atau renderer pratinjau yang diubah pada C0.
- **Gerbang C0:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, kedua server frontend di-restart dari build terbaru (backend development `8081` tetap hidup), `npm run test:unit` 116 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `w10-axe` 32 pass / 0 violation; `w11` 24/0, `w12` 691/0, `w13` 130/0, `w14` 79/0; 0 error konsol; tanpa overflow horizontal 375/768/1024/1440.
- **Uji manual:** (1) buka `/dashboard?template=orgchart` dan pastikan dialog memilih template; (2) klik kartu “Diagram urutan” di landing dan amati data lama memang tanpa edge; (3) di editor demo, hubungkan dua kotak sejajar dengan edge berlabel; (4) salin DSL-nya, tempel kembali, dan periksa label tetap ada; (5) pilih node baru dan bandingkan swatch “Warna batas” dengan garis yang tampil setelah pointer dijauhkan.
- **Belum teruji:** kontras dan batas pratinjau di browser baru diukur di C2/C5; klik kesembilan template baru diuji di C5. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai. Stabilitas gerbang hanya dibuktikan oleh satu tur penuh hijau setelah perbaikan; flakause lain masih mungkin muncul di bawah beban berbeda.

---

## C1 — Isi sembilan template sesuai judulnya (selesai)

- **Commit:** `feat(c1): rebuild the nine template structures in Indonesian` (lihat `git log -1 --format=%h`).
- **Akar yang diperbaiki:** sembilan ID template dipertahankan persis (dipakai `/dashboard?template=orgchart` dan tautan landing), tetapi isinya masih data P6 lama: label Inggris, `sequence` tanpa edge, ERD berupa entitas + atribut berserakan, org chart dangkal, BPMN satu end event, dan wireframe kumpulan kotak. C1 menulis ulang isi template memakai bentuk/edge/marker yang sudah terdaftar, tanpa menambah tipe baru dan tanpa mengubah ID.
- **Representasi baru:** flowchart 10 node/10 edge bercabang “Ya”/“Tidak”; ERD 4 entitas atribut + crow’s foot; use case 2 aktor + 4 use case; sequence 4 lifeline + 12 kotak aktivasi + 6 pesan horizontal berlabel; mind map 1 akar + 6 cabang + 6 daun; org chart 4 manajer + 6 staf; jaringan 7 perangkat; BPMN 6 simpul dengan dua end event; wireframe 9 bagian halaman.
- **File baru:** `test/test-c1-templates.mjs` (4 test: registry/ID/validitas, struktur tiap judul, geometri urutan + tanpa irisan, round-trip DSL).
- **File diubah:** `lib/utils/templates.js`, `test/test-p6-templates.mjs`, `e2e/p5-edges.mjs`, `e2e/p7-view.mjs`, `e2e/p11l-control-matrix.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Stabilisasi test lama (bukan pelemahan):** `p5-edges` kini mencari label edge “Ya”/“Tidak” sesuai template baru; `p7-view` mencari kata “stok” yang memang ada pada demo baru; `p11l-control-matrix` memilih edge yang benar-benar bisa diklik (Escape dulu agar glyph tambah waypoint tidak menghalangi), dan `panelField` mencari panel Inspector yang benar-benar memiliki kontrol. Semua asersi asli tetap dijalankan.
- **Gerbang C1:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, kedua server frontend di-restart dari build terbaru (backend development `8081` tetap hidup), `npm run test:unit` 120 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND='1' node e2e/run-all.mjs` exit 0. `w10-axe` 32 pass / 0 violation; `w11` 24/0, `w12` 691/0, `w13` 130/0, `w14` 79/0; 0 error konsol; tanpa overflow horizontal 375/768/1024/1440.
- **Uji manual:** (1) buka `/dashboard?template=sequence` dan pastikan dialog memilih template dengan enam pesan; (2) buka editor demo dan lihat cabang “Ya”/“Tidak” plus label edge; (3) buka galeri template editor dan terapkan BPMN—dua end event harus tampil; (4) salin DSL flowchart baru lalu tempel kembali—label cabang harus bertahan; (5) pakai find (`Ctrl+F`) dengan kata “stok” pada demo dan pastikan hasil ketemu.
- **Belum teruji:** kontras/batas pratinjau renderer belum diubah atau diukur ulang pada C1 (C2/C5); klik kesembilan template dari landing/dashboard belum dilakukan satu per satu (C5). Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C2 — Renderer pratinjau yang pas, kontras, dan fidel (selesai)

- **Commit:** `fix(c2): fit, contrast, and label thumbnail previews` (lihat `git log -1 --format=%h`).
- **Akar yang diperbaiki:** `renderDiagramThumbnail` memakai padding tetap 12px (bukan 12% per sumbu), menggambar edge dari pusat ke pusat sehingga menembus node, memakai font 7px tanpa knock-out, tidak memiliki marker crow’s foot, tidak ada grid, dan memakai `--surface-elevated`/`--border-strong` yang kontrasnya hanya ~1,1:1 terhadap latar pratinjau. Akibatnya pratinjau C1 tampak datar dan teksnya berada di bawah batas keterbacaan.
- **Perbaikan:** `getThumbnailLayout` menghitung padding 12% tiap sumbu, skala `min(sumbu/konten)` dengan batas 4, dan offset terpusat; `renderDiagramThumbnail` memetakan anchor ke tepi node, memakai `getShapePath` yang sama dengan editor, marker panah/crow’s foot yang sama dengan `constants.js`, grid titik samar tanpa gradien/glow, edge 1,25px, satu node aksen, knock-out untuk setiap label, ellipsis, dan label sekunder yang disembunyikan di bawah 8px. Palet `--dt-*` gelap/terang didefinisikan terpisah di `app/globals.css`; opsi `theme` menghasilkan SVG mandiri untuk pengukuran unit.
- **File baru:** `test/test-c2-thumbnails.mjs` (6 test: palet/kontras + pencocokan CSS, tema mandiri, padding/skala, geometri shape dan marker, aturan label, fallback aman).
- **File diubah:** `lib/web/diagramThumbnail.js`, `app/globals.css`, `lib/web/landingData.js` (penanda seleksi hero memakai layout renderer yang sama), `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Ukuran kontras (rasio, dihitung dari palet yang sama dengan CSS):** gelap node/latar 3,18; aksen/latar 8,84; teks node/node 5,22; edge/latar 5,85; stroke/node 4,02. Terang node/latar 3,26; aksen/latar 3,33; teks node/node 16,25; edge/latar 4,44; stroke/node 11,80. Semua memenuhi batas minimum 3:1 untuk node, dan 4,5:1 untuk teks.
- **Ukuran browser:** delapan kartu landing di theme gelap dan terang (1440px) memiliki 105 titik grid per SVG; seluruh kotak batas node berada di dalam bingkai 266,1×132,1px; 0 pasangan label bertumpang tindih. Jumlah label node per kartu: 0/10/4/7/0/4/5/1—label urutan dan alur sengaja disembunyikan karena kotaknya terlalu kecil untuk 8px.
- **Gerbang C2:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, kedua server frontend di-restart dari build terbaru (backend development `8081` sehat di `/api/health`), `npm run test:unit` 125 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0 pada tur ketiga. `w10-axe` 32 pass / 0 violation; `w11` 24/0, `w12` 691/0, `w13` 130/0, `w14` 79/0; 0 error konsol; tanpa overflow horizontal 375/768/1024/1440. Tur pertama gagal karena proses server frontend terhenti saat shell timeout, tur kedua gagal sekali dengan `ERR_NETWORK_IO_SUSPENDED` sementara pada `w12`; keduanya bukan kegagalan asersi dan diulang dari server yang masih hidup.
- **Uji manual:** (1) buka landing di tema gelap lalu terang dan bandingkan delapan pratinjau—tidak ada bentuk yang terpotong; (2) zoom browser hingga 200% pada kartu ERD dan pastikan label entitas masih terbaca dengan latar knock-out; (3) buka dashboard tamu dan kartu dokumen, lalu pastikan thumbnail memakai renderer yang sama; (4) buka dialog “Diagram baru” dan cari pratinjau BPMN—dua end event tetap tampil; (5) ubah tema di pengaturan, kembali ke landing, lalu pastikan palet pratinjau mengikuti tema.
- **Belum teruji:** render pratinjau pada tab/browser lain belum diukur; klik kesembilan template satu per satu dan tangkapan C5 belum dibuat. Ukuran “pas” di atas hanya membuktikan batas node berada di dalam bingkai dan label tidak bertumpang tindih, bukan penilaian estetika. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C3 — Tampilan landing “Mulai dari template” (selesai)

- **Commit:** `feat(c3): rebuild the landing template gallery` (lihat `git log -1 --format=%h`).
- **Akar yang diperbaiki:** bagian template memakai subjudul teknis (“pratinjau digambar dari data template yang sama dengan editor”), delapan kartu seragam 4 kolom tanpa filter, deskripsi/ikon/tombol aksi, dan pratinjau 2:1. Pada lebar ponsel grid tetap 4 kolom sehingga kartu menjadi sempit; tidak ada penanda fokus/hover yang jelas dan tidak ada cara menyaring berdasarkan jenis diagram.
- **Perbaikan:** subjudul berorientasi manfaat; enam chip `Semua/Alur/Data/Jaringan/Organisasi/Desain` dengan `aria-pressed` menyaring delapan kartu; grid 1 kolom di ponsel, 2 di tablet, 4 di desktop dengan kartu “Diagram alur” menempati 2×2; pratinjau 16:10; ikon tipe, deskripsi satu baris ber-ellipsis, meta tabular-nums, dan tombol “Gunakan template” yang muncul pada hover, fokus keyboard, dan perangkat sentuh; border aksen dan pratinjau naik 2px dengan transisi 160ms yang ikut dinonaktifkan oleh `prefers-reduced-motion`. Semua `href` lama `/dashboard?template=<id>` tidak diubah.
- **File baru:** `test/test-c3-landing.mjs` (4 test: filter/registry, salinan Indonesia + tautan, hero/fitur kartu, CSS grid/animasi), `e2e/c3-landing.mjs` (30 pemeriksaan: judul serif, chip, filter, geometri 2×2, rasio 16:10, hover/fokus, keyboard Enter, overflow 1440/768/375, 0 error konsol).
- **File diubah:** `app/page.js`, `app/landing.css`, `app/globals.css`, `components/ui/WebPrimitives.js`, `lib/web/copy.js`, `lib/web/landingData.js`, `e2e/run-all.mjs` (tur `c[3-5]-` ikut dijalankan), `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Ukuran browser (1440px):** 4 kolom, kartu unggulan ≈2× kartu biasa pada kedua sumbu; delapan pratinjau memiliki rasio 1,60; deskripsi tidak terpotong di luar ellipsis; chip `Semua` menampilkan 8 kartu, `Alur` 3, `Data` 1, `Jaringan` 1, `Organisasi` 1, `Desain` 2; hover/fokus mengubah border ke aksen, opacity aksi menjadi 1, dan transform pratinjau menjadi `translateY(-2px)`; Enter pada kartu membuka `/dashboard?template=flowchart`.
- **Gerbang C3:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, server `3000`/`3001` dan backend development `8081` dijalankan ulang dari lingkungan yang sehat, `npm run test:unit` 129 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0 pada tur ketiga. `c3-landing` 30/0, `w10-axe` 32 pass / 0 violation, `w11` 24/0, `w12` 691/0, `w13` 130/0, `w14` 79/0, `w2` 29/0, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440. Tur pertama sebelum jeda pengguna terhenti di `b6-pages`; tur kedua setelah penyalaan ulang gagal di `backend-real` (11/1) karena dokumen fixture uji telah menyimpang menjadi 2 node, bukan karena perubahan C3. Fixture dikembalikan ke isi seed melalui API development (versi 1352→1353, tidak ada rahasia yang dicatat), lalu `backend-real` 12/0 dan tur penuh exit 0.
- **Uji manual:** (1) buka landing dan ubah-ubah chip filter, pastikan jumlah kartu berubah sesuai kategori; (2) pada lebar 1440px bandingkan kartu “Diagram alur” dengan kartu lain—unggulan memakan 2 kolom dan 2 baris; (3) per kecilkan jendela ke 768px lalu 375px dan pastikan 2 kolom lalu 1 kolom tanpa scroll horizontal; (4) arahkan mouse dan tekan Tab ke kartu—border aksen, pratinjau naik, dan tombol “Gunakan template” muncul; (5) tekan Enter pada kartu ERD dan pastikan alur `/dashboard?template=erd` tetap seperti lama.
- **Belum teruji:** perangkat sentuh fisik dan pembaca layar belum dipakai; penilaian estetika tidak diklaim; klik kesembilan template satu per satu serta tangkapan C5 masih tertunda. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C4 — Dashboard yang memakai kartu template yang sama (selesai)

- **Commit:** `feat(c4): rebuild dashboard template entry points` (lihat `git log -1 --format=%h`).
- **Akar yang diperbaiki:** dashboard memakai dua permukaan template yang berbeda (kartu tombol polos di empty state dan tombol mentah di dialog), dialog hanya punya daftar delapan template tanpa pencarian/filter, tidak ada pilihan proyek, thumbnail dokumen dimuat sekaligus tanpa penanganan gagal, baris ringkas tidak bisa dilipat, dan beberapa label masih Inggris (`ERD`, `Urutan`, `Mind map`). Empty state juga tidak menjelaskan tiga jalan masuk secara setara.
- **Perbaikan:** `TemplateCard` menerima `compact`/`active` tanpa menghapus class dasar; empty state menampilkan enam kartu nyata yang sama dengan landing plus kanvas kosong dan impor; baris ringkas menampilkan delapan kartu dan lipatannya disimpan lewat `preferencesStore.save({ dashboardTemplatesOpen: false })` (kunci `SETTINGS_KEYS` sengaja tidak ditambah agar tetap 29); dialog memakai galeri kartu yang sama dengan pencarian nama/deskripsi/tipe, filter tipe Indonesia, serta proyek yang difilter menurut ruang kerja; `createDiagram` kini menerima `projectId`. Thumbnail dokumen dipicu `IntersectionObserver` dan memakai fallback ikon `ImageOff` bila antrean mengembalikan `''`/galat; tipe dan waktu memakai bahasa Indonesia.
- **Akar flakal yang ditemukan saat gerbang:** efek pemuat thumbnail dijalankan ketika daftar dokumen sudah terisi tetapi `loading` masih `true`, sehingga kartu belum ada di DOM; karena ketergantungan efek tidak memasukkan `loading`, tidak ada percobaan kedua dan kartu mandek pada skeleton. Penambahan `loading` pada daftar ketergantungan menutup celah ini. E2E juga menunggu jumlah sambungan editor stabil sebelum membandingkan dengan meta kartu; asersi tidak dilemahkan.
- **File baru:** `lib/web/templateIcons.js`, `lib/web/dashboardTemplates.js`, `test/test-c4-dashboard.mjs` (5 test), `e2e/c4-dashboard.mjs` (43 pemeriksaan).
- **File diubah:** `app/(app)/dashboard/page.js`, `app/dashboard.css`, `app/globals.css`, `app/page.js`, `components/ui/WebPrimitives.js`, `lib/web/copy.js`, `lib/web/dashboard.js`, `lib/web/landingData.js`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Gerbang C4:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, server `3000`/`3001` di-restart dari build terbaru dan backend development `8081` sehat di `/api/health`, `npm run test:unit` 134 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `c4-dashboard` 43/0, `c3-landing` 30/0, `w10-axe` 32 pass / 0 violation (0 serious/critical), `w11` 24/0, `w12` 691/0, `w13` 130/0, `w14` 79/0, `w2` 29/0, `w3` 32/0; 0 error konsol/page; tanpa overflow horizontal 375/768/1024/1440. Dokumen dan proyek uji dibuat serta dihapus lewat API development `8081`; fixture seeded tidak disentuh.
- **Uji manual:** (1) buka `/dashboard` sebagai tamu, cocokkan enam kartu empty state dengan kartu landing, lalu coba tombol kanvas kosong dan impor; (2) pada akun uji, lipat dan buka baris ringkas lalu muat ulang untuk memastikan pilihan bertahan; (3) buka dialog "Diagram baru", cari "peta", ubah filter ke ERD, lalu amati pesan ketika tidak ada hasil; (4) pilih proyek, terapkan template ERD, dan periksa dokumen baru memiliki empat entitas serta tiga relasi di editor; (5) per kecilkan jendela ke 375/768/1024/1440px dan pastikan tidak ada scroll horizontal maupun error konsol.
- **Belum teruji:** perangkat sentuh fisik, pembaca layar, dan browser selain Edge headless belum dipakai; fallback pratinjau dipicu lewat interresepsi jaringan E2E, bukan matinya backend sungguhan; preferensi lipat hanya dibuktikan pada browser/localStorage yang sama. Tidak ada klaim estetika. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.


---

## C5 — Test dan bukti template (selesai)

- **Commit:** `feat(c5): verify templates and capture measured screens` (lihat `git log -1 --format=%h`).
- **Akar yang diperbaiki:** C5 tidak mengubah komponen, DSL, atau perilaku produk. Yang ditutup adalah celah bukti: belum ada uji yang menyatukan batas pratinjau, label, knock-out, enam chip, keyboard, dan kesembilan alur klik template dalam satu gerbang; `npm run shots` juga belum menyimpan bagian template, dialog, dan editor terpilih pada zoom yang diminta. Satu kegagalan saat menulis uji terjadi karena awal Tab di kartu terakhir (`mindmap`) memang berlanjut ke FAQ, bukan kartu lain; runner diubah untuk memulai dari kartu pertama sehingga berpindah ke `orgchart`. Asersi lama tidak dilemahkan dan produk tidak diubah untuk membuat uji lolos.
- **File baru:** `test/test-c5-templates.mjs` (4 unit), `e2e/c5-templates.mjs` (63 pemeriksaan nyata di browser).
- **File diubah:** `e2e/shots.mjs` (tambah 20 tangkapan C5; total 68 berkas), `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tidak ada komponen, CSS, data template, dependency, kunci pengaturan, atau test lama yang diubah.
- **Bukti terukur:** unit total 138 pass / 0 fail (4 di antaranya C5), C5 E2E 63 pass / 0 fail, lint 0 error (1 warning lama), build 12 route, server `3000`/`3001` di-restart dari build terbaru dan backend development `8081` sehat di `/api/health`, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `c4-dashboard` 43/0, `c3-landing` 30/0, `w10-axe` 32 pass / 0 violation (serious/critical=0, consoleErrors=0, pageErrors=0), `w13` 130/0, `w14` 79/0, `backend-real` 12/0; tanpa overflow horizontal 375/768/1024/1440.
- **Uji manual:** (1) buka galeri `/#template`, tekan Tab dari kartu pertama dan pastikan fokus berpindah ke kartu kedua, lalu tekan Enter pada kartu mana pun dan pastikan dialog menampilkan template yang sama; (2) coba enam chip filter dan cocokkan jumlah serta ID kartu; (3) perbesar pratinjau dan pastikan node tidak terpotong, label yang tampil tidak saling menimpa, dan garis tidak menembus teks; (4) buka `npm run shots`, lalu periksa `e2e/screens/` untuk bagian template gelap/terang 1440/375, dialog \"Diagram baru\", dan editor terpilih pada 66/100/150%; (5) jalankan `node e2e/c5-templates.mjs` dan baca `e2e/c5-templates-results.json` untuk rincian tiap pemeriksaan.
- **Belum teruji:** tangkapan hanya dibaca keberadaan dan manifestnya, bukan dinilai secara estetika; pembaca layar, perangkat sentuh fisik, browser selain Edge headless, densitas piksel tinggi, dan waypoints kompleks pada dokumen pengguna belum diuji. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai. Tidak ada push, PR, review, merge, atau secret yang dicatat.

---

## C6 — Galeri rapat dan pratinjau terbaca (selesai)

- **Commit:** commit ini (satu commit setelah `cf0073d`).
- **Akar yang diperbaiki:** kartu unggulan 2×2 menyisakan satu sel kosong pada kisi 4 kolom; `.web-template-preview` masih memakai rasio tetap 16/10 sehingga tidak mengikuti tinggi kartu; `fitLabel` memotong label dengan elipsis; marker SVG memakai `markerUnits="userSpaceOnUse"` dan label flowchart/sequence/mindmap terlalu kecil untuk dibaca; `TEMPLATE_ICONS` hanya unik per kategori; meta 11px memakai aksen dan anchor belum menghindari nav sticky.
- **Perbaikan:** grid ditutup dengan kartu lebar `network` (`is-wide`) tanpa menambah entri; bingkai pratinjau memakai `flex:1` + `min-height:120px` dan SVG mengisi bingkai; label hanya tampil utuh pada font efektif ≥8px, memakai `thumbLabel` bila perlu, dan disembunyikan bila tetap tidak muat—tanpa elipsis; marker `strokeWidth` 5,2 × stroke 1,25px ≈ 6,5px layar, garis memakai `vector-effect="non-scaling-stroke"`; `getThumbnailLayout` menambah tata ulang `grid`/`sequence`/`mindmap` khusus pratinjau; sequence memakai `dt-lifeline-label` terpisah agar asersi lama tetap benar; judul 15px, deskripsi 13px, meta 12px `tabular-nums` berwarna `--text-muted`, `scroll-margin-top:80px`, hover tanpa pergeseran kotak; ikon judul unik per template lewat `TEMPLATE_TITLE_ICONS` yang hanya dipakai landing. `getDocumentTemplate` menghapus `thumbLayout`/`thumbColumns`/`thumbLabel` sebelum template masuk dokumen/localStorage/API, sehingga alias benar-benar hanya untuk pratinjau.
- **File baru:** `test/test-c6-gallery.mjs` (7 test).
- **File diubah:** `lib/web/diagramThumbnail.js`, `lib/utils/templates.js`, `lib/web/landingData.js`, `lib/web/templateIcons.js`, `app/page.js`, `components/ui/WebPrimitives.js`, `app/landing.css`, `app/globals.css`, `app/(app)/dashboard/page.js`, `app/(app)/editor/[id]/page.js`, `test/test-c2-thumbnails.mjs`, `test/test-c3-landing.mjs`, `e2e/c3-landing.mjs`, `e2e/c5-templates.mjs`, `PROGRESS.md`, `TEMPLATE-REPORT.md`. ID, tautan `/dashboard?template=<id>`, DSL, dependency, dan `TEMPLATE_ICONS` dashboard tidak diubah.
- **Asersi lama yang diganti:** satu asersi `test-c2-thumbnails.mjs` yang mengharuskan elipsis diganti dengan uji alias utuh + label yang tidak muat disembunyikan (aturan baru melarang elipsis); asersi rasio `16/10` di `e2e/c3-landing.mjs` diganti dengan uji `flex-grow`, `min-height`, dan SVG mengisi bingkai. Keduanya lebih ketat dan sesuai aturan baru, bukan pelonggaran. Asersi `dt-node-label` sequence tetap bernilai 0.
- **Gerbang C6:** lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, server `3000`/`3001` di-restart dari build final dan backend development `8081` sehat, unit terkait 35 pass / 0 fail (template, thumbnail, c3, c4, c5, c6, w1), `c3-landing` 40/0, `c4-dashboard` 43/0, `c5-templates` 104/0 (termasuk sembilan pemeriksaan bahwa metadata pratinjau tidak masuk dokumen), `w14-tiles` 79/0, `w10-axe` 32 pass / 0 violation dengan serious/critical=0, 0 error konsol/page, tanpa overflow horizontal pada 1920/1440/1280/1024/768/375px. `npm run shots` menghasilkan 68 berkas dengan 0 masalah; empat tangkapan landing template terukur 1440×1506 dan 375×2995 piksel pada tema gelap/terang. **Gerbang penuh `run-all` TIDAK dijalankan** sesuai pembatasan tugas ini.
- **Uji manual:** (1) buka `/#template` pada 1920/1440/1280/1024/768/375px dan amati tidak ada sel kisi kosong serta tidak ada scroll horizontal; (2) bandingkan delapan ikon judul dan pastikan tiap template berbeda; (3) perbesar pratinjau flowchart, ERD, organisasi, jaringan, sequence, mindmap, BPMN, dan wireframe—label penting tampil utuh tanpa “...”; (4) arahkan kursor ke kartu lalu pastikan kotak kartu dan blok teks tidak bergeser; (5) klik kartu mana pun, jalankan template, lalu periksa dokumen hasil tidak mengandung `thumbLabel` atau `thumbLayout`.
- **Belum teruji:** penilaian estetika tangkapan, pembaca layar, sentuhan fisik, browser selain Edge headless, densitas piksel tinggi, middleware/browser dengan font fallback berbeda, dan gerbang penuh `run-all`. Tidak ada push, PR, review, merge, secret, dependency baru, migrasi, atau perubahan backend.

---

## ADM-0 — Akun admin dev (selesai)

- **Commit:** backend `cmd/e2eadminseed` dan frontend dokumentasi ini (satu commit per repo untuk sub-tugas ADM-0).
- **File diubah:** backend `cmd/e2eadminseed/main.go` (baru), `cmd/e2eadminseed/main_test.go` (baru), `.env.example`; frontend `RUNBOOK.md`, `.env.e2e.backend.example`, `PROGRESS.md`.
- **Perubahan:** command baru membuat akun `gradiol-e2e-admin@example.invalid` dengan UUID deterministik `...e210` (tidak bentrok dengan `e201`–`e204`), peran `admin`, status `active`, dan `ON CONFLICT DO NOTHING`. Kata sandi hanya dibaca dari `E2E_ADMIN_PASSWORD` atau `.env.e2e.backend` git-ignored; tidak dicetak, tidak disimpan di dokumen/commit, dan tidak dimasukkan ke pesan galat. Seed menolak host DB selain `localhost`/`127.0.0.1`, skema selain Postgres, URL produksi/8080, dan nama database `postgres` pada port lokal `5432` sebelum koneksi dibuka. Tidak ada migrasi, `cmd/seed`, `migrate reset`, atau `migrate drop` yang dijalankan.
- **Gerbang ADM-0:** `gofmt -w` pada dua berkas Go baru, `go vet ./cmd/e2eadminseed/...` dan `go test ./cmd/e2eadminseed/...` lulus (8 kasus pengaman URL, ID, dan resolusi kata sandi). Gerbang penuh ADM-3 menyusul setelah ADM-1/ADM-2.
- **Belum teruji pada saat commit:** seed belum dijalankan terhadap DB lokal sampai ADM-3; produksi/staging dan alur OAuth penyedia tetap belum teruji. Perubahan backend baru ini ada di `main` lokal dan **belum** diterapkan ke produksi.

---

## ADM-1 — Keamanan dan logika backend (selesai)

- **Commit:** backend `2144013` `feat(admin): harden admin endpoints and server-side lists`.
- **File backend:** `handler/admin.go`, `admin_errors.go`, `admin_guard.go`, `admin_query.go`, `admin_store.go`, `middleware/admin_db.go`, `router/router.go`, `service/auth_service.go`; test baru `handler/admin_guard_test.go`, `middleware/admin_db_test.go`, `dto/auth_test.go`; `docs/BACKEND-CHANGES.md` Bab 17.
- **Hasil:** pengaman diri/admin terakhir dalam satu transaksi dengan `FOR UPDATE`; `RequireDBAdmin` membaca peran/status dari DB tiap permintaan tanpa mengubah token; paginasi/q/filter/sort server dengan kompatibilitas larik tanpa parameter; DTO tidak menerima `role`; pesan galat Indonesia dan efek samping hapus berurutan. Guard self/last-admin dan balapan dua goroutine, 401/403/409/422, Workspace owner/editor/viewer non-admin tercakup test Go.
- **Batasan:** TANPA migrasi/skema; audit log aksi admin (butir 8 usulan) sengaja ditunda karena butuh tabel baru. Perubahan hanya ada di `main` lokal dan belum dipakai produksi.

---

## ADM-2 — Frontend admin (selesai)

- **Commit:** frontend `a1b873b` `feat(admin): improve admin lists, states, and accessibility`.
- **File:** `app/(app)/admin/page.js`, `app/globals.css`, `components/layout/AppSidebar.js`, `lib/api/admin.js`; test baru `test/test-admin-page.mjs` (6/0).
- **Hasil:** seluruh label dan pesan Indonesia, `Modal` konfirmasi peran/hapus yang menyebut nama target, toast tiap aksi, error state + `Coba lagi`, skeleton/empty state, query server dengan debounce 300ms, tab ARIA roving keyboard, tombol diri nonaktif dengan tooltip, fallback nama, `Button href`/`next/link`, `data-testid` stabil, baris diagram 375px tidak overflow, dan perbaikan axe `region` sidebar.
- **Gerbang pada commit:** lint 0 error (1 warning lama `postcss.config.mjs`), build sukses, `npm run test:unit` 151 pass / 0 fail. Gerbang penuh menyusul di ADM-3.

---

## ADM-3 — Uji nyata dan gerbang akhir (selesai)

- **Commit:** frontend commit ini (e2e + dokumentasi); backend hanya `docs/BACKEND-CHANGES.md` Bab 18 pada commit terpisah di `main` lokal. Tidak ada push, PR, review, atau merge.
- **File frontend:** `e2e/admin-real.mjs` (baru, 29 pemeriksaan), `e2e/env.mjs`, `e2e/run-all.mjs`, `e2e/shots.mjs`, `e2e/w10-axe.mjs`, `e2e/b6-pages.mjs` (penguatan uji), `ADMIN-AUDIT.md`, `PROGRESS.md`, `RUNBOOK.md`, `W10-REPORT.md`. Kredensial admin dev hanya dibaca dari lingkungan proses atau `.env.e2e.backend` git-ignored; tidak ada rahasia di berkas, artefak, commit, atau balasan.
- **Admin nyata:** `e2e/admin-real.mjs` **29 pass / 0 fail** pada browser Edge sungguhan: login formulir, tamu/non-admin dialihkan, sepuluh pengguna uji + workspace/diagram dibuat, peran diubah dan persisten setelah refresh, self demosi/hapus ditolak 422 dengan pesan Indonesia, admin terakhir dilindungi, hapus lewat dialog terverifikasi 404/401, pencarian/paginasi server, GET gagal + `Coba lagi`, tab ARIA keyboard, dan token lama langsung 403 setelah peran di DB dicabut. `pembersihan.datauji` = `sisa=0`; diagram/workspace dihapus lewat UI, `finally` tetap membersihkan sisa bila uji gagal.
- **Aksesibilitas dan visual:** `e2e/w10-axe.mjs` **41 pass / 0 fail**, 0 pelanggaran serious/critical pada sepuluh kombinasi termasuk `/admin` 1440 terang dan 375 gelap; console error 0 dan overflow 0. `npm run shots` menghasilkan **74 berkas, 0 masalah**, termasuk enam tangkapan `/admin` (375/768/1440 × gelap/terang) dan manifest pembersihan dokumen uji.
- **Gerbang frontend:** `npm run lint` 0 error (1 warning lama `postcss.config.mjs`), `npm run build` sukses (Next.js 16.2.9, 12 halaman), `npm run test:unit` **151 pass / 0 fail**, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **exit 0** dengan `admin-real` 29/0, `w10-axe` 41/0, `b6-pages` 21/0, `oauth-smoke` 14/0, dan seluruh tur lama 0 fail (hanya skip terdokumentasi). Server `3000`/`3001` di-restart dari build final; 0 error console.
- **Gerbang backend:** `gofmt -l` pada 13 berkas Go yang disentuh ADM-0/ADM-1 = 0 berkas; `go vet ./...`, `go test ./...`, dan `go build ./...` lulus. `gofmt -l .` melaporkan 45 berkas akibat CRLF repo-wide; setelah normalisasi sementara tersisa tujuh berkas lama yang tidak disentuh ADM dan sengaja tidak diubah. Backend `8081` di-restart dari biner `vcs.revision=21440132d392…` dengan DB/Redis lokal, `GRADIOL_SKIP_AUTOMIGRATE=1`, dan health 200. Port `8080`, Supabase, dan produksi tidak dipakai.
- **Perbaikan lingkungan yang jujur:** percobaan pertama `run-all` gagal di `oauth-smoke` karena proses `8081` tidak memuat `GOOGLE_CLIENT_ID`/`GITHUB_CLIENT_ID`; backend di-restart dari biner sama dengan placeholder uji lokal hanya di lingkungan proses, lalu smoke 14/0. Percobaan kedua gagal di `b6-pages` karena reconnect WebSocket menyalin ulang API sebelum metadata halaman tersimpan; uji diperkuat dengan menyimpan halaman dan node lebih awal serta memperbaiki penungguan yang keliru, lalu `b6-pages` 21/0. Tidak ada test yang dilemahkan dan tidak ada kode aplikasi yang diubah pada ADM-3.
- **Fixture dan batas:** DB verifikasi baru tidak memiliki versi dengan `view.positions`, sehingga satu baris `document_versions` uji lokal ditambahkan langsung di DB `15432` tanpa skema/migrasi dan tanpa masuk commit; jika DB dibuat ulang, fixture itu perlu dibuat lagi. `go test` membuktikan guard konkurensi 409; guard "admin terakhir" tidak diuji terpisah di UI karena guard diri sendiri 422 lebih dulu.
- **Belum teruji:** produksi/staging, alur login OAuth penyedia penuh (smoke hanya membuktikan redirect, `client_id` tidak kosong, dan callback `8081`), pembaca layar fisik, perangkat sentuh/kapan ketik fisik, dan item `incomplete` axe. Audit log aksi admin tetap ditunda menunggu keputusan migrasi. Perubahan backend baru hanya ada di `main` lokal dan **belum** diterapkan ke produksi.


---

## C7a — Tekstur noise hero landing (selesai)

- **Commit:** commit ini (satu commit setelah `0884a79`).
- **Perubahan:** komponen `HeroTexture` di `app/page.js` menaruh satu SVG `feTurbulence` (ubin 160px) di dalam `.landing-hero`, `aria-hidden`/`focusable="false"`, `pointer-events: none`, `opacity: 0.025`, warna dari token `--text` (`currentColor`), dan `mask-image` agar memudar ke bawah. Konten hero diberi `z-index: 1` sehingga lapisan noise selalu di belakang teks dan mockup. Tidak ada dependency, migrasi, atau perubahan logika.
- **File:** `app/page.js`, `app/landing.css`, `test/test-c7a-hero-texture.mjs` (baru, 2 test), `e2e/c7-polish.mjs` (baru, bukti browser), `PROGRESS.md`.
- **Gerbang:** lint 0 error; `next build` 12 route sukses; unit `test-c7a` 2 pass / 0 fail; `node e2e/c7-polish.mjs` 22 pass / 0 fail (opacity 0.025, `pointer-events: none`, z-index 0 < 1, mask aktif, axe khusus hero 0 serious/critical di gelap+terang, 0 error konsol, tanpa overflow 375/1440); `node e2e/w10-axe.mjs` 32 pass / 0 fail. Server `3000`/`3001` dijalankan ulang dari build ini.
- **Uji manual:** (1) buka `/` dan perhatikan permukaan hero pada layar besar — butir halus hanya terlihat sebagai tekstur, bukan pola atau bintik keras; (2) ganti tema terang/gelap dan pastikan tekstur mengikuti warna teks masing-masing; (3) pilih teks judul/subjudul dan pastikan lapisan noise tidak menangkap klik/drag; (4) gulir ke bawah sampai bagian DSL dan pastikan tekstur memudar, tidak memotong tajam.
- **Belum teruji:** penilaian estetika (butir terlalu halus/terang pada monitor tertentu) hanya bisa dinilai manusia; GPU/perangkat sentuh fisik belum diuji.

---

## C7b — Micro-interaction kartu dan angka statistik (selesai)

- **Commit:** commit ini (satu commit setelah `7e8fd1b`).
- **Perubahan:** (1) kartu diagram dan kartu template di dashboard miring `0,6°` saat hover/fokus, transisi `transform 180ms var(--ease-quiet)`, arah bergantian pada kartu genap, hanya pada `(hover: hover) and (min-width: 768px)` agar tidak menambah lebar gulir di ponsel; (2) komponen `CountUp` menghitung angka statistik `0 → nilai asli` (720ms, easing keluar kubik) saat pertama kali terlihat lewat `IntersectionObserver`, ditandai sekali per sesi di `sessionStorage`, dan tidak berulang setelah muat ulang, gulir naik-turun, atau bila `prefers-reduced-motion`/`Kurangi animasi` aktif. Nilai akhir tetap ada di DOM (`sr-only`) agar pembaca layar tidak membaca angka yang berubah.
- **File:** `lib/web/microPolish.js` (baru), `components/ui/CountUp.js` (baru), `app/(app)/dashboard/page.js`, `app/dashboard.css`, `test/test-c7b-micro.mjs` (baru, 4 test), `e2e/c7-polish.mjs`, `PROGRESS.md`.
- **Gerbang:** lint 0 error (1 warning lama `postcss.config.mjs`); `next build` 12 route sukses; unit total **161 pass / 0 fail**; `node e2e/c7-polish.mjs` **46 pass / 0 fail** (animasi terbukti aktif lewat `data-countup-animating`, tidak aktif setelah muat ulang dan setelah gulir, reduced-motion mematikan animasi dan kemiringan, sudut kartu 0,6° terukur dari matriks `transform`, tanpa overflow 375px); `c4-dashboard` 43/0, `w3-dashboard` 32/0, `w10-axe` 32/0 (0 serious/critical).
- **Uji manual:** (1) buka dashboard berisi data, arahkan kursor ke kartu diagram dan kartu template — kotak miring halus dan kembali tanpa melompat; (2) tekan Tab sampai fokus masuk kartu, pastikan kemiringan juga muncul pada fokus; (3) muat ulang dashboard dalam tab yang sama — angka tidak menghitung ulang; (4) buka tab baru (sesi browser baru) — angka menghitung ulang sekali; (5) nyalakan Pengaturan → Kurangi animasi lalu ulangi langkah 1 dan 3 — tidak ada kemiringan maupun hitungan.
- **Belum teruji:** rasa animasi (terlalu cepat/lambat) hanya bisa dinilai manusia; perangkat sentuh fisik tidak punya hover; akun nyata tidak dipakai (hanya akun uji backend development).

---

## C7c — Sparkline 7 hari di kartu statistik (selesai)

- **Commit:** commit ini (satu commit setelah `ccbe323`).
- **Perubahan:** `metricSparklines(documents)` di `lib/web/microPolish.js` menurunkan deret 7 hari **hanya** dari `created_at` dokumen nyata: satu garis kumulatif untuk `Diagram`, satu garis harian untuk `Diedit minggu ini`. `Workspace` dan `Tipe terbanyak` bukan turunan `created_at`, jadi selalu tanpa garis. `sparklinePath()` mengubah deret menjadi satu `M/L` di koordinat viewBox 72×18 dengan padding 1,5 sehingga SVG tidak perlu hitungan di komponen. `components/ui/Sparkline.js` (SVG inline, tanpa library) dirender hanya bila `visible`; label `role="img"` berisi angka nyata (`Tren 7 hari: 3 diagram`). CSS `.dashboard-sparkline` memakai `var(--accent)` dan ukuran tetap 72×18 agar strip ringkasan tidak melompat saat data selesai dimuat.
- **Aturan tanpa data palsu:** bila dokumen nyata tidak tersebar di minimal dua hari berbeda (mis. akun baru dengan satu dokumen), sparkline **tidak dirender** untuk metrik itu. Tidak ada nilai interpolasi, rata-rata, atau deret nol yang digambar.
- **File baru:** `components/ui/Sparkline.js`, `test/test-c7c-sparkline.mjs` (4 test).
- **File diubah:** `lib/web/microPolish.js`, `app/(app)/dashboard/page.js`, `app/dashboard.css`, `e2e/c7-polish.mjs` (tambah 11 pemeriksaan browser), `e2e/shots.mjs` (tiga tangkapan potongan C7), `PROGRESS.md`. Tidak ada dependency, migrasi, kunci pengaturan, atau data yang diubah.
- **Gerbang C7c:** lint 0 error (1 warning lama `postcss.config.mjs`); `next build` 12 route sukses (Next.js 16.2.9); unit **165 pass / 0 fail**; `node e2e/c7-polish.mjs` **57 pass / 0 fail**; `node e2e/w10-axe.mjs` **32 pass / 0 fail** (0 serious/critical); `npm run shots` **86 berkas, 0 masalah**. Server `3000`/`3001` dijalankan ulang dari build ini; backend development `8081` sehat di `/api/health`.
- **Bukti terukur di browser:** dengan dokumen bertanggal berbeda, garis tergambar pada `Diagram` dan `Diedit minggu ini` (atribut `d` berisi `M…L…`), **tidak** pada `Workspace`/`Tipe terbanyak`; ukuran kotak 72×18, posisi garis di bawah angka dan di dalam kartu, tanpa overflow horizontal; axe pada strip ringkasan 0 serious/critical; 0 error konsol. Dengan hanya satu dokumen di satu hari, `.dashboard-sparkline` berjumlah 0.
- **Uji manual:** (1) buka dashboard akun yang punya diagram dibuat pada beberapa hari berbeda — garis tipis champagne muncul di bawah angka `Diagram` dan `Diedit minggu ini`; (2) arahkan kursor/tab ke garis dan pastikan pembaca layar mengumumkan `Tren 7 hari: N diagram`; (3) akun baru dengan satu diagram — tidak ada garis sama sekali; (4) ganti tema gelap/terang dan pastikan garis mengikuti warna aksen serta tetap terbaca; (5) perkecil jendela ke 375px dan pastikan strip 2×2 tidak meluber.
- **Belum teruji:** penilaian estetika garis (tebal/kemiringan) hanya bisa dinilai manusia; tangkapan layar tidak bisa saya lihat (model visual menolak permintaan, HTTP 403), jadi `e2e/screens/` perlu Anda periksa sendiri. Kondisi "garis tergambar" tidak masuk `npm run shots` karena akun tangkapan layar membuat dokumen pada hari yang sama dan skrip tangkapan layar dilarang mengganti respons jaringan (dijaga `test-w6-shots.mjs`); bukti kondisi itu ada di `e2e/c7-polish-results.json`. Perangkat sentuh dan pembaca layar fisik belum diuji.

---

## C7d — Sapaan personal menurut jam browser (selesai)

- **Commit:** commit ini (satu commit setelah `e5e4296`).
- **Perubahan:** `greetingPart`, `greetingName`, `greetingFor` di `lib/web/microPolish.js` (jam lokal: pagi 04–10, siang 11–14, sore 15–17, malam 18–03). Komponen `components/ui/Greeting.js` menggantikan teks statis di **kepala halaman dashboard** (di dalam `<h1 class="app-page-title">`, jadi selektor halaman dan satu-`h1` tetap utuh) dan di **empty state** (`<h2>` berisi sapaan, kalimat "Belum ada diagram." pindah ke paragraf deskripsi agar pesannya tidak hilang).
- **Penanganan hidrasi:** jam browser tidak dapat diketahui server, jadi render pertama adalah sapaan netral `Halo` (teks yang tetap benar tanpa JavaScript, bukan nama karangan) dan setelah hidrasi diganti `Selamat …, {nama}`. Atribut `data-greeting-state="netral|siap"` membuat kondisi ini terukur. Nama diambil dari `user.name || user.full_name`, dibersihkan dari karakter kendali, dirapatkan spasinya, dan dipotong ke kata pertama (maks 24 karakter) agar tetap satu baris. Tanpa nama, sapaan berhenti di bagian waktu tanpa koma.
- **File baru:** `components/ui/Greeting.js`, `test/test-c7d-greeting.mjs` (4 test).
- **File diubah:** `lib/web/microPolish.js`, `app/(app)/dashboard/page.js`, `e2e/c7-polish.mjs` (18 pemeriksaan browser baru), `PROGRESS.md`. Tidak ada dependency, migrasi, kunci pengaturan baru, atau perubahan data/logika.
- **Gerbang C7d:** lint 0 error (1 warning lama `postcss.config.mjs`); `next build` 12 route sukses; unit **169 pass / 0 fail**; `node e2e/c7-polish.mjs` **75 pass / 0 fail**; `c4-dashboard` 43/0; `w3-dashboard` 32/0; `w10-axe` **32 pass / 0 fail**; `npm run shots` **86 berkas, 0 masalah**. Server `3000`/`3001` dijalankan ulang dari build ini.
- **Bukti terukur di browser:** kepala halaman dan empty state menampilkan sapaan yang cocok dengan jam browser dan nama akun uji (`Selamat …, <nama>`), berada di `<h1>`/`<h2>` yang benar, hanya ada satu `h1`; tamu mendapat sapaan tanpa nama dan tanpa koma di kedua tempat; axe pada kepala halaman 0 serious/critical pada gelap **dan** terang; 0 error konsol; tanpa overflow horizontal.
- **Uji manual:** (1) buka `/dashboard` dan pastikan judul menyapa dengan nama akun, bukan "Dashboard"; (2) kosongkan dokumen akun uji lalu muat ulang — empty state menyapa dengan kalimat yang sama dan tetap menjelaskan "Belum ada diagram"; (3) buka jendela privat (tamu) — sapaan muncul tanpa nama; (4) ubah zona waktu/jam sistem ke 07.30 lalu 21.00 dan muat ulang — sapaan berpindah pagi/malam; (5) matikan JavaScript — judul tetap berisi `Halo`, tidak kosong.
- **Belum teruji:** sapaan hanya diverifikasi pada jam saat uji berjalan (batas jam lain dibuktikan lewat unit test, bukan dengan mengubah jam sistem); perpindahan zona waktu browser vs server yang ekstrem belum diuji di peramban sungguhan; tangkapan layar tidak bisa saya lihat (model visual menolak, HTTP 403); pembaca layar fisik belum diuji.

---

## C8a - Mockup hero hidup (selesai)

- **Commit:** commit ini (satu commit setelah `978db8c`).
- **Perubahan:** garis sambungan pada pratinjau "Alur checkout" di hero kini digambar sekali dengan animasi `stroke-dashoffset` (1200ms + jeda 220ms untuk sambungan kedua, easing keluar) ketika mockup pertama terlihat lewat `IntersectionObserver`. Badge kursor kolaborator "Anggota"/"Anda" berdenyut halus (skala 1 ke 1,03, loop 3,4 detik, bergantian). Data, teks, dan SVG pratinjau tidak diubah.
- **File:** `hooks/useInViewOnce.js` (baru), `lib/web/scrollReveal.js` (baru), `app/page.js`, `app/landing.css`, `test/test-c8a-hero-motion.mjs` (baru, 3 test), `PROGRESS.md`.
- **Gerbang:** unit `test-c8a` 3 pass / 0 fail; lint dan build diperiksa pada gerbang akhir C8. `prefers-reduced-motion` dan atribut `data-reduced-motion='true'` mematikan kedua animasi.
- **Uji manual:** (1) buka `/` dan perhatikan dua garis antar node tergambar berurutan, bukan muncul utuh; (2) perhatikan badge kursor berdenyut pelan tanpa menggeser tata letak; (3) nyalakan "Kurangi animasi" atau reduced-motion OS lalu muat ulang - garis dan badge tampil diam dalam keadaan akhir.
- **Belum teruji:** rasa timing (1,2 detik, jeda 220ms, loop 3,4 detik) hanya bisa dinilai manusia; perangkat sentuh fisik belum diuji.

---

## C8b - Scroll-reveal section landing (selesai)

- **Commit:** commit ini (satu commit setelah `b3acb6f`).
- **Perubahan:** bagian fitur, template, cara kerja, dan FAQ kini muncul dengan fade + geser 12px saat minimal 20% bagiannya terlihat lewat `IntersectionObserver` berbagi hook `useInViewOnce`. Grid fitur dan template memakai stagger 50ms untuk enam item pertama lalu tampil bersamaan. Animasi berjalan sekali per elemen, tidak berulang saat menggulir naik. Struktur DOM dipertahankan (`> article` / `> a` tetap langsung di grid) agar tata letak dan uji e2e tidak berubah.
- **File:** `components/ui/ScrollReveal.js` (baru), `app/page.js`, `app/landing.css`, `e2e/shots.mjs` (tangkapan before-scroll/after-reveal), `test/test-c8b-scroll-reveal.mjs` (baru, 4 test), `PROGRESS.md`.
- **Gerbang:** unit suite 179 pass / 0 fail (termasuk 4 test C8b), lint 0 error (1 warning lama `postcss.config.mjs`), build 12 rute sukses. `prefers-reduced-motion` dan `data-reduced-motion='true'` mematikan seluruh animasi reveal.
- **Uji manual:** (1) buka `/` lalu gulir ke bagian fitur - kartu muncul bergiliran, bukan langsung tampil; (2) gulir ke template, cara kerja, dan FAQ - masing-masing muncul sekali; (3) aktifkan "Kurangi animasi" - konten langsung tampil tanpa gerak.
- **Belum teruji:** rasa timing 620ms dan jeda 50ms hanya bisa dinilai manusia; perangkat sentuh fisik belum diuji.

---

## C8c - Count-up jumlah bentuk (selesai)

- **Commit:** commit ini (satu commit setelah `8246197`).
- **Perubahan:** stat "bentuk terdaftar di pustaka bentuk" di hero kini menghitung naik dari 0 ke jumlah asli registry selama 800ms memakai komponen `CountUp` yang sudah dipakai dashboard (IntersectionObserver, sekali per sesi). Angka akhir tetap tersedia untuk pembaca layar lewat teks `sr-only`, dan teks sekitarnya tidak berubah.
- **File:** `app/page.js`, `test/test-c8c-countup.mjs` (baru, 3 test), `PROGRESS.md`.
- **Gerbang:** test C8c 3 pass / 0 fail, lint 0 error (1 warning lama). `tabular-nums` sudah ada pada `.landing-shape-count` sehingga lebar angka tidak melompat. Reduced-motion dan "Kurangi animasi" langsung menampilkan angka akhir.
- **Uji manual:** (1) buka `/` dengan sesi baru - angka bentuk naik halus saat hero terlihat; (2) muat ulang - angka langsung tampil akhir; (3) nyalakan reduced-motion - angka tidak beranimasi.
- **Belum teruji:** karena penanda sesi dipakai bersama dashboard, stat landing tidak beranimasi bila dashboard sudah menghitung pada sesi yang sama; ini perilaku lama `CountUp`, bukan regresi.

---

## C8d - Akordeon FAQ halus (selesai)

- **Commit:** commit ini (satu commit setelah `8458a5a`).
- **Perubahan:** jawaban FAQ kini tetap ter-mount dan tinggi wilayah jawaban bertransisi lewat `grid-template-rows` 0fr ke 1fr (220ms, `--ease-quiet`), bukan muncul/hilang seketika. `aria-hidden` menandai jawaban tertutup, `aria-expanded`/`aria-controls` tetap seperti sebelumnya, dan chevron berputar 180 derajat mengikuti keadaan terbuka. Tidak ada fokus baru di dalam jawaban, jadi urutan Tab tidak berubah.
- **File:** `app/page.js`, `app/landing.css`, `test/test-c8d-faq-accordion.mjs` (baru, 3 test), `PROGRESS.md`.
- **Gerbang:** unit suite 185 pass / 0 fail (termasuk 3 test C8d), lint 0 error (1 warning lama), build 12 rute sukses. Reduced-motion dan `data-reduced-motion='true'` mematikan transisi tinggi.
- **Uji manual:** (1) buka `/`, klik FAQ kedua - jawaban membuka dengan tinggi yang tumbuh halus dan chevron berputar; (2) klik lagi - jawaban menutup halus; (3) aktifkan reduced-motion - buka/tutup langsung tanpa transisi.
- **Belum teruji:** sensasi durasi 220ms hanya bisa dinilai manusia; perangkat sentuh fisik belum diuji.

---

## F3 E0–E1 — Diagnosis hit-area edge dan perbaikan drag (selesai)

- **Commit:** `cc2711a` (diagnosis + `EDGE-UX-REPORT.md`), `fdbf7ce` (perbaikan).
- **Akar masalah (E0):** tombol `+` waypoint memakai ambang `minDistance = 1` satuan diagram sehingga pada zoom rendah tetap muncul di segmen pendek dan menabrak lingkaran hit waypoint; hit-area dihitung dari radius visual; drag waypoint menulis store pada setiap `pointermove` tanpa koalesensi frame.
- **Perbaikan (E1):** modul murni `lib/utils/edgeHandles.js` (`EDGE_HANDLE_HIT_RADIUS_PX = 12`, `EDGE_HANDLE_VISUAL_RADIUS_PX = 5`, `EDGE_HANDLE_MIN_GAP_PX = 14`, `edgeHandleRadii(scale)` yang menjaga radius ≥ 12 px layar pada zoom berapa pun); ambang `+` dikonversi ke satuan diagram (`EDGE_HANDLE_MIN_GAP_PX * scale`); urutan render `add` sebelum `drag`; drag waypoint/label lewat `createFrameScheduler` dengan `flush()` sebelum `endBatch()` dan `cancel()` saat batal.
- **File:** `lib/utils/edgeHandles.js` (baru), `components/edges/EdgeHandleRenderer.js`, `test/test-f3-edge-hitarea.mjs` (baru).
- **Gerbang:** unit baru lulus; regresi F3 lama `w7-edges` 23/0 dan `w8-waypoints` 39/0 pada gerbang akhir E3. Rinci pengukuran ada di `EDGE-UX-REPORT.md` bagian 1 dan 4.
- **Belum teruji:** rasa drag "enak atau tidak" dan jarak antar item menu hanya bisa dinilai manusia; perangkat sentuh belum diuji.

---

## F3 E2 — Context menu edge setara draw.io (selesai)

- **Commit:** `0434427`.
- **Perubahan:** command edge baru (`edge.sketch`, `edge.shadow`, `edge.animated`, `edge.followEnd`, `edge.labelAuto`, `edge.lock`/`edge.unlock`, semua `menuHidden: true`); `edit.duplicate`/`copyStyle`/`pasteStyle`/`editLink` dan `arrange.*` diperluas ke edge; hapus lewat `Modal` konfirmasi di Toolbar (bukan `window.confirm`); input tautan inline di `BaseEdge`; `labelAuto === false` mematikan penempatan label anti-tabrakan; edge terkunci menyembunyikan seluruh handle waypoint; `updateNode` menggeser waypoint edge `followEnd` saat node ujung berpindah; item context menu nonaktif bergaya `:disabled`.
- **Format dokumen:** field edge baru (`sketch`, `shadow`, `followEnd`, `labelAuto`, `link`, `locked`) opsional dan aditif di `view.routing` (`toDocumentView`/`fromApiDocument`). DSL utuh, tipe id tidak berubah, `data-testid` aditif, tanpa dependency baru, tanpa migrasi.
- **File:** `components/editor/{ContextMenu,Toolbar}.js`, `components/edges/{BaseEdge,EdgeRenderer,EdgeHandleRenderer}.js`, `lib/editor/{commands,editorActions,styleUpdates}.js`, `lib/utils/edgeVisuals.js`, `lib/stores/document.js`, `app/globals.css`.
- **Gerbang:** lint 0 error; seluruh unit lulus; e2e penuh 0 gagal (detail di entri E3).
- **Belum teruji:** interaksi drag nyata dengan banyak edge `followEnd` bersamaan; clipboard gaya edge lintas sesi.

---

## F3 E3 — Pengujian edge UX (selesai)

- **Commit:** commit ini (test + laporan).
- **File baru:** `test/test-f3-edge-menu.mjs` (round-trip field edge, urutan registry context menu edge, duplikat/clipboard gaya/z-order/follow-end), `e2e/w15-edge-menu.mjs` (setiap item context menu edge baru di browser + regresi F3).
- **File diubah:** `e2e/p11l-control-matrix.mjs` (klik `editor-delete-confirm` setelah toolbar delete — penyesuaian terhadap modal E2; assertion tetap sama), `test/test-f7-polish.mjs` (konteks audit registry memakai state edge), `test/test-w3-dashboard.mjs` (tanggal relatif agar tidak bergantung pada tanggal eksekusi), `EDGE-UX-REPORT.md` (bagian 4 diisi hasil nyata), `PROGRESS.md`.
- **Hasil:** `w15-edge-menu` **34 pass / 0 fail**; `p11l-control-matrix` **54 pass / 0 fail, 1 skip** (5 gagal awal = efek berantai modal yang tertinggal, bukan regresi); `p11m-focus-audit` 28/0; gerbang penuh `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **seluruh suite 0 gagal** (unit 188/0, w10-axe 41/0, w16 6/0, oauth-smoke 14/0); `npm run shots` **102 berkas, 0 masalah**.
- **Uji manual:** (1) buka `/editor/demo`, klik kanan sebuah edge - menu memuat Efek/Sunting/Susun/Hapus seperti node; (2) aktifkan "Garis bergerak" lewat menu - animasi jalan tanpa membuka inspector; (3) hapus edge - muncul modal konfirmasi, bukan `window.confirm` browser; (4) kunci edge - handle waypoint hilang; (5) zoom ekstrem (25% dan 400%) lalu drag waypoint - titik tetap bisa ditangkap.
- **Belum teruji:** perangkat sentuh dan pembaca layar fisik; penilaian rasa "setara draw.io" hanya manusia yang bisa menilai; oauth-smoke hanya membuktikan redirect/port provider, bukan login penuh.

---

## W16 — Badge "Memuat diagram", shape Server, label demo Indonesia, hidrasi CountUp (selesai)

- **Commit:** commit ini.
- **Badge "Memuat diagram…" (perbaikan akar):** jalur "dokumen lokal tersimpan" di `initLocalDocument` (`app/(app)/editor/[id]/page.js`) melakukan `return` lebih awal dan tidak pernah menjalankan `setLoading(false)`, sehingga badge menempel selamanya. Diperbaiki dengan flag `restored`: template hanya dipakai bila tidak ada yang dipulihkan, dan `setLoading(false)` dijalankan di **semua** jalur keluar — bukan sekadar menyembunyikan elemen. Probe browser (buka `/editor/demo` dua kali + navigasi): badge hilang, 0 page error.
- **Shape "Server":** `shapes.js` case `server` kini mendelegasikan ke `getFamilyPath("server", w, h)` — panel depan rack dengan **4 slot horizontal berjarak rata + 4 LED lingkaran di kiri**, seluruhnya dihitung dari `w`/`h` sehingga proporsional baik pada kotak legacy 120×60 (`server`) maupun 120×110 (`server-rack`). Glyph `eventGateway` (bpmn-event-gateway) digeser ke `0.4h` agar cincinnya tidak keluar kotak (temuan audit bbox). **Tipe id tidak berubah**, hanya path.
- **Label demo Inggris → Indonesia:** `initialState` di `lib/stores/document.js`: `Start`→`Mulai`, `Process Check`→`Periksa Proses`, `Is Valid?`→`Valid?`, `End`→`Selesai`. Struktur, jumlah node, id, tipe, posisi, dan edge tidak berubah.
- **Hidrasi #418 `CountUp` (akar masalah):** initializer `useState` di `components/ui/CountUp.js` membaca `sessionStorage` saat hidrasi — server selalu mengirim `0`, kunjungan kedua klien langsung render `215`, sehingga teks tidak cocok. Perbaikan: inisialisasi **selalu identik dengan server** (`target === null ? value : 0`), keputusan "lewati animasi" dipindah ke `useIsomorphicLayoutEffect` (`typeof window === 'undefined' ? useEffect : useLayoutEffect`) yang jalan sebelum paint — tanpa kedip "0", tanpa mismatch. Terbukti lewat 3 skenario probe (landing dua kali; landing + kartu + landing; landing + editor + landing): **0 error hidrasi** di produksi 3000 dan dev; `c5-templates` 104/0 (9 kegagalan hidrasi #418 lama hilang).
- **Test registry shape (baru):** `test/test-w16-shape-paths.mjs` — **325 pass / 0 fail**: 215/215 type terdaftar punya path valid, semua bbox muat di ukuran default (toleransi 0.75px, flattener path di Node), 103 glyph ikut diperiksa, `server` punya indikator LED dan muat di 120×60, `server-rack` memakai kotak 120×110 yang berbeda.
- **Audit browser (baru):** `e2e/w16-shape-audit.mjs` — **6 pass / 0 fail**: 221/221 path terukur di browser, 215/215 type tercakup, 221 bbox muat (toleransi 0.5px), tidak ada path kosong, tanpa page error, **11 tangkapan layar** tersimpan di `e2e/screens/shape-audit/`.
- **File:** `app/(app)/editor/[id]/page.js`, `components/ui/CountUp.js`, `lib/utils/{shapePaths,shapeRegistry,shapes}.js`, `lib/stores/document.js`, `test/test-w16-shape-paths.mjs` (baru), `e2e/w16-shape-audit.mjs` (baru), `PROGRESS.md`.
- **Gerbang:** lint **0 error** (1 warning lama); `next build` 12 rute sukses; `node --test` **188 pass / 0 fail**; `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **seluruh suite 0 gagal**; `npm run shots` **102 berkas, 0 masalah**; server 3000/3001 dijalankan ulang dari build terbaru.
- **Uji manual:** (1) buka `/editor/demo` dua kali berturut-turut - badge "Memuat diagram…" tidak pernah tertinggal; (2) muat ulang landing dua kali - angka bentuk tidak berkedip "0" dan tidak ada peringatan hidrasi di konsol; (3) periksa `e2e/screens/shape-audit/` - bandingkan shape `server` lama vs baru dan seluruh kategori (Cloud/Jaringan, BPMN, UML, ERD, wireframe, org, mindmap); (4) buka dokumen demo baru - label berbahasa Indonesia.
- **Belum teruji (jujur):** saya **tidak bisa melihat gambar** (model visual menolak permintaan, HTTP 403), jadi audit membuktikan sisi geometri (path, bbox, LED, tanpa error) tetapi **kesan visual 11 tangkapan layar perlu Anda periksa sendiri**; shape yang hanya "lulus bbox" bisa jadi tetap kurang enak dilihat dan butuh tinjauan manual. Perangkat sentuh dan pembaca layar fisik belum diuji.
