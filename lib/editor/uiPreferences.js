// Editor chrome preferences are browser-local only. Nothing here is written
// into the diagram document (content/view must stay byte-compatible).

export const UI_PREFERENCES_KEY = 'gradiol-editor-ui';

export const DEFAULT_UI_PREFERENCES = {
	shapePanel: true,
	formatPanel: true,
	dslPanel: false,
	minimap: true,
	layersPanelOpen: false,
	gridVisible: true,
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
	defaultNodeStyle: null
};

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

export function readUIPreferences() {
	const stored = readStorage();
	if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { ...DEFAULT_UI_PREFERENCES };
	return { ...DEFAULT_UI_PREFERENCES, ...stored };
}

export function getUIPreference(key, fallback) {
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
