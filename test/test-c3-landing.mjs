import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { WEB_COPY } from '../lib/web/copy.js';
import { HERO_SELECTION, LANDING_TEMPLATE_FILTERS, LANDING_TEMPLATES } from '../lib/web/landingData.js';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../app/page.js');
const landingCss = read('../app/landing.css');
const globalCss = read('../app/globals.css');

test('c3.landing filter chips are complete and every template belongs to one', () => {
	assert.deepEqual(LANDING_TEMPLATE_FILTERS.map((item) => item.id), [
		'semua', 'alur', 'data', 'jaringan', 'organisasi', 'desain'
	]);
	assert.deepEqual(LANDING_TEMPLATE_FILTERS.map((item) => item.label), [
		'Semua', 'Alur', 'Data', 'Jaringan', 'Organisasi', 'Desain'
	]);
	const categories = new Set(LANDING_TEMPLATES.map((item) => item.category));
	for (const filter of LANDING_TEMPLATE_FILTERS) {
		if (filter.id === 'semua') continue;
		assert.ok(categories.has(filter.id), `${filter.id}: filter memilih setidaknya satu template`);
	}
	assert.equal(LANDING_TEMPLATES.filter((item) => item.category === 'alur').length, 3);
	assert.equal(LANDING_TEMPLATES.filter((item) => item.category === 'desain').length, 2);
	assert.equal(LANDING_TEMPLATES.filter((item) => item.category === 'data').length, 1);
	assert.equal(LANDING_TEMPLATES.filter((item) => item.category === 'jaringan').length, 1);
	assert.equal(LANDING_TEMPLATES.filter((item) => item.category === 'organisasi').length, 1);
	assert.match(page, /aria-label=\{copy\.template\.filterLabel\}/);
	assert.match(page, /aria-pressed=\{templateFilter === filter\.id\}/);
	assert.match(page, /item\.category === templateFilter/);
});

test('c3.landing copy is benefit-led Indonesian and keeps the existing links', () => {
	assert.equal(WEB_COPY.landing.template.judul, 'Mulai dari template');
	assert.ok(!/pratinjau|data template|editor|SVG|renderer/i.test(WEB_COPY.landing.template.deskripsi));
	assert.equal(WEB_COPY.landing.template.gunakan, 'Gunakan template');
	assert.equal(WEB_COPY.landing.template.filterLabel, 'Saring template');
	assert.equal(new Set(LANDING_TEMPLATES.map((item) => item.key)).size, LANDING_TEMPLATES.length);
	for (const item of LANDING_TEMPLATES) {
		assert.ok(Object.hasOwn(DIAGRAM_TEMPLATES, item.key), `${item.key}: ID lama tetap ada di registry`);
		assert.equal(item.href, `/dashboard?template=${encodeURIComponent(item.key)}`);
		assert.ok(item.deskripsi.length > 10, `${item.key}: deskripsi nyata`);
		assert.ok(!/Customer|Places|Project Launch|Team|Risk/i.test(`${item.label} ${item.deskripsi}`), `${item.key}: tanpa label Inggris lama`);
		assert.equal(item.meta, `${DIAGRAM_TEMPLATES[item.key].nodes.length} node · ${DIAGRAM_TEMPLATES[item.key].edges.length} sambungan`);
		assert.ok(item.icon && item.category && item.thumbnail.startsWith('<svg'), `${item.key}: kartu lengkap`);
	}
	assert.equal(LANDING_TEMPLATES.filter((item) => item.featured).length, 1);
	assert.equal(LANDING_TEMPLATES.find((item) => item.featured).key, 'flowchart');
});

test('c3.landing hero selection still follows the shared renderer', () => {
	for (const key of ['left', 'top', 'width', 'height']) assert.match(HERO_SELECTION[key], /%$/);
	assert.match(page, /LANDING_TEMPLATE_FILTERS/);
	assert.match(page, /description=\{item\.deskripsi\}/);
	assert.match(page, /actionLabel=\{copy\.template\.gunakan\}/);
	assert.match(page, /icon=\{<Icon size=\{14\} strokeWidth=\{1\.5\} \/>\}/);
});

test('c3.landing CSS makes the grid asymmetric, responsive, and motion-safe', () => {
	assert.match(landingCss, /\.landing-template-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
	assert.match(landingCss, /@media \(min-width: 768px\)[\s\S]*?\.landing-template-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
	assert.match(landingCss, /@media \(min-width: 1024px\)[\s\S]*?\.landing-template-grid \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}[\s\S]*?grid-column: span 2; grid-row: span 2;/);
	assert.match(landingCss, /\.landing-template-chip/);
	assert.match(landingCss, /\.landing-template-chip\.is-active/);
	assert.match(globalCss, /\.web-template-preview\s*\{[^}]*aspect-ratio:\s*16 \/ 10/);
	assert.match(globalCss, /\.web-template-meta\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
	assert.match(globalCss, /\.web-template-description\s*\{[^}]*overflow-wrap:\s*anywhere/);
	assert.doesNotMatch(globalCss, /\.web-template-description\s*\{[^}]*text-overflow:\s*ellipsis/);
	assert.match(globalCss, /\.web-template-card:focus-visible/);
	assert.match(globalCss, /pointer: coarse[\s\S]*?\.web-template-action \{ opacity: 1/);
	assert.match(globalCss, /transition: (?:border-color|background-color|transform|opacity)[^;]*160ms/);
	assert.match(globalCss, /@media \(prefers-reduced-motion: reduce\)/);
});

test('c3.hero mockup dock tabs are interactive and switch DSL/kanvas', () => {
	// Kedua tombol dock pernah tampak bisa diklik tetapi tidak punya handler.
	// Sekarang keduanya mengubah state dan mempertukarkan kanvas dengan DSL.
	assert.match(page, /data-testid="mockup-tab-dsl"[^>]*onClick=\{\(\) => setTab\('dsl'\)\}/);
	assert.match(page, /data-testid="mockup-tab-kanvas"[^>]*onClick=\{\(\) => setTab\('kanvas'\)\}/);
	assert.match(page, /aria-selected=\{tab === 'dsl'\}/);
	assert.match(page, /aria-selected=\{tab === 'kanvas'\}/);
	assert.match(page, /data-testid="mockup-dsl"/);
	assert.match(landingCss, /\.mockup-dsl\s*\{/);
});
