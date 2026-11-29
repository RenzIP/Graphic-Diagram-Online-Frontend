// Satu skema pengaturan berversi untuk seluruh aplikasi. Kunci lama tetap
// dibaca dan dimigrasi; kunci yang tidak dikenal sengaja dipertahankan.

export const STORAGE_KEY = 'user_settings';
export const SETTINGS_SCHEMA_VERSION = 1;

export const THEME_OPTIONS = Object.freeze([
	{ value: 'dark', label: 'Gelap' },
	{ value: 'light', label: 'Terang' },
	{ value: 'system', label: 'Ikuti sistem' }
]);

export const ACCENT_OPTIONS = Object.freeze([
	{
		value: 'champagne',
		label: 'Champagne',
		dark: { accent: '#C9A96E', ink: '#14110A' },
		light: { accent: '#8A6A2F', ink: '#FAF9F6' }
	},
	{
		value: 'sage',
		label: 'Sage',
		dark: { accent: '#9BC7A8', ink: '#101A12' },
		light: { accent: '#3F6B4E', ink: '#FFFFFF' }
	},
	{
		value: 'clay',
		label: 'Clay',
		dark: { accent: '#DDA48C', ink: '#1A100C' },
		light: { accent: '#8A4A32', ink: '#FFFFFF' }
	}
]);

export const DENSITY_OPTIONS = Object.freeze([
	{ value: 'comfortable', label: 'Nyaman' },
	{ value: 'compact', label: 'Ringkas' }
]);

export const FONT_SIZE_OPTIONS = Object.freeze([13, 14, 15, 16]);
export const EXPORT_SCALES = Object.freeze([1, 2, 3, 4]);
export const EXPORT_FORMATS = Object.freeze(['png', 'jpg', 'webp', 'svg', 'pdf', 'json', 'dsl']);
export const EXPORT_BACKGROUNDS = Object.freeze(['transparent', 'white', 'theme']);
export const DIAGRAM_TYPES = Object.freeze(['flowchart', 'erd', 'usecase', 'sequence', 'mindmap', 'blank']);
export const DIAGRAM_THEMES = Object.freeze(['quiet', 'blueprint', 'mono', 'pastel']);
export const OPEN_PANELS = Object.freeze(['shapePanel', 'formatPanel', 'dslPanel']);
export const DASHBOARD_VIEWS = Object.freeze(['grid', 'list']);
export const DEFAULT_DIAGRAM_TYPE = 'flowchart';
export const DEFAULT_EXPORT_FORMAT = 'png';
export const DEFAULT_EXPORT_FILENAME = '{judul}-{tanggal}';

export const SETTINGS_DEFAULTS = Object.freeze({
	schemaVersion: SETTINGS_SCHEMA_VERSION,
	// Profil, tema, dan kolaborasi (kunci lama dipertahankan).
	theme: 'dark',
	notifications: true,
	showRemoteCursors: true,
	showCursorNames: true,
	// Tampilan.
	accent: 'champagne',
	density: 'comfortable',
	fontSize: 14,
	reducedMotion: false,
	// Editor.
	autoSave: true,
	autoSaveDelay: 3,
	gridVisible: true,
	gridSize: 20,
	snapToGrid: false,
	smartGuides: true,
	minimapVisible: true,
	statusBarVisible: true,
	waypointMode: false,
	openPanels: ['shapePanel', 'formatPanel'],
	defaultDiagramType: DEFAULT_DIAGRAM_TYPE,
	diagramTheme: 'quiet',
	canvasBackground: '',
	confirmBeforeDelete: true,
	// Ekspor dan impor.
	exportFormat: DEFAULT_EXPORT_FORMAT,
	exportScale: 2,
	exportBackground: 'theme',
	exportMargin: 40,
	exportFilenamePattern: DEFAULT_EXPORT_FILENAME,
	// Dashboard (tersimpan lokal per browser).
	dashboardView: 'grid',
	dashboardFavorites: []
});

export const SETTINGS_KEYS = Object.freeze(Object.keys(SETTINGS_DEFAULTS).filter((key) => key !== 'schemaVersion'));

const oneOf = (values, fallback) => (value) => (values.includes(value) ? value : fallback);
const boolean = (fallback) => (value) => {
	if (typeof value === 'boolean') return value;
	if (value === 'true' || value === 1 || value === 'ya') return true;
	if (value === 'false' || value === '0' || value === 'tidak') return false;
	return fallback;
};
const numberIn = (min, max, fallback, allowed = null) => (value) => {
	if (value === null || value === undefined || value === '') return fallback;
	const parsed = typeof value === 'number' ? value : Number(String(value).trim());
	if (!Number.isFinite(parsed)) return fallback;
	if (allowed && !allowed.includes(parsed)) return fallback;
	return Math.max(min, Math.min(max, parsed));
};
const stringList = (values, fallback) => (value) => {
	if (!Array.isArray(value)) return [...fallback];
	const seen = new Set();
	return value.filter((entry) => {
		if (!values.includes(entry) || seen.has(entry)) return false;
		seen.add(entry);
		return true;
	});
};
const idList = (value) => {
	if (!Array.isArray(value)) return [];
	const seen = new Set();
	return value
		.filter((entry) => typeof entry === 'string' && entry.trim() && !seen.has(entry) && seen.add(entry))
		.slice(0, 500);
};

const NORMALIZERS = Object.freeze({
	theme: oneOf(THEME_OPTIONS.map((option) => option.value), 'dark'),
	notifications: boolean(true),
	showRemoteCursors: boolean(true),
	showCursorNames: boolean(true),
	accent: oneOf(ACCENT_OPTIONS.map((option) => option.value), 'champagne'),
	density: oneOf(DENSITY_OPTIONS.map((option) => option.value), 'comfortable'),
	fontSize: numberIn(13, 16, 14, FONT_SIZE_OPTIONS),
	reducedMotion: boolean(false),
	autoSave: boolean(true),
	autoSaveDelay: numberIn(1, 30, 3),
	gridVisible: boolean(true),
	gridSize: numberIn(8, 60, 20),
	snapToGrid: boolean(false),
	smartGuides: boolean(true),
	minimapVisible: boolean(true),
	statusBarVisible: boolean(true),
	waypointMode: boolean(false),
	openPanels: stringList(OPEN_PANELS, SETTINGS_DEFAULTS.openPanels),
	defaultDiagramType: oneOf(DIAGRAM_TYPES, DEFAULT_DIAGRAM_TYPE),
	diagramTheme: oneOf(DIAGRAM_THEMES, 'quiet'),
	canvasBackground: (value) => (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : ''),
	confirmBeforeDelete: boolean(true),
	exportFormat: oneOf(EXPORT_FORMATS, DEFAULT_EXPORT_FORMAT),
	exportScale: numberIn(1, 4, 1, EXPORT_SCALES),
	exportBackground: oneOf(EXPORT_BACKGROUNDS, 'theme'),
	exportMargin: numberIn(0, 40, 16),
	exportFilenamePattern: (value) => {
		if (typeof value !== 'string' || !value.trim()) return DEFAULT_EXPORT_FILENAME;
		const cleaned = value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim();
		return cleaned.slice(0, 80) || DEFAULT_EXPORT_FILENAME;
	},
	dashboardView: oneOf(DASHBOARD_VIEWS, 'grid'),
	dashboardFavorites: idList
});

/** Alias values written by older builds before the versioned schema existed. */
const LEGACY_VALUES = Object.freeze({
	theme: Object.freeze({ auto: 'system', light: 'light', dark: 'dark' }),
	diagramTheme: Object.freeze({ default: 'quiet', classic: 'quiet' }),
	defaultDiagramType: Object.freeze({ 'ER Diagram': 'erd', 'Use Case': 'usecase', 'Mind Map': 'mindmap', blank: 'blank' })
});

function alias(key, value) {
	const table = LEGACY_VALUES[key];
	if (table && Object.prototype.hasOwnProperty.call(table, value)) return table[value];
	return value;
}

/**
 * Return a safe, versioned settings object. Unknown keys survive so an older
 * browser never loses custom data; invalid known values fall back to defaults.
 */
export function migrateSettings(raw) {
	const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
	const result = { ...SETTINGS_DEFAULTS };
	for (const [key, normalize] of Object.entries(NORMALIZERS)) {
		if (Object.prototype.hasOwnProperty.call(source, key)) {
			result[key] = normalize(alias(key, source[key]));
		}
	}
	for (const [key, value] of Object.entries(source)) {
		if (!Object.prototype.hasOwnProperty.call(result, key)) result[key] = value;
	}
	result.schemaVersion = SETTINGS_SCHEMA_VERSION;
	return result;
}

/** True when a stored object needs rewriting to the current schema. */
export function needsMigration(raw) {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return true;
	if (raw.schemaVersion !== SETTINGS_SCHEMA_VERSION) return true;
	return SETTINGS_KEYS.some((key) => !Object.prototype.hasOwnProperty.call(raw, key));
}

export function accentTokens(name, theme = 'dark') {
	const option = ACCENT_OPTIONS.find((entry) => entry.value === name) ?? ACCENT_OPTIONS[0];
	const mode = theme === 'light' ? 'light' : 'dark';
	return { ...option[mode] };
}
