// Template data for the gallery. Keys are stable URLs such as
// /dashboard?template=orgchart and must never be renamed. Only labels, content
// and rendering data may change. Semua bentuk dan marker memakai registry yang
// sudah ada; tidak ada tipe baru yang ditambahkan untuk template.
const DIAGRAM_TEMPLATES = {
  flowchart: {
    thumbLayout: 'grid',
    thumbColumns: 3,
    nodes: [
      { id: "1", type: "start-end", position: { x: 420, y: 40 }, label: "Mulai", width: 140, height: 56, color: "indigo" },
      { id: "2", type: "process", position: { x: 400, y: 128 }, label: "Terima pesanan", width: 180, height: 64, color: "cyan" },
      { id: "3", type: "process", position: { x: 400, y: 216 }, label: "Periksa stok", width: 180, height: 64, color: "cyan" },
      { id: "4", type: "decision", position: { x: 410, y: 304 }, label: "Stok tersedia?", thumbLabel: "Keputusan", width: 160, height: 96, color: "amber" },
      { id: "7", type: "process", position: { x: 680, y: 424 }, label: "Cadangkan stok", width: 180, height: 64, color: "emerald" },
      { id: "8", type: "process", position: { x: 680, y: 512 }, label: "Konfirmasi pesanan", width: 180, height: 64, color: "emerald" },
      { id: "5", type: "process", position: { x: 220, y: 424 }, label: "Pesan ke pemasok", width: 180, height: 64, color: "red" },
      { id: "6", type: "process", position: { x: 220, y: 512 }, label: "Terima stok", width: 200, height: 64, color: "purple" },
      { id: "9", type: "process", position: { x: 400, y: 640 }, label: "Siapkan pengiriman", width: 240, height: 64, color: "indigo" },
      { id: "10", type: "start-end", position: { x: 460, y: 728 }, label: "Selesai", width: 140, height: 56, color: "indigo" }
    ],
    edges: [
      { id: "e1", source: "1", target: "2", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e2", source: "2", target: "3", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e3", source: "3", target: "4", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e4", source: "4", target: "5", type: "step", label: "Tidak", sourceHandle: "left", targetHandle: "right", markerEnd: "arrow" },
      { id: "e5", source: "5", target: "6", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e6", source: "4", target: "7", type: "step", label: "Ya", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e7", source: "7", target: "8", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e8", source: "6", target: "9", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e9", source: "8", target: "9", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e10", source: "9", target: "10", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" }
    ]
  },

  erd: {
    nodes: [
      { id: "pel", type: "entity", position: { x: 80, y: 80 }, label: "Pelanggan | PK id_pelanggan | nama | email", thumbLabel: "Pelanggan", width: 260, height: 140, color: "indigo", style: { fontSize: 12, lineHeight: 1.25 }, data: { attributes: ["PK id_pelanggan", "nama", "email"] } },
      { id: "pes", type: "entity", position: { x: 460, y: 80 }, label: "Pesanan | PK id_pesanan | FK id_pelanggan | tanggal | total", thumbLabel: "Pesanan", width: 300, height: 140, color: "cyan", style: { fontSize: 12, lineHeight: 1.25 }, data: { attributes: ["PK id_pesanan", "FK id_pelanggan", "tanggal", "total"] } },
      { id: "prod", type: "entity", position: { x: 80, y: 360 }, label: "Produk | PK id_produk | nama | harga | stok", thumbLabel: "Produk", width: 260, height: 140, color: "emerald", style: { fontSize: 12, lineHeight: 1.25 }, data: { attributes: ["PK id_produk", "nama", "harga", "stok"] } },
      { id: "det", type: "entity", position: { x: 460, y: 360 }, label: "Detail pesanan | PK id_detail | FK id_pesanan | FK id_produk | jumlah | harga_satuan", thumbLabel: "Detail", width: 300, height: 140, color: "purple", style: { fontSize: 12, lineHeight: 1.25 }, data: { attributes: ["PK id_detail", "FK id_pesanan", "FK id_produk", "jumlah", "harga_satuan"] } }
    ],
    edges: [
      { id: "e1", source: "pel", target: "pes", type: "straight", label: "memiliki", sourceHandle: "right", targetHandle: "left", markerStart: "crowfoot-one", markerEnd: "crowfoot-many" },
      { id: "e2", source: "pes", target: "det", type: "straight", label: "terdiri dari", sourceHandle: "bottom", targetHandle: "top", markerStart: "crowfoot-one", markerEnd: "crowfoot-many" },
      { id: "e3", source: "prod", target: "det", type: "straight", label: "digunakan dalam", sourceHandle: "right", targetHandle: "left", markerStart: "crowfoot-one", markerEnd: "crowfoot-many" }
    ]
  },

  usecase: {
    nodes: [
      { id: "a1", type: "actor", position: { x: 100, y: 180 }, width: 80, height: 120, label: "Pelanggan", color: "indigo" },
      { id: "a2", type: "actor", position: { x: 100, y: 380 }, width: 80, height: 120, label: "Administrator", color: "red" },
      { id: "uc1", type: "usecase", position: { x: 400, y: 150 }, label: "Masuk", width: 160, height: 80, color: "cyan" },
      { id: "uc2", type: "usecase", position: { x: 400, y: 250 }, label: "Lihat produk", width: 180, height: 80, color: "cyan" },
      { id: "uc3", type: "usecase", position: { x: 400, y: 350 }, label: "Buat pesanan", width: 160, height: 80, color: "cyan" },
      { id: "uc4", type: "usecase", position: { x: 400, y: 450 }, label: "Kelola pengguna", width: 160, height: 80, color: "pink" },
      { id: "lbl", type: "text", position: { x: 400, y: 80 }, label: "Sistem toko daring", width: 200, height: 40 }
    ],
    edges: [
      { id: "e1", source: "a1", target: "uc1", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e2", source: "a1", target: "uc2", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e3", source: "a1", target: "uc3", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e4", source: "a2", target: "uc1", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e5", source: "a2", target: "uc4", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" }
    ]
  },

  // Empat lifeline dengan kotak aktivasi pada ketinggian pesan. Pasangan
  // lifeline ↔ aktivasi sengaja beririsan; itu memang representasi urutan.
  sequence: {
    thumbLayout: 'sequence',
    nodes: [
      { id: "l1", type: "lifeline", position: { x: 140, y: 50 }, label: "Pengguna", width: 60, height: 560, color: "indigo", style: { verticalAlign: "top" } },
      { id: "l2", type: "lifeline", position: { x: 360, y: 50 }, label: "Aplikasi web", thumbLabel: "Web", width: 60, height: 560, color: "cyan", style: { verticalAlign: "top" } },
      { id: "l3", type: "lifeline", position: { x: 580, y: 50 }, label: "API", width: 60, height: 560, color: "emerald", style: { verticalAlign: "top" } },
      { id: "l4", type: "lifeline", position: { x: 800, y: 50 }, label: "Basis data", thumbLabel: "DB", width: 60, height: 560, color: "slate", style: { verticalAlign: "top" } },
      { id: "a1", type: "process", position: { x: 162, y: 156 }, label: "1", width: 16, height: 28, color: "indigo" },
      { id: "a2", type: "process", position: { x: 382, y: 156 }, label: "2", width: 16, height: 28, color: "cyan" },
      { id: "a3", type: "process", position: { x: 382, y: 236 }, label: "3", width: 16, height: 28, color: "cyan" },
      { id: "a4", type: "process", position: { x: 602, y: 236 }, label: "4", width: 16, height: 28, color: "emerald" },
      { id: "a5", type: "process", position: { x: 602, y: 316 }, label: "5", width: 16, height: 28, color: "emerald" },
      { id: "a6", type: "process", position: { x: 822, y: 316 }, label: "6", width: 16, height: 28, color: "slate" },
      { id: "a7", type: "process", position: { x: 822, y: 396 }, label: "7", width: 16, height: 28, color: "slate" },
      { id: "a8", type: "process", position: { x: 602, y: 396 }, label: "8", width: 16, height: 28, color: "emerald" },
      { id: "a9", type: "process", position: { x: 602, y: 476 }, label: "9", width: 16, height: 28, color: "emerald" },
      { id: "a10", type: "process", position: { x: 382, y: 476 }, label: "10", width: 16, height: 28, color: "cyan" },
      { id: "a11", type: "process", position: { x: 382, y: 556 }, label: "11", width: 16, height: 28, color: "cyan" },
      { id: "a12", type: "process", position: { x: 162, y: 556 }, label: "12", width: 16, height: 28, color: "indigo" }
    ],
    edges: [
      { id: "m1", source: "a1", target: "a2", type: "straight", label: "1. Buka halaman masuk", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "m2", source: "a3", target: "a4", type: "straight", label: "2. Kirim kredensial", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "m3", source: "a5", target: "a6", type: "straight", label: "3. Cek akun di basis data", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "m4", source: "a7", target: "a8", type: "straight", label: "4. Data akun ditemukan", sourceHandle: "left", targetHandle: "right", markerEnd: "arrow" },
      { id: "m5", source: "a9", target: "a10", type: "straight", label: "5. Kirim token sesi", sourceHandle: "left", targetHandle: "right", markerEnd: "arrow" },
      { id: "m6", source: "a11", target: "a12", type: "straight", label: "6. Tampilkan beranda", sourceHandle: "left", targetHandle: "right", markerEnd: "arrow" }
    ]
  },

  mindmap: {
    thumbLayout: 'mindmap',
    nodes: [
      { id: "root", type: "mindmap-root", position: { x: 520, y: 300 }, label: "Peluncuran produk", thumbLabel: "Peluncuran", width: 180, height: 80, color: "indigo" },
      { id: "mkt", type: "mindmap-branch", position: { x: 780, y: 120 }, label: "Pemasaran", width: 140, height: 70, color: "pink" },
      { id: "prod", type: "mindmap-branch", position: { x: 780, y: 260 }, label: "Produk", width: 140, height: 70, color: "cyan" },
      { id: "tim", type: "mindmap-branch", position: { x: 780, y: 400 }, label: "Tim", width: 140, height: 70, color: "emerald" },
      { id: "bud", type: "mindmap-branch", position: { x: 240, y: 120 }, label: "Anggaran", thumbLabel: "Dana", width: 140, height: 70, color: "amber" },
      { id: "risk", type: "mindmap-branch", position: { x: 240, y: 260 }, label: "Risiko", width: 140, height: 70, color: "red" },
      { id: "jad", type: "mindmap-branch", position: { x: 240, y: 400 }, label: "Jadwal", width: 140, height: 70, color: "purple" },
      { id: "l1", type: "mindmap-leaf", position: { x: 1020, y: 80 }, label: "Kampanye", width: 120, height: 60, color: "pink" },
      { id: "l2", type: "mindmap-leaf", position: { x: 1020, y: 168 }, label: "Sosial media", width: 120, height: 60, color: "pink" },
      { id: "l3", type: "mindmap-leaf", position: { x: 1020, y: 256 }, label: "Uji coba", width: 120, height: 60, color: "cyan" },
      { id: "l4", type: "mindmap-leaf", position: { x: 20, y: 120 }, label: "Biaya iklan", width: 120, height: 60, color: "amber" },
      { id: "l5", type: "mindmap-leaf", position: { x: 20, y: 204 }, label: "Cadangan", width: 120, height: 60, color: "amber" },
      { id: "l6", type: "mindmap-leaf", position: { x: 20, y: 340 }, label: "Mitigasi", width: 120, height: 60, color: "red" }
    ],
    edges: [
      { id: "e1", source: "root", target: "mkt", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e2", source: "root", target: "prod", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e3", source: "root", target: "tim", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e4", source: "root", target: "bud", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" },
      { id: "e5", source: "root", target: "risk", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" },
      { id: "e6", source: "root", target: "jad", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" },
      { id: "e7", source: "mkt", target: "l1", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e8", source: "mkt", target: "l2", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e9", source: "prod", target: "l3", type: "bezier", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e10", source: "bud", target: "l4", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" },
      { id: "e11", source: "bud", target: "l5", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" },
      { id: "e12", source: "risk", target: "l6", type: "bezier", sourceHandle: "left", targetHandle: "right", markerEnd: "none" }
    ]
  },

  orgchart: {
    thumbLayout: 'grid',
    thumbColumns: 4,
    nodes: [
      { id: "ceo", type: "org-manager-card", position: { x: 420, y: 40 }, label: "Direktur Utama", thumbLabel: "Direktur", width: 170, height: 96, color: "indigo" },
      { id: "ops", type: "org-manager-card", position: { x: 70, y: 200 }, label: "Kepala Operasional", thumbLabel: "Kepala", width: 180, height: 96, color: "cyan" },
      { id: "tech", type: "org-manager-card", position: { x: 420, y: 200 }, label: "Kepala Teknologi", thumbLabel: "Kepala", width: 180, height: 96, color: "cyan" },
      { id: "fin", type: "org-manager-card", position: { x: 770, y: 200 }, label: "Kepala Keuangan", thumbLabel: "Kepala", width: 180, height: 96, color: "cyan" },
      { id: "ops1", type: "org-person-card", position: { x: 40, y: 360 }, label: "Staf Operasional 1", thumbLabel: "Staf", width: 140, height: 90, color: "slate" },
      { id: "ops2", type: "org-person-card", position: { x: 210, y: 360 }, label: "Staf Operasional 2", thumbLabel: "Staf", width: 140, height: 90, color: "slate" },
      { id: "tech1", type: "org-person-card", position: { x: 390, y: 360 }, label: "Staf Teknologi 1", thumbLabel: "Staf", width: 140, height: 90, color: "slate" },
      { id: "tech2", type: "org-person-card", position: { x: 560, y: 360 }, label: "Staf Teknologi 2", thumbLabel: "Staf", width: 140, height: 90, color: "slate" },
      { id: "fin1", type: "org-person-card", position: { x: 790, y: 360 }, label: "Staf Keuangan 1", thumbLabel: "Staf", width: 140, height: 90, color: "slate" },
      { id: "fin2", type: "org-person-card", position: { x: 960, y: 360 }, label: "Staf Keuangan 2", thumbLabel: "Staf", width: 140, height: 90, color: "slate" }
    ],
    edges: [
      { id: "e1", source: "ceo", target: "ops", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e2", source: "ceo", target: "tech", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e3", source: "ceo", target: "fin", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e4", source: "ops", target: "ops1", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e5", source: "ops", target: "ops2", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e6", source: "tech", target: "tech1", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e7", source: "tech", target: "tech2", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e8", source: "fin", target: "fin1", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" },
      { id: "e9", source: "fin", target: "fin2", type: "step", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" }
    ]
  },

  network: {
    thumbLayout: 'grid',
    thumbColumns: 4,
    nodes: [
      { id: "internet", type: "internet", position: { x: 40, y: 230 }, label: "Internet", width: 150, height: 90, color: "slate" },
      { id: "firewall", type: "firewall", position: { x: 240, y: 235 }, label: "Firewall", width: 120, height: 80, color: "red" },
      { id: "lb", type: "load-balancer", position: { x: 430, y: 235 }, label: "Penyeimbang beban", thumbLabel: "LB", width: 160, height: 80, color: "indigo" },
      { id: "app1", type: "server-rack", position: { x: 660, y: 120 }, label: "Server aplikasi 1", thumbLabel: "Server", width: 170, height: 90, color: "cyan" },
      { id: "app2", type: "server-rack", position: { x: 660, y: 330 }, label: "Server aplikasi 2", thumbLabel: "Server", width: 170, height: 100, color: "cyan" },
      { id: "cache", type: "cache", position: { x: 910, y: 120 }, label: "Cache", width: 160, height: 90, color: "amber" },
      { id: "db", type: "database-cluster", position: { x: 910, y: 330 }, label: "Basis data", thumbLabel: "DB", width: 160, height: 100, color: "purple" }
    ],
    edges: [
      { id: "e1", source: "internet", target: "firewall", type: "straight", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e2", source: "firewall", target: "lb", type: "straight", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e3", source: "lb", target: "app1", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e4", source: "lb", target: "app2", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e5", source: "app1", target: "cache", type: "straight", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e6", source: "app2", target: "db", type: "straight", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e7", source: "cache", target: "db", type: "straight", sourceHandle: "bottom", targetHandle: "top", markerEnd: "arrow" }
    ]
  },

  bpmn: {
    thumbLayout: 'grid',
    thumbColumns: 3,
    nodes: [
      { id: "start", type: "bpmn-start-message", position: { x: 60, y: 220 }, label: "Mulai", width: 70, height: 70, color: "emerald" },
      { id: "submit", type: "bpmn-user-task", position: { x: 200, y: 215 }, label: "Ajukan cuti", width: 140, height: 80, color: "cyan" },
      { id: "review", type: "bpmn-service-task", position: { x: 400, y: 215 }, label: "Tinjau cuti", width: 140, height: 80, color: "indigo" },
      { id: "gate", type: "bpmn-xor", position: { x: 610, y: 210 }, label: "Disetujui?", thumbLabel: "Keputusan", width: 90, height: 90, color: "amber" },
      { id: "end-yes", type: "bpmn-end-message", position: { x: 820, y: 110 }, label: "Cuti disetujui", width: 100, height: 70, color: "emerald" },
      { id: "end-no", type: "bpmn-end-error", position: { x: 820, y: 330 }, label: "Cuti ditolak", width: 100, height: 70, color: "red" }
    ],
    edges: [
      { id: "e1", source: "start", target: "submit", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e2", source: "submit", target: "review", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e3", source: "review", target: "gate", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e4", source: "gate", target: "end-yes", type: "default", label: "Ya", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" },
      { id: "e5", source: "gate", target: "end-no", type: "default", label: "Tidak", sourceHandle: "right", targetHandle: "left", markerEnd: "arrow" }
    ]
  },

  wireframe: {
    nodes: [
      { id: "browser", type: "wireframe-browser", position: { x: 60, y: 40 }, label: "Bingkai browser — Halaman beranda", width: 960, height: 70, color: "slate" },
      { id: "navbar", type: "wireframe-navbar", position: { x: 60, y: 134 }, label: "Navbar: logo · tautan · tombol Masuk", thumbLabel: "Navbar", width: 960, height: 60, color: "indigo" },
      { id: "hero-title", type: "wireframe-textarea", position: { x: 60, y: 218 }, label: "Hero — judul: Rancang diagram lebih cepat", thumbLabel: "Hero", width: 540, height: 110, color: "cyan" },
      { id: "hero-subtitle", type: "wireframe-textarea", position: { x: 640, y: 218 }, label: "Hero — subjudul: Satu ruang untuk ide dan kolaborasi", thumbLabel: "Hero", width: 380, height: 110, color: "cyan" },
      { id: "hero-button", type: "wireframe-button", position: { x: 60, y: 352 }, label: "Tombol: Mulai sekarang", thumbLabel: "Mulai", width: 180, height: 50, color: "indigo" },
      { id: "card1", type: "wireframe-card", position: { x: 60, y: 426 }, label: "Kartu 1: Template siap pakai", thumbLabel: "Kartu", width: 280, height: 120, color: "emerald" },
      { id: "card2", type: "wireframe-card", position: { x: 364, y: 426 }, label: "Kartu 2: Kolaborasi langsung", thumbLabel: "Kartu", width: 280, height: 120, color: "purple" },
      { id: "card3", type: "wireframe-card", position: { x: 668, y: 426 }, label: "Kartu 3: Ekspor mudah", thumbLabel: "Kartu", width: 280, height: 120, color: "amber" },
      { id: "footer", type: "wireframe-navbar", position: { x: 60, y: 570 }, label: "Footer: Bantuan · Kebijakan · Hak cipta", thumbLabel: "Footer", width: 960, height: 60, color: "slate" }
    ],
    edges: [
      { id: "e1", source: "browser", target: "navbar", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "none" },
      { id: "e2", source: "navbar", target: "hero-title", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "none" },
      { id: "e3", source: "hero-title", target: "hero-button", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "none" },
      { id: "e4", source: "hero-button", target: "card1", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "none" },
      { id: "e5", source: "card1", target: "card2", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e6", source: "card2", target: "card3", type: "default", sourceHandle: "right", targetHandle: "left", markerEnd: "none" },
      { id: "e7", source: "card3", target: "footer", type: "default", sourceHandle: "bottom", targetHandle: "top", markerEnd: "none" }
    ]
  }
};

// Alias dan tata ulang pratinjau hanya untuk renderer. Jalur dokumen/DSL harus
// memakai salinan tanpa field tersebut agar isi dokumen pengguna tidak berubah.
function withoutPreviewMetadata(state) {
  const clean = JSON.parse(JSON.stringify(state));
  delete clean.thumbLayout;
  delete clean.thumbColumns;
  for (const node of clean.nodes ?? []) delete node.thumbLabel;
  for (const edge of clean.edges ?? []) delete edge.thumbLabel;
  return clean;
}

function getDocumentTemplate(key) {
  const state = DIAGRAM_TEMPLATES[key];
  return state ? withoutPreviewMetadata(state) : null;
}

export {
  DIAGRAM_TEMPLATES,
  getDocumentTemplate
};
