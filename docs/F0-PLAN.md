# F0 — Audit & Rencana (mode Plan) — GradiOl Editor

**Status:** Fase V selesai di commit `a8b10cd`, branch `editor-upgrade`. Audit F0 tidak mengubah file aplikasi apa pun. Sumber aturan: `gradiol-editor-upgrade.md` (Bagian 0, **1 aturan global**, **3.1 aturan khusus Fase F**, F0–F7, Bagian 4–5) dan Bagian 1 aturan mutlak `gradiol-luxury-redesign-prompt.md`.

**Catatan verifikasi:** tidak ada screenshot yang diambil dan tidak ada browser/screenshot tool di harness ini. Saya **tidak mengklaim** pemeriksaan visual 1440/768px, dark/light, atau kontras AA. Semua temuan di bawah berasal dari pembacaan kode (statik), bukan pengujian runtime.

---

## KEPUTUSAN PERSETUJUAN F0 (dari User)

Rencana F0 disetujui dengan keputusan mengikat berikut:

1. `type:'bezier'` **didaftarkan sebagai alias resmi**, tanpa perubahan render.
2. **Waypoint user lebih prioritas daripada A***. "Reset rute" menghapus field `waypoint`/`waypoints`. Hasil A* **tidak ditulis** ke data.
3. **Posisi label dan waypoint bersifat visual-only** (tidak masuk sintaks DSL). Properti visual yang sudah ada **tidak boleh tertimpa** oleh DSL apply.
4. Bug `node.color` ↔ `style.color` saat reload API **ditunda**, tidak diperbaiki dulu.
5. Batas zoom **disamakan ke 5** di semua tempat.
6. `dagre`/`elkjs` dan `jspdf`: **tanya ulang dengan alasan tertulis saat F5/F6**. Tanpa dependency baru sampai F1 selesai.

Keputusan ini mengubah rencana teknis di bawah sebagai berikut:
- F3: alias `bezier` masuk registry (bukan migrasi data); precedence waypoints user di `geometry.js` sebelum A*; "reset rute" = hapus field waypoint; A* tetap komputasi murni; DSL menjadi lossy secara sengaja untuk properti visual, dan merger harus melindungi field visual yang sudah ada.
- F4: perbaikan bug `node.color` **tidak** dilakukan.
- F1/F2/F3: clamp zoom disatukan ke `5`.
- F5/F6: bahasan dependency menjadi "tanya ulang", bukan persetujuan.

---

## 1. Mesin render & struktur state (ringkasan)

- **Custom React + SVG**, bukan library diagram. Tidak ada React Flow / Konva / D3 / mxGraph di `package.json:12-21`.
- Root SVG: `components/canvas/Canvas.js:191` dengan group pan/zoom `<g transform="translate(x y) scale(k)">` di `:193`.
- Urutan layer di `app/(app)/editor/[id]/page.js:184-188`: `<EdgeRenderer />` → `<NodeRenderer />` → `<EdgeHandleRenderer />` (stub, return `null` di `components/edges/EdgeHandleRenderer.js:3-5`).
- State: `lib/stores/base.js` (store external sederhana: `subscribe/get/set/update`), dipakai `document`, `selection`, `canvas`, `history`, `preferences`, `collaboration`. React hook di `hooks/useStore.js:5-6`.
- `documentStore` = `{nodes:[], edges:[]}`; tiap mutator lokal → history snapshot + WS broadcast; remote twin tanpa history/broadcast.

---

## 2. Fokus 1 — Edge: path, tipe, data, label

### 2.1 File & fungsi pembentuk path

Semua matematika ada di `lib/utils/geometry.js` (export `:1403-1425`). Entry point:

`getEdgeGeometry(sourceNode, targetNode, edge = {}, bundle = {index,total}, allNodes = [])` — `geometry.js:1239-1401` →返回 `{source, target, sourceHandle, targetHandle, path, midPoint}` (`:1400`).

Alur: self-loop short-circuit (`:1246-1263`, cubic kanan→bawah hardcode) → anchor stabil `getStableEdgeAnchors` (`:1174-1237`) → marker padding (`:1276-1301`) → obstacle routing hanya untuk `type:'step'` (`:1305-1352`) → dispatch tipe (`:1357-1398`).

| Fungsi | Peran | Lokasi |
|---|---|---|
| `getSmoothPath` | cubic Bezier, jarak kontrol 20–60, bundle offset 24 | `:289-332` |
| `getStraightPath` | `M…L`, bundle 14 | `:334-352` |
| `getOrthogonalPath` + `buildOrthogonalPath` | siku + sudut bulat radius 8 | `:932-977`, `:805-925` |
| `getSmoothPolyline` | polyline sudut bulat radius 32 (waypoints) | `:690-755` |
| `getStraightPolyline` | polyline lurus, buang titik hampir segaris | `:358-378` |
| `getBezierMidpoint` / `getStraightMidpoint` / `getPolylineMidpoint` | posisi label | `:982-1009`, `:761-792` |
| `routeOrthogonalGrid` | A* grid, **aktif** lewat `getCachedRoute` | `:544-683`, `:51-61` |
| `routeAroundObstacles` | visibility-graph A*, **tidak dipakai** di produksi (cache caller selalu `orthogonal=true`) | `:419-510` |
| `getShapePerimeterPoint` | anchor mengikuti siluet shape | `:1029-1141` |

Pemanggil `getEdgeGeometry`: `components/edges/BaseEdge.js:25`, `components/canvas/Minimap.js:65`, `test/test-geometry.mjs` (beberapa tempat). Marker digambar per-edge di `BaseEdge.js:144-184` dengan ID `marker-end-${edge.id}` / `marker-start-${edge.id}`.

### 2.2 Tipe edge yang ada

- Registry: `EDGE_TYPES = [default(Bezier), straight, step]` di `lib/utils/constants.js:28-32` — **tidak diimpor siapa pun** (mati).
- Inspector hardcode 3 opsi yang sama: `PropertyPanel.js:225-230`.
- Geometry: `type = edge.type || 'default'`; nilai tak dikenal **jatuh ke Bezier** (`geometry.js:1305,1357-1398`).
- Template mindmap memakai `type:'bezier'` (`lib/utils/templates.js:377-382`). **Keputusan F0:** didaftarkan sebagai alias resmi `bezier → default`, tanpa perubahan render.
- DSL: `lib/dsl/transformer.js:66-73` **selalu** men-set `type:'step'`; ASCII import juga `step` (`lib/ascii/parser.js:229-234`).
- Tidak ada opsi curved-orthogonal, ER routing, rounded-vs-sharp, jump line, atau tipe per-edge selain itu.

### 2.3 Data edge tersimpan

| Field | Default saat rendah | Sumber |
|---|---|---|
| `id, source, target` | wajib | `document.js:19-21,70-72` |
| `type` | `'default'` di geometry; `'step'` dari DSL/ASCII | `geometry.js:1305`, `transformer.js:71` |
| `label` | `''` | `BaseEdge.js:38` |
| `sourceHandle, targetHandle` | auto sisi terdekat (`top/right/bottom/left`) | `geometry.js:1174-1236` |
| `markerEnd` | `'arrow'` (juga dapat padding anchor) | `BaseEdge.js:31`, `geometry.js:1278` |
| `markerStart` | none | `BaseEdge.js:32` |
| `style.stroke` | `var(--text-muted)` | `BaseEdge.js:27` |
| `style.strokeWidth` | `2` (+1 saat selected) | `BaseEdge.js:28` |
| `style.strokeDasharray` | `'none'` / `'5,5'` saat animated | `BaseEdge.js:29` |
| `animated` | false | `BaseEdge.js:82` |
| `waypoints` | tidak ada; array `{x,y}` | `geometry.js:1312,1357-1371` |
| **posisi label** | **tidak ada field** | — |

Contoh: demo `document.js:95-98`, flowchart `templates.js:68-73`, ERD `templates.js:155-161`, mindmap `templates.js:377-382`, edge baru `NodeItem.js:134-143`.

**Penting — persistensi terbagi** (`lib/stores/document.js:5-86`):
- `content.edges` hanya menyimpan `id, source, target, label, type` (`:18-24`).
- `view.routing[edgeId]` menyimpan `waypoints, animated, style, markerStart, markerEnd, sourceHandle, targetHandle` (`:37-45`), direstore di `:68-83`.
- Setiap field edge baru **wajib** ditambahkan ke *kedua* arah mapping atau akan hilang saat save/reload API.

Marker yang dikenal renderer: `none, arrow, arrowclosed, diamond, circle, arrowopen` (`BaseEdge.js:10-16`). `arrow` dan `arrowclosed` identik; tidak ada block arrow, oval, atau crow's foot; start marker memakai `orient="auto"` sehingga arahnya tidak benar-benar terbalik.

### 2.4 Posisi label

- `BaseEdge.js:38-39`: lebar = `max(32, label.length * 6.5 + 12)` murni hitungan karakter, tanpa font metrics.
- Normal: `<rect>` + `<text>` di `midPoint` (`:118-141`), font 11px.
- Inline edit: `<foreignObject x={midPoint.x-48} … width="96">` (`:105-117`) — bisa lebih sempit dari label tampilan.
- `midPoint` berasal dari: cubic t=0.5 (Bezier), arithmetic midpoint (straight — bisa melenceng saat bundle offset), polyline half-arc-length (waypoints/step), dan hardcode di self-loop (`geometry.js:1254`, bukan midpoint kurva sebenarnya).
- **Anti-tabrakan: tidak ada.** Tidak ada pengecekan terhadap label lain, node, marker, atau viewport. Bundle hanya memisahkan garis, bukan label. Sesuai keluhan `Email` vs `Google atau GitHub`.

### 2.5 Koneksi & reconnect

- Dot koneksi 4 sisi di `NodeItem.js:177-190` → `startConnection` (`canvas.js:19-23`) → preview `Canvas.js:168-203` (selalu Bezier, abaikan tipe akhir) → drop di `NodeItem.js:123-147`.
- Reconnect: circle ujung di `BaseEdge.js:85-103` → `startConnection(..., modifyingEdgeId, isReversed)` → patch `source/sourceHandle` atau `target/targetHandle` di `NodeItem.js:128-132`. Waypoint tidak di-re-anchor.
- Klik-untuk-connect tidak ada (README mengklaimnya).

### 2.6 Gap F3

| Kebutuhan F3 | Status | Catatan |
|---|---|---|
| Routing lurus/ortogonal/melengkung/ER | Sebagian | 3 tipe + alias `bezier`; ER & curved-orthogonal belum; registry mati |
| Titik tetap + mengambang | Sebagian | 4 sisi + auto perimeter; belum titik tambahan/rasio tersimpan |
| Waypoint edit, reset rute | Belum | Dikonsumsi geometry, tapi A* **menimpa** waypoints user di `geometry.js:1350-1351`; UI stub. **Keputusan:** waypoint user menang; reset = hapus field; A* tidak ditulis ke data |
| Arrowhead lengkap + crow's foot | Sebagian | 5 token, tanpa block/oval/crow's foot/ukuran; start marker salah arah |
| Solid/dashed/dotted, tebal 1–8, warna | Sebagian | Ada; cap/join hardcode round; opasitas & sudut belum |
| Sudut membulat tersimpan | Belum | Radius 8/32 hardcode |
| Jump line | Belum | Tidak ada |
| Label geser + anti-tabrakan | Belum | Midpoint only; tanpa field & collision pass. **Keputusan:** visual-only, tidak masuk DSL |
| Hindari node | Sebagian | Hanya `step` + node lain, padding 28; edge/label bukan obstacle |
| Self-loop rapi | Sebagian | Cubic hardcode, abaikan semua properti |

**Risiko DSL:** `merger.js:107-115` mempertahankan field tambahan lewat `{...existing}`, tapi `transformer.js` memaksa `type:'step'`, dan `computeSyncStatus` (`merger.js:138-160`) hanya membandingkan teks serial. **Keputusan:** properti visual yang ada harus dilindungi dari DSL apply; DSL tetap sengaja lossy untuk properti visual.

---

## 3. Fokus 2 — Inspector node & edge vs F3/F4

### 3.1 Yang ada sekarang (`components/editor/PropertyPanel.js`)

- Hanya `selection.nodes[0]` (`:28`) dan `selection.edges[0]` (`:29`) yang ditampilkan; cabang node menang atas edge (`:44-259`).
- Tab node: `style`, `text`, `arrange` (`:46-52`).
- **Style node:** Isi (`:59`), Gradien + arah + warna awal/akhir (`:65-83`), Batas warna/ketebalan/jenis (`:95-112`), Bayangan warna/blur/opasitas/offset X/Y (`:121-145`), Opasitas objek (`:155`).
- **Text node:** Label (`:163`), Jenis font (`:167`), Ukuran (`:176`), Warna (`:180`), B/I/U (`:186-188`).
- **Arrange node:** X/Y (`:197,201`), Lebar/Tinggi (`:205,209`), Bawa ke depan / Kirim ke belakang (`:213-214`), Kunci posisi (`:216`).
- **Edge (tanpa tab):** Tipe edge (`:226-230`), Warna garis (`:235`), Ketebalan 1–10 (`:245`), Gaya garis (`:249-253`), Garis bergerak (`:257`). Label edge **hanya** inline di `BaseEdge.js:105-117`; marker tidak ada di inspector.
- **Empty state:** hanya teks `Pilih node atau edge untuk melihat propertinya.` (`:265`) — tidak ada panel kanvas/dokumen.

### 3.2 Status vs F4 (ringkas)

| Grup | Ada | Sebagian | Belum |
|---|---|---|---|
| Style | fill/stroke/tebal/dash, shadow lengkap, opacity, gradient + arah | `gradientType` linear/radial & `innerStroke` (renderer sudah ada, UI tidak), palet swatch hanya di floating toolbar | corner radius, pattern, cap/join |
| Text | label, font family/size/color, B/I/U | — | align horizontal/vertikal, wrap, line-height, spacing, posisi label, latar, rotasi, rich text |
| Arrange | X/Y/W/H, front/back, lock | align 6 arah & distribute sudah ada di `lib/utils/layout.js:19-69` tapi toolbar hanya expose 3 align; `distributeNodes` unused | forward/backward satu langkah, rotasi, flip, group/ungroup, hide/show |
| Properti objek | `data.attributes` dipakai DSL | — | ID/type read-only, link/tooltip/catatan, custom key–value, inspector multi-seleksi ("campuran") |
| Edge (F3+F4) | tipe, warna, tebal, dash, animated | label inline, marker di data/renderer, waypoints tersimpan | marker UI, waypoint UI, label position, edge lock/hidden/z |
| Kanvas/dokumen | `gridSize` di preferences + settings page | — | grid visible toggle, snap, background/page size, tema, inspector saat tidak ada seleksi |

---

## 4. Fokus 3 — Registrasi shape & kategori

### 4.1 Registry

`lib/utils/constants.js:33-102` — `NODE_SHAPES`, **7 kategori**, 54 entri mentah, **48 tipe unik** (`allShapesMap` `:103-105`, alias `blank`/`all` `:106-107`, diekspor `:138,152`).

| Key | Label UI | Jumlah | Baris |
|---|---|---:|---|
| `general` | Dasar | 17 | `34-52` |
| `flowchart` | Flowchart | 16 | `53-70` |
| `uml` | UML / Class / Sequence | 7 | `71-79` |
| `erd` | Entity Relation | 4 | `80-85` |
| `bpmn` | BPMN 2.0 | 5 | `86-92` |
| `network` | Cloud / Jaringan | 3 | `93-97` |
| `arrows` | Konektor | 2 | `98-101` |

Duplikat tipe disengaja: `process` ×4, `note` ×2, `database` ×2, `cloud` ×2. Karena `Map.set` mengambil label terakhir, alias `all` memberi `process → Task`, `database → DB Server`.

Contoh entri: `general`: `process/Rectangle, rounded/Rounded, ellipse/Ellipse, triangle, diamond, parallelogram, hexagon, octagon, trapezoid, star, cloud, note, callout, cylinder, cube, cross, text`. `flowchart`: `start-end, process, decision, terminator, input-output, manual-input, manual-operation, preparation, delay, display, document, multi-document, database, internal-storage, collate, off-page`. `uml`: `actor, usecase, class, interface, package, note, process(Object)`. `erd`: `entity, weak-entity, attribute, relationship`. `bpmn`: `start-event, intermediate-event, end-event, gateway, process(Task)`. `network`: `server, database(DB Server), cloud`. `arrows`: `arrow-left, arrow-right`.

### 4.2 Kategori kosong/sedikit vs target F2

| Target | Sekarang | Minimum | Gap |
|---|---:|---:|---:|
| Umum (`general`/Dasar) | 17 | 25 | −8 |
| Flowchart | 16 | 25 | −9 |
| UML | 7 | 30 | −23 |
| ERD | 4 | 10 | −6 |
| BPMN 2.0 | 5 | 40 | −35 |
| Cloud/Jaringan | 3 | 30 | −27 |
| Wireframe | 0 | 25 | −25 |
| Konektor | 2 | 15 | −13 |
| Org / Mind map / Sticky | 0 | — | tidak ada kategori |

`DIAGRAM_TYPES` (`constants.js:20-27`) punya `usecase/sequence/mindmap` tetapi tidak punya kategori shape yang bersesuaian; `lifeline` dipakai DSL/templates tetapi **tidak terdaftar** dan render sebagai kotak.

### 4.3 Tempat mendaftarkan shape (semua harus konsisten)

1. `lib/utils/constants.js` — entri `NODE_SHAPES` (type id bersifat **immutable**).
2. `components/editor/Sidebar.js` — `CATEGORY_NAMES` (`:8-16`), urutan kategori (`:141`), `SHAPE_LABELS` (`:18-72`), `SHAPE_ICONS`/alias (`:77-127`).
3. `lib/utils/shapes.js` — `case` di `getShapePath` (`:1-163`), fallback kotak di `:160-161`.
4. `lib/utils/nodes.js` — `getDefaultNodeSize` (`:4-31`), fallback 120×60 (`:30`).
5. `lib/utils/geometry.js` — `getShapePerimeterPoint` (`:1040-1140`) untuk siluet non-kotak; stroke figure (`:64-96`).
6. `lib/dsl/serializer.js` (`:1-14`) & `transformer.js` (`:1-16,32-47`) — hanya bila tipe harus round-trip DSL; kalau tidak, serial jadi `process`.
7. Test baru di `test/` (belum ada test registry).

### 4.4 Masalah yang sudah ada di kode

- `arrow-left`/`arrow-right` punya ikon panah di sidebar tetapi **render sebagai kotak** di kanvas (tanpa `case` di `getShapePath`).
- `star` melampaui bounding box pada ukuran default 120×60 (`shapes.js:30-41` pakai `w/2` untuk kedua sumbu).
- BPMN hanya kosmetik: event sama-sama elips, gateway diamond biasa, Task = `process`.
- `document` vs `multi-document`, `database` vs `cylinder`, `entity`/`process` identik secara geometri.
- Pencarian hanya cocok dengan **label tampilan Indonesia** (`Sidebar.js:143,200`); tidak cocok dengan type id, nama kategori, atau label Inggris asli.
- Click-to-add memakai koordinat tetap + jitter (`Sidebar.js:151-154`), bukan tengah viewport; drag preview hardcode 120×60 (`Canvas.js:207-222`).
- Tombol "Koneksi" di Tools hanya `alert` (`Sidebar.js:182-185`).
- Risiko V7 kembali: jangan menambah kategori baru dengan label `Dasar`; `Umum` harus berupa **rename** `general`, bukan kategori kedua.
- Status V7 sekarang: hanya satu `general: 'Dasar'` di `Sidebar.js:9` dan satu key `general` di registry — sudah benar secara data.

---

## 5. Fokus 4 — Struktur data & jalur sinkronisasi

### 5.1 Data document/node/edge

- Runtime: `{nodes, edges}` (`document.js:88-101`). Node: `id, type, position, width, height, label` + opsional `color, style, data, locked`. Edge: seperti tabel di §2.3.
- `node.style` dikenal renderer: `fill, stroke, strokeWidth, strokeDasharray, color, fontSize, fontFamily, fontWeight, fontStyle, textDecoration, opacity, gradient, gradientOrientation, gradientStartColor, gradientEndColor, gradientType, shadow, shadowColor, shadowOpacity, shadowBlur, shadowOffsetX, shadowOffsetY, innerStroke` (`ShapeNode.js:32-72,136-163`).
- `node.data`: arbitrary bag; satu-satunya konsumen dikenal = `data.attributes` (DSL block).
- **Jalur aman untuk field baru node:** taruh di `node.data` — `toDocumentContent` melakukan spread `...n.data` ke `properties` (`document.js:11-16`) dan `fromApiDocument` mempertahankan semua properti kecuali `width/height/locked` (`:65`). Field **top-level** baru akan dibuang saat save API kecuali ditambahkan eksplisit.
- **Edge lebih rapuh:** whitelist `view.routing` harus diperluas dua arah untuk setiap field baru.

### 5.2 documentStore & history

- Mutator lokal (`addNode/updateNode/removeNode/moveNodeOrder/addEdge/updateEdge/removeEdge/replaceDocument`) → `historyStore.push` + WS broadcast; `moveNodeOrder` **tidak broadcast** (`document.js:199-223`).
- `load()` → `fromApiDocument` + `history.clear()`, tanpa broadcast; `syncDocument()` (undo/redo) → broadcast replace tanpa history; `replaceRemote()` → `set` tanpa history/echo.
- `historyStore` (`lib/stores/history.js:13-48`): snapshot **shallow**, `MAX_HISTORY_SIZE=50`, **tanpa grouping**. Drag `updateNode` per `mousemove` (`NodeItem.js:48-56`), edit label per keystroke, align per node (`Toolbar.js:66-69`), delete/color/duplicate per node → banyak entri undo per gesture.
- **Bug round-trip lama (DITUNDA sesuai keputusan F0):** `node.color` → `view.styles[id].color` (`document.js:34`) → kembali sebagai `style.color` (`:64`), sehingga warna palet jadi warna teks setelah reload API. Tidak diperbaiki di F4.

### 5.3 DSL

- Parser `lib/dsl/parser.js`: `@type "title"` (`:49-54`), syntax `--label-->`, `<->`, `-..->`, `: label`, `->` (`:56-115`), block atribut (`:117-127`). Tidak pernah melempar error; baris asing diabaikan.
- Serializer `lib/dsl/serializer.js:39-47`: hanya `"A" -> "B" : label`. Semua posisi, style, marker, handle, waypoint, animated, custom props **hilang** dari teks DSL. Sesuai keputusan F0, posisi label & waypoint memang sengaja visual-only dan tidak akan ditambahkan ke DSL.
- Transformer `lib/dsl/transformer.js:66-73`: edge selalu `type:'step'`, flags `bidirectional`/`dotted` dari parser dibuang (membuat kode di `merger.js:113-114,127-128` mati).
- Merger `lib/dsl/merger.js`: node dicocokkan oleh label lowercase (duplikat collapse, unmatched dihapus); edge oleh `source→target`; `{...existing}` di `:67-75,107-115` menyelamatkan field tak dikenal, tetapi type dipaksa step dan label tidak bisa dihapus lewat DSL. **Keputusan F0:** field visual yang sudah ada tidak boleh tertimpa oleh DSL apply — pola `{...existing}` harus dipertahankan/diperkuat dengan urutan spread yang benar.
- `computeSyncStatus` (`:138-160`) hanya perbandingan teks; perubahan properti visual tidak membuat status jadi `modified` (diterima sesuai keputusan).
- DslEditor: serialize 400 ms setelah state berubah (`:26-41`), auto-apply 800 ms (`:43-85`), `@meta` tidak pernah ditulis balik ke state/API.

### 5.4 Autosave & kolaborasi

- `page.js:47-71`: autosave 3 detik, hanya jika `getPreferences().autoSave`; subscription `documentStore` menulis `localStorage['diagram-'+id']` pada **setiap emisi**, menandai dirty, dan menjadwalkan autosave (`:116-124`). Remote update & undo/redo juga ikut menandai dirty.
- WS `lib/ws/client.js`: `join_room`, `cursor_move`, `lock_node/unlock_node`, dan mutasi dokumen. Tidak ada queue saat socket tertutup (`:102-107`); reconnect hanya re-GET (`:89-101`); terima `replace_document` → `replaceRemote`.
- Tidak ada versi/ack/conflict resolution; last-writer-wins. Tidak ada identitas user sendiri di klien, sehingga badges lock milik sendiri tidak bisa dibedakan (`NodeItem.js:18-21`).
- `moveNodeOrder` tidak tersinkron ke klien lain.

### 5.5 Import/export & selector yang harus dijaga

- `lib/utils/export.js`: PNG/JPG/WebP 2× (`:1-12,261-298`), SVG (`:13-22`), JSON = raw state (`:299-303`), DSL (`:304-307`).
- `prepareSvgForExport` (`:172-260`) membuang semua `foreignObject` (`:215-218`) dan selector UI tertentu (`:197-213`). Selector yang **tidak boleh diganti**: class `opacity-0` + `relative` pada handle koneksi, `flex items-center justify-center` pada label node, `cursor-{nw,ne,sw,se}-resize`, `fill-indigo-500/10`, `fill-indigo-500/20`, `dashed`, `rect.dashed`, `path[stroke-dasharray="5,5"]`, path kursor remote, `rect[fill="url(#canvas-grid)"]`, dan id `canvas-grid`.
- Catatan: `path[stroke-dasharray="5,5"]` juga **membuang edge dashed milik user** dari hasil export — ini sudah ada sekarang.
- `ImportModal.js` & `AsciiImportModal.js` → `replaceDocument`. `VersionHistory.js:48-54` mengabaikan `view` hasil restore (posisi/style/routing bisa hilang).

### 5.6 Aturan kompatibilitas untuk properti baru

1. Default baru harus **additive**, memakai `??`/`||` yang setara perilaku hari ini; jangan normalisasi nilai lama.
2. Field node baru → di `node.data` (lebih aman) atau tambahkan eksplisit ke `toDocumentContent`/`fromApiDocument`.
3. Field edge baru → wajib masuk `toDocumentView` **dan** `fromApiDocument`.
4. Pertahankan pola `{...existing}` di merger, dengan field visual existing menang atas nilai DSL baru.
5. Jangan materialisasi default ke objek tersimpan (mengubah JSON & status compare).
6. Jangan ubah string type id shape, fallback 120×60, legacy `styleMap`, atau type map DSL.
7. Pastikan selector export tetap utuh; komponen/drag handle baru harus SVG-native atau difilter eksplisit.

---

## 6. Gap analysis F1–F7 (ringkas)

| Fase | Sudah ada | Sebagian | Belum |
|---|---|---|---|
| **F1** | Shift-klik, marquee node, pan (kiri/tengah/wheel), Ctrl+wheel zoom, Ctrl/Cmd+Z/Y/S/D, Delete, seleksi array di store | multi-seleksi (tanpa select-all/group drag/multi-inspector), zoom toolbar (clamp 4 vs 5 vs 5 → **disamakan ke 5**), grid visual + `gridSize`, lock node, front/back, 3 align, undo/redo | snap, smart guides, clipboard, space-pan, fit content/selection, zoom manual, context menu, grouping, hide, z-step, layers panel, history grouping, Esc/nudge/F2/Tab, keyboard activation edge/dot |
| **F2** | 48 tipe unik, 7 kategori, label Indonesia (display-only), ikon lokal 22px, search, drag & click-to-add | kategori ada tapi jauh di bawah minimum | wireframe/org/mindmap/sticky, BPMN/Cloud/UML/ERD/arrow lengkap, Recent/Favorit, sinonim pencarian, geometri benar untuk arrow/star/BPMN, `lifeline` |
| **F3** | Bezier/straight/step (+ alias `bezier`), anchor sisi + perimeter, A* step-only, marker dasar, dash/warna/tebal, inline label, reconnect, self-loop minimal | waypoints tersimpan tapi tidak editable & ditimpa A*; marker parsial; label midpoint only | routing ER/curved, titik tambahan, waypoint UI/reset, arrowhead lengkap & crow's foot, cap/join/opasitas/sudut, jump line, label geser & anti-tabrakan, obstacle untuk semua tipe, self-loop rapi, validasi registry |
| **F4** | mayoritas Style node, Text dasar, X/Y/W/H, front/back, lock, edge type/style, shadow/gradient | gradientType, innerStroke, palet, align/distribute, label & marker edge, waypoints | corner radius, align teks/wrap/line-height/rich text, rotasi/flip/group/hide, z-step, custom props, inspector multi & kanvas, canvas background/page/theme |
| **F5** | `lib/utils/layout.js` (align/distribute), template statis di `templates.js`, replaceDocument sebagai jalur pembuatan | template tersedia untuk flowchart/ERD/usecase/sequence/mindmap | auto-layout hierarki/pohon/radial/tidy, container/swimlane collapse, tabel, galeri template lengkap (org/BPMN/wireframe), tema diagram |
| **F6** | PNG/JPG/WebP/SVG/JSON/DSL export, import JSON/DSL/ASCII, version history, `foreignObject`→text | — | PDF, ekspor seleksi, latar/margin/skala opsi, Mermaid/.drawio import, copy image, print, presentation mode, Ctrl+F, Ctrl+K, cheat sheet `?`, status bar, fullscreen |
| **F7** | lint/build jalan, 2 test lama, token dark/light dari Fase V | — | test baru (snap/align/layout/routing/DSL round-trip/registry), uji 300 node, QA dark/light 1440/1024/768, empty/loading/error, aksesibilitas penuh |

---

## 7. Rencana teknis berurutan (F3 → F4 → F2 → F1 → F5 → F6 → F7)

Satu sub-fase per giliran; tiap sub-fase: implementasi → `npm run lint` → `npm run build` → `node test/test-geometry.mjs` + `node test/test-ascii.mjs` + test baru → regresi manual → commit → berhenti.

### F3 — Konektor & edge (fondasi paling aman)
1. `lib/utils/constants.js`: satukan registry `EDGE_TYPES`, marker, dan validasi. **Daftarkan `bezier` sebagai alias resmi `default` tanpa perubahan render** (keputusan 1). Perbaiki template mindmap agar memakai alias resmi bila perlu, tanpa mengubah data tersimpan.
2. `lib/stores/history.js`: tambah API batch/coalesce (tanpa mengubah `push/undo/redo` existing); `document.js`: mutator batch yang push **satu** snapshot.
3. `lib/utils/geometry.js`: pisahkan `path` dan `labelAnchor`; **waypoint user lebih prioritas daripada A*** — A* hanya dipakai bila `edge.waypoints` kosong, hasilnya tidak pernah ditulis ke data (keputusan 2); "reset rute" = hapus field waypoint; satukan shape perimeter sets; routing ER/curved; self-loop mengikuti handle; helper anti-tabrakan label murni (bisa di `lib/utils/labelLayout.js` baru).
4. `components/edges/BaseEdge.js` + `EdgeHandleRenderer.js`: marker baru (none/classic/block/open/oval/diamond/crow's foot, awal & akhir terpisah), waypoint drag/add/reset, label drag + offset tersimpan, jump line opsional. Semua lewat `documentStore.updateEdge`. Label & waypoint tetap **visual-only**, tidak masuk DSL (keputusan 3).
5. `lib/stores/document.js`: tambah field edge baru ke `toDocumentView`/`fromApiDocument` bila diperlukan; pastikan DSL apply tidak menimpa properti visual existing (keputusan 3).
6. `components/editor/PropertyPanel.js`: field routing, marker, waypoint, posisi label, opasitas/cap/join.
7. Test baru: routing per tipe, precedence waypoint user, reset rute, label collision, marker round-trip, alias `bezier`.

### F4 — Inspector lengkap
1. `PropertyPanel.js`: perluas Style (corner radius, gradientType, innerStroke, palet token), Text (align/wrap/line-height/posisi label), Arrange (rotasi/flip/z-step), edge & multi-seleksi ("campuran"), empty state → inspector kanvas/dokumen.
2. `ShapeNode.js` / `BaseEdge.js`: renderer untuk field yang sudah ada di data tapi belum dipakai; jangan ubah fallback lama.
3. `document.js`: hanya field benar-benar baru yang masuk mapping. **Bug `node.color` ↔ `style.color` tidak diperbaiki** (keputusan 4).
4. Test baru: round-trip field inspector lewat `toDocumentContent`/`fromApiDocument`.

### F2 — Pustaka shape
1. **Freeze 48 type id**; `Umum` = rename `general`, bukan kategori baru; tambah kategori `wireframe`, `org`, `mindmap`, `sticky` dengan label unik.
2. Isi kuota: UML (+`lifeline` dulu), BPMN (id baru `bpmn-*` dengan marker dalam), Cloud, ERD, Flowchart, Umum, Konektor (geometri panah nyata).
3. Wire tiap tipe melalui constants → Sidebar (label+ikon) → `shapes.js` → `nodes.js` → `geometry.js` perimeter → DSL maps bila perlu.
4. Perbaiki `star`, `arrow-left/right`, pencarian (id + sinonim + Inggris), click-to-add di tengah viewport, drag preview ukuran asli, Recent/Favorit lokal.
5. Test registry: jumlah per kategori, coverage path/icon/size/perimeter, invariant alias, bounds path.

### F1 — Interaksi inti
1. Setelah batch history tersedia: grouping drag/resize/typing/align/delete/paste.
2. `selection.js` + `Canvas.js` + `NodeItem.js`: select-all, anchor seleksi, group drag/resize, marquee edge.
3. Util murni baru: `lib/utils/snap.js`, `bounds.js`, `zOrder.js`, `clipboard.js` (+ test).
4. `Canvas.js`: space/tengah-pan, fit content/selection, zoom 50/100/200 + manual, grid toggle & snap, smart guides overlay. **Clamp zoom disatukan ke 5 di `constants.js`, `canvasStore`, `Toolbar.js`, dan wheel `Canvas.js`** (keputusan 5).
5. `page.js`: clipboard, nudge, Escape, F2/Enter, Tab, guard Delete diperbaiki; `Toolbar.js`: expose align/distribute penuh.
6. `ContextMenu.js`, `LayersPanel.js` baru; `document.js`: broadcast `moveNodeOrder`, field hide/group bila disetujui.

### F5 — Layout & struktur
1. `lib/utils/layout.js` diperluas (hierarki TB/LR, pohon, radial, tidy) sebagai fungsi murni + test.
2. Container/swimlane & tabel: model baru di `node.data`, render & selection awareness.
3. Template galeri statis memakai `replaceDocument`; theme preset hanya default render, tidak menimpa warna manual.
4. **Dependency: tanya ulang dengan alasan tertulis pada awal F5.** Belum ada dependency baru sampai F1 selesai (keputusan 6). `dagre`/`elkjs` baru dipertimbangkan bila layout hierarki manual terbukti terlalu rapuh.

### F6 — Import/export & tampilan
1. `export.js`: opsi skala/latar/margin, ekspor seleksi, PDF, copy image, print. **Dependency `jspdf`: tanya ulang pada awal F6 dengan alasan tertulis** (keputusan 6).
2. Import Mermaid (parser lokal sederhana) & `.drawio` P2 dengan cakupan terlaporkan.
3. Mode presentasi, Ctrl+F, Ctrl+K, cheat sheet `?`, status bar, fullscreen.

### F7 — Poles
1. Benchmark ≥300 node, `requestAnimationFrame`/memoization.
2. Test baru untuk semua util murni; QA dark/light 1440/1024/768; empty/loading/error; audit shortcut + `aria-label`.
3. Regresi penuh diagram lama + kolaborasi + undo/redo.

---

## 8. Risiko utama

1. **Save API lossy** — field edge baru hilang tanpa update `toDocumentView`/`fromApiDocument`.
2. **DSL merusak tipe & properti** — transformer memaksa `step`; serializer sengaja lossy; merger bisa menghapus node unmatched & menggabungkan label duplikat. Properti visual harus dilindungi dari penimpaan (keputusan 3).
3. **Type id shape = skema publik** — mengganti string merusak template, histori, kolaborasi, DSL, dan geometri; tidak ada layer migrasi.
4. **Selector export rapuh** — perubahan class/struktur label bisa menghilangkan label dari export; dashed edge sudah hilang saat ini.
5. **History flooding & shallow snapshot** — drag/zoom/edit satu gesture bisa jadi puluhan undo; mutasi nested in-place bisa merusak snapshot.
6. **Kolaborasi last-writer-wins** — replace全 dokumen menimpa edit rekan; `moveNodeOrder` tidak broadcast; remote edit menandai dirty & autosave balik.
7. **Bug `node.color` tertunda** — sengaja tidak diperbaiki; tetap menjadi risiko tersimpan di F4/F7.
8. **Clamp zoom** — akan disatukan ke 5 (keputusan 5); pastikan tidak ada tempat yang tertinggal.
9. **Performa** — obstacle A* per edge per render + label collision pass berisiko pada ≥300 node; perlu caching/memo.
10. **F2 visual mismatch** — fallback silent membuat shape baru tampak kotak tanpa error.

---

## 9. Usulan dependency (status: tertunda, tanya ulang)

- **F3–F4–F2–F1: tidak ada dependency baru** (keputusan 6). Semua bisa memakai util murni lokal + React/SVG yang sudah ada.
- **F5:** `dagre` atau `elkjs` untuk auto-layout hierarki/orthogonal — **tanya ulang dengan alasan tertulis saat F5 dimulai**. Bisa ditunda bila tree/radial sederhana cukup.
- **F6:** `jspdf` untuk PDF — **tanya ulang dengan alasan tertulis saat F6 dimulai**. Mermaid/.drawio bisa dimulai dengan parser lokal tanpa dependency.
- Setiap penambahan akan dicantumkan di laporan sub-fase bersangkutan, bukan sekarang.

---

## 10. Daftar BLOCKED

**Butuh backend / keputusan backend (tidak akan dikerjakan):**
1. Kontrak validasi untuk field baru di `view.routing` / `node.data` — client bisa PUT JSON, tapi tidak ada jaminan server tidak membuang/menolak.
2. Restore version fidelity — endpoint tidak mengembalikan `view`; posisi/style/routing hilang; perlu kontrak `content+view` & klarifikasi envelope (`res.data?.data` vs `doc.content`).
3. Multi-user undo/redo & conflict resolution — tidak ada history server, ack, revisi, atau replay-on-join.
4. Optimistic concurrency — `PUT /documents/:id` tanpa versi/If-Match; remote edit memicu autosave balik.
5. Identitas user sendiri untuk lock — WS tidak mengirim self id; client menimpa warna user dari server.
6. Persistensi `diagram_type` hasil edit `@meta` DSL — `save` tidak mengirim field ini.
7. Offline edit delivery — `wsClient.send` membuang pesan saat socket tidak OPEN; reconnect hanya re-GET.
8. Authoritative z-order/group order across session — memerlukan field urutan tersimpan di server.

**Sesuai aturan 3.1.5 (fitur butuh backend, jangan dikerjakan):** komentar tersimpan, upload gambar ke server, template per-user.

**Bukan backend, tetapi keterbatasan saat ini:** export PDF belum ada; PDF tercantum di README tapi tidak di `export.js`; harness ini tidak bisa mengambil screenshot/verifikasi visual; `package.json` belum punya script `test` (test dijalankan manual dengan `node test/...`).

---

## 11. Status setelah persetujuan F0

- Rencana F0 **disetujui** dengan 6 keputusan pada bagian "KEPUTUSAN PERSETUJUAN F0".
- Tidak ada kode aplikasi yang diubah; tidak ada sub-fase F yang dimulai.
- Berikutnya: menunggu perintah untuk memulai **F3** sebagai satu sub-fase, dengan lint/build/test/commit lalu berhenti.
