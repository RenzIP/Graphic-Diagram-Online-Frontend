# LINE-REPORT — Garis aksen aneh saat node dipilih (Kelompok A)

## Status

- **A0 diagnosis:** selesai, dibuktikan dengan browser nyata (Microsoft Edge via `playwright-core`) pada build produksi terbaru. Kedua server frontend (`3000`, `3001`) direstart dari build yang sama sebelum pengambilan bukti; backend development `8081` sehat.
- **A1 perbaikan:** selesai. Akar (koordinat dokumen dipakai di dalam grup yang sudah ditranslasikan) dihilangkan dengan helper geometri lokal `rotationHandleGeometry(node, zoom)`; state sementara punya satu batas pembatalan; edge cacat dilewati saat menggambar tanpa mengubah data. Gerbang penuh A1 hijau.
- **A2 test:** selesai. `e2e/w13-line.mjs` mengukur zoom 66/100/150 untuk node demo dan tujuh jenis bentuk; jalur pembatalan (Escape, pointercancel, blur, visibilitychange, lepas di luar jendela, perubahan seleksi) dan reload diuji di browser; `test/test-a2-line.mjs` mengunci geometri murni dan validasi edge. Semua hijau.

## Cara mereproduksi dan mengukur

Skrip `e2e/x-line-probe.mjs` membuka `http://localhost:3000/editor/demo`, mengatur zoom 66/100/150 lewat kolom zoom nyata, mengklik tujuh node berbeda, lalu mengukur geometri elemen SVG UI-only di DOM. Bukti mentah: `e2e/x-line-probe-results.json` (git-ignored, disimpan lokal).

## Temuan terukur

| Node | `transform` | Zoom | `x1,y1 → x2,y2` (koordinat grup) | Kotak garis di layar |
|---|---|---:|---|---|
| `1` | `translate(400 50)` | 66% | `70,0 → 470,22` | x 814.5, y 118.1, w 264, h 14.5 |
| `1` | `translate(400 50)` | 100% | `70,0 → 470,22` | x 702, y 156.3, w 400, h 22 |
| `1` | `translate(400 50)` | 150% | `70,0 → 470,22` | x 536.5, y 212.4, w 600, h 33 |
| `4` | `translate(600 280)` | 66% | `70,0 → 670,252` | x 946.5, y 269.9, w 396, h 166.3 |
| `4` | `translate(600 280)` | 100% | `70,0 → 670,252` | x 902, y 386.3, w 600, h 252 |
| `7` | `translate(400 650)` | 100% | `70,0 → 470,622` | x 702, y 756.3, w 400, h 622 |

Kotak node `1` pada zoom 100% hanya `632,156.3 140×60`; garis itu keluar ratusan piksel dari node. Panjangnya berubah sesuai posisi node (dan tampak berubah sesuai zoom), persis seperti gejala pengguna.

## Identitas elemen dan pemilik

- Tag: `<line class="editor-rotate-stem">`.
- Induk: `<g class="editor-rotate-handle" data-gradiol-ui="true" role="button">`, beserta `<circle class="editor-rotate-knob">` dan `<circle class="editor-rotate-mark">` di ujung garis — inilah "lingkaran kecil di ujungnya".
- Induk berikutnya: `<g data-gradiol-node-id="…">`.
- Komponen pemilik: `components/nodes/NodeItem.js:496-509`.
- Helper geometri: `lib/utils/affordance.js:165-169` (`rotationHandlePoint`), dipanggil sebagai `visualRotationHandlePoint(node)` di `NodeItem.js:391`; pangkal garis memakai `localHandle(visualHandle(node,'top'))` (`NodeItem.js:392`, `387-390`).

## State yang menentukan (bukan menebak)

- Garis muncul hanya bila `isSelected && !isLocked && node.locked !== true`. Tidak ada pratinjau koneksi: `previewCount = 0` untuk ke-21 sampel; `canvas.connecting` tidak terlibat. Posisi mouse terakhir tidak dipakai dalam perhitungan garis.
- Tidak ada waypoint: dokumen demo memiliki 6 edge, 0 di antaranya memiliki `waypoints`.
- Tidak ada edge cacat: `invalidEdges = []` (semua edge punya `source` dan `target` valid).
- Tidak ada handle label/waypoint yang terekspos saat hanya memilih node.
- Error konsol: 0.

## Akar masalah yang dibuktikan

`rotationHandlePoint(node)` mengembalikan **koordinat dokumen absolut** (`{ x: local.x + box.x, y: local.y + box.y }`), tetapi `NodeItem` merender seluruh isi node di dalam `<g transform="translate(node.position.x node.position.y)">`. Posisi node dengan demikian **ditambahkan dua kali**: untuk node `translate(400 50)`, pangkal garis lokal `x1=70`, ujung `x2=470` (= `70 + 400`); untuk node `translate(600 280)`, `x2=670` dan `y2=252` (= `22 + 280`). Besarnya garis mengikuti posisi node, dan panjang di layar ikut skala zoom. Ini bukan edge, bukan koneksi yang gagal dibersihkan, bukan waypoint, dan bukan ikut terekspor: grup tersebut bertanda `data-gradiol-ui="true"`, dan `lib/utils/export.js:478-483` membuang selector itu dari klon SVG sebelum ekspor.

Perbaikan harus: (a) mengembalikan geometri handle dalam koordinat lokal grup; (b) memakai jarak tangkai **tetap 24px pada layar**, sehingga dibagi `canvas.k`, tidak bergantung zoom maupun pointer; (c) tetap mempertahankan perilaku helper lama `rotationHandlePoint` yang dikunci test U5; (d) membersihkan state sementara koneksi/drag pada pointerup, pointercancel, lostpointercapture, blur, visibilitychange, Escape, perubahan seleksi, dan unmount.

## Perbaikan A1 (terukur)

- `lib/utils/affordance.js`: helper baru `rotationHandleGeometry(node, zoom, screenDistance = 24)` mengembalikan `stemStart`/`knob` dalam koordinat **lokal grup**, dengan jarak dokumen `24 / zoom`. Helper lama `rotationHandlePoint`/`visualRotationHandlePoint` tidak diubah (`test/test-u5-affordance.mjs` tetap hijau).
- `components/nodes/NodeItem.js`: memanggil persis `rotationHandleGeometry(node, canvas.k)`; knob kini berada di atas tengah node dengan tangkai 24px layar. Drag/rotate/resize dilepas saat unmount (batch histori dibatalkan dan kunci node dilepas).
- `components/canvas/Canvas.js` + `lib/stores/canvas.js`: `pointerup` di luar node, `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange`, Escape dan perubahan seleksi mengakhiri pratinjau koneksi; `clearLastPointer()` ditambahkan. Pelepasan pointer capture tidak lagi membatalkan drag/rotate node yang tidak bersangkutan (regresi `p4.rotate.handle` ditemukan dan diperbaiki).
- `lib/utils/edgeValidation.js` + `components/edges/EdgeRenderer.js`: edge tanpa `source`/`target` string valid atau dengan endpoint yang tidak ada dilewati saat menggambar dan dilaporkan sekali di konsol dev tanpa mutasi dokumen tersimpan.
- `components/edges/BaseEdge.js`: `foreignObject` editor label bertanda `data-gradiol-ui="true"` sehingga tidak ikut ekspor.
- `app/globals.css`: latar bilah alat mengambang tidak lagi menelan klik kanvas (`pointer-events: none`, tombol tetap `pointer-events: auto`). Knob putar yang berada 24px di atas node sempat tertutup bilah ini pada node dekat tepi atas; sekarang knob dapat diklik (dibuktikan `hit=circle.editor-rotate-knob`).
- Hasil: `e2e/w13-line.mjs` **130 pass, 0 fail** (sebelumnya 9/109); `test/test-w13-line.mjs` hijau; `e2e/p4-interactions.mjs` **15 pass, 0 fail**; seluruh gerbang A1 lolos (lint 0 error/1 warning lama, build 12 route, unit 105/105, `run-all.mjs` dengan `E2E_STRICT=1`/`E2E_BACKEND=1` sampai akhir tanpa kegagalan, `w10-axe` 0 serious/critical, 0 error konsol, tanpa overflow pada 375/768/1024/1440).

## Cakupan A2

- `e2e/w13-line.mjs`: **130 pass, 0 fail**. Pengukuran mencakup 5 node demo pada zoom 66/100/150 serta tujuh jenis bentuk yang ditambahkan lewat panel nyata (persegi, belah ketupat, elips, aktor, silinder, grup, dan bentuk berputar 15°). Untuk setiap kombinasi diukur: tidak ada garis UI-only `line`/`path` lebih dari 48px, tidak ada yang keluar dari kotak node + 40px, dan tangkai putar 16–30px layar.
- Pembatalan pratinjau: pratinjau memang aktif saat drag (`1`), lalu hilang (`0`) setelah Escape, `pointercancel`, blur jendela, `visibilitychange`, pelepasan dengan koordinat klien negatif di luar jendela, dan perpindahan seleksi. Setelah reload dan pemilihan ulang tetap `0`.
- `test/test-a2-line.mjs`: **5 test murni** — tangkai 24px layar pada zoom 0.1/0.5/0.66/1/1.5/3, koordinat lokal grup (tanpa `position`), rotasi 0/90/180/270/45/−30° dan flip vertikal, input zoom cacat, validasi endpoint, serta edge cacat terdeteksi tanpa mutasi objek.
- Helper putar kini juga mengikuti flip vertikal (memakai `visualHandle(node,'top')`), selaras dengan affordance visual lain.
- Gerbang A2: lint 0 error (1 warning lama), build 12 route, server 3000/3001 direstart dari build terbaru, unit keseluruhan hijau, `run-all.mjs` dengan `E2E_STRICT=1`/`E2E_BACKEND=1` lolos, axe 0 serious/critical, 0 error konsol, tanpa overflow 375/768/1024/1440.
- **Belum teruji:** lepas di luar jendela disimulasikan dengan `pointerup` berkoodinat negatif karena Playwright tidak dapat menggerakkan pointer fisik di luar viewport; flip vertikal diuji secara unit, belum lewat gesture browser.

## Uji manual (5 langkah)

1. Buka `http://localhost:3000/editor/demo`, atur zoom 100%, klik node pertama — handle putar harus berupa lingkaran kecil tepat di atas tengah node dengan tangkai pendek ±24px, bukan garis panjang; knob tetap bisa diklik walaupun berada di bawah bilah alat mengambang.
2. Ganti zoom 66% lalu 150%, klik node yang sama — panjang tangkai di layar harus tetap ±24px.
3. Klik node di posisi kanan/bawah kanvas — ujung garis tidak boleh bergeser mengikuti posisi node.
4. Mulai sambungan dari titik koneksi, tekan `Escape` — pratinjau harus hilang; ulangi dengan melepas di luar jendela.
5. Ekspor SVG dengan node terpilih — berkas tidak boleh memuat `editor-rotate-stem` / `editor-rotate-knob`.

---

## Kelompok B — Tile sidebar dan warna efektif (selesai)

### Akar yang dibuktikan

1. **Tile bertumpuk:** `.editor-shape-grid` sudah `repeat(3, minmax(0, 1fr))`, tetapi `.editor-shape-entry` sebagai grid item tidak memiliki `min-width: 0`. Karena `.editor-shape-label` memakai `white-space: nowrap`, lebar minimum konten entry mengalahkan kolom `1fr`. Probe browser pada 240px mengukur kolom `59.5 / 59.5 / 59.5px`; tombol "Server basis data" masih selebar 78.8px (`left=71.75`, `right=150.55`) dan menimpa "Awan" yang mulai di `left=134.75`. Ini sesuai gejala pengguna, bukan masalah warna atau data.
2. **Tombol panel tersembunyi:** pada 280/320px, `.editor-toolbar-center > *` menyusut menjadi 34px, tombol inline terbungkus menjadi kolom tinggi 314px, dan karena baris alat 2.5rem di-center, tombol "Panel Bentuk" berada di `y=-38.25px` (di luar layar). E2E tidak bisa mengklik tombol itu sampai akar ini diperbaiki.
3. **Swatch putih:** Inspector memanggil `resolveColorForDisplay`, yang hanya menangani satu `var()`, sementara default tema berupa `var(--node-default-fill, var(--surface-elevated))` dan disuntikkan pada `.editor-canvas-surface`, bukan root dokumen. Nilai yang tak terselesaikan jatuh ke `#ffffff` walaupun node tampil gelap.

### Perbaikan

- `app/globals.css`: `.editor-shape-entry` diberi `min-width: 0`; `.editor-shape-button` diberi `width: 100%` sambil tetap `min-width: 0` dan `min-height: 4rem`; label tetap `max-width:100%`, `overflow:hidden`, `text-overflow:ellipsis`, `white-space:nowrap`, dengan `title` nama lengkap dari `Sidebar.js`. Pada ≤1023px, grup toolbar memakai `flex: 0 0 auto` agar bilah menggulir horizontal, bukan terbungkus menjadi kolom tinggi.
- `lib/utils/colorDisplay.js`: `resolveCssColor` mengikuti `var()` bersarang dan fallback inline tanpa menulis ke dokumen.
- `lib/utils/effectiveColors.js` (baru): `resolveNodeColorTokens` meniru urutan `ShapeNode` (gaya tersimpan → `NODE_COLOR_STYLE_MAP` → default bentuk → tema); `resolveEffectiveNodeColors` mengembalikan hex untuk swatch.
- `components/editor/PropertyPanel.js`: resolver membaca `getComputedStyle(.editor-canvas-surface)` sehingga melihat variabel tema yang sama dengan kanvas; `NodeStyleSection` dan `sharedControls.js` memakai `displayValue` hanya untuk tampilan dan menandai "Efektif" bila berbeda dari nilai tersimpan.

### Bukti terukur

- `e2e/w14-tiles.mjs`: **79 pass, 0 fail**, 0 error konsol/page. Mengukur 11 kategori pada 240/280/320px: tiga kolom sama lebar (`max−min ≤ 1px`), setiap tombol minimal 4rem, label tidak keluar dari tile, tidak ada irisan antar-tile dalam satu baris, dan `title` memuat nama lengkap.
- Node baru tanpa `style.fill`/`style.stroke`: swatch Isi `#151517` sama dengan `fill` yang dilukis, swatch Garis `#c9a96e` sama dengan `stroke` yang dilukis; dokumen tersimpan tetap tidak memiliki kedua kunci gaya itu; badge "Efektif" muncul.
- `test/test-b14-tiles.mjs`: 3 test murni untuk `var()` bersarang/default bertingkat, prioritas warna, dan kontrak CSS grid/label. `npm run test:unit` 113/113.
- Gerbang penuh: lint 0 error (1 warning lama), build 12 route, server 3000/3001 direstart, `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` lolos, axe 0 serious/critical, tanpa overflow horizontal 375/768/1024/1440px (ditambah 240/280/320px di w14).

### Uji manual (5 langkah)

1. Buka editor di 240px, klik tombol Panel Bentuk, lalu buka semua kategori — kolom harus tetap tiga dan sama lebar.
2. Ulangi di 280px dan 320px; pastikan tombol Panel Bentuk masih terlihat dan bisa diklik.
3. Pada kategori "Cloud / Jaringan", bandingkan "Server basis data" dengan "Awan"; keduanya tidak boleh saling menimpa, dan tooltip `title` menampilkan nama lengkap.
4. Tambah node tanpa gaya tersimpan, pilih, buka Panel Format → Gaya; swatch Isi/Garis harus menyerupai warna node yang terlihat, bukan putih, dengan label "Efektif".
5. Ubah jendela ke 375/768/1024/1440px; tidak boleh ada penggulir horizontal pada dokumen.

**Belum teruji:** kombinasi tema terang/gelap untuk semua 9 template warna belum diukur satu per satu; pengukuran warna memakai tema default pada dokumen demo. Label sengaja satu baris dengan ellipsis, bukan dua baris, karena satu baris sudah lolos tanpa irisan pada semua lebar yang diuji.

---

## C0 — Pemeriksaan regresi garis (selesai)

- C0 hanya mengaudit template dan menambah test murni; tidak ada perubahan pada geometri handle, edge renderer, atau status sementara. Tidak ada akar garis baru.
- `test/test-c0-templates.mjs` juga memastikan edge pesan urutan memakai `straight`, `sourceHandle`/`targetHandle` eksplisit, dan `markerEnd: arrow`, sehingga tidak ada pratinjau koneksi atau edge cacat yang dibuat diam-diam.
- Gerbang penuh C0 mengulang `w13-line.mjs` (130/0) dan `p4-interactions.mjs` (15/0) melalui `run-all`; keduanya tetap 0 fail. `w10-axe` tetap 0 serious/critical dan 0 error konsol.
- Akar garis yang ditemukan saat gerbang C0 bukan regresi A/B: hover node melukis `--accent` di atas outline, sehingga `w14-tiles` bisa mengukur warna hover sebagai warna garis. Pengujian kini menjauhkan pointer terlebih dahulu; geometri dan warna tersimpan tidak diubah. `colorToHex` juga diperbaiki untuk token hex 8 digit agar swatch tidak lagi jatuh ke putih.
- **Uji manual:** (1) pilih node di editor demo zoom 100%; (2) pastikan tidak ada garis aksen panjang; (3) buat dua kotak aktivasi untuk pesan urutan dan hubungkan; (4) tekan Escape saat menarik koneksi; (5) reload dan pilih ulang node — tidak boleh muncul garis sisa; (6) arahkan kursor ke node lalu jauhkan dan pastikan garis kembali ke warna aslinya.
- **Belum teruji:** C0 tidak menguji pesan urutan di browser; bukti C0 berupa unit murni, sedangkan bukti browser ada di A1/A2 dan akan diperluas di C5. Perilaku hover pada semua jenis bentuk belum diukur satu per satu.

---

## C1 — Regresi garis setelah isi template ditulis ulang (selesai)

- C1 hanya mengganti isi sembilan template; geometri handle, edge renderer, dan status sementara tidak diubah. Tidak ada akar garis baru.
- Pesan urutan sekarang benar-benar memakai 6 edge `straight` berlabel dengan `markerEnd: arrow`. `test/test-c1-templates.mjs` membuktikan setiap ujung pesan memiliki `y` sama (horizontal), kotak aktivasi `16×28` tidak saling beririsan, dan pasangan lifeline↔aktivasi tetap boleh beririsan sesuai keputusan C0.
- Urutan node flowchart sengaja diubah agar lima node pertama yang dipakai `w13-line.mjs` masih berada di area kanvas yang dapat diklik pada zoom 150%; ini menghindari node yang tertutup panel samping. Tidak ada asersi `w13` yang dilemahkan.
- Gerbang penuh C1 mengulang `w13-line.mjs` (130/0) dan `p4-interactions.mjs` (15/0) melalui `run-all`; `w10-axe` tetap 0 serious/critical dan 0 error konsol. `p5-edges` (12/0), `p7-view` (14/0), dan `p11l-control-matrix` (54/0) juga hijau setelah penyesuaian state uji yang dijelaskan di `PROGRESS.md`.
- **Uji manual:** (1) buka editor demo dan pilih edge berlabel “Ya”/“Tidak”, lalu ubah rutenya—tidak boleh ada garis UI panjang; (2) zoom 66/100/150% dan pastikan tangkai putar tetap dekat node; (3) buka template urutan dan periksa enam pesan horizontal tidak bersilang di luar lifeline; (4) tekan Escape saat menarik koneksi baru pada template flowchart; (5) reload dan pastikan tidak ada garis sisa.
- **Belum teruji:** pesan urutan belum diverifikasi satu per satu di browser pada C1 (dijadwalkan C5); perilaku hover keluarga bentuk baru (wireframe/BPMN) belum diukur satu per satu.

---

## C2 — Regresi garis pada pratinjau (selesai)

- C2 tidak mengubah renderer kanvas, geometri tangkai, perilaku drag, maupun status sementara. Akar garis aneh A tetap tertutup oleh A0–A2 dan tidak muncul kembali di `w13` maupun `p4`.
- Akar garis pada thumbnail lama: edge digambar dari pusat node ke pusat node sehingga garis menembus bentuk dan teks; marker crow’s foot tidak ikut dirender; stroke 1px dan warna latar/node hampir sama membuat garis tampak menyatu. C2 memetakan anchor ke tepi node memakai handle tersimpan atau arah ke pusat node lain, memakai stroke 1,25px, marker `arrow`/`crowfoot-*` dari registry yang sama dengan editor, dan knock-out di belakang setiap label.
- `test/test-c2-thumbnails.mjs` memastikan path bentuk dan path marker tiap template sama persis dengan `getShapePath`/`EDGE_MARKER_SHAPES`, semua node berada di dalam padding 12%, dan fallback shape tak dikenal tetap aman. Tidak ada asersi lama yang dihapus atau dilemahkan.
- Gerbang penuh C2 mengulang `w13-line.mjs` (130/0), `p4-interactions.mjs` (15/0), dan `p5-edges.mjs` (12/0) melalui `run-all`; `w10-axe` tetap 0 serious/critical dan 0 error konsol. Pengukuran delapan kartu landing pada tema gelap/terang menunjukkan 0 label bertumpang tindih dan seluruh batas node berada di dalam bingkai.
- **Uji manual:** (1) buka kartu ERD dan pastikan garis berhenti di tepi entitas, bukan menembus teks; (2) periksa ujung crow’s foot pada tiga relasi ERD; (3) buka kartu jaringan dan pastikan panah tidak tertutup node; (4) perbesar kartu BPMN dan pastikan dua cabang akhir tetap terpisah; (5) bandingkan kartu yang sama pada tema gelap dan terang—garis harus tetap terlihat tanpa glow.
- **Belum teruji:** ketajaman pada layar berdensitas tinggi dan printer belum diukur; perilaku garis saat dokumen pengguna memuat waypoints/orthogonal kompleks belum dipetakan satu per satu di thumbnail (fallback straight dipakai).

---

## C3 — Regresi garis setelah perubahan kartu landing (selesai)

- C3 tidak menyentuh renderer kanvas, edge, waypoint, maupun logika seleksi; satu-satunya pergerakan visual adalah `translateY(-2px)` pada pratinjau kartu saat hover/fokus, dan itu diukur sebagai `matrix(1, 0, 0, 1, 0, -2)`, bukan pergeseran edge kanvas.
- `e2e/c3-landing.mjs` mengukur delapan pratinjau pada 1440px: rasio bingkai 1,60 dan tidak ada pratinjau yang terpotong oleh kartu; 0 error konsol pada 1440/768/375. Chip filter hanya menyembunyikan/menampilkan kartu, bukan mengubah DOM SVG di dalamnya.
- Gerbang penuh C3 mengulang `w13-line.mjs` (130/0), `p4-interactions.mjs` (15/0), `p5-edges.mjs` (12/0), `w7-edges.mjs` (23/0), dan `w14-tiles.mjs` (79/0) melalui `run-all`; `w10-axe` tetap 0 serious/critical. Tidak ada asersi lama yang dilemahkan.
- **Uji manual:** (1) arahkan mouse ke kartu “Diagram alur” dan pastikan hanya pratinjau yang naik 2px, gaung/garis kanvas tidak ikut bergeser; (2) tekan Tab ke kartu ERD dan bandingkan posisi garis di pratinjau sebelum/sesudah fokus; (3) ganti filter ke `Data` lalu kembali ke `Semua` dan pastikan garis ERD identik; (4) kecilkan ke 375px dan pastikan tidak ada garis yang keluar dari bingkai kartu; (5) tekan Enter pada kartu dan pastikan editor terbuka tanpa garis pratinjau koneksi.
- **Belum teruji:** transisi pada perangkat sentuh fisik dan layar berdensitas tinggi belum diukur; efek `prefers-reduced-motion` hanya dibuktikan lewat aturan CSS, bukan pengujian dengan preferensi OS sungguhan.

---

## C4 — Regresi garis setelah perubahan dashboard (selesai)

- C4 tidak menyentuh renderer kanvas, geometri tangkai, waypoint, edge, maupun status sementara. Perubahan terbatas pada permukaan dashboard, pemilihan template, dan kapan thumbnail diminta; tidak ada akar garis baru.
- Pratinjau dokumen nyata tetap memakai `renderDiagramThumbnail` yang sama dengan C2: garis berhenti di tepi node, marker crow's foot dan panah diambil dari registry yang sama dengan editor, serta knock-out melindungi label. Fallback ikon hanya muncul bila SVG benar-benar gagal dibuat, bukan dengan menggambar garis pengganti.
- E2E C4 membuktikan template ERD yang diterapkan dari dialog menghasilkan 4 node dan 3 sambungan yang benar-benar tampil di editor (sesuai meta kartu), dan sambungan keempat tidak muncul sebagai sisa pratinjau koneksi. Tidak ada garis aksen panjang dari fokus kartu: `is-active` hanya menambah `box-shadow` inset 1px pada batas kartu.
- Gerbang penuh C4 mengulang `w13-line.mjs` (130/0), `p4-interactions.mjs` (15/0), `p5-edges.mjs` (12/0), `w7-edges.mjs` (23/0), dan `w14-tiles.mjs` (79/0) melalui `run-all`; `w10-axe` tetap 0 serious/critical dan 0 error konsol. Tidak ada asersi lama yang dilemahkan.
- **Uji manual:** (1) buka dialog "Diagram baru" dari baris ringkas dan pastikan fokus/Tab pada kartu tidak menarik garis di kanvas; (2) terapkan ERD dan periksa tiga relasi crow's foot berhenti di tepi entitas; (3) buka dokumen hasil impor dan pastikan tidak ada garis pratinjau koneksi yang tertinggal; (4) zoom 66/100/150% pada editor hasil template dan pastikan tangkai tetap dekat node; (5) reload editor dan pastikan tidak ada sambungan sementara tersisa.
- **Belum teruji:** ketajaman pada layar berdensitas tinggi dan perilaku waypoints kompleks pada thumbnail dokumen pengguna belum dipetakan satu per satu; pembuktian C4 mengandalkan Edge headless pada tema yang dipakai akun uji.


---

## C5 — Regresi garis setelah test template (selesai)

- C5 tidak menyentuh renderer kanvas, geometri tangkai, waypoint, edge, marker, maupun status sementara. Tidak ada akar garis baru; perubahan hanya menambah uji dan tangkapan.
- `test/test-c5-templates.mjs` mengulang pemeriksaan C2 untuk kesembilan template pada dua palet: skala positif dan dibatasi 4, padding 12% pada kedua sumbu, tiap node berada di dalam batas padding, jumlah node/sambungan sesuai registry, dan tidak ada `undefined`, `NaN`, gradien, glow, atau `filter=` pada SVG. Kontras memakai batas terukur 3:1 untuk node/aksen/sambungan terhadap latar dan 4,5:1 untuk teks serta tulisan aksen.
- `e2e/c5-templates.mjs` mengukur knock-out pada 31 label yang benar-benar tampil (orgchart 10, network 7, wireframe 5, erd 4, bpmn 4, mindmap 1); flowchart dan sequence sengaja tidak menampilkan label kecil, sehingga knock-out tidak relevan. Tidak ada pasangan label yang bertirisan dan semua node berada dalam 10%–90% bingkai pratinjau.
- Gerbang penuh C5 mengulang `w13-line.mjs` (130/0), `p4-interactions.mjs` (15/0), `p5-edges.mjs` (12/0), `w7-edges.mjs` (23/0), `w8-waypoints.mjs` (39/0), dan `w14-tiles.mjs` (79/0) melalui `run-all`; `w10-axe` tetap 0 serious/critical dan 0 error konsol. Tidak ada asersi lama yang dilemahkan.
- Tangkapan editor dengan node terpilih dibuat pada zoom 66/100/150% untuk tema gelap dan terang pada lebar 1440 dan 375px (12 berkas), sehingga posisi garis aksen 1px dapat dibandingkan tanpa mengubah dokumen.
- **Uji manual:** (1) buka editor hasil template, pilih node, lalu bandingkan tangkapan `editor-terpilih-*.png` pada 66/100/150%; (2) pastikan garis pratinjau kartu berhenti di tepi node dan tidak menembus label; (3) muat ulang editor dan pastikan tidak ada sambungan sementara; (4) bandingkan pratinjau gelap dan terang pada `landing-templat-*.png`; (5) jalankan `w13-line.mjs` dan `w8-waypoints.mjs` setelah gerbang C5.
- **Belum teruji:** ketajaman pada layar berdensitas tinggi, waypoints buatan pengguna dengan banyak tikungan, dan perangkat sentuh fisik belum dipetakan satu per satu. Bukti C5 mengandalkan Edge headless dan tema yang diatur eksplisit oleh runner.

