import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));
const shots = read('e2e/shots.mjs');

test('w6.npm script tersedia', () => {
	assert.equal(pkg.scripts.shots, 'node e2e/shots.mjs');
});

test('w6.artefak tangkapan layar git-ignored', () => {
	assert.match(read('.gitignore'), /^\/e2e\/screens\/$/m);
});

test('w6.skrip memakai browser nyata dan lebar yang diminta', () => {
	assert.match(shots, /launchBrowser\(\)/);
	assert.match(shots, /\[375, 768, 1440\]/);
	assert.match(shots, /value: 'light'/);
	assert.match(shots, /data-theme/);
	for (const path of ['/', '/dashboard', '/settings']) assert.ok(shots.includes(`'${path}'`));
});

test('w6.kondisi nyata tidak memalsukan data pengguna', () => {
	assert.match(shots, /dashboard-guest-banner/);
	assert.match(shots, /dashboard-empty/);
	assert.match(shots, /dashboard-grid/);
	assert.match(shots, /auth\/register/);
	assert.match(shots, /method: 'POST'/);
	assert.match(shots, /method: 'PUT'/);
	assert.match(shots, /g\.dt-node/);
	assert.match(shots, /rect\.dt-fallback/);
	assert.match(shots, /manifest\.pembersihan/);
	assert.match(shots, /method: 'DELETE'/);
	assert.ok(!shots.includes('page.route('));
	assert.ok(!shots.includes('mock'));
});

test('w6.dokumentasi dan status akhir tersedia', () => {
	assert.match(read('docs/RUNBOOK.md'), /npm run shots/);
	assert.match(read('docs/WEB-CONTROLS.md'), /## 10\. Status akhir W6/);
});
