// Data cuplikan landing yang dihasilkan dari kode nyata editor. Tidak ada
// angka fitur atau sintaks DSL yang ditulis tangan.

import { parseDSL } from '../dsl/parser.js';
import { serializeToText } from '../dsl/serializer.js';
import { registeredShapeTypes } from '../utils/shapeCatalog.js';
import { DIAGRAM_TEMPLATES } from '../utils/templates.js';
import { renderDiagramThumbnail, THUMBNAIL_HEIGHT, THUMBNAIL_WIDTH } from './diagramThumbnail.js';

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
// Posisinya dihitung dengan aturan yang sama seperti renderDiagramThumbnail.
const PADDING = 12;
const spanX = Math.max(1, ...LANDING_PREVIEW.nodes.map((node) => node.position.x + 120)) - Math.min(...LANDING_PREVIEW.nodes.map((node) => node.position.x));
const scale = Math.min((THUMBNAIL_WIDTH - PADDING * 2) / spanX, 4);
export const HERO_SELECTION = Object.freeze({
	left: `${(PADDING / THUMBNAIL_WIDTH) * 100}%`,
	top: `${(((THUMBNAIL_HEIGHT - 60 * scale) / 2) / THUMBNAIL_HEIGHT) * 100}%`,
	width: `${((120 * scale) / THUMBNAIL_WIDTH) * 100}%`,
	height: `${((60 * scale) / THUMBNAIL_HEIGHT) * 100}%`
});

const TEMPLATE_LABELS = Object.freeze({
	flowchart: 'Diagram alur',
	erd: 'Diagram ERD',
	usecase: 'Diagram use case',
	sequence: 'Diagram urutan',
	mindmap: 'Mind map',
	orgchart: 'Organisasi',
	network: 'Jaringan',
	bpmn: 'BPMN',
	wireframe: 'Wireframe'
});

const TEMPLATE_ORDER = Object.freeze([
	'flowchart', 'orgchart', 'erd', 'network',
	'sequence', 'bpmn', 'wireframe', 'mindmap'
]);

export const LANDING_TEMPLATES = Object.freeze(TEMPLATE_ORDER.map((key) => {
	const state = DIAGRAM_TEMPLATES[key];
	const nodeCount = state?.nodes?.length ?? 0;
	const edgeCount = state?.edges?.length ?? 0;
	return Object.freeze({
		key,
		label: TEMPLATE_LABELS[key],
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
