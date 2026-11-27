// F2b registry additions. Pure data only: no stores, React, document writes,
// or persisted node fields. These four libraries are additive and live beside
// the seven frozen F2a libraries; no legacy type id or label is renamed.

const ICON = {
	rect: 'M4 6h16v12H4z',
	roundRect: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
	ellipse: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6Z',
	input: 'M5 8h14v8H5Z M8 12h3',
	card: 'M5 5h14v14H5Z M5 9h14',
	image: 'M4 5h16v14H4Z M7 15l3-3 2 2 3-4 3 5',
	avatar: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z M6 20a6 6 0 0 1 12 0',
	menu: 'M4 7h16M4 12h10M4 17h13',
	sidebar: 'M4 5h16v14H4Z M10 5v14',
	modal: 'M5 5h14v14H5Z M5 9h14 M8 12h8',
	slider: 'M4 12h16 M9 8v8 M16 9v6',
	toggle: 'M5 9h14v6H5Z M16 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z',
	breadcrumb: 'M4 12h4l3-4 3 8 3-4h3',
	pagination: 'M8 8 5 12l3 4 M16 8l3 4-3 4 M10 12h4',
	list: 'M5 6h3v3H5Z M10 7h9 M5 11h3v3H5Z M10 12h9 M5 16h3v3H5Z M10 17h9',
	calendar: 'M5 6h14v13H5Z M5 10h14 M9 4v4 M15 4v4',
	chart: 'M4 5v14h16 M7 15l3-4 3 2 4-6',
	map: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2Z M9 4v14 M15 6v14',
	video: 'M4 6h16v12H4Z M10 9l5 3-5 3Z',
	divider: 'M4 12h16 M7 9v6 M17 9v6',
	person: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z M5 20a7 7 0 0 1 14 0',
	mindmap: 'M9 8h6v8H9Z M5 4h4v4H5Z M15 16h4v4h-4Z M9 12H5 M15 12h4',
	sticky: 'M6 4h9l3 3v13H6Z M15 4v3h3 M9 11h6 M9 15h5'
};

const s = (type, label, labelId, aliases, family, width, height, glyph = null, defaultFill = null, perimeter = 'rect') => ({
	type,
	label,
	labelId,
	aliases: [type, label, labelId, type.replace(/-/g, '_'), ...aliases],
	icon: labelId.charAt(0),
	iconPath: ICON[family] || ICON.rect,
	family,
	width,
	height,
	perimeter,
	glyph,
	defaultFill,
	// Word characters only: the existing parser grammar is unchanged.
	dsl: type.replace(/-/g, '_')
});

export const F2B_SHAPES_BY_CATEGORY = {
	wireframe: [
		s('wireframe-browser', 'Bingkai browser', 'Bingkai browser', ['browser', 'window', 'web', 'jendela'], 'browser', 200, 120, 'browserLines'),
		s('wireframe-phone', 'Bingkai ponsel', 'Bingkai ponsel', ['phone', 'mobile frame', 'smartphone', 'ponsel'], 'phoneFrame', 100, 180, 'phoneLines'),
		s('wireframe-button', 'Tombol', 'Tombol aksi', ['button', 'cta', 'submit'], 'roundRect', 100, 50, 'buttonLines'),
		s('wireframe-input', 'Kolom input', 'Kolom input', ['input', 'field', 'text field', 'form'], 'inputField', 160, 50, 'inputLines'),
		s('wireframe-textarea', 'Area teks', 'Area teks', ['textarea', 'text area', 'paragraph'], 'rect', 180, 100, 'textAreaLines'),
		s('wireframe-checkbox', 'Kotak centang', 'Kotak centang', ['checkbox', 'check box', 'centang'], 'rect', 120, 50, 'checkMark'),
		s('wireframe-radio', 'Tombol radio', 'Pilihan radio', ['radio', 'option', 'pilihan'], 'ellipse', 90, 60, 'radioDot'),
		s('wireframe-dropdown', 'Menu turun', 'Menu turun', ['dropdown', 'select', 'combo box'], 'inputField', 160, 50, 'caret'),
		s('wireframe-tabs', 'Bilah tab', 'Bilah tab', ['tabs', 'tab bar', 'tab'], 'rect', 180, 50, 'tabLines'),
		s('wireframe-table', 'Tabel', 'Tabel data', ['table', 'grid', 'tabel'], 'rect', 200, 120, 'tableGrid'),
		s('wireframe-card', 'Kartu', 'Kartu konten', ['card', 'tile', 'kartu'], 'card', 160, 110, 'cardLines'),
		s('wireframe-image', 'Gambar placeholder', 'Gambar placeholder', ['image', 'picture', 'gambar', 'placeholder'], 'imagePlaceholder', 160, 100, 'imageLines'),
		s('wireframe-avatar', 'Avatar', 'Avatar profil', ['avatar', 'profile picture', 'profil'], 'avatar', 80, 80, null, null, 'ellipse'),
		s('wireframe-navbar', 'Bilah navigasi', 'Bilah navigasi', ['navbar', 'navigation', 'menu bar'], 'navbar', 220, 50, 'menuLines'),
		s('wireframe-sidebar', 'Bilah samping', 'Bilah samping', ['sidebar', 'side panel', 'panel samping'], 'sidebar', 70, 180, 'sidebarLines'),
		s('wireframe-modal', 'Dialog modal', 'Dialog modal', ['modal', 'dialog', 'popup'], 'modal', 200, 130, 'modalLines'),
		s('wireframe-slider', 'Geser', 'Kontrol geser', ['slider', 'range', 'geser'], 'roundRect', 180, 50, 'sliderLines'),
		s('wireframe-toggle', 'Sakelar', 'Sakelar', ['toggle', 'switch', 'sakelar'], 'roundRect', 80, 50, 'toggleLines'),
		s('wireframe-breadcrumb', 'Jejak navigasi', 'Jejak navigasi', ['breadcrumb', 'path', 'jejak'], 'roundRect', 200, 50, 'breadcrumbLines'),
		s('wireframe-pagination', 'Penomoran halaman', 'Penomoran halaman', ['pagination', 'pager', 'halaman'], 'roundRect', 160, 50, 'paginationLines'),
		s('wireframe-list', 'Daftar', 'Daftar item', ['list', 'items', 'daftar'], 'rect', 160, 120, 'listLines'),
		s('wireframe-calendar', 'Kalender', 'Kalender', ['calendar', 'date picker', 'tanggal'], 'rect', 160, 140, 'calendarGrid'),
		s('wireframe-chart', 'Grafik', 'Grafik batang', ['chart', 'graph', 'grafik'], 'rect', 180, 120, 'chartLines'),
		s('wireframe-map', 'Peta placeholder', 'Peta placeholder', ['map', 'location', 'peta'], 'rect', 180, 120, 'mapLines'),
		s('wireframe-video', 'Pemutar video', 'Pemutar video', ['video', 'player', 'movie'], 'rect', 180, 110, 'playMark'),
		s('wireframe-search', 'Kolom cari', 'Kolom cari', ['search', 'find', 'cari'], 'inputField', 180, 50, 'searchMark'),
		s('wireframe-divider', 'Pemisah', 'Garis pemisah', ['divider', 'separator', 'pemisah'], 'rect', 180, 30, 'dividerMark')
	],
	org: [
		s('org-person-card', 'Kartu orang', 'Kartu orang', ['person', 'employee', 'people', 'orang', 'karyawan'], 'personCard', 140, 90, 'personLines'),
		s('org-manager-card', 'Kartu manajer', 'Kartu manajer', ['manager', 'boss', 'leader', 'manajer'], 'personCard', 150, 95, 'managerLines'),
		s('org-team-card', 'Kartu tim', 'Kartu tim', ['team', 'group', 'tim'], 'personCard', 160, 90, 'teamLines'),
		s('org-department', 'Departemen', 'Departemen', ['department', 'division', 'unit', 'bagian'], 'roundRect', 170, 70, 'departmentLines'),
		s('org-vacancy', 'Posisi kosong', 'Posisi kosong', ['vacancy', 'empty role', 'lowongan'], 'roundRect', 140, 70, 'vacancyLines'),
		s('org-report-line', 'Garis pelaporan', 'Garis pelaporan', ['reporting', 'hierarchy line', 'pelaporan'], 'dimension', 160, 40, 'reportArrow')
	],
	mindmap: [
		s('mindmap-root', 'Node pusat', 'Node pusat', ['root', 'central idea', 'pusat'], 'mindmapNode', 160, 80, 'mindmapLines'),
		s('mindmap-branch', 'Cabang utama', 'Cabang utama', ['branch', 'topic', 'cabang'], 'mindmapNode', 140, 70, 'branchLines'),
		s('mindmap-leaf', 'Daun pikiran', 'Daun pikiran', ['leaf', 'subtopic', 'daun'], 'roundRect', 120, 60, 'leafLines'),
		s('mindmap-idea', 'Ide baru', 'Ide baru', ['idea', 'thought', 'ide'], 'roundRect', 130, 60, 'ideaLines'),
		s('mindmap-question', 'Pertanyaan', 'Pertanyaan pikiran', ['question', 'ask', 'tanya'], 'ellipse', 120, 70, 'questionMark', null, 'ellipse'),
		s('mindmap-note', 'Catatan pikiran', 'Catatan pikiran', ['note', 'comment', 'catatan'], 'note', 140, 80, 'noteLines'),
		s('mindmap-link', 'Penghubung pikiran', 'Penghubung pikiran', ['link', 'relation', 'penghubung'], 'dimension', 150, 40, 'linkMark')
	],
	sticky: [
		s('sticky-yellow', 'Catatan kuning', 'Catatan kuning', ['sticky', 'yellow note', 'kuning'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-yellow, rgba(238, 210, 110, 0.82))'),
		s('sticky-blue', 'Catatan biru', 'Catatan biru', ['sticky', 'blue note', 'biru'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-blue, rgba(126, 168, 210, 0.78))'),
		s('sticky-green', 'Catatan hijau', 'Catatan hijau', ['sticky', 'green note', 'hijau'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-green, rgba(132, 190, 145, 0.76))'),
		s('sticky-pink', 'Catatan merah muda', 'Catatan merah muda', ['sticky', 'pink note', 'merah muda'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-pink, rgba(220, 148, 170, 0.76))'),
		s('sticky-orange', 'Catatan oranye', 'Catatan oranye', ['sticky', 'orange note', 'oranye'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-orange, rgba(224, 164, 104, 0.78))'),
		s('sticky-purple', 'Catatan ungu', 'Catatan ungu', ['sticky', 'purple note', 'ungu'], 'stickyNote', 140, 110, 'stickyLines', 'var(--sticky-purple, rgba(166, 145, 205, 0.78))')
	]
};

export const F2B_SHAPES = Object.values(F2B_SHAPES_BY_CATEGORY).flat();
export const F2B_SHAPE_TYPES = F2B_SHAPES.map((shape) => shape.type);
export const F2B_SHAPE_SIZES = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.type, { width: shape.width, height: shape.height }]));
export const F2B_ICON_PATHS = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.type, shape.iconPath]));
export const F2B_LABELS = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.label, shape.labelId]));
export const F2B_DEFAULT_FILLS = Object.fromEntries(F2B_SHAPES.filter((shape) => shape.defaultFill).map((shape) => [shape.type, shape.defaultFill]));
export const F2B_DSL_BY_TYPE = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.type, shape.dsl]));
export const F2B_TYPE_BY_DSL = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.dsl, shape.type]));
export const F2B_ALIASES = Object.fromEntries(F2B_SHAPES.map((shape) => [shape.type, shape.aliases]));

const num = (value) => Math.round(value * 1000) / 1000;
const cx = (w) => w / 2;
const cy = (h) => h / 2;

const GLYPHS = {
	browserLines: (w, h) => `M 0 ${num(h * 0.18)} L ${num(w)} ${num(h * 0.18)} M ${num(w * 0.05)} ${num(h * 0.09)} L ${num(w * 0.09)} ${num(h * 0.09)} M ${num(w * 0.13)} ${num(h * 0.09)} L ${num(w * 0.17)} ${num(h * 0.09)} M ${num(w * 0.1)} ${num(h * 0.38)} L ${num(w * 0.62)} ${num(h * 0.38)} M ${num(w * 0.1)} ${num(h * 0.5)} L ${num(w * 0.78)} ${num(h * 0.5)}`,
	phoneLines: (w, h) => `M ${num(cx(w) - w * 0.18)} ${num(h * 0.06)} L ${num(cx(w) + w * 0.18)} ${num(h * 0.06)} M ${num(w * 0.15)} ${num(h * 0.22)} L ${num(w * 0.85)} ${num(h * 0.22)} M ${num(w * 0.15)} ${num(h * 0.3)} L ${num(w * 0.65)} ${num(h * 0.3)}`,
	buttonLines: (w, h) => `M ${num(w * 0.3)} ${num(cy(h))} L ${num(w * 0.7)} ${num(cy(h))}`,
	inputLines: (w, h) => `M ${num(w * 0.1)} ${num(cy(h))} L ${num(w * 0.3)} ${num(cy(h))}`,
	textAreaLines: (w, h) => `M ${num(w * 0.1)} ${num(h * 0.25)} L ${num(w * 0.9)} ${num(h * 0.25)} M ${num(w * 0.1)} ${num(h * 0.45)} L ${num(w * 0.9)} ${num(h * 0.45)} M ${num(w * 0.1)} ${num(h * 0.65)} L ${num(w * 0.62)} ${num(h * 0.65)}`,
	checkMark: (w, h) => `M ${num(w * 0.22)} ${num(cy(h))} L ${num(w * 0.42)} ${num(h * 0.68)} L ${num(w * 0.78)} ${num(h * 0.3)}`,
	radioDot: (w, h) => `M ${num(cx(w) - w * 0.12)} ${num(cy(h))} L ${num(cx(w) + w * 0.12)} ${num(cy(h))}`,
	caret: (w, h) => `M ${num(w * 0.74)} ${num(h * 0.38)} L ${num(w * 0.82)} ${num(cy(h))} L ${num(w * 0.74)} ${num(h * 0.62)}`,
	tabLines: (w, h) => `M ${num(w * 0.08)} 0 L ${num(w * 0.08)} ${num(h * 0.35)} M ${num(w * 0.38)} 0 L ${num(w * 0.38)} ${num(h * 0.35)} M ${num(w * 0.68)} 0 L ${num(w * 0.68)} ${num(h * 0.35)}`,
	tableGrid: (w, h) => `M ${num(w / 3)} 0 L ${num(w / 3)} ${num(h)} M ${num((w * 2) / 3)} 0 L ${num((w * 2) / 3)} ${num(h)} M 0 ${num(h / 3)} L ${num(w)} ${num(h / 3)} M 0 ${num((h * 2) / 3)} L ${num(w)} ${num((h * 2) / 3)}`,
	cardLines: (w, h) => `M ${num(w * 0.08)} ${num(h * 0.3)} L ${num(w * 0.92)} ${num(h * 0.3)} M ${num(w * 0.08)} ${num(h * 0.48)} L ${num(w * 0.8)} ${num(h * 0.48)} M ${num(w * 0.08)} ${num(h * 0.64)} L ${num(w * 0.7)} ${num(h * 0.64)}`,
	imageLines: (w, h) => `M ${num(w * 0.12)} ${num(h * 0.78)} L ${num(w * 0.4)} ${num(h * 0.46)} L ${num(w * 0.58)} ${num(h * 0.64)} L ${num(w * 0.76)} ${num(h * 0.38)} L ${num(w * 0.9)} ${num(h * 0.78)}`,
	menuLines: (w, h) => `M ${num(w * 0.05)} ${num(h * 0.35)} L ${num(w * 0.2)} ${num(h * 0.35)} M ${num(w * 0.26)} ${num(h * 0.35)} L ${num(w * 0.46)} ${num(h * 0.35)} M ${num(w * 0.52)} ${num(h * 0.35)} L ${num(w * 0.72)} ${num(h * 0.35)} M ${num(w * 0.78)} ${num(h * 0.35)} L ${num(w * 0.94)} ${num(h * 0.35)}`,
	sidebarLines: (w, h) => `M ${num(w * 0.18)} ${num(h * 0.12)} L ${num(w * 0.82)} ${num(h * 0.12)} M ${num(w * 0.18)} ${num(h * 0.24)} L ${num(w * 0.7)} ${num(h * 0.24)} M ${num(w * 0.18)} ${num(h * 0.36)} L ${num(w * 0.78)} ${num(h * 0.36)}`,
	modalLines: (w, h) => `M ${num(w * 0.08)} ${num(h * 0.3)} L ${num(w * 0.92)} ${num(h * 0.3)} M ${num(w * 0.08)} ${num(h * 0.52)} L ${num(w * 0.74)} ${num(h * 0.52)} M ${num(w * 0.72)} ${num(h * 0.78)} L ${num(w * 0.92)} ${num(h * 0.78)}`,
	sliderLines: (w, h) => `M ${num(w * 0.12)} ${num(cy(h))} L ${num(w * 0.88)} ${num(cy(h))} M ${num(w * 0.36)} ${num(h * 0.3)} L ${num(w * 0.36)} ${num(h * 0.7)}`,
	toggleLines: (w, h) => `M ${num(w * 0.58)} ${num(h * 0.28)} L ${num(w * 0.82)} ${num(h * 0.28)} M ${num(w * 0.58)} ${num(h * 0.72)} L ${num(w * 0.82)} ${num(h * 0.72)}`,
	breadcrumbLines: (w, h) => `M ${num(w * 0.1)} ${num(cy(h))} L ${num(w * 0.28)} ${num(cy(h))} L ${num(w * 0.36)} ${num(h * 0.32)} L ${num(w * 0.44)} ${num(h * 0.68)} L ${num(w * 0.52)} ${num(cy(h))} L ${num(w * 0.9)} ${num(cy(h))}`,
	paginationLines: (w, h) => `M ${num(w * 0.22)} ${num(cy(h))} L ${num(w * 0.3)} ${num(h * 0.35)} M ${num(w * 0.3)} ${num(h * 0.65)} L ${num(w * 0.22)} ${num(cy(h))} M ${num(w * 0.78)} ${num(cy(h))} L ${num(w * 0.7)} ${num(h * 0.35)} M ${num(w * 0.7)} ${num(h * 0.65)} L ${num(w * 0.78)} ${num(cy(h))}`,
	listLines: (w, h) => `M ${num(w * 0.3)} ${num(h * 0.17)} L ${num(w * 0.9)} ${num(h * 0.17)} M ${num(w * 0.3)} ${num(h * 0.5)} L ${num(w * 0.9)} ${num(h * 0.5)} M ${num(w * 0.3)} ${num(h * 0.83)} L ${num(w * 0.9)} ${num(h * 0.83)}`,
	calendarGrid: (w, h) => `M 0 ${num(h * 0.26)} L ${num(w)} ${num(h * 0.26)} M ${num(w / 3)} ${num(h * 0.26)} L ${num(w / 3)} ${num(h)} M ${num((w * 2) / 3)} ${num(h * 0.26)} L ${num((w * 2) / 3)} ${num(h)} M 0 ${num(h * 0.58)} L ${num(w)} ${num(h * 0.58)}`,
	chartLines: (w, h) => `M ${num(w * 0.12)} ${num(h * 0.82)} L ${num(w * 0.12)} ${num(h * 0.2)} L ${num(w * 0.16)} ${num(h * 0.2)} M ${num(w * 0.24)} ${num(h * 0.82)} L ${num(w * 0.24)} ${num(h * 0.48)} L ${num(w * 0.38)} ${num(h * 0.48)} L ${num(w * 0.38)} ${num(h * 0.82)} M ${num(w * 0.5)} ${num(h * 0.82)} L ${num(w * 0.5)} ${num(h * 0.32)} L ${num(w * 0.64)} ${num(h * 0.32)} L ${num(w * 0.64)} ${num(h * 0.82)} M ${num(w * 0.76)} ${num(h * 0.82)} L ${num(w * 0.76)} ${num(h * 0.58)} L ${num(w * 0.9)} ${num(h * 0.58)} L ${num(w * 0.9)} ${num(h * 0.82)}`,
	mapLines: (w, h) => `M ${num(w * 0.18)} ${num(h * 0.22)} L ${num(w * 0.42)} ${num(h * 0.14)} L ${num(w * 0.62)} ${num(h * 0.26)} L ${num(w * 0.84)} ${num(h * 0.18)} M ${num(w * 0.18)} ${num(h * 0.22)} L ${num(w * 0.18)} ${num(h * 0.8)} M ${num(w * 0.42)} ${num(h * 0.14)} L ${num(w * 0.42)} ${num(h * 0.72)} M ${num(w * 0.62)} ${num(h * 0.26)} L ${num(w * 0.62)} ${num(h * 0.84)}`,
	playMark: (w, h) => `M ${num(cx(w) - w * 0.06)} ${num(cy(h) - h * 0.14)} L ${num(cx(w) + w * 0.1)} ${num(cy(h))} L ${num(cx(w) - w * 0.06)} ${num(cy(h) + h * 0.14)} Z`,
	searchMark: (w, h) => `M ${num(w * 0.7)} ${num(h * 0.3)} L ${num(w * 0.8)} ${num(h * 0.4)} M ${num(cx(w) - w * 0.04)} ${num(cy(h) - h * 0.14)} L ${num(cx(w) + w * 0.04)} ${num(cy(h) - h * 0.14)}`,
	dividerMark: (w, h) => `M ${num(w * 0.18)} ${num(cy(h))} L ${num(w * 0.82)} ${num(cy(h))}`,
	personLines: (w, h) => `M ${num(cx(w) - w * 0.12)} ${num(h * 0.14)} L ${num(cx(w) + w * 0.12)} ${num(h * 0.14)} M ${num(w * 0.18)} ${num(h * 0.78)} L ${num(w * 0.82)} ${num(h * 0.78)}`,
	managerLines: (w, h) => `M ${num(cx(w) - w * 0.12)} ${num(h * 0.14)} L ${num(cx(w) + w * 0.12)} ${num(h * 0.14)} M ${num(w * 0.16)} ${num(h * 0.76)} L ${num(w * 0.84)} ${num(h * 0.76)} M ${num(cx(w) - w * 0.05)} ${num(h * 0.3)} L ${num(cx(w) + w * 0.05)} ${num(h * 0.3)}`,
	teamLines: (w, h) => `M ${num(w * 0.22)} ${num(h * 0.3)} L ${num(w * 0.4)} ${num(h * 0.3)} M ${num(w * 0.6)} ${num(h * 0.3)} L ${num(w * 0.78)} ${num(h * 0.3)} M ${num(w * 0.18)} ${num(h * 0.72)} L ${num(w * 0.82)} ${num(h * 0.72)}`,
	departmentLines: (w, h) => `M ${num(w * 0.1)} ${num(cy(h))} L ${num(w * 0.45)} ${num(cy(h))} M ${num(w * 0.55)} ${num(cy(h))} L ${num(w * 0.9)} ${num(cy(h))}`,
	vacancyLines: (w, h) => `M ${num(cx(w) - w * 0.1)} ${num(cy(h) - h * 0.1)} L ${num(cx(w) + w * 0.1)} ${num(cy(h) + h * 0.1)} M ${num(cx(w) + w * 0.1)} ${num(cy(h) - h * 0.1)} L ${num(cx(w) - w * 0.1)} ${num(cy(h) + h * 0.1)}`,
	reportArrow: (w, h) => `M ${num(w * 0.12)} ${num(cy(h))} L ${num(w * 0.88)} ${num(cy(h))} M ${num(w * 0.72)} ${num(h * 0.3)} L ${num(w * 0.88)} ${num(cy(h))} L ${num(w * 0.72)} ${num(h * 0.7)}`,
	mindmapLines: (w, h) => `M ${num(cx(w) - w * 0.08)} ${num(cy(h))} L ${num(cx(w) + w * 0.08)} ${num(cy(h))} M ${num(cx(w))} ${num(cy(h) - h * 0.08)} L ${num(cx(w))} ${num(cy(h) + h * 0.08)}`,
	branchLines: (w, h) => `M ${num(w * 0.12)} ${num(cy(h))} L ${num(w * 0.88)} ${num(cy(h))}`,
	leafLines: (w, h) => `M ${num(w * 0.2)} ${num(cy(h))} L ${num(w * 0.8)} ${num(cy(h))}`,
	ideaLines: (w, h) => `M ${num(cx(w))} ${num(h * 0.28)} L ${num(cx(w) + w * 0.12)} ${num(h * 0.5)} L ${num(cx(w))} ${num(h * 0.72)} L ${num(cx(w) - w * 0.12)} ${num(h * 0.5)} Z`,
	questionMark: (w, h) => `M ${num(cx(w) - w * 0.08)} ${num(h * 0.36)} L ${num(cx(w))} ${num(h * 0.3)} L ${num(cx(w) + w * 0.08)} ${num(h * 0.42)} L ${num(cx(w))} ${num(h * 0.54)} M ${num(cx(w))} ${num(h * 0.7)} L ${num(cx(w))} ${num(h * 0.72)}`,
	noteLines: (w, h) => `M ${num(w * 0.14)} ${num(h * 0.38)} L ${num(w * 0.86)} ${num(h * 0.38)} M ${num(w * 0.14)} ${num(h * 0.58)} L ${num(w * 0.72)} ${num(h * 0.58)}`,
	linkMark: (w, h) => `M ${num(w * 0.14)} ${num(cy(h))} L ${num(w * 0.86)} ${num(cy(h))} M ${num(w * 0.72)} ${num(h * 0.3)} L ${num(w * 0.86)} ${num(cy(h))} L ${num(w * 0.72)} ${num(h * 0.7)}`,
	stickyLines: (w, h) => `M ${num(w * 0.14)} ${num(h * 0.32)} L ${num(w * 0.86)} ${num(h * 0.32)} M ${num(w * 0.14)} ${num(h * 0.52)} L ${num(w * 0.78)} ${num(h * 0.52)} M ${num(w * 0.14)} ${num(h * 0.72)} L ${num(w * 0.6)} ${num(h * 0.72)}`
};

/** F2b glyph path in node coordinates, or '' when the type has none. */
export function getF2bShapeGlyphPath(type, w, h) {
	const glyph = F2B_SHAPES.find((shape) => shape.type === type)?.glyph;
	return glyph && GLYPHS[glyph] ? GLYPHS[glyph](w, h) : '';
}

/** Render-time default fill; never written into node.style or node.data. */
export function getF2bShapeDefaultFill(type) {
	return F2B_DEFAULT_FILLS[type] ?? null;
}
