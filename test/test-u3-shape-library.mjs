import {
	buildScratchpadEntry,
	deriveDiagramShapes,
	filterShapeCategories,
	normalizeScratchpad,
	restoreScratchpadNode,
	SHAPE_CATEGORY_ORDER,
	toggleExpanded,
	toggleLibrary
} from '../lib/editor/shapeLibrary.js';
import { DEFAULT_UI_PREFERENCES } from '../lib/editor/uiPreferences.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

console.log('U3 "Dalam diagram ini" is derived, read-only');
{
	const nodes = [
		{ id: '1', type: 'process', label: 'A' },
		{ id: '2', type: 'decision', label: 'B' },
		{ id: '3', type: 'process', label: 'C' }
	];
	const shapes = deriveDiagramShapes(nodes, (type) => `label:${type}`);
	assert(shapes.length === 2, 'one entry per distinct shape type');
	assert(shapes[0].type === 'process' && shapes[0].count === 2, 'occurrences are counted');
	assert(shapes[0].label === 'label:process', 'display label comes from the caller');
	assert(nodes[0].label === 'A', 'source nodes are not mutated');
	assert(deriveDiagramShapes(null).length === 0, 'missing input is safe');
}

console.log('U3 category search and accordion');
{
	const shapes = { general: [{ label: 'Rectangle' }], flowchart: [{ label: 'Process' }], arrows: [{ label: 'Right Arrow' }] };
	assert(filterShapeCategories(SHAPE_CATEGORY_ORDER, shapes, '', () => false).length === SHAPE_CATEGORY_ORDER.length, 'empty query keeps every category');
	assert(JSON.stringify(filterShapeCategories(SHAPE_CATEGORY_ORDER, shapes, 'rectangle', (shape, needle) => shape.label.toLowerCase().includes(needle))) === JSON.stringify(['general']), 'query keeps only matching categories');
	assert(toggleExpanded({ general: true }, 'arrows').general === true, 'many-open mode keeps other sections');
	assert(toggleExpanded({ general: true }, 'arrows').arrows === true, 'many-open mode opens the clicked section');
	assert(JSON.stringify(toggleExpanded({ general: true }, 'arrows', true)) === '{"arrows":true}', 'single-open mode closes the previous section');
}

console.log('U3 local library visibility');
{
	assert(toggleLibrary(null, 'arrows', SHAPE_CATEGORY_ORDER, true).includes('arrows') === false, 'hiding a category from the default creates an explicit list');
	assert(toggleLibrary(null, 'arrows', SHAPE_CATEGORY_ORDER, false) === null, 'default needs no persisted array');
	const hidden = toggleLibrary(null, 'uml', SHAPE_CATEGORY_ORDER, true);
	assert(toggleLibrary(hidden, 'uml', SHAPE_CATEGORY_ORDER, false) === null, 'showing everything returns to null');
}

console.log('U3 scratchpad entries are local snapshots');
{
	const node = { id: 'n1', type: 'process', label: 'Proses', position: { x: 10, y: 20 }, style: { fill: 'x' }, data: { notes: 'keep', visual: { hidden: true } } };
	const entry = buildScratchpadEntry(node);
	assert(entry.id === undefined && entry.position === undefined, 'snapshot drops id and position');
	assert(entry.style.fill === 'x' && entry.data.notes === 'keep', 'snapshot keeps style and data');
	const restored = restoreScratchpadNode(entry, { x: 100, y: 200 }, () => 'fresh');
	assert(restored.id === 'fresh' && restored.position.x === 100, 'restored node uses a fresh id and drop position');
	assert(restored.data.visual.hidden === true, 'restored node keeps visual flags');
	assert(node.id === 'n1' && node.position.x === 10, 'source node is untouched');

	const clean = normalizeScratchpad([entry, null, { type: '' }, { label: 'no type' }]);
	assert(clean.length === 1, 'malformed entries are dropped');
	assert(normalizeScratchpad('bad').length === 0, 'non-array input is safe');
	assert(restoreScratchpadNode(null) === null, 'invalid entry cannot be restored');
}

console.log('U3 UI preferences never touch the document');
{
	assert(Array.isArray(DEFAULT_UI_PREFERENCES.scratchpad), 'scratchpad is a UI default');
	assert(DEFAULT_UI_PREFERENCES.activeLibraries === null, 'all libraries are visible by default');
	assert(DEFAULT_UI_PREFERENCES.expandedCategories && typeof DEFAULT_UI_PREFERENCES.expandedCategories === 'object', 'accordion state is a UI default');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
