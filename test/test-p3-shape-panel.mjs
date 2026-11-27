// P3 panel behaviour: search by name/id/category/synonym, click at the visible
// viewport centre, and a drag preview that uses the shape's real default size.
import { readFileSync } from 'node:fs';
import { ALL_SHAPE_REGISTRIES } from '../lib/utils/constants.js';
import { SHAPE_ALIASES } from '../lib/utils/shapeRegistry.js';
import { getDefaultNodeSize } from '../lib/utils/nodes.js';
import {
	buildShapeDragPayload,
	filterShapesByQuery,
	getViewportCenterPoint,
	matchesShapeQuery,
	resolveCategorySearch,
	SHAPE_CATEGORY_NAMES,
	visibleCategoriesForQuery
} from '../lib/editor/shapeLibrary.js';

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

console.log('P3 search covers names, ids, categories and English synonyms');
{
	const categoryKeys = Object.keys(ALL_SHAPE_REGISTRIES);
	const matches = (shape, needle) => matchesShapeQuery(shape, needle, SHAPE_ALIASES, (item) => item.label, (item) => item.label);
	for (const [query, key] of [
		['Organisasi', 'org'], ['organization', 'org'], ['Cloud / Jaringan', 'network'], ['jaringan', 'network'],
		['Wireframe', 'wireframe'], ['Mind Map', 'mindmap'], ['Catatan tempel', 'sticky'], ['BPMN', 'bpmn'],
		['Entity Relation', 'erd'], ['Konektor', 'arrows'], ['Flowchart', 'flowchart'], ['Dasar', 'general']
	]) {
		assert(resolveCategorySearch(query)?.includes(key) === true, `category search "${query}" resolves ${key}`);
	}
	assert(resolveCategorySearch('process') === null, 'a plain shape query is not mistaken for a category query');
	for (const query of ['Organisasi', 'organization', 'Cloud / Jaringan', 'jaringan', 'sticky note', 'sequence diagram']) {
		const keys = visibleCategoriesForQuery(categoryKeys, ALL_SHAPE_REGISTRIES, query, matches);
		assert(keys.length >= 1, `visible categories for "${query}" (${keys.join(', ')})`);
	}
	const networkQuery = visibleCategoriesForQuery(categoryKeys, ALL_SHAPE_REGISTRIES, 'jaringan', matches);
	assert(networkQuery.length === 1 && networkQuery[0] === 'network', 'category query narrows the sidebar to one library');
	assert(filterShapesByQuery(ALL_SHAPE_REGISTRIES.bpmn, 'gateway', {}, (item) => item.label).length >= 3, 'id/label search still finds BPMN gateways');
	assert(matchesShapeQuery({ type: 'process', label: 'Process' }, 'proses', { process: ['proses'] }), 'Indonesian synonym still matches');
	assert(SHAPE_CATEGORY_NAMES.network === 'Cloud / Jaringan', 'sidebar category names come from the pure registry helper');
}

console.log('P3 click adds at viewport center and drag preview uses the real size');
{
	const viewport = { left: 100, top: 40, width: 900, height: 600 };
	const transform = { x: 50, y: -20, k: 2 };
	const center = getViewportCenterPoint({ width: 60, height: 140 }, transform, viewport);
	assert(center.x === (100 + 450 - 50) / 2 && center.y === (40 + 300 + 20) / 2, 'viewport center reverses pan and zoom');
	const payload = JSON.parse(buildShapeDragPayload({ type: 'lifeline', label: 'Lifeline' }, getDefaultNodeSize('lifeline')));
	assert(payload.type === 'lifeline' && payload.width === 60 && payload.height === 140, 'drag payload carries the 60x140 lifeline box');

	const sidebarSource = readFileSync(new URL('../components/editor/Sidebar.js', import.meta.url), 'utf8');
	const canvasSource = readFileSync(new URL('../components/canvas/Canvas.js', import.meta.url), 'utf8');
	assert(sidebarSource.includes('getViewportCenterPoint(getDefaultNodeSize(type), canvasStore.get(), viewport)'), 'click path uses viewport center with the shape size');
	assert(sidebarSource.includes('return { left: 0, top: 0, width: rect.width, height: rect.height };'), 'viewport origin is SVG-local, matching the canvas pan transform');
	assert(sidebarSource.includes('buildShapeDragPayload(shape, size)'), 'drag starts with the tuned-size payload');
	assert(canvasSource.includes('dragPreview.x - (dragItem.width || 120) / 2') && canvasSource.includes('dragItem.height || 60'), 'canvas preview is centred on the real drag size');
	assert(canvasSource.includes('if (Number.isFinite(width)) node.width = width;'), 'dropped node keeps the previewed size');
}

console.log(`P3 shape panel: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
