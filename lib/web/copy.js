// Satu kamus teks antarmuka untuk landing, dashboard, dan pengaturan.
// Semua kalimat di sini wajib bahasa Indonesia. Istilah teknis baku
// (DSL, PNG, SVG, JSON, PDF, workspace) dipertahankan.

export const WEB_COPY = {
	landing: {
		nav: {
			fitur: 'Fitur',
			caraKerja: 'Cara kerja',
			template: 'Template',
			faq: 'FAQ',
			masuk: 'Masuk',
			daftar: 'Buat akun',
			bukaMenu: 'Buka menu',
			tutupMenu: 'Tutup menu'
		},
		hero: {
			eyebrow: 'Diagram teknis untuk tim',
			titleSatu: 'Gambar sistem yang kompleks,',
			titleDua: 'dengan jernih.',
			subtitle: 'Kanvas visual, DSL teks, dan kolaborasi langsung dalam satu ruang kerja.',
			mulai: 'Mulai gratis',
			demo: 'Coba demo',
			fakta: ['Kanvas + DSL', 'Kolaborasi langsung', 'Ekspor PNG, SVG, PDF, JSON, DSL']
		},
		preview: {
			judul: 'Alur checkout',
			status: 'Bersama',
			panelBentuk: 'Bentuk',
			kategori: ['Dasar', 'Flowchart', 'Keputusan'],
			node: ['Keranjang', 'Periksa pembayaran', 'Selesai'],
			kursor: 'Anda',
			dsl: 'DSL',
			kanvas: 'Kanvas'
		},
		dsl: {
			kicker: 'Satu bahasa visual',
			judul: 'Gambar dengan klik. Tulis dengan teks.',
			deskripsi: 'Perubahan pada teks dan kanvas saling mengikuti dalam satu dokumen yang sama.',
			poin: [
				'Sinkron dua arah antara kanvas dan DSL.',
				'Teks mudah disalin, dibandingkan, dan diperbaiki.',
				'Impor serta ekspor DSL memakai jalur yang sama.'
			],
			tabKanvas: 'Kanvas',
			tabDsl: 'DSL',
			arsip: 'Cuplikan DSL ini dihasilkan oleh serializer yang dipakai editor.'
		},
		fitur: {
			kicker: 'Kemampuan nyata',
			judul: 'Alat yang dibutuhkan, tanpa kebisingan.',
			item: [
				{ judul: 'Pustaka bentuk', deskripsi: 'Ratusan bentuk siap pakai untuk flowchart, UML, ERD, BPMN, jaringan, dan wireframe.' },
				{ judul: 'Konektor rapi', deskripsi: 'Lima gaya sambungan, titik belok, dan label yang dijaga agar tidak bertabrakan.' },
				{ judul: 'Kolaborasi langsung', deskripsi: 'Kehadiran anggota, kursor bersama, dan perubahan yang tersinkron.' },
				{ judul: 'Riwayat versi', deskripsi: 'Lihat versi sebelumnya dan pulihkan ketika diperlukan.' },
				{ judul: 'Ekspor dan impor', deskripsi: 'PNG, JPG, WebP, SVG, PDF, JSON, dan DSL; impor JSON, DSL, ASCII, Mermaid, serta sebagian `.drawio`.' },
				{ judul: 'Tata letak dan template', deskripsi: 'Rapikan diagram sekali klik atau mulai dari templat yang sudah ada.' }
			]
		},
		template: {
			kicker: 'Mulai lebih cepat',
			judul: 'Mulai dari template',
			deskripsi: 'Setiap pratinjau digambar dari data template yang sama dengan editor.',
			buka: 'Buka template'
		},
		cara: {
			kicker: 'Tiga langkah',
			judul: 'Dari ide menjadi diagram',
			langkah: [
				{ judul: 'Pilih atau mulai kosong', deskripsi: 'Buka templat atau kanvas baru.' },
				{ judul: 'Susun atau tulis', deskripsi: 'Geser bentuk di kanvas atau tulis DSL.' },
				{ judul: 'Bagikan hasil', deskripsi: 'Ekspor berkas atau kerjakan bersama tim.' }
			]
		},
		faq: {
			kicker: 'Pertanyaan umum',
			judul: 'Yang sering ditanyakan',
			item: [
				{ t: 'Apa itu DSL?', j: 'DSL adalah teks terstruktur yang menggambarkan node dan sambungan diagram. Teks ini dapat diedit dan diubah kembali menjadi kanvas.' },
				{ t: 'Bisakah bekerja bersama?', j: 'Ya. Saat terhubung ke server, dua tab atau dua orang dapat mengedit dokumen yang sama dan melihat kehadiran serta kursor mereka.' },
				{ t: 'Format ekspor apa saja?', j: 'PNG, JPG, WebP, SVG, PDF, JSON, dan DSL. Pilihan skala, latar, dan margin tersedia di dialog ekspor.' },
				{ t: 'Bisakah impor dari Mermaid atau draw.io?', j: 'Mermaid dan DSL didukung penuh. Berkas `.drawio` hanya didukung sebagian, sesuai kemampuan parser yang ada.' },
				{ t: 'Apakah ada riwayat versi?', j: 'Ya. Versi sebelumnya dapat dilihat dan dipulihkan dari dialog riwayat.' },
				{ t: 'Apa itu mode tamu?', j: 'Mode tamu menyimpan diagram di browser ini sampai Anda masuk ke akun.' }
			]
		},
		penutup: {
			judul: 'Satu ruang untuk ide, struktur, dan keputusan.',
			tombol: 'Buat workspace'
		},
		footer: {
			subtitle: 'Diagram visual daring',
			tentang: 'Tautan',
			hakCipta: 'GraDiOl'
		}
	},
	dashboard: {
		judul: 'Dashboard',
		deskripsi: 'Diagram terbaru dan workspace Anda.',
		diagramBaru: 'Diagram baru',
		impor: 'Impor',
		tamu: {
			judul: 'Mode tamu',
			pesan: 'Diagram tersimpan hanya di browser ini. Masuk untuk menyimpan ke akun Anda.',
			masuk: 'Masuk',
			tutup: 'Tutup pemberitahuan'
		},
		alat: {
			cari: 'Cari diagram atau workspace',
			cariPintasan: 'Tekan / untuk mencari',
			tipe: 'Semua tipe',
			workspace: 'Semua workspace',
			urut: 'Urutkan',
			terakhir: 'Terakhir diubah',
			nama: 'Nama',
			dibuat: 'Dibuat',
			tipeLabel: 'Tipe',
			kisi: 'Kisi',
			daftar: 'Daftar'
		},
		ringkasan: {
			diagram: 'Diagram',
			workspace: 'Workspace',
			mingguIni: 'Diedit minggu ini',
			tipeTerbanyak: 'Tipe terbanyak'
		},
		palin: 'Disematkan',
		kosong: {
			judul: 'Belum ada diagram',
			deskripsi: 'Mulai dari templat, kanvas kosong, atau berkas yang sudah Anda miliki.',
			dariTemplate: 'Mulai dari template',
			kanvasKosong: 'Mulai dari kanvas kosong',
			imporBerkas: 'Impor berkas',
			langkah: 'Langkah awal',
			langkahItem: ['Buat diagram pertama', 'Coba DSL', 'Ekspor hasil']
		},
		tidakCocok: {
			judul: 'Tidak ada diagram yang cocok',
			deskripsi: 'Ubah kata kunci atau filter untuk melihat hasil lain.'
		},
		kartu: {
			buka: 'Buka',
			ubah: 'Ganti nama',
			duplikat: 'Duplikat',
			pindah: 'Pindahkan',
			sematkan: 'Sematkan',
			lepas: 'Lepaskan sematan',
			hapus: 'Hapus'
		},
		massal: {
			pilih: 'Pilih semua',
			hapus: 'Hapus yang dipilih',
			pindah: 'Pindahkan yang dipilih'
		},
		pesan: {
			dimuat: 'Gagal memuat data. Coba lagi.',
			cobaLagi: 'Coba lagi',
			gagalBuat: 'Gagal membuat diagram.',
			berhasilBuat: 'Diagram berhasil dibuat.',
			gagalHapus: 'Gagal menghapus diagram.',
			berhasilHapus: 'Diagram berhasil dihapus.',
			gagalUbah: 'Gagal memperbarui judul.',
			berhasilUbah: 'Judul berhasil diperbarui.'
		},
		konfirmasi: {
			judul: 'Hapus diagram',
			pesan: 'Diagram "{nama}" akan dihapus. Tindakan ini tidak dapat dibatalkan.',
			tombol: 'Ya, hapus'
		},
		palette: {
			judul: 'Palet perintah',
			petunjuk: 'Cari diagram atau jalankan perintah'
		}
	},
	settings: {
		judul: 'Pengaturan',
		deskripsi: 'Sesuaikan profil, tampilan, dan perilaku kerja Anda.',
		tersimpan: 'Tersimpan',
		lokal: 'Tersimpan di browser ini',
		kembalikan: 'Kembalikan ke bawaan',
		konfirmasiBawaan: 'Nilai pada bagian ini akan dikembalikan ke bawaan.',
		nav: {
			profil: 'Profil',
			tampilan: 'Tampilan',
			editor: 'Editor',
			kolaborasi: 'Kolaborasi',
			ekspor: 'Ekspor dan impor',
			akun: 'Akun dan keamanan',
			data: 'Data',
			tentang: 'Tentang'
		},
		profil: {
			nama: 'Nama tampilan',
			namaDesc: 'Terlihat pada daftar anggota dan kursor bersama.',
			email: 'Email',
			emailDesc: 'Alamat akun Anda. Hanya bisa dilihat.'
		},
		tampilan: {
			tema: 'Tema',
			temaDesc: 'Terang, gelap, atau mengikuti sistem.',
			aksen: 'Warna aksen',
			aksenDesc: 'Satu aksen dipakai pada tombol utama dan penanda aktif.',
			kepadatan: 'Kepadatan',
			kepadatanDesc: 'Tinggi kontrol dan jarak antarbaris.',
			nyaman: 'Nyaman',
			ringkas: 'Ringkas',
			ukuranTeks: 'Ukuran teks antarmuka',
			ukuranTeksDesc: 'Skala huruf dasar seluruh aplikasi.',
			animasi: 'Kurangi animasi',
			animasiDesc: 'Mematikan transisi walaupun sistem mengizikannya.'
		},
		editor: {
			autosave: 'Simpan otomatis',
			autosaveDesc: 'Simpan perubahan setelah jeda tertentu.',
			jeda: 'Jeda simpan otomatis',
			jedaDesc: 'Jarak waktu sebelum perubahan disimpan.',
			detik: 'detik',
			grid: 'Grid tampil',
			gridDesc: 'Titik bantu pada kanvas.',
			ukuranGrid: 'Ukuran grid',
			snap: 'Lekat ke grid',
			snapDesc: 'Node baru dan hasil geser mengikuti titik grid.',
			panduan: 'Panduan pintar',
			panduanDesc: 'Garis bantu saat merapikan node.',
			minimap: 'Minimap',
			minimapDesc: 'Peta kecil untuk memindahkan tampilan kanvas.',
			status: 'Bilah status',
			statusDesc: 'Informasi kanvas di bawah editor.',
			panel: 'Panel yang terbuka',
			panelDesc: 'Panel saat editor dibuka.',
			bentuk: 'Bentuk',
			format: 'Format',
			dsl: 'DSL',
			jenis: 'Jenis diagram bawaan',
			temaDiagram: 'Tema diagram bawaan',
			konfirmasi: 'Konfirmasi sebelum menghapus',
			pintasan: 'Pintasan keyboard',
			pintasanDesc: 'Daftar pintasan ini mengikuti perintah yang tersedia.'
		},
		kolaborasi: {
			notifikasi: 'Notifikasi kolaborasi',
			kursor: 'Tampilkan kursor anggota',
			namaKursor: 'Tampilkan nama pada kursor'
		},
		ekspor: {
			format: 'Format bawaan',
			skala: 'Skala gambar',
			latar: 'Latar',
			transparan: 'Transparan',
			putih: 'Putih',
			ikutiTema: 'Ikuti tema',
			margin: 'Margin',
			nama: 'Pola nama berkas',
			namaDesc: 'Nama diambil dari judul diagram dan waktu.'
		},
		akun: {
			tertutup: 'Masuk untuk mengelola akun Anda.',
			kataSandi: 'Ganti kata sandi',
			kataSandiDesc: 'Hanya tersedia untuk akun yang memakai kata sandi.',
			keluar: 'Keluar'
		},
		data: {
			cadangan: 'Ekspor semua diagram',
			cadanganDesc: 'Unduh satu berkas JSON berisi diagram Anda.',
			impor: 'Impor cadangan',
			imporDesc: 'Buat dokumen dari berkas JSON yang pernah diunduh.',
			bersih: 'Hapus data lokal',
			bersihDesc: 'Hapus favorit, preferensi, dan cache di browser ini.'
		},
		tentang: {
			versi: 'Versi',
			panduan: 'Panduan pintasan',
			catatan: 'Tampilan mengikuti prinsip Quiet Luxury: satu aksen, tanpa dekorasi berlebih.'
		}
	}
};

export const COPY_KEYS = Object.freeze(Object.keys(WEB_COPY));
