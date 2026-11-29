// B pure contracts: effective Inspector colours and stable tile geometry.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolveCssColor } from '../lib/utils/colorDisplay.js';
import { resolveEffectiveNodeColors, resolveNodeColorTokens } from '../lib/utils/effectiveColors.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const root = {
	getPropertyValue(name) {
		return ({
			'--surface-elevated': '#162033',
			'--border-strong': '#94a3b8',
			'--node-tint-slate-blue': '#26364f',
			'--info': '#7dd3fc'
		})[name] || '';
	}
};

test('b14. nested CSS variable fallback resolves to a display hex', () => {
	assert.equal(resolveCssColor('var(--node-default-fill, var(--surface-elevated))', root), '#162033');
	assert.equal(resolveCssColor('var(--surface-elevated)', root), '#162033');
	// Theme defaults are injected on the canvas, not at the document root.
	assert.equal(resolveCssColor('var(--node-default-stroke, var(--border-strong))', {
		getPropertyValue: (name) => (name === '--node-default-stroke' ? '#c9a96e' : root.getPropertyValue(name))
	}), '#c9a96e');
	assert.equal(resolveCssColor('rgba(10, 20, 30, 1)', root), '#0a141e');
	// The real canvas exposes alpha hex tokens such as #ffffff24 for
	// --border-strong. A colour input cannot show the alpha, so it must still
	// receive the painted RGB instead of falling back to white.
	assert.equal(resolveCssColor('var(--border-strong)', { getPropertyValue: () => '#ffffff24' }), '#ffffff');
	assert.equal(resolveCssColor('#abcd', root), '#aabbcc');
	assert.equal(resolveCssColor('var(--missing)', root), '');
	assert.equal(resolveCssColor('var(--node-default-fill)', root), '');
});

test('b14. effective colours follow stored value, palette, shape default and theme', () => {
	const plain = { id: 'a', type: 'process', width: 120, height: 60 };
	assert.deepEqual(resolveEffectiveNodeColors(plain, undefined, root), { fill: '#162033', stroke: '#94a3b8' });
	// A blueprint theme changes render defaults without writing document data.
	const themed = resolveNodeColorTokens(plain, 'blueprint');
	assert.equal(themed.fill, 'var(--node-tint-slate-blue)');
	assert.equal(themed.stroke, 'var(--info)');
	assert.deepEqual(resolveEffectiveNodeColors(plain, 'blueprint', root), { fill: '#26364f', stroke: '#7dd3fc' });
	// Legacy palette keys are colours even when named "white".
	assert.deepEqual(resolveEffectiveNodeColors({ ...plain, color: 'slate' }, undefined, root), { fill: '#1e293b', stroke: '#475569' });
	// Explicit stored colours always win and the node object stays untouched.
	const explicit = { ...plain, style: { fill: '#123456', stroke: '#abcdef' }, color: 'slate' };
	const snapshot = JSON.stringify(explicit);
	assert.deepEqual(resolveEffectiveNodeColors(explicit, 'blueprint', root), { fill: '#123456', stroke: '#abcdef' });
	assert.equal(JSON.stringify(explicit), snapshot);
});

test('b14. shape and sidebar CSS keep equal three-column tiles and clamped labels', () => {
	const css = read('app/globals.css');
	const grid = css.match(/\.editor-shape-grid\s*\{([^}]*)\}/)?.[1] || '';
	const tile = css.match(/\.editor-shape-button\s*\{([^}]*)\}/)?.[1] || '';
	const label = css.match(/\.editor-shape-label\s*\{([^}]*)\}/)?.[1] || '';
	const entry = css.match(/\.editor-shape-entry\s*\{([^}]*)\}/)?.[1] || '';
	assert.match(grid, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
	assert.match(tile, /width:\s*100%/);
	assert.match(tile, /min-width:\s*0/);
	assert.match(tile, /min-height:\s*4rem/);
	assert.match(entry, /min-width:\s*0/);
	assert.match(label, /max-width:\s*100%/);
	assert.match(label, /overflow:\s*hidden/);
	assert.match(label, /text-overflow:\s*ellipsis/);
	assert.match(label, /white-space:\s*nowrap/);
	assert.match(read('components/editor/Sidebar.js'), /title=\{`\$\{label\}/);
});
