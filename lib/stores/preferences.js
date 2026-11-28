import { createStore } from './base.js';
import {
	SETTINGS_DEFAULTS,
	SETTINGS_SCHEMA_VERSION,
	STORAGE_KEY,
	migrateSettings,
	needsMigration
} from '../web/settingsSchema.js';
import { writeUIPreferences } from '../editor/uiPreferences.js';
import { panelVisibility } from '../web/settingsEffects.js';

// Nama ekspor lama dipertahankan agar seluruh konsumen dan test tetap bekerja.
export const DEFAULT_PREFERENCES = SETTINGS_DEFAULTS;
export { SETTINGS_SCHEMA_VERSION, STORAGE_KEY, migrateSettings };

function readFromStorage() {
	if (typeof window === 'undefined') return migrateSettings(null);
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return migrateSettings(null);
		const parsed = JSON.parse(raw);
		const migrated = migrateSettings(parsed);
		if (needsMigration(parsed)) localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
		return migrated;
	} catch {
		return migrateSettings(null);
	}
}

const state = createStore(readFromStorage());

export const preferencesStore = {
	...state,
	/** Nilai SSR/Hydration harus sama untuk semua kunjungan, tanpa localStorage. */
	getServerSnapshot() {
		return SETTINGS_DEFAULTS;
	},
	/** Persist a full/partial preferences object and notify subscribers. */
	save(next) {
		const merged = migrateSettings({ ...state.get(), ...next });
		state.set(merged);
		if (typeof window !== 'undefined') {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
			// Panel dan minimap dibaca editor dari `gradiol-editor-ui`. Menulis
			// ulang kunci itu hanya saat preferensi terkait berubah menjaga
			// toggle toolbar tetap bertahan seperti sebelumnya.
			if (next && Object.prototype.hasOwnProperty.call(next, 'openPanels')) {
				const panels = panelVisibility(merged);
				writeUIPreferences(panels);
			}
			if (next && Object.prototype.hasOwnProperty.call(next, 'minimapVisible')) {
				writeUIPreferences({ minimap: merged.minimapVisible !== false });
			}
		}
		return merged;
	},
	/** Re-read from localStorage (e.g. after an update in another tab). */
	reload() {
		state.set(readFromStorage());
	}
};

// Keep the store in sync when settings change in another tab.
if (typeof window !== 'undefined') {
	window.addEventListener('storage', (e) => {
		if (e.key === STORAGE_KEY) preferencesStore.reload();
	});
}

/** Non-reactive read for imperative callers (e.g. the WebSocket client). */
export function getPreferences() {
	return state.get();
}
