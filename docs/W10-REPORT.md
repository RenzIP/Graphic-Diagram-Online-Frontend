# W10 - Laporan audit WCAG otomatis (axe-core)

Laporan ini menutup butir "skor axe/WCAG otomatis" yang sebelumnya tercatat sebagai belum teruji di `W9-REPORT.md`. Lingkup tetap frontend dan konfigurasi lingkungan lokal: tidak ada push, PR, review, merge, endpoint, migrasi/skema DB, secret, atau perubahan backend. Backend development `8081` dan frontend `3000`/`3001` dipakai seperti pada W9; backend `8080` dan database produksi tidak disentuh.

## 1. Cara ukur

- DevDependency eksak yang ditambahkan: `@axe-core/playwright@4.14.1` dan `axe-core@4.14.1` (MPL-2.0). `playwright-core@1.65.1` sudah ada. Keduanya hanya dipakai skrip `e2e/`, bukan bundle aplikasi. Node v24.13.0 memenuhi engines `>=22.12.0`.
- Skrip baru `e2e/w10-axe.mjs` terpilih otomatis oleh `e2e/run-all.mjs` lewat pola `w\d+-`, sehingga ikut berjalan pada `$env:E2E_STRICT='1'; $env:E2E_BACKEND='1'; node e2e/run-all.mjs`.
- Delapan pemindaian nyata memakai Microsoft Edge yang sudah terpasang (tanpa mengunduh browser):

  | Halaman | Lebar | Tema |
  | --- | --- | --- |
  | `/` | 375 | light |
  | `/` | 1440 | dark |
  | `/login` | 1280 | light |
  | `/register` | 1280 | dark |
  | `/settings` | 375 | light |
  | `/settings` | 1440 | dark |
  | `/editor/demo` | 1440 | light |
  | `/editor/demo` | 375 | dark |

- Tag yang diminta: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. Yang menggagalkan tur: pelanggaran ber-impact `serious`/`critical`, error konsol, `pageerror`, dan `documentElement.scrollWidth - window.innerWidth > 1` px. Aturan axe tidak dinonaktifkan. Hasil mentas ditulis ke `e2e/w10-axe-results.json` (git-ignored).

## 2. Temuan nyata dan perbaikan

Axe awalnya melaporkan 13 pelanggaran dan 8 pemeriksaan gagal. Semua diperbaiki di akar masalah, bukan dengan menyembunyikan aturan:

1. **`label-content-name-mismatch` (serious)** - delapan kartu template pada landing, tautan logo di `/login` dan `/register`, tombol judul dokumen, pemicu Editor DSL, dan tombol reset latar kanvas memiliki `aria-label` yang tidak memuat seluruh teks terlihat. Nama aksesibel kini berasal dari konten: prefiks tersembunyi `Buka template: ` dan `Beranda: ` ditambahkan di dalam tautan, atribut `aria-label` yang bertabrakan dihapus, dan judul tombol memakai teks dokumen yang sebenarnya. `e2e/w2-landing.mjs` diselaraskan untuk membaca nama dari konten, bukan dari atribut yang sudah dihapus.
2. **`aria-required-children` (critical)** - `role="tablist"` pada tab halaman memuat tombol tambah/ganti/pindah/hapus halaman. Tab kini berada di pembungkus `role="tablist"` tersendiri; tombol aksi berada di luar pembungkus itu. Selector `data-testid` lama tidak berubah.
3. **`aria-prohibited-attr` (serious)** - `aria-label` pada `<label>` handle sidebar tidak valid tanpa role. Atribut dihapus; checkbox terkait tetap memiliki nama aksesibel.
4. **`link-in-text-block` (serious)** - tautan "Masuk" di teks bantuan pengaturan tidak dibedakan secara visual dan kontrasnya terhadap teks di sekitar hanya 1,06:1 (light) / 1,51:1 (dark). Tautan kini diberi underline.
5. **`color-contrast` (serious)** - pada 375 px, bilah menu editor menimpa tombol aksen "Simpan", sehingga axe mengukur teks "Bantuan" terhadap latar aksen (1,17:1). Header kini membungkus bilah menu ke baris kedua dengan `flex-wrap`, bukan menumpuknya di atas tombol.

## 3. Hasil

| Pengukuran | Hasil |
| --- | --- |
| `node e2e/w10-axe.mjs` | **32 pass, 0 fail**, 0 pelanggaran serious/critical |
| `npm run lint` | 0 error, 1 warning lama `postcss.config.mjs` |
| `npm run build` | sukses, Next.js 16.2.9, 12 halaman, warning deprecation middleware |
| `npm run test:unit` | 94 pass, 0 fail |
| `E2E_STRICT=1 E2E_BACKEND=1 node e2e/run-all.mjs` | exit 0; seluruh tur 0 gagal, termasuk `w10-axe` 32/0, `w2-landing` 29/0, `p11l` 54/0/1 skip, `p11m` 28/0/3 skip |
| `GET http://localhost:8081/api/health` | 200 |

Log lengkap gerbang: `D:\gradiol-temp\gate-w10.log`. Frontend di-build ulang dan kedua proses `next start` direstart sebelum gerbang penuh dijalankan. Tidak ada error console dan tidak ada overflow horizontal pada delapan kombinasi di atas.

## 4. Batas jujur

Axe masih mencatat **10 item `incomplete`** (2+2 pada landing, 1 pada settings dark, 3 pada editor light, 2 pada editor mobile dark). Item ini memerlukan peninjauan manusia dan sengaja tidak dihitung sebagai lulus otomatis; karenanya laporan ini tidak menyatakan "AA universal". Audit ini juga **tidak** membuktikan: NVDA/JAWS/VoiceOver, papan ketik atau perangkat sentuh fisik, font/outline ekspor SVG lintas sistem operasi, alur OAuth sampai konsent penyedia, kesetaraan pixel-for-pixel dengan draw.io, atau klaim estetika "sudah cantik".

## 5. Berikutnya

Tidak ada tugas baru yang dimulai di W10. Pekerjaan yang masih menunggu prasyarat perangkat/akun tetap tercatat di `PROGRESS.md`. Tidak ada push, PR, review, atau merge.

## 6. Catatan ADM-3

Laporan ini tetap mencatat hasil W10. Pada ADM-3, `e2e/w10-axe.mjs` diperluas menjadi **sepuluh** kombinasi dengan menambahkan `/admin` 1440 terang dan 375 gelap; hasil gerbang menjadi **41 pass / 0 fail**, 0 pelanggaran serious/critical, console error 0, dan overflow 0. Token admin development dipakai hanya di memori; kata sandi tidak ditulis ke artefak atau keluaran. Rincian ada di `PROGRESS.md` dan `RUNBOOK.md`.
