import { readFileSync } from 'node:fs';
import { selectCategoryShapes, matchesShapeQuery, filterShapesByQuery } from '../lib/editor/shapeLibrary.js';
import { ALL_SHAPE_REGISTRIES } from '../lib/utils/constants.js';
import { SHAPE_ALIASES } from '../lib/utils/shapeRegistry.js';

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

const labelFor = (shape) => shape.label;
const displayFor = (shape) => `label:${shape.label}`;
const root = new URL('../', import.meta.url);
const sidebar = readFileSync(new URL('components/editor/Sidebar.js', root), 'utf8');

console.log('T1 category selection uses the list selector, not the strict search predicate');
{
	const flowchart = ALL_SHAPE_REGISTRIES.flowchart;
	const empty = selectCategoryShapes(ALL_SHAPE_REGISTRIES, 'flowchart', '', SHAPE_ALIASES, labelFor, displayFor);
	assert(empty.length === flowchart.length && empty.length > 0, 'empty query returns every shape in the category');
	assert(empty.every((shape, index) => shape === flowchart[index]), 'empty query keeps registry order and identity');

	const filtered = selectCategoryShapes(ALL_SHAPE_REGISTRIES, 'flowchart', 'process', SHAPE_ALIASES, labelFor, displayFor);
	assert(filtered.length > 0 && filtered.length < flowchart.length, 'non-empty query still filters the list');
	assert(filtered.every((shape) => matchesShapeQuery(shape, 'process', SHAPE_ALIASES, labelFor, displayFor)), 'filtered items satisfy the same predicate');
	assert(selectCategoryShapes(ALL_SHAPE_REGISTRIES, 'unknown', '', SHAPE_ALIASES, labelFor, displayFor).length === 0, 'unknown category is safe');
	assert(matchesShapeQuery(flowchart[0], '', SHAPE_ALIASES, labelFor, displayFor) === false, 'strict predicate contract for an empty needle is unchanged');
	assert(flowchart.length === ALL_SHAPE_REGISTRIES.flowchart.length, 'source registry is not mutated');
}

console.log('T1 every visible category gets items when the search box is empty');
{
	let total = 0;
	for (const [key, shapes] of Object.entries(ALL_SHAPE_REGISTRIES)) {
		if (!Array.isArray(shapes)) continue;
		const selected = selectCategoryShapes(ALL_SHAPE_REGISTRIES, key, '   ', SHAPE_ALIASES, labelFor, displayFor);
		total += selected.length;
		assert(selected.length === shapes.length, `${key} keeps all ${shapes.length} shapes for a whitespace-only query`);
	}
	assert(total > 0, 'all categories together expose a non-empty library');
	assert(filterShapesByQuery(null, '', SHAPE_ALIASES, labelFor, displayFor).length === 0, 'missing list stays empty');
}

console.log('T1 sidebar source keeps one source of truth for count and items');
{
	assert(sidebar.includes('selectCategoryShapes('), 'sidebar imports the list selector');
	assert(sidebar.includes('categoryShapes[catKey].length'), 'header count comes from the selected list');
	assert(sidebar.includes('categoryShapes[catKey].map('), 'grid items come from the selected list');
	assert(!sidebar.includes('.filter((shape) => matchesShape(shape, searchQuery))'), 'the strict-predicate grid filter is gone');
	assert(sidebar.includes('aria-expanded={Boolean(expanded[catKey])}') && sidebar.includes('className="editor-shape-grid"'), 'accordion and grid selectors are intact');
	assert(sidebar.includes('onKeyDown={onKeyDown}') && sidebar.includes('aria-label="Panel Bentuk"'), 'keyboard and sidebar accessibility hooks are intact');
	assert(sidebar.includes('onClick={() => onAdd(shape.type, shape.label)}'), 'shape buttons pass a type and label, never a raw shape object');
}

console.log(`T1 sidebar selection: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
