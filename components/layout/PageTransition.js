/**
 * C7e: pembungkus transisi masuk halaman (dashboard ↔ editor).
 *
 * Durasi dan gerak sepenuhnya diatur CSS (`.page-transition` di globals.css)
 * supaya `prefers-reduced-motion` dan pengaturan "Kurangi animasi" dapat
 * mematikannya tanpa JavaScript tambahan. Komponen ini sengaja tanpa hook: ia
 * hanya pembungkus, jadi tidak menambah render atau state.
 *
 * Latar belakang `--canvas` dipasang pada pembungkus agar tidak ada satu bingkai
 * putih/kosong selama animasi. Skeleton pemuatan milik halaman tetap dirender
 * di dalamnya, jadi isi tidak pernah kosong.
 */
export default function PageTransition({ children }) {
	return (
		<div className="page-transition" data-testid="page-transition" data-page-transition="enter">
			{children}
		</div>
	);
}
