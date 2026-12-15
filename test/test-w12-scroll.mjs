import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const globals = read('app/globals.css');
const settingsCss = read('app/settings.css');
const settingsPage = read('app/(app)/settings/page.js');
const shots = read('e2e/shots.mjs');
const browserTest = read('e2e/w12-scroll.mjs');
const report = read('docs/SCROLL-REPORT.md');

test('w12.shell mengunci dokumen dan membatasi penggulir konten', () => {
	assert.match(globals, /html:has\(\.page-shell\)/);
	assert.match(globals, /\.page-shell\s*\{[^}]*height:\s*100vh;\s*height:\s*100dvh;/s);
	assert.match(globals, /\.page-main\s*\{[^}]*min-height:\s*0;/s);
	assert.match(globals, /\.page-header\s*\{[^}]*flex:\s*0 0 auto;/s);
	assert.match(globals, /\.app-sidebar\s*\{[^}]*position:\s*sticky;/s);
});

test('w12.input berkas tersembunyi tidak membuka gulir dokumen', () => {
	assert.match(settingsCss, /\.settings-file-button\s*\{[^}]*position:\s*relative;/s);
	assert.match(settingsCss, /\.settings-page \.page-main\s*\{[^}]*min-height:\s*0;/s);
});

test('w12.header, catatan, dan jangkar memakai aliran konten yang terukur', () => {
	assert.match(settingsCss, /--settings-anchor-offset/);
	assert.match(settingsCss, /scroll-margin-top:\s*var\(--settings-anchor-offset\)/);
	assert.match(settingsPage, /aria-current/);
	assert.match(settingsPage, /scrollTop/);
	const layout = settingsPage.indexOf('className="settings-layout"');
	const note = settingsPage.indexOf('settings-storage-note');
	assert.ok(layout > 0 && note > layout, 'catatan helper harus berada di dalam aliran settings-layout');
});

test('w12.tangkapan menyimpan tiga posisi gulir pengaturan', () => {
	assert.match(shots, /settings-scroll/);
	for (const state of ['awal', 'tengah', 'akhir']) assert.ok(shots.includes(`'${state}'`), `posisi ${state} belum diambil`);
	assert.match(shots, /scrollTop/);
	assert.match(shots, /expectedFiles/);
});

test('w12.test browser mencakup seluruh gejala', () => {
	for (const id of [
		'document-does-not-scroll',
		'one-content-scroller',
		'sidebar-fixed',
		'account-block-visible',
		'no-header-overlap',
		'bounded-tail',
		'section-anchors',
		'no-console-errors'
	]) assert.ok(browserTest.includes(id), `assertion ${id} belum ada`);
	for (const path of ['/settings', '/dashboard', '/team', `/workspace/${'${workspaceId}'}`]) {
		assert.ok(browserTest.includes(path), `halaman ${path} belum diuji`);
	}
});

test('w12.laporan memuat akar penyebab dan uji manual', () => {
	assert.match(report, /input type="file"/);
	assert.match(report, /containing block/);
	assert.match(report, /## Uji manual/);
	assert.match(report, /dokumen/i);
});
