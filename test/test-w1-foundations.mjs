import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
	ACCENT_OPTIONS,
	DEFAULT_DIAGRAM_TYPE,
	SETTINGS_DEFAULTS,
	SETTINGS_KEYS,
	SETTINGS_SCHEMA_VERSION,
	accentTokens,
	migrateSettings,
	needsMigration
} from '../lib/web/settingsSchema.js';
import { formatRelativeTime } from '../lib/web/formatRelativeTime.js';
import { renderDiagramThumbnail } from '../lib/web/diagramThumbnail.js';
import { WEB_COPY } from '../lib/web/copy.js';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { readUIPreferences, getUIPreference } from '../lib/editor/uiPreferences.js';

function luminance(hex) {
	const parts = hex.replace('#', '').match(/../g).map((part) => parseInt(part, 16) / 255);
	const channels = parts.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
	return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
	const first = luminance(a);
	const second = luminance(b);
	return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test('w1.schema.version and defaults', () => {
	assert.equal(SETTINGS_SCHEMA_VERSION, 1);
	assert.equal(SETTINGS_DEFAULTS.schemaVersion, 1);
	assert.equal(SETTINGS_DEFAULTS.accent, 'champagne');
	assert.equal(SETTINGS_DEFAULTS.defaultDiagramType, DEFAULT_DIAGRAM_TYPE);
	assert.equal(SETTINGS_KEYS.length, 29, 'all planned settings have one schema key');
	assert.equal(new Set(SETTINGS_KEYS).size, SETTINGS_KEYS.length, 'no duplicate keys');
	assert.ok(!JSON.stringify(SETTINGS_DEFAULTS).includes('document'), 'settings never describe document fields');
});

test('w1.schema.migration keeps old meaning and unknown keys', () => {
	const old = {
		theme: 'auto',
		autoSave: 'false',
		notifications: '0',
		gridSize: '32',
		diagramTheme: 'default',
		waypointMode: 1,
		customOldKey: 'jaga'
	};
	const migrated = migrateSettings(old);
	assert.equal(migrated.schemaVersion, 1);
	assert.equal(migrated.theme, 'system');
	assert.equal(migrated.autoSave, false);
	assert.equal(migrated.notifications, false);
	assert.equal(migrated.gridSize, 32);
	assert.equal(migrated.diagramTheme, 'quiet');
	assert.equal(migrated.waypointMode, true);
	assert.equal(migrated.customOldKey, 'jaga', 'unknown keys survive migration');
	assert.equal(needsMigration(old), true);
	assert.equal(needsMigration(migrateSettings(null)), false);
});

test('w1.schema.invalid values fall back to defaults', () => {
	const migrated = migrateSettings({
		theme: 'ungu',
		accent: 'tidak-ada',
		fontSize: 999,
		exportScale: '3.5',
		autoSaveDelay: -2,
		openPanels: ['shapePanel', 'shapePanel', 'minimap'],
		dashboardFavorites: ['a', 'a', 4, ''],
		exportFilenamePattern: '<nama>/file'
	});
	assert.equal(migrated.theme, 'dark');
	assert.equal(migrated.accent, 'champagne');
	assert.equal(migrated.fontSize, 14);
	assert.equal(migrated.exportScale, 1);
	assert.equal(migrated.autoSaveDelay, 1);
	assert.deepEqual(migrated.openPanels, ['shapePanel']);
	assert.deepEqual(migrated.dashboardFavorites, ['a']);
	assert.equal(migrated.exportFilenamePattern, 'namafile');
	assert.deepEqual(migrateSettings(['salah']), migrateSettings(null));
});

test('w1.schema.accent options meet AA in both themes', () => {
	const backgrounds = { dark: '#0a0a0b', light: '#faf9f6' };
	for (const option of ACCENT_OPTIONS) {
		for (const mode of ['dark', 'light']) {
			const tokens = accentTokens(option.value, mode);
			assert.ok(contrast(tokens.accent, tokens.ink) >= 4.5, `${option.value}/${mode}: ink on accent`);
			assert.ok(contrast(tokens.accent, backgrounds[mode]) >= 4.5, `${option.value}/${mode}: accent on canvas`);
		}
	}
});

test('w1.time Indonesian relative strings are deterministic', () => {
	const now = Date.parse('2026-11-28T12:00:00Z');
	assert.equal(formatRelativeTime('2026-11-28T11:59:30Z', now), 'baru saja');
	assert.equal(formatRelativeTime('2026-11-28T11:48:00Z', now), '12 menit lalu');
	assert.equal(formatRelativeTime('2026-11-28T09:00:00Z', now), '3 jam lalu');
	assert.equal(formatRelativeTime('2026-11-25T12:00:00Z', now), '3 hari lalu');
	assert.equal(formatRelativeTime('2026-11-14T12:00:00Z', now), '2 minggu lalu');
	assert.equal(formatRelativeTime('2026-09-28T12:00:00Z', now), '2 bulan lalu');
	assert.equal(formatRelativeTime('2025-11-28T12:00:00Z', now), '1 tahun lalu');
	assert.equal(formatRelativeTime('bukan tanggal', now), '—');
	assert.equal(formatRelativeTime('2026-11-28T13:00:00Z', now), 'baru saja');
});

test('w1.thumbnail renders real template nodes and edges', () => {
	for (const [id, state] of Object.entries(DIAGRAM_TEMPLATES)) {
		const svg = renderDiagramThumbnail(state);
		const nodeCount = (svg.match(/class="dt-node"/g) ?? []).length;
		const edgeCount = (svg.match(/class="dt-edge"/g) ?? []).length;
		assert.equal(nodeCount, state.nodes.length, `${id}: node count`);
		assert.equal(edgeCount, state.edges.length, `${id}: edge count`);
		assert.match(svg, /viewBox="0 0 240 120"/, `${id}: fixed viewBox`);
		assert.ok(!svg.includes('undefined'), `${id}: no undefined output`);
		assert.ok(!svg.includes('gradient'), `${id}: no decoration gradient`);
	}
});

test('w1.thumbnail fallback is safe', () => {
	const empty = renderDiagramThumbnail(null);
	assert.match(empty, /role="img"/);
	assert.match(empty, /Diagram kosong/);
	const unknown = renderDiagramThumbnail({ nodes: [{ id: '1', type: 'bentuk-tidak-ada', position: { x: 0, y: 0 }, label: 'A' }], edges: [{ source: '1', target: '2' }] });
	assert.equal((unknown.match(/class="dt-node"/g) ?? []).length, 1);
	assert.equal((unknown.match(/class="dt-edge"/g) ?? []).length, 0, 'dangling edges are skipped');
	assert.ok(!unknown.includes('NaN'));
});

test('w1.copy is Indonesian and covers all three surfaces', () => {
	for (const section of ['landing', 'dashboard', 'settings']) assert.ok(WEB_COPY[section], `${section} copy exists`);
	const flat = JSON.stringify(WEB_COPY).toLowerCase();
	for (const banned of ['please enter', 'successful!', 'production-grade', 'visual speed', 'collaboration built', 'create workspace', 'checkout flow', 'creating...']) {
		assert.ok(!flat.includes(banned), `no leftover English: ${banned}`);
	}
	assert.equal(WEB_COPY.landing.hero.fakta.length, 3);
	assert.equal(WEB_COPY.landing.faq.item.length, 6);
	assert.equal(WEB_COPY.dashboard.kosong.langkahItem.length, 3);
	assert.equal(Object.keys(WEB_COPY.settings.nav).length, 8);
});

test('w1.shared components expose required names and Indonesian close label', () => {
	const source = readFileSync(new URL('../components/ui/WebPrimitives.js', import.meta.url), 'utf8');
	for (const name of ['SectionHeader', 'FeatureCard', 'TemplateCard', 'EmptyState', 'ConfirmDialog', 'SettingRow', 'SegmentedControl', 'Toggle', 'Select', 'Kbd', 'Skeleton', 'Toast']) {
		assert.match(source, new RegExp(`\\b${name}\\b`), `${name} is exported`);
	}
	const modal = readFileSync(new URL('../components/ui/Modal.js', import.meta.url), 'utf8');
	assert.ok(modal.includes('aria-label="Tutup"'));
	assert.ok(!modal.includes('aria-label="Close"'));
});

test('w1.ui preferences drops the dead gridVisible key', () => {
	const previous = globalThis.localStorage;
	const values = { 'gradiol-editor-ui': JSON.stringify({ gridVisible: false, dslHeight: 300 }) };
	globalThis.localStorage = {
		getItem: (key) => (Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null),
		setItem: (key, value) => { values[key] = value; },
		removeItem: (key) => { delete values[key]; }
	};
	try {
		const stored = readUIPreferences();
		assert.equal(Object.prototype.hasOwnProperty.call(stored, 'gridVisible'), false);
		assert.equal(stored.dslHeight, 300);
		assert.equal(getUIPreference('gridVisible'), undefined);
	} finally {
		globalThis.localStorage = previous;
	}
});
