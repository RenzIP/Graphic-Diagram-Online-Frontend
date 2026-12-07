# F3 Edge UX — Laporan Diagnosis (E0)

Tanggal: 2026-12-04
Ruang lingkup: fase E0–E3 pada `gradiol-editor-upgrade.md`.
Batasan yang dipatuhi: backend dev saja, tanpa migrasi, tanpa dependency baru,
DSL tetap round-trip dua arah, diagram lama tampil identik.

## 1. Akar masalah hit-area / segmen pendek

Bukti kode sebelum perubahan:

- `components/edges/EdgeHandleRenderer.js:244` menghitung `scale = 1 / canvas.k`.
- Lingkaran hit-test waypoint dan tombol tambah memakai `r={11 * scale}`
  (`:288`, `:321`), sedangkan lingkaran visual `r={5 * scale}` (`:289`, `:326`).
  Artinya secara desain hit-area memang ±11 px layar dan **tidak** mengecil
  mengikuti panjang segmen.
- Namun `getWaypointAddPoints(geometry, waypoints, bundle, 1)` dipanggil dengan
  `minDistance = 1` satuan diagram (`:264`). Pada zoom rendah 1 satuan diagram
  jauh di bawah 1 px layar, sehingga tombol `+` di tengah segmen pendek tetap
  dirender dan pusatnya bisa berada di dalam lingkaran hit waypoint.
- Urutan render menaruh seluruh `addPoints` sebelum `waypoints` (`:270` vs
  `:295`). Handle geser memang menang pada area tumpang tindih, tetapi sisa
  area `+` menjadi sangat tipis/hilang pada segmen yang lebih pendek dari
  ±2× radius hit. Akibatnya penambahan titik terasa "tidak kena", dan geser
  terasa kasar karena pointer sering jatuh ke permukaan yang salah.
- Drag waypoint menulis `documentStore.updateEdge` langsung pada setiap
  `pointermove` (`:84-91`) tanpa koalesensi frame. Commit histori sudah benar
  (`beginBatch`/`endBatch`/`cancelBatch`), tetapi frekuensi tulis store masih
  mengikuti event pointer, bukan frame.

Kesimpulan: masalah bukan pada radius visual yang mengecil, melainkan pada
(a) ambang jarak `+` yang tidak diskalakan ke piksel layar, (b) tidak ada
pemisahan eksplisit lapisan hit/visual, dan (c) frekuensi tulis drag.

## 2. Context menu edge — kondisi awal

`lib/editor/commands.js:97` hanya memuat:

`Potong, Salin, Tempel, Hapus, Pilih tipe yang sama, Edit teks`, lalu 7 gaya
routing dan `Reset rute otomatis`.

Yang belum ada untuk edge:

- Efek: Sketsa, Bayangan, toggle `Garis bergerak` (field sudah ada di
  inspector), Ikuti Ujung, penempatan label otomatis.
- Susun: z-order edge (front/back/step) — command node sudah ada tetapi hanya
  bekerja pada node.
- Sunting: Duplikat edge, Salin/Tempel gaya edge, Edit tautan edge, Kunci edge.
- Hapus: konfirmasi memakai `Modal`, bukan `window.confirm`.

Fondasi yang sudah aman dipakai ulang:

- `getAnimatedEdgePatch` + toggle `Garis bergerak` di
  `components/editor/inspector/EdgeSection.js:103` — **tidak** membuat toggle
  baru, hanya menampilkan command yang sama di context menu.
- `moveNodeOrder`/`stepNodeOrder` dan `buildReplaceDocumentMessage` untuk
  z-order (dipakai ulang untuk edge).
- Clipboard gaya F4a (`STYLE_CLIPBOARD_KEY`) untuk node; edge ditambahkan
  sebagai varian payload tanpa mengubah format node.
- `components/ui/Modal.js` untuk konfirmasi hapus.

## 3. Rencana implementasi

### E1 — hit-area dan drag

1. Modul murni `lib/utils/edgeHandles.js`:
   - `EDGE_HANDLE_HIT_RADIUS_PX = 12` (dalam rentang wajib 10–14 px),
   - `EDGE_HANDLE_VISUAL_RADIUS_PX = 5`,
   - `EDGE_HANDLE_MIN_GAP_PX = 14`,
   - `edgeHandleRadii(scale)` mengembalikan radius diagram yang selalu ≥ 12 px
     layar untuk skala berapa pun.
2. `EdgeHandleRenderer` memakai helper tersebut; lingkaran transparan adalah
   hit-test, lingkaran kecil adalah visual.
3. `getWaypointAddPoints` dipanggil dengan jarak minimum yang sudah dikonversi
   ke satuan diagram (`EDGE_HANDLE_MIN_GAP_PX * scale`), sehingga tombol `+`
   yang akan menabrak waypoint pada segmen pendek tidak dirender.
4. Lapisan render eksplisit: `add` sebelum `drag` (handle geser selalu di atas).
5. Drag waypoint dan label memakai `createFrameScheduler`; `flush()` sebelum
   `endBatch()` agar titik akhir tidak hilang; `cancel()` saat batal.
6. `touch-action: none` dipertahankan.

### E2 — context menu setara draw.io

Menambah command edge (semua `menuHidden: true`, tampil lewat context menu):

- `edge.sketch` — filter `feTurbulence` + `feDisplacementMap` per edge.
- `edge.shadow` — drop-shadow pada jalur edge.
- `edge.animated` — memakai `getAnimatedEdgePatch` yang sudah ada.
- `edge.followEnd` — waypoint ikut bergeser saat node ujung dipindah.
- `edge.labelAuto` — mematikan/menghidupkan anti-tabrakan label.
- `edge.lock` / `edge.unlock` — field `locked` edge.
- `edit.duplicate` diperluas ke edge (source/target sama, waypoint ikut).
- `edit.copyStyle` / `edit.pasteStyle` diperluas ke edge; `pasteStyle` tetap
  tampil tetapi disabled + tooltip saat clipboard gaya kosong.
- `edit.editLink` diperluas ke edge lewat input inline di `BaseEdge`.
- `arrange.front/back/stepUp/stepDown` diperluas ke edge; context menu edge
  menampilkan urutan Ke Depan → Pindahkan ke Depan → Kirim Mundur → Ke Belakang.
- Hapus lewat `Modal` konfirmasi di `Toolbar`.

Semua field baru bersifat opsional dan aditif. `toDocumentView` dan
`fromApiDocument` diperluas pada `view.routing`; merger DSL sudah mempertahankan
field edge lama karena menggunakan spread objek edge existing.

### E3 — pengujian

- Unit: radius hit tidak mengecil (termasuk skala ekstrem), `+` hilang pada
  segmen pendek yang bertumpuk, urutan registry context menu edge, round-trip
  field edge baru, follow-end menggeser waypoint, duplikat edge, clipboard gaya
  edge, z-order edge.
- E2E: segmen pendek (drag + tambah titik), setiap item context menu baru,
  regresi F3 lama (5 gaya routing, radius/kelengkungan, label anti-tabrakan).
- Gerbang: lint, build, seluruh unit test, `E2E_STRICT=1 E2E_BACKEND=1
  node e2e/run-all.mjs`, axe 0 serious/critical, nol error console.

## 4. Hasil implementasi dan pengujian (E1–E3)

Bagian ini diperbarui pada akhir E3 dengan hasil yang benar-benar dijalankan.
Klaim "selesai" hanya diberikan untuk hal yang dijalankan.

### E1 — hit-area dan drag (commit `fdbf7ce`)

- Modul murni `lib/utils/edgeHandles.js`: `EDGE_HANDLE_HIT_RADIUS_PX = 12`,
  `EDGE_HANDLE_VISUAL_RADIUS_PX = 5`, `EDGE_HANDLE_MIN_GAP_PX = 14`, dan
  `edgeHandleRadii(scale)` yang menjaga radius diagram selalu ≥ 12 px layar
  pada zoom berapa pun.
- `EdgeHandleRenderer` memakai helper itu; tombol `+` memakai ambang
  `EDGE_HANDLE_MIN_GAP_PX * scale` sehingga tidak lagi muncul di segmen yang
  akan menabrak waypoint; urutan render `add` sebelum `drag`; drag waypoint
  dan label lewat `createFrameScheduler` dengan `flush()` sebelum `endBatch()`.
- Unit baru `test/test-f3-edge-hitarea.mjs` (radius pada skala ekstrem,
  tombol `+` hilang pada segmen pendek). Regresi F3 lama tetap lulus:
  `w7-edges` 23/0 dan `w8-waypoints` 39/0 pada gerbang akhir.

### E2 — context menu setara draw.io (commit `0434427`)

- Command baru, semua `menuHidden: true` dan tampil lewat context menu:
  `edge.sketch`, `edge.shadow`, `edge.animated`, `edge.followEnd`,
  `edge.labelAuto`, `edge.lock`/`edge.unlock`. `edit.duplicate`,
  `edit.copyStyle`, `edit.pasteStyle`, `edit.editLink` dan `arrange.*`
  (front/back/stepUp/stepDown) kini bekerja pada edge; `pasteStyle` disabled +
  tooltip saat clipboard kosong; hapus memakai `Modal` konfirmasi di Toolbar.
- Field edge baru (`sketch`, `shadow`, `followEnd`, `labelAuto`, `link`,
  `locked`) opsional dan aditif di `view.routing` (`toDocumentView` /
  `fromApiDocument`); merger DSL memakai spread objek edge lama, jadi diagram
  lama round-trip tanpa perubahan. Tidak ada perubahan tipe id shape.
- `EdgeRenderer` menghormati `labelAuto === false`; `EdgeHandleRenderer`
  menyembunyikan seluruh handle pada edge terkunci; `updateNode` menggeser
  waypoint edge `followEnd` lewat `shiftFollowEndWaypoints` saat node ujung
  berpindah; item context menu nonaktif kini bergaya `:disabled` di
  `globals.css`.

### E3 — pengujian

- Unit baru `test/test-f3-edge-menu.mjs`: round-trip field edge baru, urutan
  registry context menu edge, duplikat/clipboard gaya/z-order edge, follow-end.
- E2E baru `e2e/w15-edge-menu.mjs`: **34 pass / 0 fail** — setiap item
  context menu edge baru terbukti di browser, modal konfirmasi hapus, dan
  regresi routing/label F3 lama.
- `e2e/p11l-control-matrix.mjs` menyesuaikan E2: klik toolbar delete kini
  diikuti klik `editor-delete-confirm` sebelum menghitung. Empat kegagalan
  awal adalah efek berantai modal yang tertinggal, bukan regresi; setelah
  penyesuaian: **54 pass / 0 fail, 1 skip**.
- `test/test-f7-polish.mjs` memakai konteks lengkap (termasuk edge) pada
  audit registry command; `test/test-w3-dashboard.mjs` memakai tanggal
  relatif agar tidak bergantung pada tanggal saat test dijalankan.
- Gerbang penuh setelah seluruh perubahan E0–E3 dan tugas W16:
  lint **0 error** (1 warning lama `postcss.config.mjs`); `next build`
  12 rute sukses; `node --test` **188 pass / 0 fail**;
  `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` **seluruh suite 0 gagal**
  (termasuk w10-axe 41/0, w15 34/0, w16 6/0, p11l 54/0, p11m 28/0,
  oauth-smoke 14/0); nol page error pada audit; `npm run shots`
  **102 berkas, 0 masalah**.

### Yang tetap jujur belum teruji

- Rasa interaktif ("seperti draw.io"): jarak menu, urutan item, dan enaknya
  drag handle hanya bisa dinilai manusia; bukti otomatis hanya membuktikan
  ukuran hit ≥ 12 px dan tidak mengecil saat zoom.
- `edge.followEnd` diuji lewat unit + pemeriksaan store; drag nyata dengan
  banyak edge follow-end secara bersamaan belum diuji.
- Perangkat sentuh dan pembaca layar fisik belum diuji pada handle edge baru.
- oauth-smoke memakai klien OAuth dev lokal (client id ada di env backend,
  bukan di repo) dan hanya membuktikan redirect/port, bukan login penuh
  ke provider.
