# TEMPLATE-REPORT — Template, pratinjau, dan galeri (Kelompok C)

Laporan ini mengikuti `../../TUGAS-GARIS-TILE-TEMPLATE.md`. Catatan B disertakan karena gerbang setiap sub-tugas juga mewajibkan laporan ini diperbarui; B sendiri tidak mengubah data atau pratinjau template.

## B — Tile sidebar dan warna efektif (selesai)

- **Akar:** grid item `.editor-shape-entry` tidak memiliki `min-width: 0`, sehingga label `white-space: nowrap` memaksa tile melebihi kolom `minmax(0, 1fr)`. Tombol Panel Bentuk juga terdorong keluar layar pada 240–320px karena grup toolbar ikut menyusut. Swatch Inspector jatuh ke putih karena resolver lama hanya membaca satu `var()` dari root dokumen, padahal variabel tema disuntikkan di `.editor-canvas-surface`.
- **File diubah:** `app/globals.css`, `components/editor/PropertyPanel.js`, `components/editor/inspector/NodeStyleSection.js`, `components/editor/inspector/sharedControls.js`, `lib/utils/colorDisplay.js`, `lib/utils/effectiveColors.js`, `e2e/w14-tiles.mjs`, `test/test-b14-tiles.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`.
- **Bukti:** `e2e/w14-tiles.mjs` 79 pass / 0 fail; `npm run test:unit` 113 pass; gerbang penuh hijau; 0 error konsol; tanpa overflow horizontal 375/768/1024/1440px. Tidak ada nilai gaya tersimpan yang ditulis ulang.
- **Uji manual:** (1) buka Panel Bentuk pada 240/280/320px; (2) pastikan tiga kolom sama lebar dan label tidak beririsan; (3) arahkan kursor ke “Server basis data” untuk tooltip nama lengkap; (4) pilih node baru dan bandingkan swatch Isi/Garis dengan warna yang tampil; (5) ubah jendela ke 375/768/1024/1440px dan pastikan tidak ada penggulir horizontal.
- **Belum teruji:** kombinasi tema terang/gelap untuk semua palet warna belum diukur satu per satu; pengukuran memakai tema default pada dokumen demo.

---

## C0 — Audit template, pratinjau, dan pemakainya (selesai)

### Akar yang dibuktikan

1. **Data template bukan representasi judulnya.** `lib/utils/templates.js` berisi data P6 lama: label Inggris (`Start Request`, `Customer`, `Project Launch`, `Frontend`), `sequence` sengaja `8 node / 0 edge`, `erd` memakai diamond `relationship` + node atribut terpisah, `orgchart` hanya satu staf per bidang, `bpmn` hanya satu end event, dan `wireframe` berupa kotak-kotak yang tidak membentuk navbar/hero/kartu/footer. ID sembilan template sudah stabil dan dipakai tautan `/dashboard?template=orgchart`, jadi ID tidak diubah.
2. **Metadata tampilan tidak memadai.** `lib/utils/templateGallery.js` hanya menyimpan nama + jumlah node/edge; `lib/web/landingData.js` hanya `label`, `href`, `meta`, `thumbnail`. Tidak ada `filter`, `type`, `description`, atau `icon`, sehingga chip filter dan pilihan “Kosong” belum bisa dibedakan dari bentuk node (dashboard menebak tipe dari ada/tidaknya node `decision`).
3. **Renderer pratinjau menyederhanakan diagram.** `lib/web/diagramThumbnail.js` memakai padding tetap 12px, skala maksimal 4, edge lurus tanpa panah/label, font 7px tanpa knock-out, isi `var(--surface-elevated)` yang hampir sama dengan latar `var(--canvas)`. Tidak ada dot-grid, glyph bentuk, atau mode terang/gelap eksplisit. Perhitungan kontras kasar pada token aktual: `#0a0a0b` vs `#151517` ≈ 1,09:1 (gelap) dan `#faf9f6` vs `#ffffff` ≈ 1,05:1 (terang), jauh di bawah 3:1. Pratinjau galeri editor juga memakai renderer kedua di `components/editor/TemplateGalleryModal.js`.
4. **Alur klik sudah benar, tampilan yang kurang.** `/` merender 8 kartu dari `LANDING_TEMPLATES` dengan `href=/dashboard?template=<id>`; dashboard membaca query, membuka dialog, lalu `createDiagram` menyalin template ke dokumen nyata dan mengarahkan ke editor (tamu memakai `local-*` + `?type=`). Editor membaca `?type=` dan memakai `DIAGRAM_TEMPLATES[type]`. Tidak ada perubahan alur yang diperlukan.

### Keputusan representasi pesan urutan

Editor **dapat** merepresentasikan pesan pada ketinggian tertentu tanpa fitur baru. `test/test-c0-templates.mjs` membuktikan:

- `lifeline` dan `process` adalah shape terdaftar; `straight`/`default`/`step`/`bezier` dan marker `arrow` serta `crowfoot-one/many` tersedia.
- Empat lifeline Indonesia memakai shape `lifeline` dengan `style.verticalAlign = 'top'` agar header terbaca.
- Kotak aktivasi sempit memakai shape `process` berukuran `16×28`, ditempatkan tepat pada ketinggian pesan; ini dipilih daripada tipe `activation` karena glyph `bar` pada registry menggambar batang horizontal pendek, bukan kotak vertikal.
- Pesan memakai edge `straight` berlabel dengan `sourceHandle`/`targetHandle` kanan–kiri (atau kiri–kanan untuk balasan) dan `markerEnd: 'arrow'`. `getEdgeGeometry` menghasilkan dua ujung dengan `y` identik, sehingga pesan benar-benar horizontal.
- `serializeToText` → `parseDSL` mempertahankan keempat lifeline, kotak aktivasi berlabel unik (`1`…`12`), dan label pesan. `mergeDSL` mencocokkan node berdasarkan label sehingga posisi template tidak diacak saat DSL diterapkan.

Konsekuensi yang jujur: kotak aktivasi sengaja beririsan dengan lifeline induknya; pemeriksaan “tidak ada irisan” pada C1 akan mengecualikan pasangan `lifeline ↔ activation`, tetapi tetap melarang irisan antar-kotak aktivasi, antar-lifeline, dan antar-node non-urutan.

### File dibaca

`lib/utils/templates.js`, `lib/utils/templateGallery.js`, `lib/web/landingData.js`, `lib/web/copy.js`, `lib/web/diagramThumbnail.js`, `app/page.js`, `app/(app)/dashboard/page.js`, `app/(app)/editor/[id]/page.js`, `components/ui/WebPrimitives.js`, `components/editor/TemplateGalleryModal.js`, `lib/dsl/parser.js`, `lib/dsl/serializer.js`, `lib/dsl/transformer.js`, `lib/dsl/merger.js`, `lib/utils/geometry.js`, `lib/utils/shapeRegistry.js`, `lib/utils/shapeRegistryF2b.js`, `lib/utils/constants.js`, `lib/utils/colorDisplay.js`, `app/globals.css`, `package.json`, `e2e/shots.mjs`, `e2e/run-all.mjs`, serta test/e2e P6, F5, W1, W2, W3, W6, dan F2a.

### File diubah pada C0

`test/test-c0-templates.mjs` (baru), `lib/utils/colorDisplay.js`, `test/test-b14-tiles.mjs`, `e2e/w14-tiles.mjs`, `e2e/w11-export.mjs`, `e2e/w12-scroll.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tiga perubahan pertama/keempat adalah stabilisasi gerbang yang akarnya dijelaskan di `PROGRESS.md`; kelima dan keenam hanya menaikkan batas tunggu dan menunggu konten stabil. Tidak ada data template atau renderer pratinjau yang diubah pada C0.

### Gerbang C0

Lint 0 error (1 warning lama), build 12 route, kedua server frontend di-restart dari build terbaru, unit 116 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440. Tiga kegagalan gate sempat terjadi dan diperbaiki: server lama menguasai port sehingga menyajikan `.next` lama; swatch gagal membaca token hex alfa 8 digit; unduhan PNG dan ekor halaman pengaturan terukur sebelum beban selesai.

### Uji manual C0

1. Buka `/dashboard?template=orgchart` pada aplikasi tamu; dialog “Diagram baru” harus terbuka dengan template terpilih.
2. Klik kartu “Diagram urutan” di landing, lanjutkan alur yang ada, dan amati bahwa edge belum ada pada data lama (baseline masalah).
3. Buka editor demo, tambah dua node `process` sempit sejajar, hubungkan dengan edge berlabel, dan lihat bahwa label tampil di tengah garis.
4. Working DSL: serialisasi dua node itu lalu tempel kembali; label node dan label edge harus bertahan.
5. Periksa `npm run test:unit` — tiga test C0 harus lulus tanpa mengubah test lama.

### Belum teruji

Belum ada pengukuran kontras dan batas pratinjau di browser pada C0 (C2/C5). Belum ada klik template baru untuk 9 template (C1/C5). Tidak ada akun nyata yang dipakai; alur tamu dan backend development `8081` yang dipakai pada gerbang.

---

## C1 — Isi sembilan template sesuai judulnya (selesai)

### Akar dan keputusan

`lib/utils/templates.js` ditulis ulang tanpa mengganti kesembilan ID stabil. Semua label kini bahasa Indonesia dan tiap template memakai bentuk/edge/marker yang sudah terdaftar:

| ID | Struktur baru | Node/Edge |
| --- | --- | --- |
| `flowchart` | Mulai → periksa stok → keputusan bercabang “Ya”/“Tidak” → pengiriman → selesai | 10/10 |
| `erd` | Empat entitas dengan atribut + kardinalitas crow’s foot | 4/3 |
| `usecase` | Dua aktor, sistem toko daring, empat use case | 7/5 |
| `sequence` | Empat lifeline + 12 kotak aktivasi + 6 pesan horizontal berlabel | 16/6 |
| `mindmap` | Akar, enam cabang, enam daun, edge bezier tanpa panah | 13/12 |
| `orgchart` | Direktur, empat kepala bidang, enam staf | 10/9 |
| `network` | Internet → firewall → penyeimbang beban → server → cache/basis data | 7/7 |
| `bpmn` | Mulai, dua tugas, XOR, dua end event | 6/5 |
| `wireframe` | Browser, navbar, hero, tombol, tiga kartu, footer | 9/7 |

Kotak aktivasi sequence memakai `process` 16×28, bukan tipe `activation` yang glyphnya berupa batang horizontal. Pasangan lifeline↔aktivasi sengaja beririsan; irisan antar-aktivasi dan antar-node non-urutan dilarang oleh `test/test-c1-templates.mjs`.

### File diubah pada C1

`lib/utils/templates.js`, `test/test-c1-templates.mjs` (baru), `test/test-p6-templates.mjs`, `e2e/p5-edges.mjs`, `e2e/p7-view.mjs`, `e2e/p11l-control-matrix.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Perubahan e2e hanya menyesuaikan label baru, pencarian, dan pemilihan edge yang benar-benar bisa diklik; tidak ada asersi yang dihapus atau dilemahkan.

### Gerbang C1

Lint 0 error (1 warning lama), build 12 route, kedua server frontend di-restart dari build terbaru, unit 120 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440. `w13` 130/0, `w14` 79/0, `p5` 12/0, `p6-templates` 11/0, `p7-view` 14/0, `p11l` 54/0.

### Uji manual C1

1. Buka `/dashboard?template=sequence` dan konfirmasi dialog memilih template urutan dengan enam pesan berlabel.
2. Buka editor demo; cabang “Ya”/“Tidak” harus tampil dengan label edge di tengah garis.
3. Terapkan template BPMN dari galeri editor; dua end event (“Cuti disetujui”, “Cuti ditolak”) harus tampil.
4. Salin DSL flowchart baru, tempel kembali, lalu periksa label cabang dan node tetap ada.
5. Tekan `Ctrl+F` pada demo dan cari “stok”; hit pencarian harus muncul.

### Belum teruji

Renderer pratinjau belum disentuh pada C1, jadi kontras dan batas thumbnail belum diukur ulang (C2/C5). Klik kesembilan template dari landing/dashboard belum dilakukan satu per satu (C5). Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C2 — Renderer pratinjau yang dipakai empat permukaan (selesai)

### Akar dan keputusan

`renderDiagramThumbnail` belum mengikuti isi baru C1: padding masih 12px tetap, edge ditarik pusat-ke-pusat, font 7px tanpa knock-out, tidak ada marker crow’s foot/grid, dan palet node hampir sama dengan latar. C2 menjadikan `getThumbnailLayout` sebagai satu sumber skala/padding (12% per sumbu, terpusat, batas 4) untuk landing, dashboard, dialog “Diagram baru”, dan kartu dokumen. Geometri bentuk dan marker diambil langsung dari `getShapePath` serta `EDGE_MARKER_SHAPES`, sehingga awan, silinder, aktor, BPMN, wireframe, dan crow’s foot tidak digambar ulang. Titik sambung tersimpan dipakai bila ada; bila tidak, titik jangkar dihitung ke tepi node.

Dua palet eksplisit dipakai: gelap memakai latar `#0a0a0b` dan node `#606068`; terang memakai latar `#8c8880` dan node `#f7f6f2`. Rasio node/latar berturut-turut 3,18:1 dan 3,26:1. Label utama memakai font minimal 8px dan knock-out; label sekunder (termasuk label edge pada skala kecil) disembunyikan. Dot grid memakai 105 lingkaran samar per SVG 240×120; tidak ada gradien, glow, atau filter.

### File diubah pada C2

`lib/web/diagramThumbnail.js` (ditulis ulang), `app/globals.css` (token `--dt-*` gelap/terang), `lib/web/landingData.js` (penanda seleksi hero mengikuti layout), `test/test-c2-thumbnails.mjs` (baru, 6 test), `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tidak ada dependency baru, tidak ada ID template yang diubah, dan tidak ada test lama yang dilemahkan.

### Gerbang C2

Lint 0 error (1 warning lama), build 12 route, kedua server frontend di-restart dari build terbaru, unit 125 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440. `w13` 130/0, `w14` 79/0, `p5` 12/0, `p6-templates` 11/0, `p7-view` 14/0, `p11l` 54/0. Tur pertama dan kedua sempat gagal karena proses server berhenti saat shell timeout serta `ERR_NETWORK_IO_SUSPENDED` sementara; keduanya diulang dengan server yang sehat dan bukan kegagalan asersi.

### Uji manual C2

1. Buka landing pada tema gelap, lalu ubah ke tema terang; bandingkan delapan pratinjau dan pastikan tidak ada bentuk yang terpotong.
2. Perbesar kartu ERD; empat label entitas harus tetap memiliki latar knock-out dan tiga ujung crow’s foot harus tampil.
3. Buka dashboard tamu dan kartu dokumen nyata; thumbnail keduanya harus berasal dari renderer yang sama.
4. Buka dialog “Diagram baru”, pilih BPMN, dan pastikan dua end event masih terbaca di pratinjau kecil.
5. Periksa penanda seleksi pada hero landing; kotaknya harus berimpitan dengan node pertama di pratinjau yang sama.

### Belum teruji

Klik kesembilan template satu per satu dan tangkapan wajib C5 belum dibuat. Browser/densitas layar lain belum diukur. “Pas” di sini hanya berarti batas node berada di dalam bingkai dan 0 pasangan label bertumpang tindih pada delapan kartu yang diukur; tidak ada klaim estetika. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C3 — Galeri template pada landing (selesai)

### Akar dan keputusan

Bagian “Mulai dari template” memakai subjudul teknis dan delapan kartu seragam tanpa filter, ikon, deskripsi, atau tombol aksi; pada ponsel grid tetap empat kolom. C3 mempertahankan delapan ID dan `href` lama, menambah enam chip filter yang benar-benar menyaring data (`semua` 8, `alur` 3, `data`/`jaringan`/`organisasi` masing-masing 1, `desain` 2), dan menjadikan “Diagram alur” kartu unggulan 2×2 hanya pada layar ≥1024px. Tablet memakai 2 kolom dan ponsel 1 kolom. Pratinjau 16:10, deskripsi satu baris, ikon tipe, meta tabular-nums, dan aksi “Gunakan template” mengikuti hover/fokus/sentuh; transisi dibatasi 160ms pada opacity/transform dan mengikuti `prefers-reduced-motion`.

### File diubah pada C3

`app/page.js` (state filter + chip + properti kartu), `app/landing.css` (chip dan grid responsif), `app/globals.css` (kartu, ikon, deskripsi, aksi, fokus), `components/ui/WebPrimitives.js` (TemplateCard menerima ikon/unggulan/deskripsi/aksi), `lib/web/copy.js` dan `lib/web/landingData.js` (salinan Indonesia + kategori), `e2e/run-all.mjs`, `test/test-c3-landing.mjs` (baru, 4 test), `e2e/c3-landing.mjs` (baru, 30 pemeriksaan), `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tidak ada template, ID, tautan, DSL, atau dependency yang diubah.

### Gerbang C3

Lint 0 error (1 warning lama), build 12 route, server `3000`/`3001` dijalankan ulang dari build terbaru bersama backend development `8081`, unit 129 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `c3-landing` 30/0, `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440; `w13` 130/0, `w14` 79/0, `p5` 12/0, `p6-templates` 11/0, `p7-view` 14/0. Tur pertama sebelum jeda terhenti di `b6-pages`; tur setelah penyalaan ulang menemukan fixture `backend-real` menyimpang menjadi 2 node (11/1). Fixture dikembalikan ke isi seed melalui API `8081` (versi 1352→1353) tanpa mencatat rahasia, lalu `backend-real` 12/0 dan tur penuh exit 0.

### Uji manual C3

1. Buka landing, klik setiap chip filter, dan cocokkan jumlah kartu dengan kategori masing-masing.
2. Pada 1440px, bandingkan kartu “Diagram alur” dengan kartu lain—unggulan menempati 2 kolom dan 2 baris.
3. Perkecil jendela ke 768px lalu 375px; grid harus berubah menjadi 2 lalu 1 kolom tanpa scroll horizontal.
4. Arahkan mouse lalu tekan Tab ke sebuah kartu; border aksen, kenaikan pratinjau 2px, dan tombol “Gunakan template” harus muncul.
5. Tekan Enter pada kartu “Diagram ERD”; alur `/dashboard?template=erd` harus tetap membuka alur yang sudah ada.

### Belum teruji

Sentuhan fisik, pembaca layar, dan preferensi `prefers-reduced-motion` sungguhan belum diuji pada perangkat; bukti hanya berupa aturan CSS dan Edge headless. Klik kesembilan template satu per satu serta tangkapan wajib C5 belum dibuat. Tidak ada klaim estetika. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

---

## C4 — Titik masuk template pada dashboard (selesai)

### Akar dan keputusan

Empty state memakai enam tombol kartu sederhana, dialog memakai delapan tombol mentah, keduanya tidak memakai `TemplateCard` dari landing; tidak ada pencarian, filter tipe, atau proyek tujuan. Thumbnail dokumen dimuat tanpa batas ruang pandang dan tanpa fallback bila pratinjau gagal. C4 menyatukan ketiga permukaan ke satu komponen dengan prop `compact`/`active`, mempertahankan delapan ID template dan seluruh `href` `/dashboard?template=<id>`, serta mempertahankan enam kartu empty state agar asersi lama tetap berlaku. Lipat baris ringkas disimpan lokal tanpa menambah kunci pengaturan (jumlah kunci tetap 29). Filter tipe memakai `tipe` dari data landing sehingga hanya empat opsi nyata yang muncul: diagram alur, diagram entitas, diagram urutan, dan peta pikiran.

### File diubah pada C4

`lib/web/templateIcons.js`, `lib/web/dashboardTemplates.js`, `test/test-c4-dashboard.mjs`, `e2e/c4-dashboard.mjs` (empat file baru), `app/(app)/dashboard/page.js`, `app/dashboard.css`, `app/globals.css`, `app/page.js`, `components/ui/WebPrimitives.js`, `lib/web/copy.js`, `lib/web/dashboard.js`, `lib/web/landingData.js`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Tidak ada ID, tautan, DSL, dependency, atau test lama yang diubah/dilemahkan.

### Gerbang C4

Lint 0 error (1 warning lama), build 12 route, server `3000`/`3001` dijalankan ulang dari build terbaru bersama backend development `8081`, unit 134 pass / 0 fail, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. `c4-dashboard` 43/0, `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow horizontal 375/768/1024/1440; `w13` 130/0, `w14` 79/0, `w2` 29/0, `w3` 32/0. Saat gerbang ditemukan kartu yang mandek pada skeleton karena efek thumbnail berjalan sebelum `loading` menjadi `false`; perbaikan menambahkan `loading` ke daftar ketergantungan, bukan mengurangi asersi. Data uji (satu dokumen dan satu proyek) dibuat dan dihapus lewat API development; fixture seeded tidak diubah.

### Uji manual C4

1. Buka `/dashboard` tanpa login: enam kartu memakai pratinjau dan deskripsi yang sama dengan landing, dengan tombol kanvas kosong dan impor di bawahnya.
2. Masuk sebagai akun uji, lipat baris ringkas, muat ulang, lalu buka kembali dan muat ulang untuk memastikan pilihan tersimpan.
3. Buka "Diagram baru": cari "peta" untuk mendapat Peta pikiran, ganti filter ke ERD, lalu ketik "tidak-ada" untuk melihat pesan kosong yang jujur.
4. Pilih ruang kerja dan proyek yang baru dibuat, terapkan ERD, kirim, lalu periksa judul, proyek, dan tipe pada kartu dokumen serta isi editor.
5. Periksa kartu dokumen saat dimuat: skeleton berubah menjadi SVG nyata; bila pratinjau sengaja gagal, ikon fallback dan teks "Pratinjau tidak dapat dimuat" tampil tanpa error konsol.

### Belum teruji

Sentuhan fisik, pembaca layar, browser selain Edge headless, dan kegagalan backend sungguhan belum diuji; fallback hanya disimulasikan lewat interresepsi jaringan. Preferensi lipat hanya diuji pada satu browser/localStorage. Klik kesembilan template satu per satu dan tangkapan wajib C5 masih tertunda. Tidak ada klaim estetika. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.


---

## C5 — Test dan bukti untuk sembilan template (selesai)

### Akar dan keputusan

C5 tidak mengubah perilaku produk: tidak ada ID, tautan, DSL, CSS, data template, atau dependency yang disentuh. Kekurangannya adalah bukti yang terpencar—C2 menguji pratinjau, C3 menguji galeri, C4 menguji dashboard—tanpa satu uji yang mengikat batas konten, label, knock-out, chip, keyboard, dan hasil klik kesembilan template. `npm run shots` juga belum menyimpan bagian template landing, dialog \"Diagram baru\", dan editor dengan node terpilih pada zoom yang diminta. Satu kegagalan uji saat penulisan terjadi karena fokus awal berada di kartu terakhir, yang memang diikuti FAQ di urutan Tab; runner diubah untuk mulai dari kartu pertama. Ini perbaikan pada penguji, bukan pelonggaran asersi.

### File pada C5

Baru: `test/test-c5-templates.mjs`, `e2e/c5-templates.mjs`. Diubah: `e2e/shots.mjs`, `PROGRESS.md`, `LINE-REPORT.md`, `TEMPLATE-REPORT.md`. Hasil uji ditulis ke `e2e/c5-templates-results.json` (git-ignored); tangkapan masuk `e2e/screens/` (git-ignored).

### Gerbang C5

Lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, server `3000`/`3001` di-restart dari build terbaru, backend development `8081` sehat di `/api/health`, unit 138 pass / 0 fail (4 unit C5), `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` exit 0. C5 E2E 63 pass / 0 fail; `c3-landing` 30/0, `c4-dashboard` 43/0, `w10-axe` 32 pass / 0 violation dengan serious/critical=0 serta 0 error konsol/page; `w13` 130/0, `w14` 79/0, `backend-real` 12/0. Tidak ada overflow horizontal pada 375/768/1024/1440. `npm run shots` menghasilkan 68 berkas dengan 0 masalah: 30 permukaan lama, 18 gulir, 6 `dashboard-kosong`, 4 bagian template, 4 dialog, 12 editor terpilih.

### Ukuran per template

| Template | Pratinjau di landing | Klik → editor (node/sambungan) | Label tampil | Font label |
| --- | --- | --- | ---: | --- |
| Diagram alur (`flowchart`) | ada | 10/10 | 0 (sengaja disembunyikan) | — |
| ERD (`erd`) | ada | 4/3 | 4 | 8px |
| Diagram urutan (`sequence`) | ada | 16/6 | 0 (label aktivasi padat disembunyikan) | — |
| Peta pikiran (`mindmap`) | ada | 13/12 | 1 | 8px |
| Diagram organisasi (`orgchart`) | ada | 10/9 | 10 | 8px |
| Diagram jaringan (`network`) | ada | 7/7 | 7 | 8px |
| BPMN (`bpmn`) | ada | 6/5 | 4 | 8px |
| Wireframe (`wireframe`) | ada | 9/7 | 5 | 8px |
| Use case (`usecase`) | tidak ditampilkan, tautan lama tetap ada | 7/5 | tidak diukur di landing | — |

Ke-31 label yang tampil memiliki latar knock-out dan tidak ada pasangan label yang saling menimpa. Semua kotak node delapan pratinjau berada dalam 10%–90% bingkai pada kedua sumbu; ekstrem terukur x=0,120–0,880 dan y=0,195–0,805. Unit memastikan padding 12% pada x dan y untuk sembilan template, skala `0 < s ≤ 4`, serta tidak ada `undefined`, `NaN`, gradien, glow, atau `filter=` pada SVG kedua palet.

### Kontras yang diukur

| Pasangan | Batas | Gelap | Terang |
| --- | ---: | ---: | ---: |
| node / latar | 3:1 | 3,18 | 3,26 |
| aksen / latar | 3:1 | 8,84 | 3,33 |
| sambungan / latar | 3:1 | 5,85 | 4,44 |
| stroke / node | 3:1 | 4,02 | 11,80 |
| teks / node | 4,5:1 | 5,22 | 16,25 |
| tulisan aksen / aksen | 4,5:1 | 8,42 | 11,76 |

### Chip dan keyboard

Enam chip menghasilkan tepat: Semua = 8 kartu; Alur = `flowchart, sequence, bpmn`; Data = `erd`; Jaringan = `network`; Organisasi = `orgchart`; Desain = `wireframe, mindmap`. Tab dari kartu pertama berpindah ke `orgchart`; Enter pada kartu membuka `/dashboard?template=<id>` dengan template yang sama terpilih di dialog. Klik delapan kartu dan tautan langsung `usecase` menghasilkan dokumen lokal dengan jumlah node/sambungan sesuai tabel di atas.

### Uji manual C5

1. Buka `/#template`, tekan Tab dari kartu pertama, amati fokus berpindah ke kartu kedua, lalu tekan Enter dan cocokkan template yang terpilih di dialog.
2. Klik enam chip filter dan bandingkan ID kartu dengan daftar pada bagian Chip dan keyboard di atas.
3. Perbesar pratinjau ERD, jaringan, dan diagram organisasi; pastikan node tidak terpotong dan teks tidak tertembus garis.
4. Jalankan `npm run shots` dan periksa keberadaan `e2e/screens/landing-templat-*`, `dialog-diagram-baru-*`, `editor-terpilih-66/100/150-*`, serta `dashboard-kosong-*`; baca `manifest.json` untuk jumlah dan masalah.
5. Jalankan `node e2e/c5-templates.mjs`, lalu buka `e2e/c5-templates-results.json` untuk melihat rincian 63 pemeriksaan.

### Belum teruji

Tangkapan hanya diverifikasi keberadaan, jumlah per grup, dan manifestnya; tidak ada penilaian estetika. Pembaca layar, sentuhan fisik, browser selain Edge headless, densitas piksel tinggi, dan waypoints kompleks pada dokumen pengguna belum diuji. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai. Tidak ada push, PR, review, atau merge.

---

## C6 — Galeri tanpa sel kosong dan pratinjau yang terbaca (selesai)

### Akar dan keputusan

Enam temuan di galeri "Mulai dari template" dan renderer bersama berasal dari: kartu unggulan 2×2 yang menyisakan sel kosong pada kisi 4 kolom; bingkai pratinjau berasio tetap 16/10; pemotongan label dengan `…`; marker `userSpaceOnUse` yang ikut menyusut saat SVG diskalakan; tata letak template padat yang membuat label penting tidak muat; `TEMPLATE_ICONS` yang hanya unik per kategori; serta meta 11px berwarna aksen dan anchor tanpa `scroll-margin-top`. C6 memperbaiki tampilan/renderer tanpa menambah template, mengubah ID, atau mengubah DSL. `thumbLabel` dan `thumbLayout` hanya metadata pratinjau; `getDocumentTemplate` membuangnya sebelum data masuk dokumen, localStorage, atau API. `TEMPLATE_ICONS` dashboard tidak diubah; ikon judul unik memakai `TEMPLATE_TITLE_ICONS` landing-only.

Satu asersi lama yang mewajibkan elipsis diganti dengan uji yang lebih ketat: label asli atau alias harus tampil utuh, dan label tanpa alias yang tidak muat harus hilang. Asersi lama yang mengharuskan rasio pratinjau 16/10 diganti dengan uji `flex-grow: 1`, `min-height: 120px`, dan SVG yang mengisi bingkai. Asersi sequence lama (`dt-node-label` = 0) tetap dipertahankan; lifeline memakai kelas `dt-lifeline-label` yang terpisah.

### Bukti terukur

| Pengukuran | Hasil |
| --- | --- |
| Kisi 1920/1440/1280/1024px | 12/12 sel tertutup, 4×3 |
| Kisi 768px | 12/12 sel tertutup, 2×6 |
| Kisi 375px | 8/8 sel tertutup, 1×8 |
| Pratinjau | `flex-grow=1`, `min-height=120px`, SVG mengisi bingkai pada 8 kartu |
| Tipografi | judul 15px, deskripsi 13px, meta 12px `tabular-nums`, rasio teks meta/latar kartu 5,66:1 |
| Ikon judul | 8 ikon berbeda pada 8 kartu |
| Jangkar `#template` | `scroll-margin-top: 80px` |
| Hover | kotak kartu dan blok teks tidak bergeser (<0,5px) |
| Overflow horizontal | tidak ada pada 1920/1440/1280/1024/768/375px |
| Error konsol/page | 0 pada c3 dan c5 |

Label penting yang terbaca di browser tanpa elipsis: Organisasi `Direktur`, `Kepala`, `Staf`; ERD `Pelanggan`, `Pesanan`, `Produk`, `Detail`; Jaringan `Internet`, `Firewall`, `LB`, `Server`, `Cache`, `DB`; alur `Mulai`, `Keputusan`, `Terima stok`, `Selesai`; wireframe `Navbar`, `Hero`, `Kartu`, `Footer`; peta pikiran pusat `Peluncuran` dan enam cabang `Pemasaran`, `Produk`, `Tim`, `Dana`, `Risiko`, `Jadwal`. Sequence menampilkan `Pengguna`, `Web`, `API`, `DB` pada kepala lifeline, 12 kotak aktivasi, dan enam pesan horizontal berurutan yang semuanya memiliki `marker-end`. Setiap sambungan pada sembilan template memiliki path; marker `markerWidth=5,2` dengan stroke `1,25px` ≈ 6,5px layar dan `refX=10` di ujung garis.

Sembilan template hasil klik (delapan kartu landing plus `usecase`) memiliki node/sambungan sesuai registry dan tidak mengandung `thumbLabel`, `thumbLayout`, atau `thumbColumns` pada dokumen lokal. ID dan tautan `/dashboard?template=<id>` tidak berubah.

### Gerbang C6

Lint 0 error (1 warning lama `postcss.config.mjs`), build 12 route, server `3000`/`3001` di-restart dari build final, backend development `8081` sehat, unit terkait 35 pass / 0 fail, `c3-landing` 40/0, `c4-dashboard` 43/0, `c5-templates` 104/0, `w14-tiles` 79/0, `w10-axe` 32 pass / 0 violation (serious/critical=0). `npm run shots` menghasilkan 68 berkas dengan 0 masalah, termasuk `landing-templat-1440-gelap.png`, `landing-templat-375-gelap.png`, `landing-templat-1440-terang.png`, dan `landing-templat-375-terang.png`; ukuran terukur masing-masing 1440×1506 dan 375×2995 piksel. **Gerbang penuh `run-all` TIDAK dijalankan.** Tidak ada push, PR, review, merge, secret, dependency baru, migrasi, atau perubahan backend.

### Uji manual C6

1. Buka `/#template` pada 1920/1440/1280/1024/768/375px dan cocokkan cakupan sel kisi serta absennya scroll horizontal.
2. Bandingkan ikon judul delapan kartu; tiap kartu memakai ikon berbeda.
3. Perbesar delapan pratinjau dan cocokkan daftar label penting di atas; pastikan tidak ada elipsis.
4. Arahkan kursor ke kartu, lalu bandingkan kotak kartu dan blok teks sebelum/sesudah hover.
5. Klik satu kartu, terapkan template, lalu periksa dokumen hasil tidak memuat metadata pratinjau.

### Belum teruji

Tangkapan hanya diverifikasi keberadaan, jumlah, dan ukurannya; tidak ada penilaian estetika. Pembaca layar, sentuhan fisik, browser selain Edge headless, densitas piksel tinggi, font fallback, dan gerbang penuh `run-all` belum diuji. Akun nyata tidak dipakai; alur tamu dan backend development `8081` yang dipakai.

