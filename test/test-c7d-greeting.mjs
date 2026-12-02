import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { GREETING_NEUTRAL, greetingFor, greetingName, greetingPart } from '../lib/web/microPolish.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('c7d.greeting follows the local hour buckets', () => {
	const cases = [
		[4, 'Selamat pagi'],
		[7, 'Selamat pagi'],
		[10, 'Selamat pagi'],
		[11, 'Selamat siang'],
		[14, 'Selamat siang'],
		[15, 'Selamat sore'],
		[17, 'Selamat sore'],
		[18, 'Selamat malam'],
		[23, 'Selamat malam'],
		[0, 'Selamat malam'],
		[3, 'Selamat malam']
	];
	for (const [hour, expected] of cases) assert.equal(greetingPart(hour), expected, `jam ${hour}`);

	// Jam tidak valid tidak boleh mengarang sapaan waktu.
	for (const invalid of [-1, 24, 99, 3.5, 'pagi', null, undefined, Number.NaN]) {
		assert.equal(greetingPart(invalid), GREETING_NEUTRAL, `jam tidak valid ${String(invalid)}`);
	}
});

test('c7d.greeting name is trimmed, single-line and never invented', () => {
	assert.equal(greetingName({ name: 'Isep' }), 'Isep');
	assert.equal(greetingName({ full_name: 'Rina Wulandari' }), 'Rina');
	assert.equal(greetingName('  budi   santoso '), 'budi');
	assert.equal(greetingName({ name: 'Ana\u0000\u001f' }), 'Ana');
	assert.equal(greetingName({ name: 'x'.repeat(40) }), 'x'.repeat(24));
	for (const empty of [null, undefined, {}, { name: '' }, { name: '   ' }, { name: 42 }, '']) {
		assert.equal(greetingName(empty), '', `nama kosong ${JSON.stringify(empty)}`);
	}
});

test('c7d.greeting composes the time part with an optional name', () => {
	assert.equal(greetingFor(9, { name: 'Isep' }), 'Selamat pagi, Isep');
	assert.equal(greetingFor(13, { name: 'Isep' }), 'Selamat siang, Isep');
	assert.equal(greetingFor(20, null), 'Selamat malam');
	assert.equal(greetingFor(16, { name: '  ' }), 'Selamat sore', 'tanpa nama tidak menyisakan koma');
	assert.ok(!greetingFor(16, {}).includes(','), 'tanpa nama tanpa koma');
	// Menerima Date sungguhan seperti yang dipakai komponen di browser.
	const date = new Date(2026, 0, 1, 7, 30, 0);
	assert.equal(greetingFor(date, 'Isep'), 'Selamat pagi, Isep');
	assert.equal(greetingFor(new Date('bukan tanggal'), null), GREETING_NEUTRAL);
});

test('c7d.greeting component hydrates a neutral text first and respects the contract', () => {
	const component = read('../components/ui/Greeting.js');
	const dashboard = read('../app/(app)/dashboard/page.js');
	assert.match(component, /'use client'/);
	assert.match(component, /useState\(GREETING_NEUTRAL\)/, 'render pertama netral agar cocok dengan HTML server');
	assert.match(component, /useEffect\(\(\) => \{\s*setText\(greetingFor\(new Date\(\), user\)\)/, 'jam dibaca dari browser setelah hidrasi');
	assert.match(component, /data-testid=\{testId\}/);
	// Tidak boleh ada nama karangan ketika nama tidak tersedia.
	assert.ok(!/Pengguna|Tanpa nama|Anonim/.test(component));
	assert.match(dashboard, /<h1 className="app-page-title"><Greeting user=\{user\} testId="dashboard-greeting" \/><\/h1>/);
	assert.match(dashboard, /data-testid="dashboard-empty"[\s\S]{0,120}<Greeting user=\{user\} testId="dashboard-empty-greeting"/);
});
