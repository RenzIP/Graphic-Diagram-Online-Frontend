import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (relative) => readFileSync(new URL(`../${relative}`, import.meta.url), 'utf8');
const page = read('app/(app)/admin/page.js');
const api = read('lib/api/admin.js');
const sidebar = read('components/layout/AppSidebar.js');
const css = read('app/globals.css');

test('admin memakai parameter server untuk ketiga daftar', () => {
	assert.match(api, /listUsers: \(params\) => api\.get\("\/admin\/users", \{ params \}\)/);
	assert.match(api, /listWorkspaces: \(params\) => api\.get\("\/admin\/workspaces", \{ params \}\)/);
	assert.match(api, /listDocuments: \(params\) => api\.get\("\/admin\/documents", \{ params \}\)/);
	for (const key of ['limit', 'offset', 'q', 'role', 'type', 'sort', 'order']) {
		assert.ok(page.includes(key), `parameter ${key} harus dikirim dari halaman admin`);
	}
	assert.match(page, /setTimeout\(\(\) => setSearchQuery\(searchInput\.trim\(\)\), 300\)/);
});

test('admin memakai state galat, skeleton, dan empty state yang terlihat', () => {
	assert.match(page, /data-testid="admin-load-error"/);
	assert.match(page, /data-testid="admin-retry"/);
	assert.match(page, />Coba lagi</);
	assert.match(page, /data-testid="admin-list-skeleton"/);
	assert.match(page, /data-testid="admin-empty-state"/);
	assert.equal(page.includes('console.error'), false, 'galat tidak boleh hanya masuk konsol');
});

test('admin memakai tab ARIA dan navigasi keyboard', () => {
	assert.match(page, /role="tablist"/);
	assert.match(page, /role="tab"/);
	assert.match(page, /aria-selected=\{activeTab === tab\.id\}/);
	assert.match(page, /aria-controls=\{`admin-panel-\$\{tab\.id\}`\}/);
	assert.match(page, /role="tabpanel"/);
	for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
		assert.ok(page.includes(key), `tab harus merespons ${key}`);
	}
	assert.match(css, /\.app-tab:focus-visible/);
});

test('admin memakai dialog bersama dan pesan server bahasa Indonesia', () => {
	assert.match(page, /from '.*components\/ui\/Modal\.js'/);
	assert.match(page, /<Modal open=\{!!confirmRole\}/);
	assert.match(page, /<Modal open=\{!!confirmDelete\}/);
	assert.equal(page.includes('confirm('), false, 'confirm() bawaan tidak boleh dipakai');
	assert.match(page, /Tidak dapat mengubah peran akun sendiri/);
	assert.match(page, /Tidak dapat menghapus akun sendiri/);
	assert.match(page, /Peran pengguna gagal diubah/);
});

test('admin memakai router, nama cadangan, dan test id stabil', () => {
	assert.match(page, /href=\{`\/editor\/\$\{item\.id\}`\}/);
	assert.equal(page.includes('window.location.href'), false);
	assert.match(page, /item\?\.username \|\| item\?\.email \|\| 'Tanpa nama'/);
	assert.match(page, /data-testid="admin-search"/);
	assert.match(page, /data-testid=\{`admin-tab-\$\{tab\.id\}`\}/);
	assert.match(page, /data-testid="admin-role-confirm"/);
	assert.match(page, /data-testid="admin-delete-confirm"/);
});

test('toggle sidebar berada di landmark dan baris diagram dibungkus rapat', () => {
	assert.match(sidebar, /<nav className="app-sidebar-controls" aria-label="Navigasi samping">/);
	assert.match(css, /\.app-v2:has\(\.app-sidebar-toggle:checked\) \.app-sidebar/);
	assert.match(css, /\.app-admin-split \{/);
	assert.match(css, /overflow-wrap: anywhere/);
	assert.equal(css.includes('admin-sections'), false);
});

test('admin menampilkan aktivitas terbaru, status pengguna, dan pemulihan filter', () => {
	assert.match(page, /data-testid="admin-recent"/);
	assert.match(page, /data-testid="admin-recent-users-all"/);
	assert.match(page, /data-testid="admin-recent-diagrams-all"/);
	assert.match(page, /data-testid="admin-refresh"/);
	assert.match(page, /data-testid="admin-last-updated"/);
	assert.match(page, /data-testid="admin-clear-filters"/);
	assert.match(page, /data-testid="admin-delete-impact"/);
	assert.match(page, /formatLastLogin\(item\.last_login\)/);
	assert.match(page, /statusLabel\(item\.status\)/);
	assert.match(page, /const RECENT_LIMIT = 5;/);
	assert.match(page, /setSearchQuery\(''\)/);
	assert.match(css, /\.app-admin-recent \{/);
	assert.match(css, /\.app-v2 \.metric-card\.is-action/);
});

test('sidebar admin memakai navigasi admin dan tidak menampilkan menu aplikasi umum', () => {
	assert.match(sidebar, /const ADMIN_TABS = \['overview', 'users', 'workspaces', 'diagrams'\]/);
	assert.match(sidebar, /const isAdmin = pathname\.startsWith\('\/admin'\)/);
	assert.match(sidebar, /adminTab === 'overview'/);
	assert.match(sidebar, /\/admin\?tab=users/);
	assert.match(sidebar, /\/admin\?tab=workspaces/);
	assert.match(sidebar, /\/admin\?tab=diagrams/);
	assert.match(sidebar, /Kembali ke aplikasi/);
	assert.match(sidebar, /Anggota Tim/);
	assert.match(page, /window\.history\.replaceState/);
	assert.match(page, /new URLSearchParams\(window\.location\.search\)/);
	assert.match(page, /gradiol:admin-tab/);
});

test('admin bisa mengekspor CSV, menelusuri data terkait, dan menyimpan filter di URL', () => {
	assert.match(page, /const CSV_MAX_ROWS = 10000;/);
	assert.match(page, /data-testid="admin-export-csv"/);
	assert.match(page, /downloadCsvFile\(`gradiol-\$\{activeTab\}-\$\{dateStamp\(\)\}\.csv`/);
	assert.match(page, /function csvCell\(value\)/);
	assert.match(page, /if \(\/\^\[=\+\\-@\\t\\r\]\/\.test\(text\)\) text = `'\$\{text\}`;/);
	assert.match(page, /for \(let batch = 0; batch < maxBatches; batch \+= 1\)/);
	assert.match(page, /data-testid=\{`admin-related-button-\$\{item\.id\}`\}/);
	assert.match(page, /data-testid="admin-related-dialog"/);
	assert.match(page, /data-testid="admin-related-workspaces"/);
	assert.match(page, /data-testid="admin-related-diagrams"/);
	assert.match(page, /data-testid="admin-related-copy-id"/);
	assert.match(page, /openRelated\('workspaces', relatedUser\?\.email \|\| relatedUser\?\.username\)/);
	assert.match(page, /params\.get\('q'\)/);
	assert.match(page, /url\.searchParams\.set\('q', searchQuery\)/);
	assert.match(page, /url\.searchParams\.set\('page', String\(page\)\)/);
	assert.match(page, /event\.key === '\/' && !isTyping/);
	assert.match(page, /searchRef\.current\?\.focus\(\)/);
	assert.match(css, /\.app-admin-detail-grid \{/);
	assert.match(css, /\.app-admin-related-actions \{/);
});

test('admin mendukung aksi massal dengan konfirmasi dan pengaman akun sendiri', () => {
	assert.match(page, /data-testid="admin-select-all"/);
	assert.match(page, /data-testid=\{`admin-select-\$\{item\.id\}`\}/);
	assert.match(page, /data-testid="admin-bulk-bar"/);
	assert.match(page, /data-testid="admin-bulk-delete"/);
	assert.match(page, /data-testid="admin-bulk-clear"/);
	assert.match(page, /data-testid="admin-bulk-dialog"/);
	assert.match(page, /data-testid="admin-bulk-confirm"/);
	assert.match(page, /async function executeBulkDelete/);
	assert.match(page, /disabled=\{activeTab === 'users' && item\.id === selfId\}/);
	assert.match(page, /setSelected\(new Set\(items\.filter\(\(item\) => !deletedIds\.has\(item\.id\)\)\.map\(\(item\) => item\.id\)\)\)/);
	assert.match(page, /colSpan=\{activeTab === 'users' \? 10 : activeTab === 'diagrams' \? 9 : 8\}/);
	assert.match(css, /\.app-admin-bulk \{/);
	assert.match(css, /\.app-admin-select-cell \{/);
});
