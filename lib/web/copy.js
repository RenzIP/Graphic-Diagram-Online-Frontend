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
			deskripsi: 'Pilih kerangka yang sudah rapi, lalu sesuaikan isinya.',
			buka: 'Buka template',
			gunakan: 'Gunakan template',
			filterLabel: 'Saring template'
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
			workspace: 'Semua ruang kerja',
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
			deskripsi: 'Mulai dari template, kanvas kosong, atau berkas yang sudah Anda miliki.',
			dariTemplate: 'Mulai dari template',
			kanvasKosong: 'Mulai dari kanvas kosong',
			imporBerkas: 'Impor berkas',
			langkah: 'Langkah awal',
			langkahItem: ['Buat diagram pertama', 'Coba DSL', 'Ekspor hasil']
		},
		templat: {
			judulRingkas: 'Mulai dari template',
			deskripsiRingkas: 'Pilih kerangka yang sudah rapi, lalu sesuaikan isinya.',
			lipat: 'Lipat template',
			buka: 'Tampilkan template',
			tersimpan: 'Pilihan tersimpan di browser ini',
			cari: 'Cari template',
			cariPlaceholder: 'Cari nama atau jenis template',
			semuaTipe: 'Semua tipe',
			tidakAda: 'Tidak ada template yang cocok.',
			ruangKerja: 'Ruang kerja',
			proyek: 'Proyek',
			tanpaProyek: 'Tanpa proyek',
			tipeDiagram: 'Tipe diagram',
			templateOpsional: 'Template (opsional)',
			judulDiagram: 'Judul diagram',
			pratinjauGagal: 'Pratinjau tidak dapat dimuat'
		},
		tidakCocok: {
			judul: 'Tidak ada diagram yang cocok',
			deskripsi: 'Ubah kata kunci atau filter untuk melihat hasil lain.'
		},
		kartu: {
			diubah: 'Diubah',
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
	},
	auth: {
		subtitle: 'Studio diagram visual',
		masuk: {
			judul: 'Masuk ke GraDiOl',
			deskripsi: 'Kanvas siap saat Anda masuk.',
			identitas: 'Email atau nama pengguna',
			kataSandi: 'Kata sandi',
			ingat: 'Ingat saya',
			lupa: 'Lupa kata sandi?',
			tombol: 'Masuk',
			memasukkan: 'Memasukkan...',
			atau: 'Atau lanjutkan dengan',
			belumPunya: 'Belum punya akun?',
			validasi: 'Isi email atau nama pengguna dan kata sandi.',
			berhasil: 'Berhasil masuk. Mengalihkan...',
			gagal: 'Masuk gagal',
			salah: 'Email atau kata sandi tidak benar',
			tidakDitemukanJudul: 'Akun tidak ditemukan',
			tidakDitemukanPesan: 'Email atau nama pengguna ini belum terdaftar. Buat akun baru untuk melanjutkan.',
			oauthGagal: 'Masuk dengan penyedia gagal',
			batal: 'Batal'
		},
		daftar: {
			judul: 'Buat akun',
			deskripsi: 'Siapkan ruang kerja Anda dalam satu langkah.',
			nama: 'Nama lengkap',
			pengguna: 'Nama pengguna',
			email: 'Alamat email',
			kataSandi: 'Kata sandi',
			ulangi: 'Ulangi kata sandi',
			kekuatan: ['Sangat lemah', 'Lemah', 'Cukup', 'Baik', 'Kuat'],
			validasi: 'Lengkapi seluruh kolom.',
			benda: 'Kata sandi tidak sama.',
			syarat: 'Saya menyetujui ketentuan penggunaan GraDiOl.',
			perjanjian: 'Anda harus menyetujui ketentuan penggunaan.',
			berhasil: 'Akun dibuat. Silakan masuk.',
			gagal: 'Pendaftaran gagal',
			atau: 'Atau daftar dengan',
			sudahPunya: 'Sudah punya akun?',
			membuat: 'Membuat akun...'
		},
		lupa: {
			judul: 'Tautan pengganti kata sandi',
			deskripsi: 'Pengiriman tautan melalui email belum tersedia pada lingkungan ini.',
			detail: [
				'Bila Anda sudah masuk, gunakan Pengaturan → Akun dan keamanan → Ganti kata sandi.',
				'Untuk akun lain, hubungi administrator workspace Anda.',
				'Tidak ada tautan yang dikirim dari halaman ini.'
			],
			pengaturan: 'Buka pengaturan',
			kembali: 'Kembali ke masuk'
		}
	},
	tim: {
		judul: 'Anggota Tim',
		deskripsi: 'Kelola akses workspace dan peran anggota.',
		tambah: 'Tambah anggota',
		muatWorkspace: 'Memuat workspace...',
		belumWorkspace: {
			judul: 'Belum ada workspace',
			deskripsi: 'Buat workspace terlebih dahulu sebelum mengundang anggota.',
			tombol: 'Buat workspace'
		},
		pilihWorkspace: 'Pilih ruang kerja yang anggotanya ingin dikelola.',
		anggota: 'Anggota',
		hanyaPemilik: 'Hanya pemilik yang bisa mengelola anggota',
		muatAnggota: 'Memuat anggota...',
		belumAnggota: 'Belum ada anggota dalam workspace ini.',
		anda: 'Anda',
		pengguna: 'Pengguna',
		peran: { pemilik: 'Pemilik', editor: 'Editor', pembaca: 'Pembaca' },
		ubahPeran: 'Ubah peran',
		keluar: 'Keluar',
		hapus: 'Hapus',
		dialogTambah: {
			judul: 'Tambah anggota',
			identitas: 'Username atau email',
			contoh: 'mis. rani atau rani@contoh.com',
			peran: 'Peran',
			editor: 'Editor — dapat mengedit diagram',
			pembaca: 'Pembaca — hanya melihat',
			batal: 'Batal',
			tambah: 'Tambah',
			menambahkan: 'Menambahkan...'
		},
		dialogHapus: {
			judul: 'Konfirmasi',
			diri: 'Yakin ingin keluar dari workspace ini?',
			orang: 'Yakin ingin menghapus {nama} dari workspace?',
			lanjut: 'Ya, lanjutkan',
			memproses: 'Memproses...'
		},
		pesan: {
			ditambah: 'Anggota ditambahkan.',
			gagalDitambah: 'Gagal menambahkan anggota.',
			peran: 'Peran diperbarui.',
			gagalPeran: 'Gagal memperbarui peran.',
			dihapus: 'Anggota dihapus.',
			gagalDihapus: 'Gagal menghapus anggota.',
			gagalMuat: 'Gagal memuat data.'
		}
	},
	workspace: {
		default: 'Workspace',
		deskripsi: 'Kelola proyek dan dokumen diagram dalam ruang kerja ini.',
		ubah: 'Ubah workspace',
		hapus: 'Hapus workspace',
		proyekBaru: 'Proyek baru',
		metrik: {
			proyek: 'Proyek',
			disimpan: 'Disimpan dalam workspace ini',
			peran: 'Peran akses',
			tingkat: 'Level izin saat ini',
			status: 'Status workspace',
			aktif: 'Aktif',
			siap: 'Siap untuk proyek dan dokumen baru'
		},
		proyek: {
			judul: 'Proyek',
			deskripsi: 'Kumpulan diagram dan dokumen dalam ruang kerja ini.',
			banyak: '{n} proyek'
		},
		belumProyek: {
			judul: 'Belum ada proyek',
			deskripsi: 'Kelompokkan diagram terkait dalam satu proyek.',
			tombol: 'Proyek baru'
		},
		kartu: {
			ruang: 'Ruang proyek',
			dokumen: '{n} dokumen',
			dokumenBaru: 'Dokumen baru',
			hapus: 'Hapus',
			lihat: 'Lihat dokumen',
			diperbarui: 'Diperbarui {waktu}',
			tanpaDeskripsi: 'Belum ada deskripsi proyek.'
		},
		dokumen: {
			judul: 'Dokumen',
			deskripsi: 'Buka atau hapus dokumen dari proyek ini.',
			kosong: 'Belum ada dokumen. Gunakan "Dokumen baru" untuk membuat satu.',
			hapus: 'Hapus dokumen'
		},
		dialogProyek: {
			judul: 'Proyek baru',
			nama: 'Nama proyek',
			contoh: 'Mis. Desain produk',
			deskripsi: 'Deskripsi (opsional)',
			placeholder: 'Apa tujuan proyek ini?',
			batal: 'Batal',
			buat: 'Buat proyek',
			membuat: 'Membuat...'
		},
		dialogDokumen: {
			judul: 'Dokumen baru',
			judulInput: 'Judul',
			contoh: 'Tanpa judul',
			tipe: 'Jenis diagram'
		},
		dialogUbah: {
			judul: 'Ubah workspace',
			nama: 'Nama workspace',
			contoh: 'Mis. Tim desain',
			deskripsi: 'Deskripsi (opsional)',
			placeholder: 'Apa fungsi workspace ini?',
			batal: 'Batal',
			simpan: 'Simpan perubahan',
			menyimpan: 'Menyimpan...'
		},
		dialogHapus: {
			judul: 'Hapus workspace',
			pesan: 'Workspace "{nama}" dan seluruh proyek serta dokumennya akan dihapus.',
			batal: 'Batal',
			ya: 'Ya, hapus workspace',
			menghapus: 'Menghapus...'
		},
		konfirmasiProyek: {
			judul: 'Hapus proyek',
			pesan: 'Proyek "{nama}" dan seluruh dokumennya akan dihapus.',
			tombol: 'Ya, hapus'
		},
		konfirmasiDokumen: {
			judul: 'Hapus dokumen',
			pesan: 'Dokumen "{nama}" akan dihapus.',
			tombol: 'Ya, hapus'
		},
		pesan: {
			diperbarui: 'Workspace berhasil diperbarui.',
			gagalUbah: 'Gagal memperbarui workspace.',
			dihapus: 'Workspace berhasil dihapus.',
			gagalHapus: 'Gagal menghapus workspace.'
		}
	}
};

export const COPY_KEYS = Object.freeze(Object.keys(WEB_COPY));
