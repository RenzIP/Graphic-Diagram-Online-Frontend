# WEB-CONTROLS — Inventaris kontrol landing, dashboard, dan pengaturan GradiOl

Dibuat pada **W0** dari branch `web-polish` (asal `editor-upgrade`, setelah P12). W0 **tidak mengubah kode aplikasi**: dokumen ini hanya hasil pembacaan kode, test yang sudah ada, dan endpoint backend development yang sudah terdaftar. Rujukan aturan: `../../gradiol-web-polish.md`, `../../gradiol-final-completion.md` Bagian 1, `../../gradiol-luxury-redesign-prompt.md`. Inventaris kontrol editor yang sudah berfungsi ada di `CONTROLS.md` dan tidak diulang di sini kecuali dipakai sebagai dasar klaim landing.

Status:
- **berfungsi** — efeknya dibuktikan oleh kode konsumen dan/atau test browser nyata yang sudah ada.
- **lokal saja** — efek nyata, tetapi hanya tersimpan di browser ini; tidak ada endpoint profil/pengaturan.
- **hanya baca** — menampilkan data nyata dan sengaja tidak bisa diubah.
- **mati** — tidak ada konsumen/efek, atau mengarah ke tempat yang salah; harus diperbaiki atau dibuang di W1–W5.
- **perlu bukti** — ada handler, tetapi belum ada test khusus Fase W yang membuktikan efek → refresh → bawaan.

Status pada tabel W0 di bawah adalah catatan awal, bukan status akhir. Status akhir untuk setiap kontrol yang ditampilkan ada di bagian 10 dan seluruhnya **berfungsi** dengan bukti. Kontrol yang sengaja tidak ditambahkan karena endpoint/alurnya tidak ada dicantumkan sebagai keputusan di laporan akhir, bukan sebagai kontrol mati yang tersembunyi. `data-testid` yang disebut di bawah adalah target aditif; penambahannya tidak mengganti `id`, `name`, `data-*`, atau `aria-*` lama.

---

## 1. Landing (`app/page.js`)

| Kontrol / elemen | Lokasi | Perilaku seharusnya | Konsumen / bukti di kode | Status saat W0 |
|---|---|---|---|---|
| Wordmark `GradiOl` → `/` | `app/page.js:38-45` | Kembali ke halaman awal | `components/ui/BrandLogo.js`; `Button.js:34-39` memakai `Link` | **berfungsi** |
| `Masuk` → `/login` | `app/page.js:48` | Buka halaman masuk | Rute `app/(auth)/login/page.js` ada; `middleware.js:3` mengizinkan tamu. Halaman masuk masih memuat `Please enter email and password` (`:39`) dan `Login successful! Redirecting...` (`:49`) | **berfungsi**; teks auth ditangani W5 |
| `Buat akun` → `/register` | `app/page.js:49` | Buka halaman daftar | Rute `app/(auth)/register/page.js` ada; masih ada `Very Weak/Weak/Fair/Good/Strong` (`:36`), `Please fill in all fields` (`:46`), `Passwords do not match` (`:50`) | **berfungsi**; teks auth ditangani W5 |
| Navigasi bagian `Fitur`, `Cara kerja`, `Template`, `FAQ` | belum ada | Gulir ke bagian dengan jangkar yang benar | Belum ada elemen, target `landing-nav-{fitur,cara-kerja,template,faq}` | **mati** (tidak ada) — W2 menambah |
| Menu drawer mobile | belum ada | Membuka/tutup navigasi pada 375px | Target `landing-menu-toggle` | **mati** (tidak ada) — W2 menambah |
| Eyebrow + judul + subjudul hero | `app/page.js:58-67` | Teks Indonesia, satu `<h1>`, satu frasa aksen | `lang="id"` di `app/layout.js:41`; gaya `font-instrument` di `layout.js:13-19` | **berfungsi** sebagai teks; sebagian copy sudah Indonesia |
| `Mulai sekarang` → `/register` | `app/page.js:69` | Buka pendaftaran | `Button.js:34-39` | **berfungsi**; W2 mengganti label jadi `Mulai gratis` |
| `Lihat demo` → `/dashboard` | `app/page.js:70` | Membuka demo editor nyata | Menu `Dashboard` memang ada dan `middleware.js:3` mengizinkan tamu, tetapi spesifikasi W2 meminta `/editor/demo`; jalur editor lokal didukung `editor/[id]/page.js:257-259` | **salah arah** — W2 memperbaiki |
| Baris fakta `Hybrid workflow`, `Cloud-ready`, `Export suite` | `app/page.js:23-27,72-79` | Faksi yang bisa diverifikasi, bukan klaim pemasaran | Isi masih Inggris; ekspor nyata sesuai `CONTROLS.md` P7 | **perlu perbaikan teks** — W1/W2 |
| Panel pratinjau: `Checkout Flow`, `Live`, `Shapes`, `Flowchart/ERD/Network/UML`, label node Inggris | `app/page.js:82-152` | Mockup realistis ber-token, label Indonesia, satu node terpilih, kursor kolaborator, dock DSL | Baris bentuk `:94-99` bukan tombol, tetapi memakai `hover:bg-[var(--surface-hover)]` sehingga tampak bisa diklik tanpa efek; SVG `:103-149` tanpa `role`/`aria-label`; gradien dan garis putus-putus melanggar aturan gaya | **mati secara visual** — W2 menyusun ulang tanpa affordance palsu |
| Cuplikan DSL `node …`, `edge … : label`, `style …` | `app/page.js:164-167` | Sintaks harus sama dengan `lib/dsl/parser.js` dan `serializer.js`, dan jumlah node/edge sama dengan pratinjau | Parser hanya mengenal `@flowchart`, deklarasi `process`/`decision`/… dan `"A" -> "B"`; cuplikan sekarang **tidak bisa diparse** | **mati/sesat** — W1/W2 mengganti dari serializer asli + test unit |
| Bagian fitur `Visual speed, text precision` dan `Collaboration built into the canvas` | `app/page.js:156-190` | Enam kartu klaim nyata, bahasa Indonesia | Dua kartu berbahasa Inggris; daftar di `page.js:176` sudah Indonesia | **perlu perbaikan teks** — W1/W2 |
| Tombol `Buat workspace` penutup → `/register` | `app/page.js:197` | Buka pendaftaran atau jalur pembuatan workspace yang tersedia | `Button.js:34-39`; klik berfungsi, tetapi hanya membuka pendaftaran dan tidak memulai pembuatan workspace — label menyesatkan | **berfungsi** sebagai tautan; W2 menyelaraskan label/tujuan |
| Tautan footer `Masuk`, `Daftar`, `Dashboard` | `app/page.js:207-211` | Navigasi nyata | Rute ada | **berfungsi** |
| © 2026 statis | `app/page.js:212` | Tahun mengikuti waktu | Literal statis | **perlu perbaikan kecil** — W1/W2 memakai tahun dinamis |
| Elemen dekoratif `hero-orb` / `hero-grid` | `app/page.js:32-34,55` | Tidak boleh ada blob/glow/pola grid di luar kanvas | CSS sudah menyembunyikannya di `globals.css:378-382`, tetapi elemen tetap dirender | **tersembunyi** — W2 menghapus dari markup |

Tidak ada `data-testid` pada landing saat W0. Target W2: `landing-hero`, `landing-nav-*`, `landing-menu-toggle`, `landing-demo-tab-*`, `landing-dsl`, `landing-feature-*`, `landing-template-*`, `landing-step-*`, `landing-faq-*`, `landing-cta`.

**Status setelah W2 (tabel W0 di atas tetap sebagai catatan awal):** jangkar navigasi, menu seluler, hero dua kolom, mockup token tanpa affordance palsu, tab DSL/kanvas, enam kartu fitur, delapan template, tiga langkah, FAQ, CTA dan footer kini **berfungsi** dan diuji di `e2e/w2-landing.mjs` (29 pemeriksaan). Cuplikan DSL berasal dari `serializeToText`, dibaca ulang dengan `parseDSL`, dan jumlah node/edge sama dengan pratinjau (`test/test-w2-landing.mjs`). Angka fitur dihitung dari `registeredShapeTypes()`, bukan ditulis tangan; delapan template memakai `DIAGRAM_TEMPLATES` plus `renderDiagramThumbnail`. Label tombol dan tahun kini bahasa Indonesia/dinamis; elemen dekoratif `hero-orb`/`hero-grid` dihapus. Metadata `lang="id"`, deskripsi, dan Open Graph diuji. `?template=` pada kartu template dikonsumsi dashboard di W3, bukan sekadar tautan.

---

## 2. Dashboard (`app/(app)/dashboard/page.js` dan `components/layout/AppSidebar.js`)

| Kontrol / elemen | Lokasi | Perilaku seharusnya | Konsumen / bukti di kode | Status saat W0 |
|---|---|---|---|---|
| Judul `Dashboard Utama` + deskripsi | `dashboard/page.js:212-213` | Satu judul serif `Dashboard`, satu baris deskripsi | Teks sudah Indonesia; judul perlu disederhanakan di W3 | **berfungsi** sebagai teks |
| Filter tipe `<select>` | `dashboard/page.js:216-221` | Menyaring daftar menurut `diagram_type` | `filteredDocs` di `page.js:84-96` benar-benar memfilter | **berfungsi**; W3 memindahkannya ke bar alat satu baris |
| Pencarian | `dashboard/page.js:222-227` | Mencari judul, tipe, nama workspace | `filteredDocs` di `page.js:87-94` | **berfungsi**; belum ada debounce/fokus `/` |
| `Buat diagram baru` (header) | `dashboard/page.js:228` | Membuka dialog pembuatan | `setShowNewDiagramModal(true)` di `:228`; modal `:337-389` | **berfungsi**, tetapi CTA duplikat (lihat below) |
| `Diagram baru` (aksi cepat) | `dashboard/page.js:255` | Satu CTA utama saja | Membuka modal yang sama | **duplikat** — W3 menyatukan |
| `Buat workspace` (aksi cepat) | `dashboard/page.js:256` | Membuka dialog workspace | Modal `:415-429`, `workspacesApi.create` | **berfungsi**; W3 membatasi ke sidebar/empty state |
| `Buat diagram` (empty state) | `dashboard/page.js:295-297` | Satu ajakan pada empty state | Membuka modal yang sama | **berfungsi**, tapi empty state masih berupa tabel kosong + strip `0` |
| Strip statistik (3 card) | `dashboard/page.js:233-237` | Hanya muncul bila ada data; angka dari data nyata | `metrics` `:98-106`; masih tampil saat kosong, dan teks `Total diagrams`, `shown in current view`, dll. masih Inggris | **perlu perbaikan** — W3 |
| Tabel daftar dokumen | `dashboard/page.js:261-333` | Kisi + daftar, urut, checkbox, aksi massal | Data dari `documentsApi.recent(50)` `:69`; hanya daftar, tanpa thumbnail/urut/favorit | **berfungsi sebagian** — W3 menambah |
| Baris `Detail` | `dashboard/page.js:321` | Buka editor dokumen | `window.location.href = /editor/${doc.id}` | **berfungsi** |
| Baris `Edit` | `dashboard/page.js:322` | Ganti judul lewat PUT | `openEditModal` `:201-204`; modal `:391-401`; `documentsApi.update` `:150`; label masih Inggris | **berfungsi**; W3 mengganti jadi `Ubah` |
| Baris `Hapus` | `dashboard/page.js:323` | Konfirmasi lalu DELETE | `documentToDelete` `:43`; modal `:403-413`; `documentsApi.delete` `:167` | **berfungsi** |
| Dialog `Diagram baru`: judul | `dashboard/page.js:362` | Menjadi `title` saat create | `Input` → `newDiagramTitle` → `documentsApi.create` `:127-131` | **berfungsi** |
| Dialog `Diagram baru`: workspace `<select>` | `dashboard/page.js:364-368` | Memilih `workspace_id` | `workspacesApi.list` `:69`; `selectedWorkspaceId` dipakai `:129` | **berfungsi** |
| Dialog `Diagram baru`: tipe + kosong | `dashboard/page.js:346-351,373-383` | `diagram_type` dari `DIAGRAM_TYPES` / `blank` | `createDiagram(typeId)` `:108-142`; mode tamu membuka `/editor/local-…?type=…`; nama dari `constants.js:36-42` masih `Flowchart`, `ER Diagram`, `Use Case`, `Sequence`, `Mind Map`, `Blank Diagram` | **berfungsi**; W3 menambah label Indonesia + testid stabil tanpa melemahkan e2e lama |
| Dialog workspace: nama, deskripsi, `Batal`, `Create` | `dashboard/page.js:415-429` | Membuat workspace lewat API | `createWorkspace()` `:179-199`; tombol masih `Creating...` / `Create` (Inggris); `e2e/p11-regression.mjs:213-215` mengklik tombol ini berdasarkan teks | **berfungsi**, perlu pelabelan Indonesia dan penggantian selector e2e ke testid dengan assertions sama |
| Sidebar: `Dashboard`, `Anggota Tim`, `Pengaturan`, `Admin` | `AppSidebar.js:102-107` | Navigasi nyata; Admin hanya untuk peran admin | `NavLink` `:20-30`; `pathname` aktif; `parsedUser.role === 'admin'`; memakai `<a>`, bukan `Link`, meski `Link` sudah diimpor `:4` | **berfungsi** |
| Sidebar: tombol `+` pada `Workspace` | `AppSidebar.js:114` | Membuka pembuatan workspace | `href="/dashboard"` dan `aria-label="Create Workspace"`; tidak membuka dialog, dan aria-label masih Inggris | **mati/salah arah** — W3/W5 memperbaiki |
| Sidebar: daftar workspace | `AppSidebar.js:117-141` | Menampilkan workspace nyata + jumlah project/diagram | `workspacesApi.list({per_page:50})` `:42-45`; belum ada jumlah project/diagram | **berfungsi sebagian** — W3/W5 |
| Sidebar: blok akun, menu `Pengaturan akun`, `Keluar`, `Masuk`, `Buat akun` | `AppSidebar.js:146-171` | Menu pengguna nyata; tamu diarahkan masuk/daftar | `currentUserStore` `:36`, `logout()` `:54-57`, `Link` rute nyata; subtitle bawaan jadi `Diagram visual daring` (`BrandLogo.js:24`, W1) | **berfungsi**; teks `Mode tamu / Mode demo` belum dijelaskan → W3/W5 |
| Modal: tombol tutup | `components/ui/Modal.js:99` | Menutup dialog dengan label yang jelas | `aria-label="Tutup"` (W1); selector lama di `e2e/p7-export.mjs` dan `p7-view.mjs` ikut diperbarui dengan assertion yang sama | **berfungsi** (W1) |
| Masalah urutan auth pada dashboard | `dashboard/page.js:58-65` vs `:109` | Data akun dan data API harus konsisten | `fetchDashboardData` hanya menunggu `auth_token`, sedangkan `createDiagram` menunggu `user` dari `AuthInit` yang asinkron; pengguna dengan token bisa masuk cabang tamu sebelum hidrasi selesai | **risiko nyata** — W3 menyatukan guard tanpa mengubah alur login |
| Toast hasil aksi | `lib/stores/auth.js`, `components/ui/Toast.js`, pemanggilan `window.__gradiol_toast` di dashboard | Memberi umpan balik hasil/error | `Toast.js` terpasang di `app/layout.js:49` | **berfungsi**; W3 menambah opsi coba lagi |
| Skeleton saat memuat | `dashboard/page.js:275-285` | Menggantikan tabel saat request berjalan | `loading` `:48,68,81` | **berfungsi** |
| Banner mode tamu | belum ada | Penjelasan bahwa data hanya di browser + ajakan `Masuk` | Target `dashboard-guest-banner`; saat ini hanya label sidebar | **mati** (tidak ada) — W3 menambah |
| Favorit / disematkan, palette `Ctrl+K`, urut, kisi, aksi massal, impor | belum ada | Sesuai Bagian 5 `gradiol-web-polish.md` | Target `dashboard-*` di W3 | **mati** (tidak ada) — W3 menambah |

Target testid W3: `dashboard-header-new`, `dashboard-import`, `dashboard-guest-banner`, `dashboard-search`, `dashboard-filter-type`, `dashboard-filter-workspace`, `dashboard-sort`, `dashboard-view-grid`, `dashboard-view-list`, `dashboard-pinned`, `dashboard-card-{id}`, `dashboard-menu-{id}`, `dashboard-bulk-delete`, `dashboard-bulk-move`, `dashboard-empty-*`.

**Status setelah W3 (tabel W0 di atas tetap sebagai catatan awal):** CTA ganda disatukan; banner tamu, empty state dengan enam template nyata, pencarian/`Ctrl+K`, filter tipe/workspace, urutan, kisi/daftar, metrik dari data, favorit, aksi kartu (buka/ganti nama/duplikat/pindah/sematkan/hapus), aksi massal, impor JSON/DSL/teks, dan thumbnail dari `GET /api/documents/:id` dengan antrean dua paralel plus cache kini **berfungsi** dan diuji di `e2e/w3-dashboard.mjs` (32 pemeriksaan). Preferensi `dashboardView` dan `dashboardFavorites` terbukti bertahan setelah refresh. `?template=<key>` dari landing membuka dialog dengan template yang sesuai. Guard auth menunggu hidrasi `authStore`, sehingga pengguna dengan token tidak lagi masuk cabang tamu. Selector `e2e/p11-regression.mjs` diganti ke testid stabil dengan assertion yang sama, bukan cakupan yang dihapus. Label Inggris pada dashboard dialog dan metrik diganti bahasa Indonesia; konfirmasi hapus memakai komponen bersama.

---

## 3. Pengaturan (`app/(app)/settings/page.js`)

| Kontrol / elemen | Lokasi | Perilaku seharusnya | Konsumen / bukti di kode | Status saat W0 |
|---|---|---|---|---|
| `Simpan perubahan` | `settings/page.js:76-78` | Menyimpan preferensi dan profil | `saveSettings()` `:36-63`; `preferencesStore.save(settings)` `:43`; `updateProfile(...)` `:49-53` | **berfungsi**, tetapi preferensi sudah tersimpan seketika saat diubah; tombol hanya diperlukan untuk profil → W4 menyederhanakan |
| `Nama lengkap` | `settings/page.js:91-97` | Mengubah `name` + `full_name` | Hidrasi `:29-32`; PUT `:49-53`; tampil di `AppSidebar.js:61`, `PresenceBar.js`, `Canvas.js`, `ws/client.js`, `team`, `admin` | **berfungsi**; label belum terhubung dengan `htmlFor`/`id` → W4 |
| `Username` | `settings/page.js:104-110` | Mengubah `username` | PUT `:52`; fallback sidebar `AppSidebar.js:62`; validasi backend panjang 3–50 di `dto/auth.go:50` | **berfungsi**; label belum terhubung → W4 |
| `Tema` (`Gelap`/`Terang`/`Sistem`) | `settings/page.js:122-126` | Mengubah tema seluruh aplikasi dan bertahan refresh | `components/layout/ThemeProvider.js:9-23`; skrip pra-hidrasi `app/layout.js:37`; `Toolbar.js:336,466` | **berfungsi** |
| `Notifikasi` | `settings/page.js:133` | Menyaring toast kolaborasi | `lib/ws/client.js:18-21` | **berfungsi** |
| `Simpan otomatis` | `settings/page.js:140` | Mengaktifkan/mematikan autosave editor | `editor/[id]/page.js:210-218`; `EditorInfoModals.js:25-30`; `Toolbar.js:418,467` | **berfungsi** |
| `Ukuran grid` (10–50) | `settings/page.js:142-149` | Mengubah jarak titik grid kanvas | `Grid.js:10,18,21`; `NodeItem.js:56,147-149,163`; `Canvas.js:261`; `editorActions.js:181-186`; `CanvasSection.js:45` | **berfungsi** |
| Email | belum ada | Hanya baca dari profil | `user.email` tersedia dari `/auth/me`; belum dirender | **mati** (tidak ada) — W4 menambah sebagai teks |
| Warna kursor/presence | belum ada | Hanya bila warna ditentukan klien | Tidak ada konsumen; server menentukan warna presence | **sengaja tidak ditambahkan** — W4 tidak boleh membuat kontrol palsu |
| Warna aksen, kepadatan, ukuran teks, kurangi animasi | belum ada | Harus mengubah token CSS/animasi dengan kontras AA | `app/globals.css` punya `--accent`, tetapi belum ada kunci pengaturan atau konsumen | **mati** (tidak ada) — W1 menambah skema berversi, W4 menambah hanya bila konsumen nyata ada |
| `gridVisible`, `snapToGrid`, `smartGuides`, `statusBarVisible`, `waypointMode`, `canvasBackground`, `diagramTheme` | tidak ada di halaman, ada di store | Dibaca editor | `preferences.js:11-19`; konsumen detail di §4 | **lokal saja** — W4 menampilkannya di Editor |
| Jeda autosave, panel saat masuk, tema/jenis diagram bawaan, konfirmasi hapus, ekspor/impor, pintasan, akun/keamanan, data, tentang | belum ada | Sesuai Bagian 6 `gradiol-web-polish.md` | Banyak tidak punya endpoint/konsumen; daftar di §5–§6 | **mati** (tidak ada) — W4 menambah hanya yang ada konsumennya |

Target testid W4: `settings-nav-{profil,tampilan,editor,kolaborasi,ekspor,akun,data,tentang}`, `settings-profile-name`, `settings-profile-email`, `settings-theme`, `settings-accent`, `settings-density`, `settings-font-size`, `settings-reduced-motion`, `settings-autosave`, `settings-autosave-delay`, `settings-grid-visible`, `settings-grid-size`, `settings-snap`, `settings-smart-guides`, `settings-minimap`, `settings-status-bar`, `settings-open-panels`, `settings-default-diagram-type`, `settings-default-diagram-theme`, `settings-confirm-delete`, `settings-export-*`, `settings-logout`, `settings-reset-{section}`, `settings-storage-note`.

**Status setelah W4 (tabel W0 di atas tetap sebagai catatan awal):** delapan bagian kini **berfungsi** dan diuji di `e2e/w4-settings.mjs` (75 pemeriksaan). Setiap perubahan preferensi tersimpan seketika dan menampilkan `Tersimpan`; tombol `Kembalikan ke bawaan` tiap bagian memakai konfirmasi nyata. Nama/username tersimpan ke server, email hanya baca, mode tamu tidak menulis profil/kata sandi/cadangan. Ganti kata sandi hanya untuk penyedia `local` dan memakai `PUT /api/change-password`. Tombol sesi, akun tertaut, dan hapus akun sengaja **tidak ditambahkan** karena tidak ada alur/endpoint; bukan kontrol mati. Audit `lib/web/settingsAudit.js` membuktikan 29 kunci semuanya punya konsumen di luar halaman pengaturan, dan `test/test-w4-settings.mjs` gagal bila ada kunci tanpa pemakai. `[W3]` race condition pada e2e dashboard diperbaiki dengan menunggu kanvas editor terpasang sebelum berpindah halaman.

---

## 4. Kunci preferensi dan konsumen nyata

### 4.1 `user_settings` — `lib/stores/preferences.js`

Kunci: `user_settings` (`:3`). Bawaan `:5-20`. `save()` menggabungkan nilai, menulis `localStorage`, dan memberitahu subscriber (`:38-45`). `reload()` dan event `storage` menyinkronkan tab (`:46-57`). **Tidak ada endpoint server untuk preferensi.**

| Kunci | Dibaca oleh | Status |
|---|---|---|
| `theme` | `app/layout.js:37`; `ThemeProvider.js:9-19,23`; `Toolbar.js:336,466` | **berfungsi** |
| `notifications` | `lib/ws/client.js:20` | **berfungsi** |
| `autoSave` | `editor/[id]/page.js:212`; `EditorInfoModals.js:27`; `Toolbar.js:418,467` | **berfungsi** |
| `gridSize` | `Grid.js:10,18,21`; `NodeItem.js:56,147-149`; `Canvas.js:261`; `editorActions.js:182`; `CanvasSection.js:45` | **berfungsi** |
| `gridVisible` | `Grid.js:10,19-20`; `EditorInfoModals.js:33`; `Toolbar.js:413,461`; `CanvasSection.js:43` | **berfungsi** |
| `snapToGrid` | `NodeItem.js:55,163`; `Canvas.js:261`; `editorActions.js:181`; `EditorInfoModals.js:39`; `Toolbar.js:414,462`; `CanvasSection.js:48` | **berfungsi** |
| `canvasBackground` | `Canvas.js:29,319`; `CanvasSection.js:17,54-55` | **berfungsi** |
| `diagramTheme` | `Canvas.js:29,316`; `PropertyPanel.js:286-287`; `TemplateGalleryModal.js:56-57,95`; `CanvasSection.js:56` | **berfungsi** |
| `smartGuides` | `Canvas.js:342`; `Toolbar.js:422`; `commands.js:143` | **berfungsi** |
| `statusBarVisible` | `editor/[id]/page.js:70,90-92,564`; `Toolbar.js:423` | **berfungsi** |
| `waypointMode` | `BaseEdge.js:20,65,140`; `Toolbar.js:432,463,632` | **berfungsi** |

### 4.2 `gradiol-editor-ui` — `lib/editor/uiPreferences.js`

Kunci: `gradiol-editor-ui` (`:6`); bawaan `:11-32`; pembaca `:60-71`; penulis `:73-83`. Semua bersifat browser-lokal dan tidak masuk dokumen.

| Kunci | Konsumen | Status |
|---|---|---|
| `shapePanel`, `formatPanel`, `dslPanel`, `minimap`, `layersPanelOpen` | `editor/[id]/page.js:527-535,550-566` | **berfungsi** |
| `dslHeight` | `DslEditor.js:22,74,145,160` | **berfungsi** |
| `toolbarCollapsed` | `editor/[id]/page.js:532`; `Toolbar.js:121,557` | **berfungsi** |
| `expandedCategories`, `activeLibraries`, `scratchpad`, `recentShapes`, `favoriteShapes` | `Sidebar.js:207-219,235,300,306` | **berfungsi** |
| `inspectorSections`, `defaultNodeStyle` | `PropertyPanel.js:52-57`; `editorActions.js:343`; `Canvas.js:269`; `Sidebar.js:300,306` | **berfungsi** |
| `layoutType` | `Toolbar.js:155,174,689` | **berfungsi** |
| `gridVisible` | Dulu ikut di `readUIPreferences()` tanpa pembaca; W1 membuangnya lewat `LEGACY_UI_KEYS` dan test `test-w1-foundations.mjs`; grid memakai `user_settings.gridVisible` | **dibuang W1** (bukan kontrol) |

### 4.3 Penyimpanan lokal lain

| Kunci | Konsumen | Status |
|---|---|---|
| `auth_token` | `lib/stores/auth.js:28,70,77`; `api/client.js:18,27-34,42-43`; `auth/callback/page.js:35`; `dashboard/page.js:59`; `team/page.js:54`; `ws/client.js:47` | **berfungsi** |
| `diagram-<id>`, `diagram-<id>-title`, `diagram-<id>-type` | `editor/[id]/page.js:234-239,287,442,452`; `duplicateDocument.js:11-13` | **berfungsi** untuk dokumen lokal/tamu |
| `diagram-<id>-conflict-backup` | `utils/concurrency.js:37-52`; ditulis `editor/[id]/page.js:476` | **berfungsi** sebagai cadangan konflik |
| `gradiol-recent-colors` | `inspector/sharedControls.js:9`; `PropertyPanel.js:72,101` | **berfungsi** |
| `gradiol-style-clipboard` | `sharedControls.js:10`; `PropertyPanel.js:196,201`; `editorActions.js:22,124,136` | **berfungsi** |

Kunci aksen, kepadatan, ukuran teks, kurangi animasi, favorit dashboard, tampilan dashboard, format ekspor bawaan, skala ekspor, latar ekspor, margin, pola nama berkas, jeda autosave, panel terbuka, dan kontrol kolaborasi didefinisikan di `lib/web/settingsSchema.js` (W1), lengkap dengan `schemaVersion: 1`, normalisasi nilai, dan migrasi nilai lama. Kunci tak dikenal tetap dipertahankan. `preferences.js` memakai skema itu; `test-w1-foundations.mjs` membuktikan migrasi, fallback, dan kontras AA tiga pilihan aksen di dark/light. **W4: konsumen nyata sudah terpasang untuk ke-29 kunci**; `lib/web/settingsAudit.js` memetakan kunci → berkas sumber dan `test-w4-settings.mjs` gagal bila ada kunci tanpa pemakai. Opsi `reducedMotion` pengguna kini mengatur `data-reduced-motion` pada akar dokumen di samping `@media (prefers-reduced-motion: reduce)` yang sudah ada. Font memakai `next/font` di `app/layout.js` (`Inter`, `Instrument_Serif`, `Geist_Mono`). Metadata memakai `lang="id"`, deskripsi Indonesia, dan Open Graph sejak W2.

Dari komponen bersama yang diminta W1 (`gradiol-web-polish.md:76`), hanya `Toast` yang sudah ada (`components/ui/Toast.js:5`, dipasang di `layout.js:49`). `SectionHeader`, `FeatureCard`, `TemplateCard`, `EmptyState`, `ConfirmDialog`, `SettingRow`, `SegmentedControl`, `Toggle`, `Select`, `Kbd`, dan `Skeleton` belum ada sebagai komponen; kelas `.skeleton` di `globals.css:452-464` baru sebatas gaya. W1 membuatnya sebagai pembungkus presentasi, bukan pengganti logika.

---

## 5. Endpoint yang sudah ada

Frontend memakai base `/api` (`lib/api/client.js:1-7`); wrappers di bawah memakai path tanpa `/api`. Backend development berjalan di `8081`; `8080` adalah produksi dan **tidak dipakai** untuk uji Fase W. Tidak ada kredensial atau nilai rahasia yang dicatat di dokumen ini.

| Method + path | Wrapper frontend | Rute backend → handler | Catatan |
|---|---|---|---|
| `POST /api/register`, `POST /api/login` | `lib/api/auth.js:16,18` | `router.go:43-46` → `handler/auth.go:40-88` | Mengembalikan `{token,user}` |
| `GET /api/auth/me` | `auth.js:8` | `router.go:55` → `auth.go:120-129` | Profil lengkap, termasuk `email` |
| **`PUT /api/auth/profile`** | `auth.js:10` | `router.go:56` → `auth.go:131-145` → `service/auth_service.go:37-76` | Hanya `name`, `full_name`, `username`; **tidak ada** preferensi/tema |
| **`PUT` + `POST /api/change-password`** | `authApi.changePassword()` (W4, `PUT` dengan `skipAuthRedirect`) | `router.go:57-58` → `auth.go:103-118` | Dipakai UI ganti kata sandi hanya untuk akun berbasis kata sandi; 401 tidak menghapus sesi |
| `GET /api/auth/google`, `/callback`, `GET /api/auth/github`, `/callback` | `auth.js:12,14` | `router.go:48-51` → `auth.go:147-274` | Callback `8081` belum terdaftar di penyedia; lihat catatan Status OAuth |
| `GET /api/health` | tidak dipakai UI | `router.go:42` → `handler/health.go:17-22` | `{status,timestamp}` |
| `GET /api/workspaces?page&per_page` | `lib/api/workspaces.js:4-9` | `router.go:70` | `{data:[{id,name,slug,owner_id,description,role,member_count,created_at,updated_at}],meta}` |
| `POST /api/workspaces` | `workspaces.js:11` | `router.go:71` | 201 `WorkspaceResp` |
| `PUT /api/workspaces/:id`, `DELETE /api/workspaces/:id` | `workspaces.js:13,15` | `router.go:72-73` | Ubah/hapus workspace |
| `GET/POST /api/workspaces/:id/members` | `workspaces.js:17,19` | `router.go:75-76` → `handler/workspace.go:156-207` | Anggota nyata |
| `PUT/DELETE /api/workspaces/:id/members/:userId` | `workspaces.js:21,23` | `router.go:77-78` → `handler/workspace.go:225-282` | Peran `owner/editor/viewer` |
| `GET /api/workspaces/:id/projects` | `lib/api/projects.js:4-9` | `router.go:80` → `handler/project.go:38-54` | `{data:[{id,workspace_id,name,description,document_count,created_by,created_at,updated_at}],meta}` |
| `POST /api/projects`, `PUT /api/projects/:id`, `DELETE /api/projects/:id` | `projects.js:11,13,15` | `router.go:81-83` | CRUD project |
| **`GET /api/projects/:id/documents?page&per_page&diagram_type&sort_by&sort_order`** | `lib/api/documents.js:4-14` | `router.go:86` → `handler/document.go:47-66`; filter `repository/document_repo.go:22-55` | Daftar dokumen, **metadata saja** |
| `GET /api/documents/recent?limit` | `documents.js:24-26` | `router.go:85` → `handler/document.go:212-226` | Dipakai dashboard saat ini |
| `GET /api/documents/:id` | `documents.js:16` | `router.go:87` → `handler/document.go:82-97` | Memuat `content` + `view`; ETag = versi |
| `POST /api/documents` | `documents.js:18` | `router.go:88` → `handler/document.go:113-127` | Juga dipakai duplikat; tipe `flowchart/erd/usecase/sequence/mindmap/blank` |
| `PUT /api/documents/:id` | `documents.js:20` | `router.go:89` → `handler/document.go:147-168` | `title`, `project_id`, `diagram_type`, `content`, `view`; `If-Match` |
| `DELETE /api/documents/:id` | `documents.js:22` | `router.go:90` → `handler/document.go:185-198` | 204 |
| `GET /api/documents/:id/versions` | `documents.js:28` | `router.go:91` → `handler/document.go:243-257` | Riwayat versi nyata |
| `POST /api/documents/:id/versions/:version/restore` | `documents.js:30` | `router.go:92` → `handler/document.go:275-295` | Pulihkan versi |
| Admin: `GET /api/admin/overview`, `GET/PUT/DELETE /api/admin/users…`, `GET/DELETE /api/admin/workspaces…`, `GET/DELETE /api/admin/documents…` | `lib/api/admin.js:3-12` | `router.go:60-68` | Hanya peran admin |
| `GET /ws/:documentId` | `lib/ws/client.js` | `router.go:94-98` | Kolaborasi langsung |

**Tidak ada** endpoint untuk: menyimpan preferensi/tema (tetap lokal), sesi (JWT stateless, kedaluwarsa 7 hari), akun tertaut/link-unlink, hapus akun self-service, duplikat khusus (memakai GET+POST), thumbnail/gambar dokumen, ekspor dokumen sisi server. W4 menambahkan wrapper dan UI untuk ganti kata sandi yang sudah ada di backend. Satu-satunya penghapusan akun adalah `DELETE /api/admin/users/:id` (admin menghapus pengguna lain), bukan tombol `Hapus akun` pengguna.

### 5.1 Field daftar dokumen dan thumbnail

`GET /api/projects/:id/documents` mengembalikan `DocumentListItem` (`backend/dto/document.go:45-62`): `id`, `project_id`, `workspace_id`, `title`, `diagram_type`, `version`, `created_by`, `created_at`, `updated_at`. `GET /api/documents/recent` (`dto/document.go:64-79`) menambah `workspace_name`, `project_name`. **Tidak ada `content`, `view`, thumbnail, atau URL gambar** pada daftar. Oleh karena itu thumbnail dashboard tidak boleh dipalsukan: W3 harus mengambil `content` lewat `GET /api/documents/:id` secara malas, membatasi permintaan paralel, memakai cache memori, dan memakai `renderDiagramThumbnail(content)` dari W1 dengan fallback ikon bila gagal. Tidak ada perubahan skema/endpoint yang diperlukan.

---

## 6. Template yang tersedia

Sumber: `lib/utils/templates.js` → `DIAGRAM_TEMPLATES` (`:1-459`). `lib/utils/templateGallery.js:5-30` memetakan label tampilan, menghitung `nodeCount`/`edgeCount`, dan `createTemplateState(id)` mengembalikan salinan dalam atau `null` untuk id asing. `components/editor/TemplateGalleryModal.js:12-80` menggambar pratinjau SVG geometris dan menerapkan template lewat `documentStore.replaceDocument(next)`.

| Id | Label tampilan | Node / edge | Dipakai W2/W3 |
|---|---|---|---|
| `flowchart` | Flowchart | 7 / 6 | ya |
| `erd` | Diagram ER | 8 / 7 | ya |
| `usecase` | Use case | 7 / 5 | ya (tambahan lama) |
| `sequence` | Sequence | 8 / 0 | ya |
| `mindmap` | Mind map | 7 / 6 | ya |
| `orgchart` | Org chart | 7 / 6 | ya |
| `network` | Jaringan | 7 / 6 | ya |
| `bpmn` | BPMN | 6 / 5 | ya |
| `wireframe` | Wireframe | 6 / 4 | ya |

Tema diagram nyata: `quiet`, `blueprint`, `mono`, `pastel` (`inspector/sharedControls.js:19-24`), ditulis ke `user_settings.diagramTheme` oleh `TemplateGalleryModal.js:84-95`.

---

## 7. Dasar klaim fitur untuk landing

Semua klaim harus bisa dirunut ke `CONTROLS.md` (status **berfungsi** setelah P12) dan/atau kode:

- Pustaka bentuk: **215 tipe unik** menurut `test/test-p3-shape-registry.mjs:55`; angka harus dihitung dari registry saat build, bukan ditulis tangan. Kategori nyata: Flowchart, UML, ERD, BPMN, Jaringan/Cloud, Wireframe, Organisasi, Mind Map, Dasar, Konektor, Alat.
- Konektor: lima gaya + waypoint + label, dibuktikan `CONTROLS.md` §5/P5.
- Kolaborasi: kehadiran, kursor, sinkron dua tab dibuktikan `backend-real` 12/0 dan `b5-collaboration` 23/0. Demo sengaja tidak memalsukan presence.
- Riwayat versi: `b2-restore` 12/0.
- Ekspor/impor: PNG, JPG, WebP, SVG, PDF, JSON, DSL; impor JSON, DSL, ASCII, Mermaid, dan sebagian `.drawio` (`CONTROLS.md` P7). Sebut "sebagian" untuk `.drawio`.
- Tata letak otomatis dan template: `p6-layout` 9/0, `p6-templates` 11/0.
- DSL ↔ kanvas dua arah: parser/serializer/merger/auto-apply tetap ada; cuplikan landing wajib memakai serializer asli.
- Banyak halaman dalam satu diagram: **tidak ada**; jangan diklaim.

---

## 8. Ringkasan kontrol mati / pekerjaan per sub-tugas

| Sub-tugas | Yang diperbaiki dari inventaris ini |
|---|---|
| W1 | Selesai: `lib/web/copy.js`, `WebPrimitives.js`, `diagramThumbnail.js`, `formatRelativeTime.js`, `settingsSchema.js` (`schemaVersion: 1` + migrasi), `preferences.js` memakai skema, `gradiol-editor-ui.gridVisible` dibuang, label tutup `Tutup`, subtitle brand Indonesia, 10 test unit baru. Konsumen kunci baru menyusul W3/W4 |
| W2 | Nav/jangkar/menu, hero dua kolom, mockup token, DSL serializer asli + test parse, fitur 6 kartu dari registry, 8 template thumbnail, cara kerja, FAQ, CTA/footer, `lang`/meta/OG |
| W3 | Satu CTA, bar alat satu baris, stat hanya bila ada data, kisi + daftar + thumbnail malas, favorit, urut, filter workspace, aksi massal, dialog buat/duplikat/pindah/hapus, empty state onboarding, banner tamu, palette `Ctrl+K`, sidebar `+` |
| W4 | Struktur delapan bagian, simpan otomatis per kontrol + toast `Tersimpan`, `Kembalikan ke bawaan`, audit konsumen otomatis, e2e ubah → efek → refresh → reset; ganti kata sandi hanya bila alurnya jelas; hapus akun/tautan akun sengaja tidak ditambahkan |
| W5 | Selesai: halaman masuk, daftar, lupa kata sandi, Tim, dan Workspace memakai `WEB_COPY`, header/empty state/dialog dari `WebPrimitives`, testid stabil, lupa kata sandi jujur, dan `confirm()` diganti `ConfirmDialog`; lihat bagian 9 |
| W6 | Selesai: `npm run shots` menghasilkan 30 tangkapan nyata, e2e penuh exit 0, status akhir semua kontrol yang ditampilkan **berfungsi** di bagian 10, laporan jujur di `W6-REPORT.md` |

Catatan regresi: `e2e/p11-regression.mjs:209-231` masih membuat dokumen lewat teks `Buat diagram baru`, `Create`, `#judul-diagram`, `#ws-select`, dan `Blank Diagram`. W3 boleh mengganti label menjadi bahasa Indonesia, tetapi harus memasang `data-testid` stabil dan memperbarui selector di test itu dengan **assertion yang sama** (tetap membuktikan pembuatan dokumen), bukan menghapus cakupan. `documentsApi.get(id)` tetap satu-satunya jalur untuk `content`/`view` pada thumbnail; tidak ada endpoint baru yang ditambahkan.

Status OAuth (bukan blocker Fase W): callback `http://localhost:8081/api/auth/google/callback` belum terdaftar di Google Cloud Console; callback `http://localhost:8081/api/auth/github/callback` perlu didaftarkan di GitHub OAuth App development. `8080` tidak dipakai untuk uji lokal karena backend produksi/DB produksi. Ini dicatat sebagai keterbatasan lingkungan, bukan alasan untuk mengklaim login selesai.

Belum teruji: pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh fisik, skor axe/WCAG otomatis. Fase W hanya dapat membuktikan label aria, urutan fokus, keyboard, dan kontras token secara terukur.

---

## 9. Konsistensi halaman lain (W5, selesai)

Sumber teks tunggal: `WEB_COPY.auth`, `WEB_COPY.tim`, dan `WEB_COPY.workspace` di `lib/web/copy.js`. Komponen bersama: `EmptyState`, `ConfirmDialog`, `Select`, `Skeleton` dari `components/ui/WebPrimitives.js`, serta `Card`, `Button`, `Input`, `Modal`, dan `Avatar`. Sidebar memakai `WEB_COPY.auth.subtitle`, sehingga subtitle Inggris di header aplikasi hilang.

| Halaman | Kontrol / keadaan | Bukti nyata | Status |
|---|---|---|---|
| `/login` | `login-identifier`, `login-password`, `login-show-password`, `login-remember`, `login-submit`, `login-google`, `login-github`, `login-forgot`, `login-register`, dialog akun tidak ditemukan | `e2e/w5-consistency.mjs`: placeholder `Email atau nama pengguna`, tombol sungguh mengubah `type` input, tautan `/forgot-password` dan `/register`, tanpa `href="#"` dan tanpa kalimat Inggris | **berfungsi** |
| `/register` | `register-name`, `register-username`, `register-email`, `register-password`, `register-show-password`, `register-strength`, `register-confirm`, `register-agreement`, `register-submit` | `e2e/w5-consistency.mjs`: label kekuatan `Sangat lemah`, `aria-invalid` saat kata sandi beda, seluruh label dan ketentuan bahasa Indonesia, tanpa tautan mati | **berfungsi** |
| `/forgot-password` | `forgot-info`, `forgot-settings`, `forgot-back` | `e2e/w5-consistency.mjs`: pernyataan `Tidak ada tautan yang dikirim dari halaman ini.`, tidak ada klaim `Periksa email`, tombol menuju `/settings` dan `/login`; `setTimeout` pengiriman palsu dihapus | **berfungsi** |
| `/tim` | `team-header`, `team-title`, `team-workspace-select`, `team-members-panel`, `team-add-member`, `team-invite-dialog`, `team-invite-cancel`, `team-remove-dialog`, `EmptyState`, `Skeleton` | `e2e/w5-consistency.mjs`: workspace uji dipilih lewat API nyata, anggota/peran dimuat, dialog memakai `Username atau email` dan `Batal`, peran `Pemilik`/`Editor`/`Pembaca`, bukan `Owner`/`Viewer` | **berfungsi** |
| `/workspace/[id]` | `workspace-header`, `workspace-title`, `workspace-metrics`, `workspace-new-project`, `workspace-new-project-dialog`, `workspace-project-name`, `workspace-project-submit`, `workspace-project-delete-dialog`, `formatRelativeTime`, `ConfirmDialog` | `e2e/w5-consistency.mjs`: proyek dibuat lewat backend dev, muncul setelah refresh, waktu `baru saja`/`… lalu`, lalu dihapus dengan konfirmasi Indonesia; tidak ada `confirm()` bawaan browser | **berfungsi** |
| Seluruh halaman W5 | Responsif 375/768/1024/1440px pada dark/light, nol error console/halaman/HTTP | `e2e/w5-consistency.mjs` 86/86; `test/test-w5-consistency.mjs` 5/5; regresi `p11-regression.mjs`, `w3-dashboard.mjs`, dan `w4-settings.mjs` memakai `data-testid` login yang stabil dengan assertion sama | **berfungsi** |

Batas jujur: tombol Google/GitHub tetap menuju alur OAuth yang sudah ada, tetapi alur lengkap masih menunggu pendaftaran callback `8081` pada penyedia; halaman ini hanya menyelaraskan bahasa dan selector, bukan menambah penyedia atau endpoint baru. Tidak ada klaim visual "sudah cantik".

---

## 10. Status akhir W6 — semua kontrol yang ditampilkan berfungsi

Tabel ini adalah status akhir Fase W. Baris pada bagian 1–9 tetap dipertahankan sebagai catatan audit W0–W5; status "mati", "perlu bukti", atau "lokal saja" di sana menggambarkan kondisi awal sebelum perbaikan dan bukan status pengiriman.

| Permukaan | Kontrol / keadaan yang ditampilkan | Bukti akhir | Status |
|---|---|---|---|
| Landing | Jangkar, menu seluler, hero, tab Kanvas/DSL, enam fitur, delapan template, langkah, FAQ, CTA, footer, metadata | `e2e/w2-landing.mjs` 29/29; `test/test-w2-landing.mjs`; cuplikan dari `serializeToText` diparse ulang. `npm run shots` hanya bukti visual, bukan pengganti assertion | **berfungsi** |
| Dashboard tamu | Banner tamu, empty state enam template, satu CTA utama, preferensi lokal | `e2e/w3-dashboard.mjs` 32/32; `npm run shots` menghasilkan `dashboard-tamu-*` sebagai bukti visual | **berfungsi** |
| Dashboard kosong | Empty state tanpa statistik palsu, daftar langkah dari data nyata | Akun uji kosong di backend dev `8081`; `e2e/w3-dashboard.mjs` 32/32; `npm run shots` menghasilkan `dashboard-kosong-*` sebagai bukti visual | **berfungsi** |
| Dashboard berisi | Kisi/daftar, thumbnail malas dari `GET /api/documents/:id`, pencarian, filter, urut, favorit, aksi kartu, aksi massal, impor | `e2e/w3-dashboard.mjs` 32/32; `npm run shots` membuat dokumen sementara berisi dua node lewat API dev, mencari `g.dt-node` tanpa `rect.dt-fallback` pada kartunya, lalu menghapusnya di `finally` (`manifest.json` mencatat pembersihan) | **berfungsi** |
| Pengaturan | Delapan bagian, 29 kunci berversi, konsumen nyata untuk tiap kunci, simpan otomatis, reset per bagian, profil, kata sandi `local`, cadangan, hapus data lokal | `test/test-w4-settings.mjs` audit konsumen; `e2e/w4-settings.mjs` 75/75; `npm run shots` menghasilkan `pengaturan-*` sebagai bukti visual | **berfungsi** |
| Masuk, daftar, lupa kata sandi | Form, tampilkan kata sandi, kekuatan, validasi, tautan nyata, pesan jujur tanpa pengiriman palsu | `test/test-w5-consistency.mjs` 5/5; `e2e/w5-consistency.mjs` 86/86 | **berfungsi** |
| Tim dan Workspace | Pilih workspace nyata, undang/batalkan, peran Indonesia, buat/refresh/hapus proyek, konfirmasi Indonesia | `e2e/w5-consistency.mjs` 86/86 memakai backend dev `8081` dan membersihkan data uji | **berfungsi** |
| Editor (regresi Fase W) | DSL dua arah, save/refresh, kolaborasi, ekspor/impor, kontrol lama, urutan lapisan | `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0; `p11-regression` 50/50, `p11l-control-matrix` 54/54 + 1 skip sah, `p11m` 28/28 + 3 skip sah | **berfungsi** |
| Responsif, tema, akses dasar | 375/768/1024/1440px, dark/light, tanpa overflow, fokus/aria/keyboard, kontras AA token | Assertion overflow 375/768/1024/1440px dan fokus/aria/keyboard ada di `p10-quality` 17/17, `p11m-focus-audit` 28/28, serta `w2`–`w5` e2e. `npm run shots` hanya menghasilkan 30 berkas visual pada 375/768/1440px tanpa assertion overflow | **berfungsi** |

Keputusan yang sengaja tidak diwujudkan sebagai kontrol: sesi, akun tertaut, hapus akun self-service, warna kursor dari server, dan tombol pengiriman tautan kata sandi. Semua telah dicatat di bagian 5, 6, dan 9 karena alur/endpoint tidak ada; tidak ada tombol mati yang disamarkan. Pembaca layar NVDA/JAWS/VoiceOver, perangkat sentuh fisik, skor axe/WCAG otomatis, dan alur lengkap OAuth tetap **belum teruji** dan dilaporkan demikian.
