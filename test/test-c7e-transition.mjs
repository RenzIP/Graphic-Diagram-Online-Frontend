import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const component = read('../components/layout/PageTransition.js');
const css = read('../app/globals.css');
const dashboard = read('../app/(app)/dashboard/page.js');
const editor = read('../app/(app)/editor/[id]/page.js');

test('c7e.transition keyframes use only 150ms opacity and 4px translation', () => {
	const keyframes = css.match(/@keyframes pageTransitionIn \{([\s\S]*?)\n\}/);
	assert.ok(keyframes, 'keyframes pageTransitionIn harus ada di globals.css');
	const body = keyframes[1];
	assert.match(body, /from \{[\s\S]*?opacity: 0;[\s\S]*?transform: translateY\(4px\);/);
	assert.match(body, /to \{[\s\S]*?opacity: 1;[\s\S]*?transform: none;/);
	const rule = css.match(/\.page-transition \{([\s\S]*?)\n\}/);
	assert.ok(rule, 'aturan .page-transition harus ada');
	assert.match(rule[1], /animation: pageTransitionIn 150ms var\(--ease-quiet\) both;/);
	// Latar pembungkus memakai token kanvas, bukan warna putih tetap.
	assert.match(rule[1], /background: var\(--canvas\);/);
	assert.ok(!/#fff|white/i.test(rule[1]), 'tidak boleh memakai latar putih tetap');
});

test('c7e.transition respects both reduced-motion signals', () => {
	assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.page-transition \{\s*animation: none;\s*\}\s*\}/);
	assert.match(css, /html\[data-reduced-motion='true'\] \.page-transition \{\s*animation: none;\s*\}/);
});

test('c7e.transition wraps dashboard and both editor states', () => {
	assert.match(component, /className="page-transition"/);
	assert.match(component, /data-testid="page-transition"/);
	// Dashboard memakai kelas yang sama pada elemen akarnya.
	assert.match(dashboard, /className="page-shell app-v2 dashboard-page page-transition"/);
	// Editor: pembungkus berada di luar Suspense supaya skeleton pemuatan dan
	// isi editor berbagi satu animasi (bukan dua kali berkedip).
	assert.match(editor, /<PageTransition>\s*<Suspense fallback=/);
	assert.match(editor, /import PageTransition from '\.\.\/\.\.\/\.\.\/\.\.\/components\/layout\/PageTransition\.js';/);
	// Skeleton lama tetap dipakai: tidak ada transisi yang mengosongkan isi.
	assert.match(editor, /Memuat editor…/);
	assert.ok(!/opacity: 0;(?![\s\S]*?to)/.test(component), 'komponen tidak menyetel opasitas awal manual');
});
