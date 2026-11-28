// Informasi build yang dipakai halaman Tentang. Versi diverifikasi terhadap
// package.json oleh test unit agar tidak menjadi angka dekoratif.

export const APP_VERSION = '0.0.1';
export const BUILD_LABEL = process.env.NEXT_PUBLIC_BUILD_LABEL || 'lokal';
