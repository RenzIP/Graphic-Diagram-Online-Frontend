// Data cuplikan landing yang dihasilkan dari kode nyata editor. Tidak ada
// angka fitur atau sintaks DSL yang ditulis tangan.

import { parseDSL } from '../dsl/parser.js';
import { serializeToText } from '../dsl/serializer.js';
import { registeredShapeTypes } from '../utils/shapeCatalog.js';
import { DIAGRAM_TEMPLATES } from '../utils/templates.js';
import { getThumbnailLayout, renderDiagramThumbnail, THUMBNAIL_HEIGHT, THUMBNAIL_WIDTH } from './diagramThumbnail.js';

export const LANDING_PREVIEW = Object.freeze({
	title: 'Alur checkout',
	diagramType: 'flowchart',
	nodes: [
		{ id: 'keranjang', type: 'process', label: 'Keranjang', position: { x: 0, y: 40 } },
		{ id: 'pembayaran', type: 'decision', label: 'Periksa pembayaran', position: { x: 170, y: 40 } },
		{ id: 'selesai', type: 'process', label: 'Selesai', position: { x: 360, y: 40 } }
	],
	edges: [
		{ id: 'e1', source: 'keranjang', target: 'pembayaran', label: 'Lanjut' },
		{ id: 'e2', source: 'pembayaran', target: 'selesai', label: 'Valid' }
	]
});

export const LANDING_DSL = serializeToText(LANDING_PREVIEW, LANDING_PREVIEW.diagramType, LANDING_PREVIEW.title);
export const LANDING_DSL_AST = parseDSL(LANDING_DSL);
export const LANDING_THUMBNAIL = renderDiagramThumbnail(LANDING_PREVIEW);
export const SHAPE_COUNT = registeredShapeTypes().length;

// Node pertama pada thumbnail dipakai sebagai penanda seleksi di mockup hero.
// Posisinya dihitung dari layout yang sama dengan renderer, bukan angka hard
// code, agar padding 12% dan skala tetap selaras saat thumbnail diubah.
const heroLayout = getThumbnailLayout(LANDING_PREVIEW);
const heroNode = heroLayout.nodes[0];
export const HERO_SELECTION = Object.freeze({
	left: `${(heroNode.displayX / THUMBNAIL_WIDTH) * 100}%`,
	top: `${(heroNode.displayY / THUMBNAIL_HEIGHT) * 100}%`,
	width: `${(heroNode.displayW / THUMBNAIL_WIDTH) * 100}%`,
	height: `${(heroNode.displayH / THUMBNAIL_HEIGHT) * 100}%`
});

export const LANDING_TEMPLATE_FILTERS = Object.freeze([
	Object.freeze({ id: 'semua', label: 'Semua' }),
	Object.freeze({ id: 'alur', label: 'Alur' }),
	Object.freeze({ id: 'data', label: 'Data' }),
	Object.freeze({ id: 'jaringan', label: 'Jaringan' }),
	Object.freeze({ id: 'organisasi', label: 'Organisasi' }),
	Object.freeze({ id: 'desain', label: 'Desain' })
]);

const TEMPLATE_DETAILS = Object.freeze({
	flowchart: Object.freeze({ label: 'Diagram alur', category: 'alur', icon: 'alur', tipe: 'flowchart', deskripsi: 'Cabang keputusan dari awal sampai selesai.' }),
	orgchart: Object.freeze({ label: 'Organisasi', category: 'organisasi', icon: 'organisasi', tipe: 'flowchart', deskripsi: 'Struktur pimpinan, bidang, dan staf.' }),
	erd: Object.freeze({ label: 'Diagram ERD', category: 'data', icon: 'data', tipe: 'erd', deskripsi: 'Entitas, atribut, dan relasi satu ke banyak.' }),
	network: Object.freeze({ label: 'Jaringan', category: 'jaringan', icon: 'jaringan', tipe: 'flowchart', deskripsi: 'Perangkat dari internet sampai basis data.' }),
	sequence: Object.freeze({ label: 'Diagram urutan', category: 'alur', icon: 'alur', tipe: 'sequence', deskripsi: 'Pesan berurutan antaraktor dan sistem.' }),
	bpmn: Object.freeze({ label: 'BPMN', category: 'alur', icon: 'alur', tipe: 'flowchart', deskripsi: 'Alur pengajuan dengan dua hasil akhir.' }),
	wireframe: Object.freeze({ label: 'Kerangka halaman', category: 'desain', icon: 'desain', tipe: 'flowchart', deskripsi: 'Susunan halaman beranda dalam satu bingkai.' }),
	mindmap: Object.freeze({ label: 'Peta pikiran', category: 'desain', icon: 'desain', tipe: 'mindmap', deskripsi: 'Topik pusat dengan cabang dan turunannya.' })
});

const TEMPLATE_ORDER = Object.freeze([
	'flowchart', 'orgchart', 'erd', 'network',
	'sequence', 'bpmn', 'wireframe', 'mindmap'
]);

export const LANDING_TEMPLATES = Object.freeze(TEMPLATE_ORDER.map((key) => {
	const state = DIAGRAM_TEMPLATES[key];
	const nodeCount = state?.nodes?.length ?? 0;
	const edgeCount = state?.edges?.length ?? 0;
	const detail = TEMPLATE_DETAILS[key];
	return Object.freeze({
		key,
		label: detail.label,
		category: detail.category,
		icon: detail.icon,
		tipe: detail.tipe,
		deskripsi: detail.deskripsi,
		featured: key === 'flowchart',
		// Kartu lebar menutup sisa sel pada kisi 4 kolom dan 2 kolom.
		wide: key === 'network',
		href: `/dashboard?template=${encodeURIComponent(key)}`,
		meta: `${nodeCount} node · ${edgeCount} sambungan`,
		thumbnail: renderDiagramThumbnail(state)
	});
}));

export const LANDING_FACTS = Object.freeze([
	'Kanvas + DSL',
	'Kolaborasi langsung',
	`Ekspor PNG, SVG, PDF, JSON, DSL`,
	`${SHAPE_COUNT} bentuk terdaftar`
]);
