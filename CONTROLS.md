# CONTROLS — Inventaris kontrol editor GradiOl

Dibuat pada P0 dari kode saat ini **dan** perbandingan dengan `git show 39d3f96` (versi sebelum U1). `data-testid` pada kolom pertama adalah **target aditif** yang akan dipasang pada kontrol yang bersangkutan; `aria-label`/`title`/`id` yang sudah ada tidak diganti. Seluruh item memakai command registry `lib/editor/commands.js` bila berasal dari menu, toolbar, palette, atau context menu.

Status:
- **lolos baseline** = lulus `e2e/control-tour.mjs` pada P0.
- **gagal baseline** = teramati gagal pada tur browser P0.
- **teruji sebagian** = ada handler/kode, tetapi efeknya belum diuji per kontrol di browser.
- **belum teruji** = perlu tur lanjutan.
- **disabled konteks** = hanya redup bila prasyarat tidak terpenuhi; tooltip wajib menjelaskan alasan.
- **belum ada** = item matriks Bagian 5 yang belum punya implementasi; harus dibuat atau dihapus dari UI, bukan dipalsukan.

Baseline P0: `node e2e/control-tour.mjs` → **24 lolos, 12 gagal, 2 dilewati**. Rincian mesin: `e2e/tour-results.json`. Gagal: `chrome.user-select`, `overlay.no-issue`, `legacy.zoomPercent`, `header.save-status`, `inspector.no-raw-token`, keenam dropdown menu, dan `console.no-error`. Dilewati: presence (tidak ada kolaborasi aktif) serta label `Email`/`Google atau GitHub` (dokumen demo tidak memuat keduanya); keduanya kemudian dibuktikan oleh `e2e/backend-real.mjs` terhadap dokumen nyata, bukan dengan memalsukan tur demo.

Status setelah P2: tur yang sama → **36 lolos, 0 gagal, 2 dilewati** (`e2e/tour-results.json`). K1–K7 telah diperbaiki dan dibuktikan dengan `e2e/k1-sidebar.mjs` (30/0), `e2e/k2-menu.mjs` (27/0), `e2e/k3-legacy.mjs` (23/0, 1 skip presence), `e2e/k4-canvas-color.mjs` (10/0), `e2e/k5-label-overlap.mjs` (4/0), `e2e/k6-hydration.mjs` (6/0), dan `e2e/p2-shell.mjs` (21/0). Status **berfungsi** di bawah berarti kontrol terlihat dan aksinya dibuktikan oleh test browser nyata atau unit; **belum teruji** tetap dicatat apa adanya. Setelah backend development tersedia, dua skip tur demo (`header.presence`, `labels.no-overlap`) dibuktikan terpisah oleh `e2e/backend-real.mjs` → **12 lolos, 0 gagal** (`e2e/backend-real-results.json`); tur demo sendiri tetap tidak memalsukan keduanya. Status setelah P3: registry 215 tipe divakum (`test-p3-shape-registry.mjs`, 33/0), pencarian kategori dan aksi panel dibuktikan `test-p3-shape-panel.mjs` serta `e2e/p3-shape-library.mjs` (12/0). Status setelah P4: geometri rotasi/flip dibuktikan `test-p4-rotation-geometry.mjs` (5/0) dan `test-u5-affordance.mjs` (28/0); panduan equal-spacing, nudge saat snap, zoom preset berjangkar, dan registry salin/tempel gaya dibuktikan `test-p4-guides-and-style.mjs` (4/0). Tur browser nyata `e2e/p4-interactions.mjs` **15/0** dan `e2e/p4-undo-gestures.mjs` **14/0** menutup multi-seleksi, marquee, Tab vs fokus panel, `F2`/`Esc`, rotasi, clipboard antar tab, grup, dan satu undo per gesture. Gerbang penuh dengan backend development tetap hijau (`E2E_BACKEND=1 node e2e/run-all.mjs`, `backend-real` 12/0). Status setelah P5: routing tujuh gaya + reset rute terbukti di menu konteks, radius efektif dan animasi putus-putus dibuktikan di browser, jembatan persilangan/titik koneksi tambahan/satu undo per gestur dibuktikan oleh `test-p5-routing-visuals.mjs` (28/0), `test-p5-jumps-and-handles.mjs` (18/0), `test-p5-label-and-gestures.mjs` (19/0), dan `e2e/p5-edges.mjs` (**12/0**). Gerbang penuh P5 hijau: lint 0 error / 1 warning lama, build sukses, 41 file unit lulus, seluruh browser test `E2E_STRICT=1` dan `E2E_BACKEND=1` lulus, `go test ./...` lulus. Tidak ada migrasi/skema baru.

Status setelah P6 (F5): auto-layout hierarki memakai `dagre@0.8.5` versi eksak dan dibuktikan `test/test-p6-layout.mjs` (**22/0**, termasuk 300 node) serta `e2e/p6-layout.mjs` (**9/0**) untuk TB/LR/tree, cakupan seleksi, dan satu undo. Kontainer/swimlane lipat dan tabel SVG yang bisa diedit dibuktikan `test/test-p6-structure.mjs` (**16/0**) serta `e2e/p6-structure.mjs` (**15/0**). Galeri sembilan template (delapan sesuai spesifikasi + `usecase` lama) dan pratinjau tema Quiet/Blueprint/Mono/Pastel dibuktikan `test/test-p6-templates.mjs` (**42/0**) serta `e2e/p6-templates.mjs` (**11/0**). Tema tetap hanya default render; tidak ada field dokumen baru. Gerbang penuh P6 hijau: lint 0 error / 1 warning lama, build sukses, 44 file unit lulus, seluruh browser test `E2E_STRICT=1` dan `E2E_BACKEND=1` lulus (`backend-real` 12/0), `go test ./...` lulus. Minimap interaktif, PDF unduhan langsung, presentasi, cari, palette, dan cheat sheet tetap **belum ada** sampai P7 dan tidak dinaikkan statusnya di sini.

Status setelah P7: ekspor PNG/JPG/WebP/SVG/JSON/DSL kini punya opsi skala 1x/2x/3x, latar transparan/putih, margin 0–200, unduhan PDF langsung via `jspdf@4.2.1` (MIT, pin eksak, dimuat malas), dan salin gambar ke clipboard; item **Cetak / Simpan sebagai PDF** tetap memanggil dialog cetak, bukan unduhan. Dibuktikan `test/test-p7-export.mjs` (**22/0**) dan `e2e/p7-export.mjs` (**11/0**). Impor Mermaid/.drawio memakai jalur `mergeDSL` yang sama, dengan panel cakupan yang menyebut secara eksplisit apa yang didukung dan dilewati; tiga celah parser nyata diperbaiki dan dibuktikan `test/test-p7-import.mjs` (**16/0**) serta `e2e/p7-import.mjs` (**8/0**). Minimap sekarang interaktif (klik/geser menggeser kanvas lewat `canvasStore`) tanpa mengubah kontrak K6; mode presentasi, `Ctrl+F`, `Ctrl+K`, sheet `?`, layar penuh, dan status bar dibuktikan `test/test-p7-view.mjs` (**17/0**) serta `e2e/p7-view.mjs` (**14/0**). Gerbang penuh P7 hijau: lint 0 error / 1 warning lama, build sukses, 47 file unit lulus, seluruh browser test `E2E_STRICT=1` dan `E2E_BACKEND=1` lulus (`backend-real` 12/0), `go test ./...` lulus. Tidak ada perubahan backend/skema.

## 1. Menu bar

| data-testid (target) | Lokasi | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| `editor-menu-bar` | `components/editor/MenuBar.js:97` | Bilah menu; tidak boleh memotong dropdown; `user-select:none` | `chrome.user-select`, `menu.*`, `k2-menu.mjs` | **berfungsi** (K2) |
| `editor-menu-trigger-berkas` s/d `-bantuan` | `MenuBar.js:102-124` | Klik buka/tutup, klik-luar/Esc tutup, hover pindah menu, Arrow/Enter bekerja, `aria-expanded`, `role="menu"` | `menu.Berkas`, `menu.Sunting`, `menu.Lihat`, `menu.Susun`, `menu.Ekstra`, `menu.Bantuan`, `k2-menu.mjs` | **berfungsi** (K2: hit-test, Escape, hover-switch, keyboard) |

### 1.1 Item menu dari command registry

Semua item di bawah dirender oleh `MenuBar.js:128-144` dari `COMMANDS`; `data-testid` target = `editor-menu-item-<id>`.

| Grup | Id command (label tampilan) | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| Berkas | `file.save` (Simpan, Ctrl+S), `file.versionHistory`, `file.import`, `file.importAscii`, `file.importForeign`, `file.export`, `file.exportSelection`, `file.print`, `file.templates`, `file.dashboard` | Simpan, buka panel/modal, cetak via `window.print()`, kembali ke dashboard | `menu.Berkas` + tur per item P2/P11; `e2e/p6-templates.mjs` (11/0) | teruji sebagian; `file.templates` **berfungsi** (P6/c: galeri 9 template + pratinjau tema) |
| Sunting | `edit.undo`, `edit.redo`, `edit.delete`, `edit.duplicate`, `edit.cut`, `edit.copy`, `edit.paste`, `edit.copyStyle`, `edit.pasteStyle`, `edit.selectAll`, `edit.find`, `edit.selectSameType`, `edit.editText`, `edit.editLink` | Aksi edit; redup bila riwayat/seleksi/clipboard tidak memenuhi. Salin/tempel gaya kini memakai clipboard gaya yang sama dengan tombol inspector | `menu.Sunting` + tur per item P2/P11; `test-p4-guides-and-style.mjs` (4/0); `e2e/p4-interactions.mjs` (15/0) | teruji sebagian; `copyStyle`/`pasteStyle` **berfungsi** (P4) |
| Lihat | `view.shapePanel`, `view.formatPanel`, `view.dslPanel`, `view.grid`, `view.snap`, `view.layers`, `view.waypoints`, `view.minimap`, `view.zoomIn`, `view.zoomOut`, `view.zoomReset`, `view.zoomFit`, `view.zoomFitSelection`, `view.toggleToolbar`, `view.fullscreen`, `view.theme`, `view.presentation` | Toggle panel/grid/snap/lapisan/minimap/presentasi/tema; zoom nyata | `menu.Lihat`, `legacy.zoomPercent`, `header.*` | teruji sebagian |
| Susun | `arrange.front`, `arrange.back`, `arrange.stepUp`, `arrange.stepDown`, `arrange.rotate`, `arrange.flipH`, `arrange.flipV`, `arrange.group`, `arrange.ungroup`, `arrange.hide`, `arrange.unhide`, `arrange.lock`, `arrange.unlock`, `arrange.alignLeft`, `arrange.alignCenter`, `arrange.alignRight`, `arrange.alignTop`, `arrange.alignMiddle`, `arrange.alignBottom`, `arrange.distributeH`, `arrange.distributeV`, `arrange.autoLayout` | Z-order, rotasi, flip, grup, sembunyi, kunci, 6 arah rata, 2 distribusi, auto-layout; redup bila seleksi < 2/< 3 | `menu.Susun`, `legacy.align*`, `e2e/p6-layout.mjs` (9/0) | teruji sebagian; `arrange.autoLayout` **berfungsi** (P6/a: dagre, cakupan seleksi, satu undo) |
| Ekstra | `extra.editDsl`, `extra.commandPalette`, `extra.settings` | Buka DSL, palette, toggle autosave. `Pengaturan editor` yang benar-benar membuka dialog belum ada | `menu.Ekstra` | **belum ada** (dialog pengaturan, P2) |
| Bantuan | `help.shortcuts` | Buka sheet pintasan | `menu.Bantuan` | teruji sebagian |

### 1.2 Item matriks yang belum ada di registry

| data-testid (target) | Perilaku yang diminta | Status |
|---|---|---|
| `editor-menu-item-file.rename` | Ganti nama dokumen dari menu (sekarang hanya tombol judul di header) | **belum ada**, P2 |
| `editor-menu-item-file.duplicateDocument` | Duplikat dokumen menjadi dokumen baru | **belum ada**, P2 |
| `editor-menu-item-edit.selectNodes`, `.selectEdges`, `.clearSelection` | Pilih node/edge/batal pilih eksplisit | **belum ada**, P2 |
| `editor-menu-item-edit.copyStyle`, `.pasteStyle` | Salin/tempel gaya dari menu Sunting | **berfungsi** (P4: registry + `test-p4-guides-and-style.mjs` 4/0) |
| `editor-menu-item-edit.editTooltip`, `.editProperties` | Fokus field tooltip/properti dari menu Sunting | **belum ada**, P2 (tetap tercatat, bukan tombol palsu) |
| `editor-menu-item-view.smartGuides`, `.statusBar` | Toggle panduan pintar dan status bar | **belum ada**, P2 |
| `editor-menu-item-arrange.rotate90Left`, `.rotate90Right` | Putar 90 derajat dua arah | **belum ada**, P2 |
| `editor-menu-item-extra.templates` | Galeri template dari menu Ekstra | **belum ada**, P2 |
| `editor-menu-item-help.quickGuide`, `.about` | Panduan singkat dan info versi | **belum ada**, P2 |

## 2. Header dan toolbar

Sumber: `components/editor/Toolbar.js:411-631`. `IconButton` (:70-82) sudah memberi `title` dan `aria-label` yang sama.

| data-testid (target) | Lokasi | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| `editor-header-back` | `Toolbar.js:411` | Kembali ke dashboard | tur header P2 | teruji sebagian |
| `editor-header-breadcrumb`, `editor-header-type-chip` | `Toolbar.js:414,422` | Tampilan breadcrumb dan chip tipe (bukan tombol) | tur header P2 | read-only |
| `editor-header-title` | `Toolbar.js:417-421` | Klik → input → Enter/blur menyimpan judul | tur header P2 | teruji sebagian |
| `editor-save-state` | `Toolbar.js:423-433` | Klik saat dirty = simpan; teks mengikuti state nyata | `header.save-status`, `k3-legacy.mjs` | **berfungsi** (teks nyata; tidak dipalsukan) |
| `editor-connection-status`, `editor-presence` | `Toolbar.js:441-442`; `components/collaboration/*` | Hanya tampil saat koneksi/presence nyata | `backend-real.mjs` (2 tab, 12/0); `header.presence` dilewati di demo | **berfungsi** pada backend development (2 daring + avatar); demo sengaja tidak memalsukan |
| `editor-export-button`, `editor-save-button` | `Toolbar.js:443-447` | Buka modal ekspor; simpan manual | tur header P2 | teruji sebagian |
| `editor-toolbar-insert`, `editor-quick-shape-{type}` | `Toolbar.js:456-468` | Popover sisip + 4 bentuk cepat | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-shape-panel`, `editor-toolbar-format-panel`, `editor-toolbar-layers-panel` | `Toolbar.js:470,626-629` | Toggle panel kiri/kanan/lapisan | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-command-palette` | `Toolbar.js:471` | Buka command palette | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-undo`, `editor-toolbar-redo` | `Toolbar.js:472-473` | Undo/redo; disabled saat riwayat kosong | `legacy.undo`, `legacy.redo` | **lolos baseline** |
| `editor-toolbar-duplicate`, `editor-toolbar-delete`, `editor-toolbar-cut`, `editor-toolbar-copy`, `editor-toolbar-paste`, `editor-toolbar-select-all` | `Toolbar.js:474-479` | Aksi edit dengan disabled konteks | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-node-style`, `editor-node-fill-{id}`, `editor-node-stroke-{id}`, `editor-toolbar-shadow` | `Toolbar.js:486-503` | Popover warna isi/garis + bayangan | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-edge-style`, `editor-edge-stroke-{id}`, `editor-edge-type-select`, `editor-edge-reset-route` | `Toolbar.js:506-524` | Warna/jenis edge, hapus waypoint | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-waypoint-mode` | `Toolbar.js:526` | Aktifkan klik edge untuk waypoint | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-arrange`, `editor-arrange-popover-{id}` | `Toolbar.js:533-555` | Popover 12 perintah susun | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-align-{left,center,right,top,middle,bottom}` | `Toolbar.js:562-567` | Rata 6 arah; disabled bila < 2 node | `legacy.alignLeft`, `legacy.alignCenter`, `legacy.alignRight` | **lolos baseline** |
| `editor-toolbar-distribute-{h,v}`, `editor-toolbar-auto-layout`, `editor-toolbar-layout-type` | `Toolbar.js:573-585` | Distribusi dan auto-layout TB/LR/tree/radial/circular/tidy | tur toolbar P2; `test/test-p6-layout.mjs` (22/0), `e2e/p6-layout.mjs` (9/0) | **berfungsi** (P6/a: dagre TB/LR/tree deterministik, seleksi multi-node, satu undo) |
| `editor-toolbar-zoom-out`, `editor-toolbar-zoom-in`, `editor-toolbar-zoom-input`, `editor-zoom-percent-reset`, `editor-zoom-preset-{value}`, `editor-toolbar-zoom-presets`, `editor-toolbar-zoom-fit` | `Toolbar.js:591-616` | Zoom ±, input persen, tombol `%` (klik = 100%), preset 50/75/100/125/150/200, Fit | `legacy.zoomOut`, `legacy.zoomIn`, `legacy.zoomPercent`, `k3-legacy.mjs` | **berfungsi** (K3) |
| `editor-toolbar-templates`, `editor-toolbar-import-ascii`, `editor-toolbar-import`, `button[title="Version History"]` | `Toolbar.js:702-705` | Buka galeri/import/riwayat | tur toolbar P2; `e2e/b2-restore.mjs` (12/0) | galeri/import teruji sebagian; riwayat **berfungsi** (P8/B2) |
| `editor-toolbar-fullscreen`, `editor-toolbar-toggle` | `Toolbar.js:630-631` | Fullscreen dan lipat toolbar | tur toolbar P2 | teruji sebagian |
| `editor-toolbar-theme` | `Toolbar.js` (`view.theme`) | Tombol terang/gelap di toolbar kanan; toggles `data-theme` | `k3-legacy.mjs` | **berfungsi** (K3) |

### 2.1 Pemetaan kontrol lama K3 → lokasi baru

| Kontrol sebelum U1 (`39d3f96`) | Lokasi sekarang | Status |
|---|---|---|
| `Back to Dashboard` | `editor-header-back` | ada, label di-Indonesia |
| input judul + status simpan | `editor-header-title` + `editor-save-state` | ada |
| `Undo`, `Redo` | `editor-toolbar-undo`, `editor-toolbar-redo` | ada |
| 6 tombol `Align` | `editor-toolbar-align-*` | ada |
| 2 tombol `Distribute` | `editor-toolbar-distribute-*` | ada |
| select + tombol auto layout | `editor-toolbar-layout-type`, `editor-toolbar-auto-layout` | ada |
| `Zoom Out`, tombol persen (klik = 100%), `Zoom In` | `editor-toolbar-zoom-out`, `editor-zoom-percent-reset`, `editor-toolbar-zoom-in`, `editor-toolbar-zoom-input` | **berfungsi** (K3) |
| indikator koneksi + avatar presence | `editor-connection-status`, `editor-presence` | **berfungsi** dengan data nyata (`backend-real.mjs`, 12/0) |
| template, ASCII, import, riwayat versi | toolbar kanan | ada |
| ekspor/simpan | `editor-export-button`, `editor-save-button` | ada |
| Ctrl+Z/Y/S/Delete | `page.js:243-255,301-304` | ada |
| Ctrl+D (DSL lama) → sekarang duplikat; DSL = Ctrl+Shift+D | `commands.js:163-165` | ada dengan makna baru |
| `Open DSL Editor` | `editor-dsl-open-trigger` | ada |
| Minimap selalu tampil → `uiPrefs.minimap` | menu Lihat | ada (masih read-only) |
| tema | menu Lihat + `editor-toolbar-theme` | **berfungsi** (K3) |

## 3. Sidebar kiri

| data-testid (target) | Lokasi | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| `editor-shape-panel` | `Sidebar.js:343` | Container panel bentuk | `sidebar.non-empty-library` | **lolos baseline** |
| `editor-shape-search` | `Sidebar.js` | Cari bentuk (label, id, sinonim Inggris/Indonesia, nama kategori); shortcut `/` | `test-p3-shape-panel.mjs`, `p3-shape-library.mjs` (12/0) | **berfungsi** (P3: Organisasi/jaringan/Mind Map/BPMN memfilter pustaka) |
| `editor-scratchpad-capture`, `editor-scratchpad-item-{n}`, `editor-scratchpad-remove-{n}` | `ShapeScratchpad.js:10-34` | Tambah/pakai/hapus salinan node | tur sidebar P2 | teruji sebagian |
| `editor-recent-clear`, `editor-shape-recent-{type}`, `editor-shape-favorite-{type}` | `Sidebar.js:361-384` | Recent/favorit lokal | tur sidebar P2 | teruji sebagian |
| `editor-shape-category-{key}` | `Sidebar.js:390-447` | Accordion 12 kategori + Alat + Dalam diagram ini; jumlah header = item tampil | `sidebar.category.*`, `k1-sidebar.mjs` | **berfungsi** (K1; 30/30) |
| `editor-shape-{type}` | `Sidebar.js`, `Canvas.js` | Klik menaruh shape di tengah viewport; drag ke kanvas dengan pratinjau ukuran asli | `test-p3-shape-panel.mjs`, `p3-shape-library.mjs` (12/0), `k1-sidebar.mjs` (30/0) | **berfungsi** (P3: lifeline 60×140 di tengah viewport, pratinjau SVG sendiri) |
| `editor-shapes-more`, `editor-library-toggle-{key}`, `editor-modal-close` | `Sidebar.js:449-463`, `ui/Modal.js:35` | Dialog pustaka tambahan dan pilihan kategori | tur sidebar P2 | teruji sebagian |

## 4. Inspector

| data-testid (target) | Lokasi | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| `editor-format-panel`, `editor-node-tab-{style,text,arrange,object}` | `PropertyPanel.js:263-275` | Panel dan tab; `role="tablist"` | tur inspector P2 | teruji sebagian |
| `editor-fold-toggle-{id}` | `CollapsibleSection.js:6` | Lipat/buka Isi, Garis, Efek, Properti kustom | tur inspector P2 | teruji sebagian |
| `editor-style-preset-{id}`, `editor-style-preset-page-{n}`, `editor-style-copy`, `editor-style-paste`, `editor-node-style-default` | `NodeStyleSection.js:67-101,168` | Preset berhalaman, salin/tempel gaya, gaya default lokal | tur inspector P2 | teruji sebagian |
| `editor-node-fill-*`, `editor-node-stroke-*`, `editor-node-gradient*`, `editor-node-{opacity,corner-radius,shadow*}`, `editor-node-perimeter` | `NodeStyleSection.js:101-159` | Setiap field mengubah kanvas, tersimpan, bisa di-undo | tur inspector P2/P5 | teruji sebagian |
| `editor-node-{label,font-family,font-size,text-color,text-bold,text-italic,text-underline,text-strike,text-align,text-valign,text-wrap,line-height,letter-spacing,label-position,text-background}` | `NodeTextSection.js:27-60` | Field teks node | tur inspector P2/P5 | teruji sebagian |
| `editor-node-{position-x,position-y,width,height,rotation,flip-h,flip-v,align-*,distribute-*,step-up,step-down,front,back,lock,hidden}` | `NodeArrangeSection.js:14-55` | Geometri, rotasi, flip, z-order, kunci, sembunyi; ketik angka sekarang satu undo per gesture | test-p4-guides-and-style.mjs (4/0); `e2e/p4-undo-gestures.mjs` (14/0) | teruji sebagian; `position-x` **berfungsi** (P4) |
| `editor-object-{link,tooltip,notes,group,ungroup,select-group,custom-prop-*}`, `editor-container-toggle-{nodeId}`, `editor-table-grid`, input sel tabel | `ObjectSection.js`, `NodeItem.js`, `ShapeNode.js` | Properti objek, kontainer opt-in dengan collapse/expand, tabel SVG 1–12 baris × 1–8 kolom | tur inspector P2; `test/test-p6-structure.mjs` (16/0), `e2e/p6-structure.mjs` (15/0) | **berfungsi** (P6/b: collapse menyembunyikan keturunan, tabel tersimpan dan di-undo) |
| `editor-edge-{label,label-color,label-font-size,type,corner-radius,curvature,label-offset,source-handle,target-handle,marker-*,marker-size,stroke-*,opacity,waypoint-*,animated,reset-route,jump-line}` | `EdgeSection.js:39-103` | Field edge lengkap; waypoint dan label offset nyata, radius menampilkan nilai efektif, animasi menulis pola putus-putus, jembatan persilangan dan titik koneksi tambahan tersedia | `test-p5-routing-visuals.mjs` (28/0), `e2e/p5-edges.mjs` (12/0) | **berfungsi** (P5: routing, radius, animasi, jump line, handle kustom, satu undo per gestur) |
| `editor-canvas-{grid-visible,grid-size,snap,background,background-reset,diagram-theme}`, `editor-template-theme-{quiet,blueprint,mono,pastel}` | `CanvasSection.js:34-47`, `TemplateGalleryModal.js` | Preferensi kanvas; nilai tersimpan tetap token bila bawaan, tampilan di-resolve; pratinjau tema hanya mengubah default render | `inspector.no-raw-token`, `k4-canvas-color.mjs`, `e2e/p6-templates.mjs` (11/0) | **berfungsi** (K4 10/10; P6/c: empat kunci tema, Quiet tanpa override) |
| `editor-canvas-node-count`, `editor-canvas-edge-count`, `editor-object-id`, `editor-object-type`, `editor-object-group-value` | `CanvasSection.js:22,26`; `ObjectSection.js:28-44` | Statistik/identitas, read-only | tur inspector P2 | read-only |

## 5. Kanvas, context menu, modal, dan shortcut

| data-testid (target) | Lokasi | Perilaku | Test e2e | Status |
|---|---|---|---|---|
| `editor-canvas` | `Canvas.js:308` | `role="application"`; seleksi, marquee, drag, pan, zoom ke kursor, drop shape | `e2e/p4-interactions.mjs` (15/0), `e2e/p4-undo-gestures.mjs` (14/0), `e2e/p3-shape-library.mjs` (12/0) | **berfungsi** (P4: marquee, multi-seleksi, zoom ke kursor; pan/drop tetap dari tur lama) |
| `editor-node-{id}`, `editor-node-resize-{handle}`, `editor-node-quick-arrow-{dir}`, `editor-node-rotate`, `editor-node-connect-{handle}` | `NodeItem.js:301-419` | Seleksi, resize, panah hover, rotasi, koneksi nyata; geometri mengikuti rotasi/flip; grup dipilih dan digeser bersama | `test-p4-rotation-geometry.mjs` (5/0), `test-u5-affordance.mjs` (28/0), `e2e/p4-interactions.mjs` (15/0), `e2e/p4-undo-gestures.mjs` (14/0) | **berfungsi** (P4) |
| `editor-edge-{id}`, `editor-edge-reconnect-*`, `editor-edge-label-input-*`, `editor-edge-waypoint-drag-{n}`, `editor-edge-label-drag`, `editor-edge-canvas-reset-route`, `editor-edge-jump-*` | `BaseEdge.js`, `EdgeHandleRenderer.js`, `edgeJumps.js` | Seleksi edge, reconnect, label, waypoint, reset rute; handle `Geser` mengikuti label hasil collision; jembatan persilangan dirender dari polyline | `test-p5-jumps-and-handles.mjs` (18/0), `test-p5-label-and-gestures.mjs` (19/0), `e2e/p5-edges.mjs` (12/0) | **berfungsi** (P5) |
| `editor-minimap` | `Minimap.js`, `lib/utils/minimap.js` | Minimap tampil, ukuran viewport diukur setelah mount, mengikuti node yang disembunyikan kontainer lipat; klik/geser memusatkan tampilan kanvas lewat `canvasStore.update` | `k6-hydration.mjs` (6/0), `p2-shell.mjs`, `e2e/p6-structure.mjs` (15/0), `test/test-p7-view.mjs` (17/0), `e2e/p7-view.mjs` (14/0) | **berfungsi** (P7/c: klik dan drag mengubah transform kanvas; kontrak K6 tetap utuh) |
| `editor-context-menu` + `editor-context-{target}-{command-id}` | `ContextMenu.js:28-50`, `commands.js:73-77` | Klik kanan node/edge/kanvas; semua item memakai command registry; edge memuat tujuh gaya routing + reset rute | `test-p5-routing-visuals.mjs` (28/0), `e2e/p5-edges.mjs` (12/0) | **berfungsi** (P5: routing edge di menu konteks) |
| `editor-export-format-{format}`, `editor-export-scale`, `editor-export-background`, `editor-export-margin`, `editor-export-selection-only` | `Toolbar.js`, `lib/utils/export.js` | PNG/JPG/WebP/SVG/JSON/DSL + PDF; opsi skala 1x/2x/3x, latar transparan/putih (JPG selalu putih), margin 0–200, ekspor hanya objek terpilih; **Cetak / Simpan sebagai PDF** tetap dialog cetak | `test/test-p7-export.mjs` (22/0), `e2e/p7-export.mjs` (11/0) | **berfungsi** (P7/a: PDF terunduh langsung `%PDF-`, opsi dan seleksi berpengaruh, clipboard `image/png`) |
| `editor-export-copy-image`, `editor-export-format-pdf` | `Toolbar.js`, `lib/utils/export.js` | Salin sebagai gambar ke clipboard dan unduh PDF via `jspdf@4.2.1` yang dimuat malas | `test/test-p7-export.mjs` (22/0), `e2e/p7-export.mjs` (11/0) | **berfungsi** (P7/a: browser tanpa `ClipboardItem` mengatakan alasan, bukan tombol mati) |
| `editor-import-file`, `editor-import-pick`, `editor-ascii-input`, `editor-ascii-import`, `editor-foreign-coverage`, `editor-foreign-kind`, `editor-foreign-text`, `editor-foreign-apply`, `editor-foreign-error` | modal impor | JSON/DSL/ASCII/Mermaid/.drawio lewat `mergeDSL`; panel cakupan menyebut bentuk yang didukung dan yang dilewati, sintaks di luar cakupan dilaporkan jujur | `test/test-p7-import.mjs` (16/0), `e2e/p7-import.mjs` (8/0) | **berfungsi** (P7/b: node/edge Mermaid dan `mxCell` draw.io masuk kanvas + DSL, subgraf/sequence ditolak atau dilewati) |
| `editor-find-bar`, `editor-find-input`, `editor-find-count`, `editor-find-prev`, `editor-find-next`, `editor-find-close`, `editor-palette-search`, `editor-palette-list`, `editor-palette-item-{id}`, `editor-shortcut-sheet`, `editor-presentation-exit`, `editor-status-selection`, `editor-status-zoom`, `editor-status-coords`, `editor-status-connection` | `FindBar.js`, `CommandPalette.js`, `ShortcutSheet.js`, `page.js`, `StatusBar.js` | `Ctrl+F` mencari label dengan hasil nyata dan navigasi; `Ctrl+K` menjalankan perintah dari registry yang sama; `?` menampilkan pintasan; presentasi masuk/keluar lewat perintah dan `Esc`; layar penuh; status bar menampilkan seleksi/zoom/koordinat/koneksi yang sebenarnya | `test/test-p7-view.mjs` (17/0), `e2e/p7-view.mjs` (14/0) | **berfungsi** (P7/c: bukan UI palsu; semua aksi dibuktikan di browser nyata) |
| `editor-template-{id}`, `.editor-history-card`, `.editor-history-restore`, `editor-dsl-*`, `editor-layers-*`, `editor-canvas-retry` | modul dengan selector sesuai kode | Galeri, riwayat, dock DSL, lapisan, retry | `p2-shell.mjs` (shell, DSL), `e2e/p6-templates.mjs` (11/0), `test/test-p8-b2-version-history.mjs` (15/0), `e2e/b2-restore.mjs` (12/0), tur modal P9 | shell **berfungsi** (P2); galeri **berfungsi** (P6/c: 9 kartu, pratinjau, satu undo); riwayat **berfungsi** (P8/B2: `content` + `view` pulih, bertahan refresh); lapisan/retry **belum teruji** |
| `editor-conflict-dialog`, `.editor-conflict-reload`, `.editor-conflict-overwrite` | `page.js:488-499` | Simpan dengan revisi basi membuka dialog yang menyebut revisi lokal dan revisi server; edit lokal tetap di kanvas. **Muat ulang** menyalin draft ke `diagram-<id>-conflict-backup` lalu memuat dokumen terbaru. **Timpa** mengirim `If-Match` terhadap revisi konflik, sehingga penulis ketiga tetap memicu konflik | `test/test-p8-b3-concurrency.mjs` (18/0), `e2e/b3-conflict.mjs` (16/0) | **berfungsi** (P8/B3: timpa menang dan tidak ada autosave balik dari edit remote dibuktikan di browser; jalur muat ulang/cadangan dibuktikan di unit test) |
| `editor-shortcut-{palette,help,dsl,find,duplicate,nudge,nudge10,edit-text,cycle,cancel,undo,redo,save,select-all,cut,copy,paste,zoom-reset,delete,shape-search,space-pan,wheel,middle-pan}` | `commands.js:160-170`, `page.js`, `Canvas.js`, `Sidebar.js` | Shortcut mengarah ke aksi nyata, tidak ada tombol palsu; Tab kanvas tidak mencuri fokus panel | `e2e/p4-interactions.mjs` (15/0), `e2e/p4-undo-gestures.mjs` (14/0), tur shortcut P2/P11 | teruji sebagian; `nudge`, `edit-text`, `cycle`, `cancel`, `select-all`, `copy`, `paste`, `wheel` **berfungsi** (P4); `palette`, `help`, `find` **berfungsi** (P7/c: `e2e/p7-view.mjs` 14/0); sisanya **belum teruji** |

## 6. Langkah berikutnya

1. P1 selesai: K1–K7 diperbaiki, test browser nyata K1–K6 lulus, tur kontrol 36/0/2.
2. P2 selesai: kerangka draw.io (header dua baris, toolbar, menu, status bar, dock DSL, panel bentuk/format, command palette, context menu) diverifikasi di `e2e/p2-shell.mjs`.
3. P3 selesai: pustaka shape, registry, pencarian, klik-tengah-viewport, dan pratinjau drag dibuktikan di `test-p3-*.mjs` dan `e2e/p3-shape-library.mjs`.
4. P4 selesai: rotasi/flip geometry, equal-spacing guides, nudge saat snap, salin/tempel gaya, Tab vs fokus panel, clipboard antar tab, grup, dan undo per gesture dibuktikan di `test-p4-*.mjs`, `e2e/p4-interactions.mjs` (15/0), dan `e2e/p4-undo-gestures.mjs` (14/0).
5. P5 selesai: routing lengkap di menu konteks, radius efektif, animasi putus-putus nyata, jembatan persilangan, titik koneksi tambahan, handle label selaras collision, dan satu undo per gestur dibuktikan di `test-p5-*.mjs` (28/0, 18/0, 19/0) dan `e2e/p5-edges.mjs` (12/0). Kolaborasi dua tab sudah **berfungsi** pada backend development (`backend-real.mjs`, 12/0), bukan pada tur demo.
6. P6 selesai: dagre TB/LR/tree dengan cakupan seleksi dan satu undo, kontainer/swimlane lipat, tabel editable, sembilan template dengan pratinjau, dan empat tema render-only dibuktikan di `test-p6-*.mjs` (22/0, 16/0, 42/0) serta `e2e/p6-*.mjs` (9/0, 15/0, 11/0). Baris yang masih **teruji sebagian** atau **belum ada** (minimap interaktif, PDF unduhan langsung, presentasi, cari, palette, cheat sheet) menjadi input P7 dan tidak dinaikkan tanpa bukti.
7. P7 selesai: unduhan PDF langsung via `jspdf@4.2.1` plus opsi skala/latar/margin dan salin gambar (`test/test-p7-export.mjs` 22/0, `e2e/p7-export.mjs` 11/0); impor Mermaid/.drawio dengan cakupan jujur (`test/test-p7-import.mjs` 16/0, `e2e/p7-import.mjs` 8/0); minimap interaktif, presentasi, `Ctrl+F`, `Ctrl+K`, sheet `?`, layar penuh, dan status bar (`test/test-p7-view.mjs` 17/0, `e2e/p7-view.mjs` 14/0). Kontrak P0–P6 tetap utuh, termasuk `test-k6-minimap.mjs` 7/0 dan `k6-hydration.mjs` 6/0. Baris yang masih **teruji sebagian** atau **belum teruji** (lapisan, retry, dan shortcut tertentu) menjadi input P8–P12 dan tidak dinaikkan tanpa bukti. Riwayat versi tidak lagi termasuk: P8/B2 membuktikan pemulihan `content` + `view` lewat UI (`test/test-p8-b2-version-history.mjs` 15/0, `e2e/b2-restore.mjs` 12/0).
8. P8/B3 selesai: `If-Match` opsional memakai kolom `version` yang sudah ada; konflik `409` memunculkan dialog muat ulang/timpa, edit lokal tidak hilang saat dialog, timpa memeriksa ulang revisi, dan edit remote tidak memicu autosave balik (`test/test-p8-b3-concurrency.mjs` 18/0, `e2e/b3-conflict.mjs` 16/0). Tidak ada skema atau migrasi baru.
