import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { APP_VERSION } from '../lib/web/buildInfo.js';
import { missingSettingConsumers, SETTINGS_KEYS } from '../lib/web/settingsAudit.js';
import {
	SETTINGS_DEFAULTS,
	SETTINGS_SCHEMA_VERSION,
	migrateSettings,
	needsMigration
} from '../lib/web/settingsSchema.js';
import {
	applyDisplaySettings,
	autosaveDelayMs,
	displaySnapshot,
	exportOptions,
	filenameFromPattern,
	panelVisibility,
	presenceVisibility
} from '../lib/web/settingsEffects.js';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const read = (relative) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
const ACCENT_SAGE_LIGHT = '#3F6B4E';

test('w4.audit setiap kunci pengaturan punya konsumen nyata', () => {
	assert.equal(SETTINGS_KEYS.length, 29);
	assert.deepEqual(missingSettingConsumers(root), []);
});

test('w4.schema migrasi menjaga nilai lama dan menolak nilai tidak valid', () => {
	const migrated = migrateSettings({ theme: 'auto', gridSize: '32', autoSave: 'tidak', multi: 'didukung', schemaVersion: 0 });
	assert.equal(migrated.theme, 'system');
	assert.equal(migrated.gridSize, 32);
	assert.equal(migrated.autoSave, false);
	assert.equal(migrated.multi, 'didukung');
	assert.equal(migrated.schemaVersion, SETTINGS_SCHEMA_VERSION);
	assert.equal(needsMigration({ ...SETTINGS_DEFAULTS, schemaVersion: SETTINGS_SCHEMA_VERSION }), false);
	assert.equal(migrateSettings({ fontSize: 99, exportScale: 9, density: 'mampat' }).fontSize, 14);
	assert.equal(migrateSettings({ exportScale: 9 }).exportScale, 1);
	assert.equal(migrateSettings({ density: 'mampat' }).density, 'comfortable');
});

test('w4.efek tampilan benar-benar diturunkan dari preferensi', () => {
	const snapshot = displaySnapshot({ ...SETTINGS_DEFAULTS, accent: 'sage', theme: 'light', fontSize: 16, density: 'compact', reducedMotion: true });
	assert.equal(snapshot.accent.accent, ACCENT_SAGE_LIGHT);
	assert.equal(snapshot.fontSize, '16px');
	assert.equal(snapshot.density, 'compact');
	assert.equal(snapshot.reducedMotion, 'true');
	const attributes = { style: { setProperty(name, value) { this[name] = value; } }, setAttribute(name, value) { this[name] = value; } };
	applyDisplaySettings({ ...SETTINGS_DEFAULTS, accent: 'clay', fontSize: 13, density: 'compact', reducedMotion: true }, attributes);
	assert.equal(attributes.style.fontSize, '13px');
	assert.equal(attributes['data-density'], 'compact');
	assert.equal(attributes['data-reduced-motion'], 'true');
});

test('w4.ekspor dan presence memakai kunci pengaturan', () => {
	assert.equal(autosaveDelayMs({ autoSaveDelay: 7 }), 7000);
	assert.equal(autosaveDelayMs({ autoSaveDelay: 99 }), 3000);
	const options = exportOptions({ ...SETTINGS_DEFAULTS, exportFormat: 'svg', exportScale: 3, exportBackground: 'white', exportMargin: 0, exportFilenamePattern: 'Cadangan-{judul}' });
	assert.deepEqual(options, { format: 'svg', scale: 3, background: 'white', margin: 0, filenamePattern: 'Cadangan-{judul}' });
	assert.equal(filenameFromPattern('Cadangan-{judul}-{tanggal}', 'Alur', new Date('2026-11-28T00:00:00Z')), 'Cadangan-Alur-2026-11-28');
	assert.deepEqual(presenceVisibility({ showRemoteCursors: false, showCursorNames: true }), { cursors: false, names: true });
	assert.deepEqual(panelVisibility({ openPanels: ['formatPanel', 'dslPanel'] }), { shapePanel: false, formatPanel: true, dslPanel: true });
});

test('w4.konsumen tertaut di kode aplikasi, bukan hanya di halaman pengaturan', () => {
	assert.match(read('components/layout/ThemeProvider.js'), /applyDisplaySettings/);
	assert.match(read('components/canvas/Canvas.js'), /presence\.cursors/);
	assert.match(read('app/(app)/editor/[id]/page.js'), /autosaveDelayMs\(getPreferences\(\)\)/);
	assert.match(read('components/editor/Toolbar.js'), /filenameFromPattern\(preferences\.exportFilenamePattern/);
	assert.match(read('lib/stores/preferences.js'), /panelVisibility\(merged\)/);
	assert.match(read('proxy.js'), /'\/settings'/);
	assert.match(read('lib/api/auth.js'), /api\.put\("\/change-password", data, \{ skipAuthRedirect: true \}\)/);
	assert.match(read('lib/api/client.js'), /credentials: "include"/);
	assert.match(read('lib/api/client.js'), /refreshAccessToken/);
	assert.doesNotMatch(read('lib/api/client.js'), /localStorage.getItem("auth_token")/);
});

test('w4.informasi build sesuai paket', () => {
	const pkg = JSON.parse(read('package.json'));
	assert.equal(APP_VERSION, pkg.version);
});
