// Efek nyata dari preferensi lokal. Fungsi di sini dipakai oleh komponen
// aplikasi (bukan hanya halaman pengaturan) sehingga audit konsumen dapat
// membuktikan bahwa setiap kunci `user_settings` benar-benar dikonsumsi.

import { accentTokens, EXPORT_BACKGROUNDS, EXPORT_FORMATS, EXPORT_SCALES, SETTINGS_DEFAULTS } from './settingsSchema.js';

const DEFAULT_DELAY_MS = 3000;

/** Jeda autosave editor dalam milidetik, sesuai kunci `autoSaveDelay`. */
export function autosaveDelayMs(settings) {
	const value = Number(settings?.autoSaveDelay);
	if (!Number.isFinite(value) || value < 1 || value > 30) return DEFAULT_DELAY_MS;
	return Math.round(value) * 1000;
}

/** Opsi awal dialog ekspor, diambil dari preferensi, bukan nilai hardcode. */
export function exportOptions(settings) {
	const scale = Number(settings?.exportScale);
	const margin = Number(settings?.exportMargin);
	return {
		format: EXPORT_FORMATS.includes(settings?.exportFormat) ? settings.exportFormat : SETTINGS_DEFAULTS.exportFormat,
		scale: EXPORT_SCALES.includes(scale) ? scale : SETTINGS_DEFAULTS.exportScale,
		background: EXPORT_BACKGROUNDS.includes(settings?.exportBackground) ? settings.exportBackground : SETTINGS_DEFAULTS.exportBackground,
		margin: Number.isFinite(margin) ? Math.max(0, Math.min(200, margin)) : SETTINGS_DEFAULTS.exportMargin,
		filenamePattern: typeof settings?.exportFilenamePattern === 'string' && settings.exportFilenamePattern.trim()
			? settings.exportFilenamePattern
			: SETTINGS_DEFAULTS.exportFilenamePattern
	};
}

const safeFilename = (value) => String(value ?? '')
	.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
	.replace(/\s+/g, ' ')
	.trim()
	.slice(0, 100);

/** Nama berkas dari pola `{judul}` dan `{tanggal}`; tanpa dependency baru. */
export function filenameFromPattern(pattern, title, date = new Date()) {
	const tanggal = Number.isFinite(date?.getTime?.()) ? date.toISOString().slice(0, 10) : String(date ?? '');
	const source = typeof pattern === 'string' && pattern.trim() ? pattern : '{judul}-{tanggal}';
	const rendered = source
		.replace(/\{judul\}/gi, String(title ?? ''))
		.replace(/\{tanggal\}/gi, tanggal);
	return safeFilename(rendered) || 'diagram';
}

/** Status presence yang benar-benar dipakai saat merender kursor jarak jauh. */
export function presenceVisibility(settings) {
	return {
		cursors: settings?.showRemoteCursors !== false,
		names: settings?.showCursorNames !== false
	};
}

/** Panel yang dibuka saat editor masuk, dari preferensi `openPanels`. */
export function panelVisibility(settings) {
	const selected = Array.isArray(settings?.openPanels) ? settings.openPanels : [];
	return {
		shapePanel: selected.includes('shapePanel'),
		formatPanel: selected.includes('formatPanel'),
		dslPanel: selected.includes('dslPanel')
	};
}

/**
 * Terapkan preferensi tampilan ke akar dokumen. Dipanggil oleh ThemeProvider
 * setiap kali store preferensi berubah, sehingga efeknya langsung terlihat
 * dan bertahan setelah refresh lewat localStorage.
 */
export function applyDisplaySettings(settings, root, themeOverride) {
	if (!root || typeof root.setAttribute !== 'function') return;
	const resolvedTheme = themeOverride || (settings?.theme === 'light' ? 'light' : 'dark');
	const tokens = accentTokens(settings?.accent, resolvedTheme);
	root.style.setProperty('--accent', tokens.accent);
	root.style.setProperty('--accent-ink', tokens.ink);
	root.style.fontSize = `${Number(settings?.fontSize) || 14}px`;
	root.setAttribute('data-density', settings?.density === 'compact' ? 'compact' : 'comfortable');
	root.setAttribute('data-reduced-motion', settings?.reducedMotion ? 'true' : 'false');
}

/** Snapshot atribut tampilan untuk test unit dan browser. */
export function displaySnapshot(settings) {
	return {
		accent: accentTokens(settings?.accent, settings?.theme === 'light' ? 'light' : 'dark'),
		fontSize: `${Number(settings?.fontSize) || 14}px`,
		density: settings?.density === 'compact' ? 'compact' : 'comfortable',
		reducedMotion: settings?.reducedMotion ? 'true' : 'false'
	};
}
