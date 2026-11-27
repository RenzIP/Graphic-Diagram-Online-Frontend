import { isValidCssColor, resolveNodeTextColor } from '../lib/utils/nodeStyle.js';
import { fromApiDocument, toDocumentContent, toDocumentView } from '../lib/stores/document.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

console.log('Opsi 1: hanya warna CSS valid yang masuk ke view.styles.color');
{
	assert(isValidCssColor('white') === false, 'node.color = white adalah kunci palet, bukan warna teks');
	assert(isValidCssColor('red') === false, 'kunci palet red juga ditolak meski nama CSS');
	assert(isValidCssColor('#123456') === true, 'hex valid diterima');
	assert(isValidCssColor('rgb(1, 2, 3)') === true, 'fungsi rgb() diterima');
	assert(isValidCssColor('var(--accent)') === true, 'referensi token CSS diterima');
	assert(isValidCssColor('champagne') === false, 'kunci palet champagne ditolak');
	assert(isValidCssColor('slate') === false, 'kunci palet slate ditolak');
	assert(isValidCssColor('') === false, 'nilai kosong ditolak');

	const state = {
		nodes: [
			{ id: 'white', type: 'process', position: { x: 0, y: 0 }, color: 'white', data: {} },
			{ id: 'token', type: 'process', position: { x: 0, y: 0 }, color: 'champagne', data: {} },
			{ id: 'hex', type: 'process', position: { x: 0, y: 0 }, color: '#123456', data: {} },
			{ id: 'mixed', type: 'process', position: { x: 0, y: 0 }, color: 'slate', style: { fill: '#111111' }, data: {} }
		],
		edges: []
	};
	const view = toDocumentView(state);
	assert(view.styles.white === undefined, 'node.color = white tidak menulis styles.color');
	assert(view.styles.token === undefined, 'kunci palet champagne tidak menulis entri styles');
	assert(view.styles.hex.color === '#123456', 'warna CSS valid dari node.color tetap dicatat');
	assert(view.styles.mixed.fill === '#111111' && !('color' in view.styles.mixed), 'style lama dipertahankan tanpa kunci palet');
}

console.log('Opsi 2: style.color berupa kunci palet diabaikan saat node.color masih ada');
{
	assert(resolveNodeTextColor({ color: 'white', style: { color: 'white' } }) === '#1e293b', 'style.color white dari bug lama kembali ke teks gelap');
	assert(resolveNodeTextColor({ color: 'white' }) === '#1e293b', 'tanpa style.color, white tetap memakai teks gelap');
	assert(resolveNodeTextColor({ color: 'champagne', style: { color: 'champagne' } }) === 'var(--text)', 'kunci palet champagne tidak dipakai sebagai warna teks');
	assert(resolveNodeTextColor({ color: 'red', style: { color: 'red' } }) === 'var(--text)', 'kunci palet yang kebetulan nama CSS juga diabaikan');
	assert(resolveNodeTextColor({ color: 'champagne', style: { color: '#abcdef' } }) === '#abcdef', 'warna CSS eksplisit tetap menang');
	assert(resolveNodeTextColor({ style: { color: 'var(--text-muted)' } }) === 'var(--text-muted)', 'warna token eksplisit tetap menang');
}

console.log('Round-trip: data tersimpan tidak berubah selain koreksi bug');
{
	const originalData = { visual: { cornerRadius: 4 }, link: 'https://example.test' };
	const state = {
		nodes: [{ id: 'n1', type: 'start-end', label: 'Mulai', position: { x: 10, y: 20 }, color: 'white', width: 120, height: 56, data: originalData }],
		edges: []
	};
	const view = toDocumentView(state);
	const content = toDocumentContent(state);
	const restored = fromApiDocument(content, view);
	assert(JSON.stringify(restored.nodes[0].data) === JSON.stringify(originalData), 'node.data tidak berubah dan tidak menerima default baru');
	assert(!('visual' in restored.nodes[0]), 'tidak ada field visual top-level baru');
	assert(!('color' in content.nodes[0]), 'kunci palet tidak ikut tersimpan di content');
	assert(view.styles.n1 === undefined, 'kunci palet tidak ikut tersimpan di view');
	assert(restored.nodes[0].style === undefined, 'tidak ada style.color putih setelah reload');
	assert(resolveNodeTextColor(restored.nodes[0]) === 'var(--text)', 'label memakai warna teks tema, bukan putih');
	assert(restored.nodes[0].position.x === 10 && restored.nodes[0].width === 120, 'posisi dan ukuran tidak berubah');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
