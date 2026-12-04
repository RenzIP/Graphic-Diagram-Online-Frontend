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

## 4. Hal yang belum teruji pada laporan ini

Bagian ini diperbarui lagi di akhir E3 dengan hasil nyata. Klaim "selesai"
hanya diberikan untuk hal yang benar-benar dijalankan.
