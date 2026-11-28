// Editor chrome preferences are browser-local only. Nothing here is written
// into the diagram document (content/view must stay byte-compatible).

import { AUTO_LAYOUT_TYPES } from '../utils/autoLayout.js';

export const UI_PREFERENCES_KEY = 'gradiol-editor-ui';

export const DSL_HEIGHT_MIN = 120;
export const DSL_HEIGHT_MAX = 500;

// `gridVisible` dulu tersimpan di sini tetapi tidak pernah dibaca. Grid memakai
// `user_settings.gridVisible`, jadi kunci lama sengaja dibuang saat migrasi.
const LEGACY_UI_KEYS = new Set(['gridVisible']);

export const DEFAULT_UI_PREFERENCES = {
	shapePanel: true,
	formatPanel: true,
	dslPanel: false,
	minimap: true,
	layersPanelOpen: false,
	dslHeight: 250,
	toolbarCollapsed: false,
	// Shape panel chrome: local only, never part of the saved diagram.
	expandedCategories: {},
	activeLibraries: null,
	scratchpad: [],
	// F2b shape navigation history, browser-local only.
	recentShapes: [],
	favoriteShapes: [],
	// Format panel chrome: fold state and default style for NEW nodes only.
	inspectorSections: { isi: true, garis: true, efek: true, properties: false },
	defaultNodeStyle: null,
	// F5 toolbar selection; chrome only, never part of the saved diagram.
	layoutType: 'hierarchical-tb'
};

/** Reject stale or hand-edited layout values before they reach the dispatcher. */
export function normalizeLayoutType(value, fallback = DEFAULT_UI_PREFERENCES.layoutType) {
	const valid = new Set(AUTO_LAYOUT_TYPES.map((option) => option.value));
	return valid.has(value) ? value : fallback;
}

/** Clamp a stored or dragged DSL dock height. Pure so it can be tested. */
export function normalizeDslHeight(value, fallback = DEFAULT_UI_PREFERENCES.dslHeight) {
	if (value === null || value === undefined || value === '') return fallback;
	if (typeof value !== 'number' && typeof value !== 'string') return fallback;
	const number = Number(value);
	if (!Number.isFinite(number)) return fallback;
	return Math.max(DSL_HEIGHT_MIN, Math.min(DSL_HEIGHT_MAX, Math.round(number)));
}

function readStorage() {
	try {
		const storage = typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
		if (!storage) return null;
		const raw = storage.getItem(UI_PREFERENCES_KEY);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
}

function withoutLegacyKeys(stored) {
	const next = { ...stored };
	for (const key of LEGACY_UI_KEYS) delete next[key];
	return next;
}

export function readUIPreferences() {
	const stored = readStorage();
	if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { ...DEFAULT_UI_PREFERENCES };
	return { ...DEFAULT_UI_PREFERENCES, ...withoutLegacyKeys(stored) };
}

export function getUIPreference(key, fallback) {
	if (LEGACY_UI_KEYS.has(key)) return fallback;
	const stored = readStorage();
	if (stored && Object.prototype.hasOwnProperty.call(stored, key)) return stored[key];
	if (Object.prototype.hasOwnProperty.call(DEFAULT_UI_PREFERENCES, key)) return DEFAULT_UI_PREFERENCES[key];
	return fallback;
}

export function writeUIPreferences(patch) {
	if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return readUIPreferences();
	const next = { ...readUIPreferences(), ...patch };
	try {
		const storage = typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
		if (storage) storage.setItem(UI_PREFERENCES_KEY, JSON.stringify(next));
	} catch {
		// Storage can be unavailable; keep the in-memory value usable this session.
	}
	return next;
}
