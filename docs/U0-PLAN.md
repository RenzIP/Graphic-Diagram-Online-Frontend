# U0 — Audit & Rencana Penataan Kerangka Editor Setara draw.io

**Status:** rencana audit, tidak mengubah kode aplikasi. Branch `editor-upgrade`, HEAD sebelum U0 = `39d3f96`.
**Sumber aturan:** `../../gradiol-editor-drawio-layout.md` (terutama §1 aturan mutlak, §4 Fase U, §5 pemetaan menu, §7 BLOCKED), `../../gradiol-editor-upgrade.md`, `../../gradiol-luxury-redesign-prompt.md`, `F0-PLAN.md`.

**Catatan verifikasi jujur:** tidak ada browser/screenshot tool di harness ini. Semua temuan di bawah berasal dari pembacaan kode statik. Saya **tidak mengklaim** pemeriksaan visual 375/768/1024/1440px, dark/light, atau kontras AA. Klaim visual baru akan dibuat hanya setelah ada alat yang benar-benar bisa melihat tampilan.

---

## 1. Keadaan yang sudah ada (rekonsiliasi)

Fase F yang sudah ter-commit dan **tidak akan di-revert atau duplikasi**:

| Fase | Commit | Bukti di kode |
|---|---|---|
| F0 | `27cfb07` | `F0-PLAN.md`, keputusan waypoint visual-only, batas zoom 5 |
| F3 | `c6405e3` | `EDGE_TYPES`/`EDGE_MARKER_TYPES`, routing, marker, waypoint di `EdgeSection.js` |
| F4a | `13e8a28` | inspector (`NodeStyleSection`, `NodeTextSection`, `CanvasSection`, `ObjectSection`), preferensi kanvas lokal |
| F4b | `8fcaa36` | satu langkah z-order, rotasi, flip, sembunyi, grup di `NodeArrangeSection.js` / `ObjectSection.js`; `documentStore.stepNodeOrder` |
| F5 | `39d3f96` | `autoLayout.js`, `TemplateGalleryModal.js`, toolbar tata letak |

Urutan kerja U tetap dijalankan dari awal. F4b/F5 diperlakukan sebagai **kemampuan yang sudah tersedia**, sehingga saat U2/U4 membuka menu yang memetakan ke F4b/F5, menu itu langsung berfungsi (bukan tombol mati).

---

## 2. Pemetaan aksi yang sudah ada

### 2.1 `Toolbar.js`
- Judul dokumen: input inline → `onTitleChange` → `page.js` `handleTitleChange` (state + autosave).
- Status simpan: `isSaving` / `isDirty` / `lastSavedAt` dari `page.js`; **belum bisa diklik** untuk menyimpan.
- `Simpan`: `handleSave` dengan `window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))` → jalur `page.js`.
- Undo/redo: `historyStore.undo/redo` + `documentStore.syncDocument` (history + broadcast sudah benar).
- Rata 6 arah / distribusi 2 arah: `alignNodes`, `distributeNodes` → `documentStore.updateNodes`.
- Zoom: `canvasStore.setZoom` (out/100%/in). Dropdown preset, Fit, dan Fit seleksi **belum ada**.
- Tata letak otomatis: `autoLayout` + pilihan `AUTO_LAYOUT_TYPES` (F5).
- Template: `TemplateGalleryModal` (F5).
- ASCII import: `AsciiImportModal`. Impor JSON/DSL: `ImportModal`. Riwayat versi: `onToggleVersionHistory`.
- Ekspor: `exportPNG/JPG/WebP/SVG/JSON/DSL` lewat `lib/utils/export.js`. **PDF, ekspor seleksi, Mermaid/.drawio, cetak belum ada.**
- Kembali ke Dashboard: `<a href="/dashboard">`.
- Presence + connection status sudah tampil (`PresenceBar`, `ConnectionStatus`).

### 2.2 Halaman editor `app/(app)/editor/[id]/page.js`
- Inisialisasi dokumen lokal/API, localStorage `diagram-<id>`, autosave 3 detik sesuai preferensi `autoSave`.
- Shortcut: `Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+Y`, `Ctrl+S`, `Delete`/`Backspace`.
- `Ctrl+D` **saat ini membuka/menutup DSL**, bukan duplikat node.
- `isLeftSidebarOpen` / `isRightSidebarOpen` didefinisikan konstan `true` (belum ada toggle); `showDslEditor` sudah ada.
- DSL trigger dan `DslEditor` sudah terpasang sebagai dock bawah.

### 2.3 `Sidebar.js`
- Cari bentuk sudah ada (tanpa shortcut `/`).
- Accordion kategori multi-open, tidak tersimpan.
- Klik shape → `createNodeFromShape` + `documentStore.addNode`; drag → `application/gradiol-node`.
- Tombol "Teks" berfungsi. Tombol "Koneksi" **hanya `alert(...)`** = UI palsu, harus dihapus/diganti saat U3.
- Papan coret, "Dalam diagram ini", dialog library, tooltip pratinjau: **belum ada**.

### 2.4 `PropertyPanel.js` + `components/editor/inspector/*`
- Empat tab: `style`, `text`, `arrange`, `object` (`NODE_TABS`).
- Isi / Batas / Bayangan / Teks / Routing / Waypoint / Marker / Properti kustom / Grup sudah berfungsi lewat `applyNodePatch`, `applyEdgePatch`, `documentStore.updateNodes/updateEdges`.
- Salin/Tempel Gaya sudah ada (localStorage `gradiol-style-clipboard`).
- `Bawa ke depan` / `Kirim ke belakang` sudah ada di `NodeArrangeSection.js` dan **wajib tetap ada**.
- F4b: rotasi, flip H/V, sembunyi, grup/lepas grup, naik/turun satu level sudah ada.
- Perimeter belum ada. Bagian belum bisa dilipat. Preset gaya belum ada. "Setel sebagai Gaya Default" belum ada. Tab "Sunting" (properti/tautan/tooltip) belum ada sebagai dropdown.
- `CanvasSection`: grid, ukuran grid, snap (preferensi saja; snap diterapkan F1), latar kanvas, tema diagram. Autosave bisa diatur di halaman pengaturan, belum di menu editor.

### 2.5 `FloatingToolbar.js`
- Swatch warna, duplikat, hapus untuk seleksi node.
- **Temuan risiko:** swatch memanggil `documentStore.updateNode(id, { color })`, yaitu field lama `node.color` (kunci palet), bukan `style.fill` F4a. Akan diselaraskan di U2 lewat jalur `updateNodes` + `style.fill` agar tidak menulis data lama yang menyesatkan.
- Duplikat belum punya shortcut; Ctrl+D dipakai DSL (lihat 2.2).

### 2.6 `DslEditor.js`
- Sinkronisasi dua arah: `serializeToText` (debounce 400ms) + `mergeDSL` (apply manual/auto-apply 800ms) + `computeSyncStatus`.
- `replaceDocument` untuk apply → history + broadcast.
- Gutter nomor baris, resize pegangan (tinggi belum diingat), error global, Auto apply/Apply/Close.
- Penanda error per baris dan highlight token **belum ada** (parser tidak diubah).

### 2.7 Modal & jalur data
- `ImportModal`: JSON (`content`/`view` lewat `fromApiDocument`) dan DSL (`parseDSL` → `transformAST` → `replaceDocument`).
- `AsciiImportModal`: `parseAscii` → dokumen baru.
- `VersionHistory`: `documentsApi.listVersions`, restore lewat jalur yang ada; untuk dokumen lokal tidak dipakai.
- `lib/stores/document.js`: `toDocumentContent`, `toDocumentView`, `fromApiDocument`, `updateNode(s)`, `updateEdge(s)`, `removeNode/Edge`, `beginBatch/endBatch`, `replaceDocument`, `syncDocument`, `stepNodeOrder`, `clearNodeDataFields/clearEdgeFields`, `moveNodeOrder`.
- **Temuan risiko:** `moveNodeOrder` (tombol depan/belakang) belum `broadcast`. Saat aksi ini dipakai toolbar/menu (U2), tambahkan broadcast `replace_document` memakai pola `stepNodeOrder`, tanpa mengubah tombol inspector.

### 2.8 Ekspor
- `lib/utils/export.js` memiliki selector UI-only `[data-gradiol-ui="true"]` dan pegangan khusus untuk edge putus-putus. Selector ini tidak akan diubah.
- Setiap elemen UI baru di kanvas (panah hover, handle rotasi, status bar bila di dalam SVG) wajib memakai `data-gradiol-ui="true"`.

---

## 3. Pemetaan menu §5 → handler / fase

Keterangan: "Ada" = handler sudah berfungsi dan tinggal dipanggil registry; "Baru" = dibangun pada fase yang ditulis.

| Menu | Item | Handler sekarang | Fase |
|---|---|---|---|
| Berkas | Simpan | `Toolbar.handleSave` → `Ctrl+S` → `performSave` | U1 (registry + menu) |
| Berkas | Riwayat versi | `onToggleVersionHistory` → `VersionHistory` | U1 |
| Berkas | Impor JSON/DSL | `ImportModal` | U1 |
| Berkas | Impor ASCII | `AsciiImportModal` | U1 |
| Berkas | Ekspor PNG/JPG/WebP/SVG/JSON/DSL | `Toolbar.handleExport` → `export.js` | U1 |
| Berkas | Kembali ke Dashboard | `<a href="/dashboard">` | U1 |
| Berkas | Template | `TemplateGalleryModal` (F5) | U1 (F5 sudah ada) |
| Berkas | Ekspor PDF / ekspor seleksi / Impor Mermaid/.drawio / Cetak | Belum ada | F6 — tidak ditampilkan |
| Sunting | Urungkan / Ulangi | `handleUndo` / `handleRedo` | U1 |
| Sunting | Hapus | shortcut Delete + `FloatingToolbar.deleteNodes` | U1 |
| Sunting | Duplikat | `FloatingToolbar.duplicateNodes`; shortcut bentrok (Ctrl+D = DSL) | U1 (lihat §5) |
| Sunting | Potong / Salin / Tempel / Pilih semua | Belum ada (Salin/Tempel **Gaya** sudah ada) | F1 / F4a — tidak ditampilkan sebelum ada |
| Sunting | Cari dokumen | Cari shape ada; cari node/edge belum | F6 — tidak ditampilkan |
| Lihat | Panel Bentuk | `isLeftSidebarOpen` (konstan) | U1/U2 (toggle + lokal) |
| Lihat | Panel Format | `isRightSidebarOpen` (konstan) | U1/U2 (toggle + lokal) |
| Lihat | Panel DSL | `showDslEditor` | U1/U6 |
| Lihat | Grid | `preferencesStore.gridVisible` + `Grid` | U2 |
| Lihat | Minimap | `Minimap` selalu tampil | U2 (toggle lokal) |
| Lihat | Zoom masuk/keluar/100%/fit | `canvasStore.setZoom`; Fit baru | U2 |
| Lihat | Layar penuh | Belum ada | U2 (Fullscreen API) |
| Lihat | Tema terang/gelap | `ThemeProvider` + `preferencesStore.theme` | U2 |
| Lihat | Snap | preferensi tersimpan, belum diterapkan | F1 — tidak ditampilkan sebagai aksi aktif |
| Lihat | Smart guides / Mode presentasi | Belum ada | F6 — tidak ditampilkan |
| Susun | Ke depan / Ke belakang | `NodeArrangeSection` → `moveNodeOrder` | U1 (registry) + U2 (broadcast) |
| Susun | Rata 6 arah / Distribusi | `alignNodes` / `distributeNodes` | U1 (registry) |
| Susun | Kunci posisi | `node.locked` + drag guard | U1 (registry) |
| Susun | Maju/mundur satu langkah | `stepNodeOrder` (F4b) | U1 (registry) |
| Susun | Putar / Balik / Kelompokkan / Sembunyikan | inspector F4b | U1/U4 (registry + menu) |
| Susun | Tata letak otomatis | `autoLayout` (F5) | U1 (registry) |
| Ekstra | Edit DSL | `showDslEditor` | U6 |
| Ekstra | Pengaturan editor (autosave, grid) | `preferencesStore.autoSave`, `gridVisible` | U6 |
| Ekstra | Pintasan keyboard / Palet perintah | Belum ada | U7 |
| Bantuan | Pintasan keyboard / Tentang | Belum ada | U7 |

**BLOCKED (tidak dibuat tombolnya):** tab halaman/multi-halaman (butuh perubahan model dan kemungkinan backend), Bagikan (alur undangan belum ada), ekspor PDF/Mermaid/.drawio/cetak (F6), cari dokumen & smart guides/presentasi (F6), potong/salin/tempel umum (F1).

---

## 4. Komponen yang akan dibuat / diubah

**Baru**
- `lib/editor/commands.js` — registry aksi `{id, label, shortcut, group, enabled(ctx), run(ctx)}`; murni, tanpa React.
- `lib/editor/uiPreferences.js` — baca/tulis preferensi UI lokal (panel, library, Papan coret, tinggi DSL) dengan `try/catch`.
- `lib/editor/shapeLibrary.js` — turunan "Dalam diagram ini", filter library, serialisasi Papan coret (murni).
- `lib/editor/stylePresets.js` — 48 preset (6 halaman × 8) dari token yang sudah ada; pembentuk patch style satu batch (murni).
- `components/editor/MenuBar.js`, `components/editor/CommandPalette.js`, `components/editor/StatusBar.js`, `components/editor/StylePresets.js`, `components/editor/ShapeScratchpad.js`.
- Test baru (file baru saja): `test/test-u-commands.mjs`, `test/test-u-preferences.mjs`, `test/test-u-shape-library.mjs`, `test/test-u-style-presets.mjs`.
- `PROGRESS.md` (dokumen ini dan catatan lanjutan tiap sub-fase).

**Diubah**
- `components/editor/Toolbar.js` (header dua baris + menu + toolbar), halaman editor (state panel, `onSave`, status bar), `Sidebar.js` (U3), `PropertyPanel.js` + inspector (U4), `DslEditor.js` (U6), `FloatingToolbar.js` (U2), `Canvas.js`/node & edge renderer (U5), `app/globals.css` (kelas UI baru), `lib/stores/document.js` hanya bila broadcast depan/belakang diperlukan (U2).

**Tidak disentuh:** backend, API client, rute, auth/sesi/RBAC, env, skema, kontrak server, format data (`content`/`view`), parser/serializer/transformer/merger DSL, test lama, selector ekspor.

---

## 5. Keputusan & risiko yang perlu dijaga

1. **Konflik Ctrl+D.** Spesifikasi menetapkan `Ctrl+D` untuk Duplikat, tetapi kode sekarang memakainya untuk toggle DSL. Keputusan: `Ctrl+D` → Duplikat; toggle DSL dipindah ke `Ctrl+Shift+D`. DSL tetap tersedia lewat tombol dock, menu Ekstra/Lihat, dan shortcut baru. Akan dicatat di `PROGRESS.md` pada U1/U6.
2. **Format data.** Tidak ada field top-level baru, tidak ada default yang ditulis. Preferensi UI hanya `localStorage` dengan `try/catch`. Field visual baru (bila perlu) masuk `node.data`, field edge baru lewat `toDocumentView`/`fromApiDocument`.
3. **Satu jalur aksi.** Setiap aksi baru/terekspos lewat registry memakai store, history, dan broadcast yang sama. Khusus `moveNodeOrder` akan ditambah broadcast tanpa mengubah tombol inspector.
4. **Export.** `[data-gradiol-ui="true"]` dipakai untuk semua affordance kanvas baru; selector lama tidak diubah.
5. **UI palsu.** Tombol "Koneksi" ber-`alert` dihapus/diganti di U3. Menu hanya berisi aksi yang benar-benar berfungsi pada fase bersangkutan.
6. **DSL.** Tidak ada perubahan parser/serializer/merger. Regresi dua arah + auto-apply + status sync + properti visual tidak tertimpa diuji tiap sub-fase.
7. **Regresi data lama.** `node.color` lama tetap dibaca sebagai fallback render; FloatingToolbar tidak boleh menulisnya lagi. Alias `bezier` dan `step` tetap dipertahankan.
8. **Tanpa dependency baru.** Tidak ada `dagre`, `elkjs`, `jspdf`, atau paket lain. Bila nanti diperlukan, berhenti dan minta persetujuan tertulis.
9. **Verifikasi visual.** Tidak tersedia screenshot/browser. Laporan tiap fase akan menyatakan hal ini terus terang, tanpa klaim 1440/768px atau AA.
10. **Character set.** Tidak menambah karakter CJK ke kode/komentar. (Ada escape glyph `\\uC6C3` lama pada ikon UML di `constants.js`; tidak ditambah atau dipakai ulang, dibersihkan hanya bila aman di U3.)

---

## 6. Urutan kerja

1. **U0** — audit + dokumen ini (tanpa kode aplikasi), verifikasi, commit.
2. **U1** — command registry + header dua baris + menu bar + status simpan bisa diklik + ekspos aksi yang ada. Verifikasi, commit, progres.
3. **U2** — toolbar satu baris lengkap, zoom dropdown/fit, warna isi/garis/bayangan, gaya sambungan, waypoint, sisip, fullscreen, toggle panel, direktori aksi kontekstual. Verifikasi, commit, progres.
4. **U3** — panel Bentuk: cari `/`, Papan coret, "Dalam diagram ini", accordion tersimpan, dialog library, tooltip; hapus UI palsu. Verifikasi, commit, progres.
5. **U4** — panel Format: preset gaya satu batch, bagian lipat, perimeter bila aman, Sunting/Salin/Tempel/Gaya Default, tabel properti, inspector kontekstual, tombol depan/belakang tetap ada. Verifikasi, commit, progres.
6. **CHECKPOINT A** — berhenti, lapor ringkas (file diubah, `git diff --stat`, verifikasi, yang belum teruji visual), tunggu "lanjut".
7. U5 → U6 → U7 → **CHECKPOINT B** → F2a → F2b → **CHECKPOINT C** → F4b → F1 → U5 → U6 → U7 → [C] → F5 → F6 → F7 sesuai urutan yang diberikan (F4b/F5 sudah ada, jadi hanya rekonsiliasi bila diminta).

Setiap sub-fase: baca ulang aturan mutlak → implementasi → `npm run lint` → `npm run build` → semua test lama + baru → cek regresi data/DSL → commit → `PROGRESS.md` → lanjut (kecuali checkpoint).
