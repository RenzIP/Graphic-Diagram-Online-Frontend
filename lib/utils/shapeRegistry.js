// Additive shape registry data. Pure data only: no stores, React, document
// writes, or new persisted fields. Existing type ids are never renamed.
// F2a fills the seven frozen libraries; F2b adds four new libraries.

import {
	F2B_ALIASES,
	F2B_DEFAULT_FILLS,
	F2B_DSL_BY_TYPE,
	F2B_ICON_PATHS,
	F2B_LABELS,
	F2B_SHAPE_SIZES,
	F2B_SHAPE_TYPES,
	F2B_SHAPES,
	F2B_TYPE_BY_DSL,
	getF2bShapeDefaultFill,
	getF2bShapeGlyphPath
} from './shapeRegistryF2b.js';

const ICON = {
	rect: 'M4 6h16v12H4z',
	roundRect: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
	ellipse: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6Z',
	diamond: 'M12 4 20 12 12 20 4 12Z',
	triangle: 'M12 5 21 19H3Z',
	pentagon: 'M12 4 20 10 17 20H7L4 10Z',
	hexagon: 'M8 5h8l4 7-4 7H8l-4-7Z',
	octagon: 'M9 5h6l4 4v6l-4 4H9l-4-4V9Z',
	star: 'M12 4l2.4 5 5.6.5-4.2 3.7 1.3 5.5L12 15.8 7 18.7l1.3-5.5L4 9.5 9.6 9Z',
	cloud: 'M7 17h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 7 8.5 4.3 4.3 0 0 0 7 17Z',
	cylinder: 'M6 6c0-1.7 2.7-3 6-3s6 1.3 6 3v12c0 1.7-2.7 3-6 3s-6-1.3-6-3Z M6 6c0 1.7 2.7 3 6 3s6-1.3 6-3',
	document: 'M6 4h9l4 4v12H6Z M15 4v4h4',
	note: 'M6 5h9l4 4v10H6Z M15 5v4h4',
	callout: 'M5 5h14v10h-8l-4 4v-4H5Z',
	cross: 'M12 4v16M4 12h16',
	plus: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z',
	bracketLeft: 'M9 4H5v16h4 M9 8H7v8h2',
	bracketRight: 'M15 4h4v16h-4 M15 8h2v8h-2',
	chevron: 'M4 5h12l4 7-4 7H4l4-7Z',
	arrowLeft: 'M20 10H10V5L3 12l7 7v-5h10Z',
	arrowRight: 'M4 10h10V5l7 7-7 7v-5H4Z',
	arrowUp: 'M10 20V10H5l7-7 7 7h-5v10Z',
	arrowDown: 'M10 4v10H5l7 7 7-7h-5V4Z',
	arrowDouble: 'M8 5 3 12l5 7v-4h8v4l5-7-5-7v4H8Z',
	arrowNotched: 'M4 10h9V5l7 7-7 7v-5H4l3-3Z',
	curlyLeft: 'M14 4h-4a4 4 0 0 0-4 4v3a2 2 0 0 1-2 2 2 2 0 0 1 2 2v3a4 4 0 0 0 4 4h4',
	curlyRight: 'M10 4h4a4 4 0 0 1 4 4v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a4 4 0 0 1-4 4h-4',
	dimension: 'M3 12h18 M4 9v6 M20 9v6 M9 10h6 M9 14h6',
	elbow: 'M5 4v9h9v7 M5 4l3 3M5 4 2 7 M14 20l3-3m-3 3 3 3',
	lifeline: 'M12 3v18 M4 4h16 M4 20h16',
	bar: 'M4 10h16v4H4Z',
	fragment: 'M4 4h6v3h10v13H4Z M4 10h16',
	component: 'M6 5h12v14H6Z M3 9h3 M3 15h3 M18 9h3 M18 15h3',
	lollipop: 'M4 12h10 M17 12a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',
	port: 'M8 8h8v8H8Z M12 3v5 M12 16v5',
	task: 'M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z',
	event: 'M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z',
	gateway: 'M12 4 20 12 12 20 4 12Z',
	server: 'M4 5h16v6H4z M4 13h16v6H4z M7 8h.01 M7 16h.01',
	pool: 'M4 4h16v16H4Z M10 4v16',
	lane: 'M4 4h16v12H4Z M4 10h16',
	envelope: 'M3 6h18v12H3Z M3 7l9 7 9-7',
	group: 'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z'
};

// Explicit 24px icons for the frozen legacy type ids. The sidebar used to
// keep this table locally and silently drew a rectangle for input-output and
// interface; keeping it here makes registry completeness testable in Node.
const LEGACY_ICON_PATHS = {
	process: ICON.rect,
	rounded: ICON.roundRect,
	ellipse: ICON.ellipse,
	triangle: ICON.triangle,
	diamond: ICON.diamond,
	parallelogram: 'M8 6h12l-4 12H4Z',
	hexagon: ICON.hexagon,
	octagon: ICON.octagon,
	trapezoid: 'M7 6h10l3 12H4Z',
	star: ICON.star,
	cloud: ICON.cloud,
	note: ICON.note,
	callout: ICON.callout,
	cylinder: ICON.cylinder,
	cube: 'M12 3 4 7v10l8 4 8-4V7Z M4 7l8 4 8-4 M12 11v10',
	cross: ICON.cross,
	text: 'M5 6h14M12 6v13M9 19h6',
	'arrow-left': 'M20 12H5m0 0 5-5m-5 5 5 5',
	'arrow-right': 'M4 12h15m0 0-5-5m5 5-5 5',
	actor: 'M12 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M8 20v-2a4 4 0 0 1 8 0v2 M6 10l-2 6m14-6 2 6',
	package: 'M12 3 4 7v10l8 4 8-4V7Z M4 7l8 4 8-4',
	'manual-input': 'M5 8h14v8H5Z M5 11h14',
	'manual-operation': 'M12 4v16M4 12h16M8 8l8 8M16 8l-8 8',
	preparation: ICON.hexagon,
	delay: 'M5 12h4l2-6 3 12 2-6h3',
	display: 'M4 6h16v10H4Z M8 19h8',
	document: ICON.document,
	'multi-document': 'M4 6h12v14H4Z M8 3h12v14',
	'internal-storage': 'M4 6h16v12H4Z M4 10h16 M8 14h8',
	collate: 'M5 7h6v10H5Z M13 7h6v10h-6Z M11 12h2',
	'off-page': 'M7 4h10v10H7z M12 14v6m0 0-3-3m3 3 3-3',
	server: ICON.server,
	'input-output': 'M8 6h12l-4 12H4Z M4 12h12',
	interface: ICON.lollipop,
	'start-end': ICON.roundRect,
	terminator: ICON.roundRect,
	decision: ICON.diamond,
	usecase: ICON.ellipse,
	class: ICON.rect,
	entity: ICON.rect,
	'weak-entity': ICON.diamond,
	attribute: ICON.ellipse,
	relationship: ICON.diamond,
	'start-event': ICON.ellipse,
	'intermediate-event': ICON.ellipse,
	'end-event': ICON.ellipse,
	gateway: ICON.gateway,
	database: ICON.cylinder
};

const s = (type, label, labelId, family, width, height, perimeter = 'rect', glyph = null, iconPath = ICON[family] || ICON.rect) => ({
	type,
	label,
	labelId,
	icon: labelId ? labelId.charAt(0) : '\u2022',
	iconPath,
	family,
	width,
	height,
	perimeter,
	glyph,
	// Word characters only: the existing DSL parser accepts \w+ node types.
	dsl: type.replace(/-/g, '_')
});

export const EXTRA_SHAPES_BY_CATEGORY = {
	general: [
		s('pentagon', 'Pentagon', 'Pentagonal', 'pentagon', 120, 60),
		s('plus', 'Plus', 'Tambah', 'plus', 90, 90),
		s('bracket-left', 'Left Bracket', 'Kurung kiri', 'bracketLeft', 100, 80),
		s('bracket-right', 'Right Bracket', 'Kurung kanan', 'bracketRight', 100, 80),
		s('chevron', 'Chevron', 'Chevron', 'chevron', 140, 60),
		s('rounded-diamond', 'Rounded Diamond', 'Belah ketupat bulat', 'diamond', 100, 100, 'diamond'),
		s('wave', 'Wave', 'Gelombang', 'wave', 140, 60),
		s('trapezoid-inverted', 'Inverted Trapezoid', 'Trapesium terbalik', 'trapezoidInverted', 120, 60, 'trapezoid')
	],
	flowchart: [
		s('summing-junction', 'Summing Junction', 'Titik gabung', 'ellipse', 70, 70, 'ellipse'),
		s('merge', 'Merge', 'Gabung', 'diamond', 100, 100, 'diamond'),
		s('sort', 'Sort', 'Urutkan', 'diamond', 100, 100, 'diamond'),
		s('connector', 'Connector', 'Konektor', 'ellipse', 60, 60, 'ellipse'),
		s('data', 'Data', 'Data', 'parallelogram', 120, 60, 'parallelogram'),
		s('predefined-process', 'Predefined Process', 'Proses tertentu', 'predefined', 140, 60),
		s('binary-input', 'Binary Input', 'Input biner', 'ellipse', 120, 60, 'ellipse'),
		s('multi-input', 'Multi Input', 'Input ganda', 'parallelogram', 120, 60, 'parallelogram'),
		s('manual-loop', 'Manual Loop', 'Putaran manual', 'hexagon', 120, 60, 'hexagon')
	],
	uml: [
		s('lifeline', 'Lifeline', 'Garis hidup', 'lifeline', 60, 140),
		s('activation', 'Activation', 'Aktivasi', 'bar', 30, 120),
		s('fragment-alt', 'Alt Fragment', 'Fragment alt', 'fragment', 180, 120),
		s('fragment-loop', 'Loop Fragment', 'Fragment loop', 'fragment', 180, 120),
		s('fragment-opt', 'Opt Fragment', 'Fragment opt', 'fragment', 180, 120),
		s('state', 'State', 'State', 'roundRect', 120, 70),
		s('initial-state', 'Initial State', 'State awal', 'ellipse', 60, 60, 'ellipse'),
		s('final-state', 'Final State', 'State akhir', 'ellipse', 60, 60, 'ellipse', 'final'),
		s('fork', 'Fork', 'Fork', 'bar', 160, 20),
		s('join', 'Join', 'Join', 'bar', 160, 20),
		s('uml-component', 'Component', 'Komponen', 'component', 140, 80),
		s('uml-node', 'Node', 'Node', 'cube', 140, 80),
		s('uml-object', 'Object', 'Objek', 'roundRect', 140, 70),
		s('boundary', 'Boundary', 'Batas', 'ellipse', 70, 70, 'ellipse'),
		s('control', 'Control', 'Kontrol', 'ellipse', 70, 70, 'ellipse', 'control'),
		s('uml-entity', 'Entity', 'Entitas', 'roundRect', 140, 70),
		s('interface-lollipop', 'Interface', 'Antarmuka', 'lollipop', 120, 60),
		s('provided-interface', 'Provided Interface', 'Antarmuka disediakan', 'lollipop', 120, 60),
		s('required-interface', 'Required Interface', 'Antarmuka dibutuhkan', 'lollipop', 120, 60),
		s('port', 'Port', 'Port', 'port', 60, 60),
		s('deployment-node', 'Deployment Node', 'Node deployment', 'cube', 140, 90),
		s('history-state', 'History State', 'State riwayat', 'ellipse', 60, 60, 'ellipse', 'history'),
		s('activity-final', 'Activity Final', 'Akhir aktivitas', 'ellipse', 60, 60, 'ellipse', 'final')
	],
	erd: [
		s('weak-relationship', 'Weak Relationship', 'Relasi lemah', 'diamond', 120, 90, 'diamond', 'double'),
		s('identifying-relationship', 'Identifying Relationship', 'Relasi identifikasi', 'diamond', 120, 90, 'diamond'),
		s('non-identifying-relationship', 'Non-identifying Relationship', 'Relasi non-identifikasi', 'diamond', 120, 90, 'diamond', 'dashed'),
		s('erd-crowfoot-one', 'Crow Foot One', 'Crow foot satu', 'rect', 90, 60, 'rect', 'crowOne'),
		s('erd-crowfoot-many', 'Crow Foot Many', 'Crow foot banyak', 'rect', 90, 60, 'rect', 'crowMany'),
		s('erd-crowfoot-zero-one', 'Crow Foot Zero Or One', 'Crow foot nol atau satu', 'rect', 90, 60, 'rect', 'crowZeroOne')
	],
	bpmn: [
		s('bpmn-task', 'Task', 'Tugas', 'task', 120, 80),
		s('bpmn-user-task', 'User Task', 'Tugas pengguna', 'task', 120, 80, 'rect', 'user'),
		s('bpmn-service-task', 'Service Task', 'Tugas layanan', 'task', 120, 80, 'rect', 'gear'),
		s('bpmn-script-task', 'Script Task', 'Tugas skrip', 'task', 120, 80, 'rect', 'script'),
		s('bpmn-manual-task', 'Manual Task', 'Tugas manual', 'task', 120, 80, 'rect', 'manual'),
		s('bpmn-business-rule-task', 'Business Rule Task', 'Tugas aturan bisnis', 'task', 120, 80, 'rect', 'rule'),
		s('bpmn-receive-task', 'Receive Task', 'Tugas terima', 'task', 120, 80, 'rect', 'receive'),
		s('bpmn-send-task', 'Send Task', 'Tugas kirim', 'task', 120, 80, 'rect', 'send'),
		s('bpmn-subprocess', 'Subprocess', 'Subproses', 'task', 160, 100, 'rect', 'plusBottom'),
		s('bpmn-event-subprocess', 'Event Subprocess', 'Subproses event', 'task', 160, 100, 'rect', 'eventBottom'),
		s('bpmn-transaction', 'Transaction', 'Transaksi', 'task', 160, 100, 'rect', 'doubleBottom'),
		s('bpmn-start-message', 'Start Message Event', 'Event awal pesan', 'event', 70, 70, 'ellipse', 'message'),
		s('bpmn-start-timer', 'Start Timer Event', 'Event awal timer', 'event', 70, 70, 'ellipse', 'timer'),
		s('bpmn-start-signal', 'Start Signal Event', 'Event awal sinyal', 'event', 70, 70, 'ellipse', 'signal'),
		s('bpmn-end-message', 'End Message Event', 'Event akhir pesan', 'event', 70, 70, 'ellipse', 'messageEnd'),
		s('bpmn-end-error', 'End Error Event', 'Event akhir error', 'event', 70, 70, 'ellipse', 'error'),
		s('bpmn-end-cancel', 'End Cancel Event', 'Event akhir batal', 'event', 70, 70, 'ellipse', 'cancel'),
		s('bpmn-intermediate-timer', 'Intermediate Timer Event', 'Event timer antara', 'event', 70, 70, 'ellipse', 'timer'),
		s('bpmn-intermediate-message', 'Intermediate Message Event', 'Event pesan antara', 'event', 70, 70, 'ellipse', 'message'),
		s('bpmn-intermediate-error', 'Intermediate Error Event', 'Event error antara', 'event', 70, 70, 'ellipse', 'error'),
		s('bpmn-xor', 'XOR Gateway', 'Gerbang XOR', 'gateway', 90, 90, 'diamond', 'xor'),
		s('bpmn-and', 'AND Gateway', 'Gerbang AND', 'gateway', 90, 90, 'diamond', 'and'),
		s('bpmn-or', 'OR Gateway', 'Gerbang OR', 'gateway', 90, 90, 'diamond', 'or'),
		s('bpmn-event-gateway', 'Event Gateway', 'Gerbang event', 'gateway', 90, 90, 'diamond', 'eventGateway'),
		s('bpmn-complex-gateway', 'Complex Gateway', 'Gerbang kompleks', 'gateway', 90, 90, 'diamond', 'complex'),
		s('bpmn-data-object', 'Data Object', 'Objek data', 'document', 70, 90),
		s('bpmn-data-store', 'Data Store', 'Penyimpanan data', 'cylinder', 80, 90),
		s('bpmn-message', 'Message', 'Pesan', 'envelope', 110, 70),
		s('bpmn-data-input', 'Data Input', 'Input data', 'document', 70, 90),
		s('bpmn-pool', 'Pool', 'Kolam', 'pool', 300, 120),
		s('bpmn-lane', 'Lane', 'Jalur', 'lane', 300, 80),
		s('bpmn-group', 'Group', 'Grup', 'group', 200, 120),
		s('bpmn-annotation', 'Annotation', 'Anotasi', 'note', 140, 80),
		s('bpmn-boundary-event', 'Boundary Event', 'Event batas', 'event', 60, 60, 'ellipse', 'error'),
		s('bpmn-compensate', 'Compensation', 'Kompensasi', 'event', 70, 70, 'ellipse', 'compensate')
	],
	network: [
		s('load-balancer', 'Load Balancer', 'Penyeimbang beban', 'roundRect', 140, 80, 'rect', 'balance'),
		s('firewall', 'Firewall', 'Firewall', 'hexagon', 120, 80, 'hexagon', 'brick'),
		s('router', 'Router', 'Router', 'ellipse', 100, 70, 'ellipse', 'arrows'),
		s('switch', 'Switch', 'Switch', 'rect', 120, 70, 'rect', 'switch'),
		s('client', 'Client', 'Klien', 'roundRect', 120, 70, 'rect', 'screen'),
		s('mobile', 'Mobile', 'Seluler', 'roundRect', 70, 120, 'rect', 'mobile'),
		s('storage', 'Storage', 'Penyimpanan', 'cylinder', 100, 90),
		s('queue', 'Queue', 'Antrean', 'rect', 120, 70, 'rect', 'queue'),
		s('container', 'Container', 'Kontainer', 'cube', 120, 90),
		s('cdn', 'CDN', 'CDN', 'cloud', 140, 90, 'rect', 'globe'),
		s('api-gateway', 'API Gateway', 'Gerbang API', 'hexagon', 120, 80, 'hexagon', 'api'),
		s('user', 'User', 'Pengguna', 'roundRect', 80, 100, 'rect', 'user'),
		s('wifi', 'Wi-Fi', 'Wi-Fi', 'cloud', 100, 70, 'rect', 'wifi'),
		s('internet', 'Internet', 'Internet', 'cloud', 140, 90, 'rect', 'globe'),
		s('dns', 'DNS', 'DNS', 'cylinder', 100, 90, 'rect', 'dns'),
		s('cache', 'Cache', 'Cache', 'cylinder', 100, 90, 'rect', 'cache'),
		s('proxy', 'Proxy', 'Proxy', 'hexagon', 120, 80, 'hexagon', 'proxy'),
		s('vpn', 'VPN', 'VPN', 'roundRect', 120, 80, 'rect', 'key'),
		s('database-cluster', 'Database Cluster', 'Klaster basis data', 'cylinder', 140, 100, 'rect', 'cluster'),
		s('server-rack', 'Server Rack', 'Rak server', 'server', 120, 110),
		s('virtual-machine', 'Virtual Machine', 'Mesin virtual', 'cube', 120, 90, 'rect', 'vm'),
		s('microservice', 'Microservice', 'Mikrolayanan', 'roundRect', 130, 80, 'rect', 'dots'),
		s('message-broker', 'Message Broker', 'Broker pesan', 'rect', 130, 80, 'rect', 'broker'),
		s('object-storage', 'Object Storage', 'Penyimpanan objek', 'cylinder', 110, 90),
		s('block-storage', 'Block Storage', 'Penyimpanan blok', 'cylinder', 110, 90, 'rect', 'grid'),
		s('network-cloud', 'Network Cloud', 'Awan jaringan', 'cloud', 150, 90),
		s('edge-node', 'Edge Node', 'Node tepi', 'hexagon', 110, 80, 'hexagon', 'edge')
	],
	arrows: [
		s('arrow-up', 'Up Arrow', 'Panah atas', 'arrowUp', 60, 120),
		s('arrow-down', 'Down Arrow', 'Panah bawah', 'arrowDown', 60, 120),
		s('arrow-bidirectional', 'Bidirectional Arrow', 'Panah dua arah', 'arrowDouble', 140, 60),
		s('arrow-block', 'Block Arrow', 'Panah blok', 'arrowRight', 140, 60),
		s('arrow-chevron', 'Chevron Arrow', 'Panah chevron', 'chevron', 140, 60),
		s('arrow-notched', 'Notched Arrow', 'Panah takik', 'arrowNotched', 140, 60),
		s('arrow-dashed', 'Dashed Arrow', 'Panah putus-putus', 'arrowRight', 140, 60, 'rect', 'dashes'),
		s('bracket-curly-left', 'Curly Bracket Left', 'Kurung kurawal kiri', 'curlyLeft', 100, 100),
		s('bracket-curly-right', 'Curly Bracket Right', 'Kurung kurawal kanan', 'curlyRight', 100, 100),
		s('dimension-line', 'Dimension Line', 'Garis dimensi', 'dimension', 160, 40),
		s('dimension-horizontal', 'Horizontal Dimension', 'Dimensi horizontal', 'dimension', 160, 40),
		s('connector-elbow', 'Elbow Connector', 'Konektor siku', 'elbow', 100, 100),
		s('connector-cross', 'Cross Connector', 'Konektor silang', 'cross', 100, 100)
	]
};

export const EXTRA_SHAPES = Object.values(EXTRA_SHAPES_BY_CATEGORY).flat();
export const EXTRA_SHAPE_TYPES = EXTRA_SHAPES.map((shape) => shape.type);

// F2b shapes join the render/DSL/navigation maps but never mutate NODE_SHAPES:
// the seven F2a libraries and their frozen aliases stay byte-compatible.
export const ALL_EXTRA_SHAPES = [...EXTRA_SHAPES, ...F2B_SHAPES];
export const EXTRA_SHAPE_BY_TYPE = new Map(ALL_EXTRA_SHAPES.map((shape) => [shape.type, shape]));
export const EXTRA_SHAPE_SIZES = { ...F2B_SHAPE_SIZES, ...Object.fromEntries(EXTRA_SHAPES.map((shape) => [shape.type, { width: shape.width, height: shape.height }])) };
export const EXTRA_LABELS = { ...F2B_LABELS, ...Object.fromEntries(EXTRA_SHAPES.map((shape) => [shape.label, shape.labelId])) };
export const EXTRA_ICON_PATHS = { ...F2B_ICON_PATHS, ...Object.fromEntries(EXTRA_SHAPES.map((shape) => [shape.type, shape.iconPath])) };
// One explicit icon table for every registered type; null means "not registered".
export const SHAPE_ICON_PATHS = { ...LEGACY_ICON_PATHS, ...EXTRA_ICON_PATHS };
export function getShapeIconPath(type) {
	return SHAPE_ICON_PATHS[type] ?? null;
}
export const EXTRA_DSL_BY_TYPE = { ...F2B_DSL_BY_TYPE, ...Object.fromEntries(EXTRA_SHAPES.map((shape) => [shape.type, shape.dsl])) };
export const EXTRA_TYPE_BY_DSL = { ...F2B_TYPE_BY_DSL, ...Object.fromEntries(EXTRA_SHAPES.map((shape) => [shape.dsl, shape.type])) };

// Search synonyms are display-only UI data. They are never written to a node
// or persisted in the diagram document.
const LEGACY_SEARCH_ALIASES = {
	process: ['rectangle', 'proses', 'persegi', 'object', 'objek'],
	rounded: ['round', 'bulat', 'persegi bulat'],
	ellipse: ['circle', 'oval', 'lingkaran', 'elips'],
	triangle: ['segitiga'],
	diamond: ['rhombus', 'belah ketupat', 'keputusan'],
	parallelogram: ['jajaran genjang'],
	hexagon: ['heksagon'],
	octagon: ['oktagon'],
	trapezoid: ['trapesium'],
	star: ['bintang'],
	cloud: ['awan'],
	note: ['catatan', 'memo'],
	callout: ['gelembung', 'speech'],
	cylinder: ['database', 'silinder'],
	cube: ['kubus', 'box'],
	cross: ['palang', 'silang'],
	text: ['teks', 'label'],
	'start-end': ['start', 'end', 'awal', 'akhir', 'terminator'],
	decision: ['keputusan', 'if', 'diamond'],
	'input-output': ['data', 'io', 'input', 'output'],
	'manual-input': ['input manual'],
	'manual-operation': ['operasi manual'],
	preparation: ['persiapan'],
	delay: ['jeda', 'wait'],
	display: ['tampilan', 'screen'],
	document: ['dokumen', 'doc'],
	'multi-document': ['dokumen ganda', 'docs'],
	'internal-storage': ['penyimpanan', 'storage'],
	collate: ['gabung', 'merge'],
	'off-page': ['off page', 'konektor luar halaman'],
	actor: ['aktor', 'person'],
	usecase: ['use case', 'kasus penggunaan'],
	class: ['kelas'],
	interface: ['antarmuka'],
	package: ['paket'],
	entity: ['entitas'],
	'weak-entity': ['entitas lemah'],
	attribute: ['atribut'],
	relationship: ['relasi'],
	'start-event': ['event awal', 'start'],
	'intermediate-event': ['event antara'],
	'end-event': ['event akhir', 'end'],
	gateway: ['gerbang'],
	server: ['server'],
	database: ['basis data', 'db'],
	'arrow-left': ['kiri', 'left'],
	'arrow-right': ['kanan', 'right']
};
export const SHAPE_ALIASES = { ...LEGACY_SEARCH_ALIASES, ...F2B_ALIASES };

/** Perimeter family used by geometry.js; 'rect' keeps the historical border. */
export function getShapePerimeterFamily(type) {
	return EXTRA_SHAPE_BY_TYPE.get(type)?.perimeter ?? null;
}

/** Inner marker path in node coordinates (shape detail, not UI chrome). */
export function getShapeGlyphPath(type, w, h) {
	const glyph = EXTRA_SHAPE_BY_TYPE.get(type)?.glyph;
	if (glyph && GLYPHS[glyph]) return GLYPHS[glyph](w, h);
	return getF2bShapeGlyphPath(type, w, h);
}

/** Render-time fill for F2b sticky notes; never persisted into the document. */
export function getShapeDefaultFill(type) {
	return getF2bShapeDefaultFill(type);
}

export { F2B_SHAPES, F2B_SHAPE_TYPES, F2B_DEFAULT_FILLS };

const num = (value) => Math.round(value * 1000) / 1000;
const cx = (w) => w / 2;
const cy = (h) => h / 2;
const diamondPoints = (w, h, inset = 0) => [
	[cx(w), inset], [w - inset, cy(h)], [cx(w), h - inset], [inset, cy(h)]
];
const poly = (points) => `M ${points.map(([x, y]) => `${num(x)} ${num(y)}`).join(' L ')} Z`;

const GLYPHS = {
	final: (w, h) => `M ${cx(w)} ${cy(h)} m -${num(Math.min(w, h) * 0.18)} 0 a ${num(Math.min(w, h) * 0.18)} ${num(Math.min(w, h) * 0.18)} 0 1 0 ${num(Math.min(w, h) * 0.36)} 0 a ${num(Math.min(w, h) * 0.18)} ${num(Math.min(w, h) * 0.18)} 0 1 0 -${num(Math.min(w, h) * 0.36)} 0`,
	control: (w, h) => `M ${cx(w)} ${h * 0.32} L ${cx(w)} ${h * 0.68} M ${w * 0.32} ${cy(h)} L ${w * 0.68} ${cy(h)}`,
	history: (w, h) => `M ${cx(w) + w * 0.08} ${h * 0.32} A ${w * 0.18} ${h * 0.18} 0 1 0 ${cx(w) + w * 0.08} ${h * 0.68} M ${cx(w) - w * 0.02} ${h * 0.36} L ${cx(w) - w * 0.02} ${h * 0.64} L ${cx(w) + w * 0.14} ${cy(h)} Z`,
	double: (w, h) => poly(diamondPoints(w * 0.62, h * 0.62, 0)),
	dashed: (w, h) => `M ${w * 0.3} ${cy(h)} L ${w * 0.44} ${cy(h)} M ${w * 0.56} ${cy(h)} L ${w * 0.7} ${cy(h)}`,
	crowOne: (w, h) => `M ${w * 0.3} ${cy(h)} L ${w * 0.72} ${cy(h)} M ${w * 0.72} ${cy(h)} L ${w * 0.58} ${h * 0.35} M ${w * 0.72} ${cy(h)} L ${w * 0.58} ${h * 0.65}`,
	crowMany: (w, h) => `M ${w * 0.2} ${cy(h)} L ${w * 0.72} ${cy(h)} M ${w * 0.72} ${cy(h)} L ${w * 0.58} ${h * 0.35} M ${w * 0.72} ${cy(h)} L ${w * 0.58} ${h * 0.65} M ${w * 0.2} ${h * 0.35} L ${w * 0.2} ${h * 0.65}`,
	crowZeroOne: (w, h) => `M ${w * 0.22} ${h * 0.3} A ${w * 0.12} ${h * 0.2} 0 1 0 ${w * 0.22} ${h * 0.7} A ${w * 0.12} ${h * 0.2} 0 1 0 ${w * 0.22} ${h * 0.3} M ${w * 0.5} ${cy(h)} L ${w * 0.78} ${cy(h)} M ${w * 0.78} ${cy(h)} L ${w * 0.64} ${h * 0.35} M ${w * 0.78} ${cy(h)} L ${w * 0.64} ${h * 0.65}`,
	user: (w, h) => `M ${cx(w)} ${h * 0.28} a ${w * 0.09} ${h * 0.09} 0 1 1 0.01 0 M ${w * 0.32} ${h * 0.72} a ${w * 0.18} ${h * 0.18} 0 0 1 ${w * 0.36} 0`,
	gear: (w, h) => `M ${cx(w) - w * 0.15} ${cy(h)} h ${w * 0.3} M ${cx(w)} ${cy(h) - h * 0.15} v ${h * 0.3}`,
	script: (w, h) => `M ${w * 0.35} ${h * 0.3} h ${w * 0.3} M ${w * 0.35} ${h * 0.45} h ${w * 0.3} M ${w * 0.35} ${h * 0.6} h ${w * 0.18}`,
	manual: (w, h) => `M ${w * 0.32} ${h * 0.35} L ${w * 0.68} ${h * 0.65} M ${w * 0.68} ${h * 0.35} L ${w * 0.32} ${h * 0.65}`,
	rule: (w, h) => `M ${w * 0.3} ${h * 0.32} h ${w * 0.4} M ${w * 0.3} ${h * 0.5} h ${w * 0.4} M ${w * 0.3} ${h * 0.68} h ${w * 0.24}`,
	receive: (w, h) => `M ${w * 0.34} ${cy(h)} h ${w * 0.32} M ${w * 0.56} ${h * 0.4} L ${w * 0.66} ${cy(h)} L ${w * 0.56} ${h * 0.6}`,
	send: (w, h) => `M ${w * 0.34} ${cy(h)} h ${w * 0.32} M ${w * 0.56} ${h * 0.4} L ${w * 0.66} ${cy(h)} L ${w * 0.56} ${h * 0.6}`,
	plusBottom: (w, h) => `M ${cx(w) - w * 0.08} ${h * 0.78} h ${w * 0.16} M ${cx(w)} ${h * 0.7} v ${w * 0.16}`,
	eventBottom: (w, h) => `M ${cx(w)} ${h * 0.7} a ${w * 0.06} ${h * 0.06} 0 1 1 0.01 0`,
	doubleBottom: (w, h) => `M ${w * 0.38} ${h * 0.78} h ${w * 0.24} M ${w * 0.38} ${h * 0.86} h ${w * 0.24}`,
	message: (w, h) => `M ${w * 0.28} ${h * 0.36} h ${w * 0.44} v ${h * 0.28} h -${w * 0.44} Z M ${w * 0.28} ${h * 0.36} l ${w * 0.22} ${h * 0.16} l ${w * 0.22} -${h * 0.16}`,
	messageEnd: (w, h) => `M ${w * 0.3} ${h * 0.4} h ${w * 0.4} v ${h * 0.2} h -${w * 0.4} Z`,
	timer: (w, h) => `M ${cx(w)} ${h * 0.3} v ${h * 0.2} l ${w * 0.12} ${h * 0.07} M ${cx(w) - w * 0.2} ${cy(h)} a ${w * 0.2} ${h * 0.2} 0 1 0 ${w * 0.4} 0 a ${w * 0.2} ${h * 0.2} 0 1 0 -${w * 0.4} 0`,
	signal: (w, h) => `M ${w * 0.4} ${h * 0.38} a ${w * 0.2} ${h * 0.18} 0 0 1 0 ${h * 0.24} M ${w * 0.34} ${h * 0.32} a ${w * 0.28} ${h * 0.26} 0 0 1 0 ${h * 0.36}`,
	error: (w, h) => `M ${w * 0.34} ${h * 0.34} L ${w * 0.66} ${h * 0.66} M ${w * 0.66} ${h * 0.34} L ${w * 0.34} ${h * 0.66}`,
	cancel: (w, h) => `M ${w * 0.32} ${h * 0.32} L ${w * 0.68} ${h * 0.68} M ${w * 0.68} ${h * 0.32} L ${w * 0.32} ${h * 0.68}`,
	compensate: (w, h) => `M ${w * 0.62} ${h * 0.34} a ${w * 0.2} ${h * 0.2} 0 1 0 -${w * 0.08} ${h * 0.3} M ${w * 0.54} ${h * 0.52} l ${w * 0.08} ${h * 0.12} l ${w * 0.1} -${h * 0.1}`,
	xor: (w, h) => `M ${w * 0.38} ${h * 0.35} L ${w * 0.62} ${h * 0.65} M ${w * 0.62} ${h * 0.35} L ${w * 0.38} ${h * 0.65}`,
	and: (w, h) => `M ${cx(w)} ${h * 0.34} v ${h * 0.32} M ${w * 0.35} ${cy(h)} h ${w * 0.3}`,
	or: (w, h) => `M ${w * 0.36} ${h * 0.62} L ${w * 0.64} ${h * 0.38}`,
	// The ring is anchored by its bottom point (center = start - radius), so
	// the start must sit at least 2r below the top edge; 0.4h keeps the
	// original circle-above / two-lines-below layout fully inside the box.
	eventGateway: (w, h) => `M ${cx(w)} ${h * 0.4} a ${w * 0.16} ${h * 0.16} 0 1 1 0.01 0 M ${w * 0.34} ${h * 0.56} L ${w * 0.66} ${h * 0.56} M ${w * 0.42} ${h * 0.66} L ${w * 0.58} ${h * 0.66}`,
	complex: (w, h) => `M ${w * 0.34} ${h * 0.4} h ${w * 0.32} M ${w * 0.34} ${h * 0.6} h ${w * 0.32}`,
	balance: (w, h) => `M ${w * 0.28} ${h * 0.52} L ${w * 0.4} ${h * 0.3} L ${w * 0.52} ${h * 0.52} Z M ${w * 0.48} ${h * 0.52} L ${w * 0.6} ${h * 0.3} L ${w * 0.72} ${h * 0.52} Z M ${w * 0.24} ${h * 0.62} h ${w * 0.52}`,
	brick: (w, h) => `M ${w * 0.28} ${h * 0.38} h ${w * 0.44} M ${w * 0.28} ${h * 0.62} h ${w * 0.44} M ${cx(w)} ${h * 0.38} v ${h * 0.24}`,
	arrows: (w, h) => `M ${w * 0.24} ${cy(h)} h ${w * 0.52} M ${w * 0.64} ${h * 0.36} L ${w * 0.76} ${cy(h)} L ${w * 0.64} ${h * 0.64} M ${w * 0.36} ${h * 0.36} L ${w * 0.24} ${cy(h)} L ${w * 0.36} ${h * 0.64}`,
	switch: (w, h) => `M ${w * 0.26} ${h * 0.38} h ${w * 0.48} M ${w * 0.26} ${h * 0.62} h ${w * 0.48} M ${w * 0.4} ${h * 0.38} v ${h * 0.24} M ${w * 0.6} ${h * 0.38} v ${h * 0.24}`,
	screen: (w, h) => `M ${w * 0.24} ${h * 0.28} h ${w * 0.52} v ${h * 0.34} h -${w * 0.52} Z M ${cx(w)} ${h * 0.62} v ${h * 0.1} M ${w * 0.36} ${h * 0.74} h ${w * 0.28}`,
	mobile: (w, h) => `M ${w * 0.3} ${h * 0.2} h ${w * 0.4} v ${h * 0.6} h -${w * 0.4} Z M ${w * 0.44} ${h * 0.74} h ${w * 0.12}`,
	queue: (w, h) => `M ${w * 0.25} ${h * 0.35} h ${w * 0.12} v ${h * 0.3} h -${w * 0.12} Z M ${w * 0.44} ${h * 0.35} h ${w * 0.12} v ${h * 0.3} h -${w * 0.12} Z M ${w * 0.63} ${h * 0.35} h ${w * 0.12} v ${h * 0.3} h -${w * 0.12} Z`,
	globe: (w, h) => `M ${cx(w)} ${h * 0.28} a ${w * 0.2} ${h * 0.22} 0 1 0 0.01 0 M ${w * 0.3} ${cy(h)} h ${w * 0.4} M ${cx(w)} ${h * 0.28} v ${h * 0.44}`,
	api: (w, h) => `M ${w * 0.32} ${h * 0.4} L ${w * 0.44} ${h * 0.52} L ${w * 0.32} ${h * 0.64} M ${w * 0.68} ${h * 0.4} L ${w * 0.56} ${h * 0.52} L ${w * 0.68} ${h * 0.64} M ${w * 0.48} ${h * 0.55} h ${w * 0.04}`,
	wifi: (w, h) => `M ${w * 0.32} ${h * 0.42} a ${w * 0.24} ${h * 0.2} 0 0 1 ${w * 0.36} 0 M ${w * 0.38} ${h * 0.56} a ${w * 0.15} ${h * 0.13} 0 0 1 ${w * 0.24} 0 M ${cx(w)} ${h * 0.7} h 0.01`,
	dns: (w, h) => `M ${w * 0.34} ${h * 0.35} h ${w * 0.32} M ${w * 0.34} ${h * 0.5} h ${w * 0.32} M ${w * 0.34} ${h * 0.65} h ${w * 0.32}`,
	cache: (w, h) => `M ${w * 0.32} ${h * 0.4} h ${w * 0.36} M ${w * 0.32} ${h * 0.6} h ${w * 0.36}`,
	proxy: (w, h) => `M ${w * 0.34} ${h * 0.38} L ${w * 0.66} ${h * 0.62} M ${w * 0.66} ${h * 0.38} L ${w * 0.34} ${h * 0.62}`,
	key: (w, h) => `M ${w * 0.32} ${h * 0.4} a ${w * 0.1} ${h * 0.1} 0 1 1 0.01 0 M ${w * 0.4} ${h * 0.46} L ${w * 0.68} ${h * 0.66} M ${w * 0.6} ${h * 0.58} L ${w * 0.66} ${h * 0.52}`,
	cluster: (w, h) => `M ${w * 0.28} ${h * 0.4} h ${w * 0.44} M ${w * 0.28} ${h * 0.58} h ${w * 0.44} M ${w * 0.34} ${h * 0.72} h ${w * 0.32}`,
	vm: (w, h) => `M ${w * 0.3} ${h * 0.34} h ${w * 0.4} v ${h * 0.32} h -${w * 0.4} Z M ${w * 0.36} ${h * 0.44} h ${w * 0.28} M ${w * 0.36} ${h * 0.56} h ${w * 0.18}`,
	dots: (w, h) => `M ${w * 0.32} ${cy(h)} h 0.01 M ${cx(w)} ${cy(h)} h 0.01 M ${w * 0.68} ${cy(h)} h 0.01`,
	broker: (w, h) => `M ${w * 0.26} ${cy(h)} h ${w * 0.48} M ${w * 0.42} ${h * 0.36} L ${w * 0.26} ${cy(h)} L ${w * 0.42} ${h * 0.64} M ${w * 0.58} ${h * 0.36} L ${w * 0.74} ${cy(h)} L ${w * 0.58} ${h * 0.64}`,
	grid: (w, h) => `M ${w * 0.28} ${h * 0.36} h ${w * 0.44} M ${w * 0.28} ${h * 0.52} h ${w * 0.44} M ${w * 0.28} ${h * 0.68} h ${w * 0.44} M ${cx(w)} ${h * 0.36} v ${h * 0.32}`,
	edge: (w, h) => `M ${w * 0.34} ${h * 0.38} L ${w * 0.66} ${h * 0.62} M ${w * 0.34} ${h * 0.62} L ${w * 0.66} ${h * 0.38}`,
	dashes: (w, h) => `M ${w * 0.3} ${cy(h)} h ${w * 0.1} M ${w * 0.48} ${cy(h)} h ${w * 0.1} M ${w * 0.66} ${cy(h)} h ${w * 0.1}`
};
