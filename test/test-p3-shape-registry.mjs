// P3 registry sweep: every registered type must own its path, icon, size and
// anchor. Unknown ids are not allowed to masquerade as a registered box.
import { readFileSync } from 'node:fs';
import { ALL_SHAPE_REGISTRIES, ALL_SHAPES, NODE_SHAPES } from '../lib/utils/constants.js';
import {
	EXTRA_SHAPE_BY_TYPE,
	getShapeGlyphPath,
	getShapeIconPath,
	getShapePerimeterFamily,
	SHAPE_ICON_PATHS
} from '../lib/utils/shapeRegistry.js';
import { getRegisteredShapePath, registeredShapeTypes } from '../lib/utils/shapeCatalog.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { EXPLICIT_NODE_SIZES, getDefaultNodeSize } from '../lib/utils/nodes.js';
import { getShapePerimeterPoint } from '../lib/utils/geometry.js';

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

const RECT_PATH = 'M 0 0 L 120 0 L 120 60 L 0 60 Z';
// Rectangles by design, not by fallback. Every other type must draw a silhouette.
const RECT_BY_DESIGN = new Set([
	'process', 'text', 'entity',
	'erd-crowfoot-one', 'erd-crowfoot-many', 'erd-crowfoot-zero-one',
	'switch', 'queue', 'message-broker',
	'wireframe-textarea', 'wireframe-checkbox', 'wireframe-tabs', 'wireframe-table',
	'wireframe-image', 'wireframe-navbar', 'wireframe-list', 'wireframe-calendar',
	'wireframe-chart', 'wireframe-map', 'wireframe-video', 'wireframe-divider'
]);

const LEGACY_IDS = [
	'process', 'rounded', 'ellipse', 'triangle', 'diamond', 'parallelogram', 'hexagon', 'octagon',
	'trapezoid', 'star', 'cloud', 'note', 'callout', 'cylinder', 'cube', 'cross', 'text',
	'start-end', 'decision', 'terminator', 'input-output', 'manual-input', 'manual-operation',
	'preparation', 'delay', 'display', 'document', 'multi-document', 'database',
	'internal-storage', 'collate', 'off-page', 'actor', 'usecase', 'class', 'interface',
	'package', 'entity', 'weak-entity', 'attribute', 'relationship', 'start-event',
	'intermediate-event', 'end-event', 'gateway', 'server', 'arrow-left', 'arrow-right'
];

const types = registeredShapeTypes();
const uniqueTypes = new Set(types);

console.log('P3 registry keeps every legacy id and every required category');
{
	assert(types.length === 215 && uniqueTypes.size === 215, `215 unique registered types (got ${uniqueTypes.size})`);
	assert(ALL_SHAPES.length === 169, 'frozen ALL_SHAPES still has 169 unique ids');
	assert(LEGACY_IDS.every((type) => uniqueTypes.has(type)), `all ${LEGACY_IDS.length} legacy ids survive unchanged`);
	for (const key of ['general', 'flowchart', 'uml', 'erd', 'bpmn', 'network', 'arrows', 'wireframe', 'org', 'mindmap', 'sticky']) {
		assert(Array.isArray(ALL_SHAPE_REGISTRIES[key]) && ALL_SHAPE_REGISTRIES[key].length > 0, `${key} category is populated (${ALL_SHAPE_REGISTRIES[key]?.length ?? 0})`);
	}
	assert(NODE_SHAPES.network.length === 30, 'Cloud/Jaringan keeps its 30 shapes');
}

console.log('P3 every registered type owns a real path, icon, size and anchor');
{
	const missingPath = types.filter((type) => {
		const d = getRegisteredShapePath(type, 120, 60);
		return !d || /NaN|undefined/.test(d);
	});
	assert(missingPath.length === 0, `all ${types.length} types have a renderable path (missing: ${missingPath.join(', ') || 'none'})`);

	const silentRect = types.filter((type) => !RECT_BY_DESIGN.has(type) && getRegisteredShapePath(type, 120, 60) === RECT_PATH);
	assert(silentRect.length === 0, `no registered type silently becomes a box (offenders: ${silentRect.join(', ') || 'none'})`);

	const missingIcon = types.filter((type) => {
		const d = getShapeIconPath(type);
		return !d || !d.trim().startsWith('M');
	});
	assert(missingIcon.length === 0, `all ${types.length} types have an explicit icon (missing: ${missingIcon.join(', ') || 'none'})`);
	assert(getShapeIconPath('input-output') && getShapeIconPath('interface'), 'input-output and interface no longer fall back to a rectangle icon');
	assert(getShapeIconPath('__p3_unknown__') === null, 'unknown type has no registered icon');
	assert(!SHAPE_ICON_PATHS.__p3_unknown__, 'unknown type is absent from the icon table');

	const missingSize = types.filter((type) => {
		const size = EXPLICIT_NODE_SIZES[type];
		return !size || !Number.isFinite(size.width) || !Number.isFinite(size.height) || size.width <= 0 || size.height <= 0;
	});
	assert(missingSize.length === 0, `all ${types.length} types have an explicit default size (missing: ${missingSize.join(', ') || 'none'})`);
	assert(types.every((type) => {
		const size = getDefaultNodeSize(type);
		return size === EXPLICIT_NODE_SIZES[type];
	}), 'getDefaultNodeSize never uses the unknown-id fallback for a registered type');

	const badAnchors = types.filter((type) => {
		const size = getDefaultNodeSize(type);
		const node = { id: 'n1', type, position: { x: 0, y: 0 }, width: size.width, height: size.height };
		const point = getShapePerimeterPoint(node, { x: size.width + 80, y: size.height / 2 });
		return !Number.isFinite(point?.x) || !Number.isFinite(point?.y);
	});
	assert(badAnchors.length === 0, `all ${types.length} types resolve a finite connection point (bad: ${badAnchors.join(', ') || 'none'})`);

	const additiveWithoutPerimeter = types.filter((type) => EXTRA_SHAPE_BY_TYPE.has(type) && !getShapePerimeterFamily(type));
	assert(additiveWithoutPerimeter.length === 0, `all additive types declare a perimeter family (missing: ${additiveWithoutPerimeter.join(', ') || 'none'})`);
	assert(getRegisteredShapePath('__p3_unknown__', 120, 60) === null, 'strict path lookup rejects unknown ids instead of drawing a box');
	assert(getShapePath('__p3_unknown__', 120, 60) === RECT_PATH, 'legacy renderer keeps the safe rectangle fallback for old documents');
}

console.log('P3 broken shapes and visual differentiation stay fixed');
{
	const lifeline = getRegisteredShapePath('lifeline', 60, 140);
	assert(lifeline === 'M 30 0 L 30 140 M 0 0 L 60 0 M 0 140 L 60 140', 'lifeline draws its own strokes, not a 60x140 box');
	assert(getShapeIconPath('lifeline') && getDefaultNodeSize('lifeline').height === 140, 'lifeline has its own icon and tall default size');
	assert(getRegisteredShapePath('cloud', 140, 90) !== RECT_PATH, 'generic cloud uses its own SVG silhouette');
	const bpmnGlyphs = (ALL_SHAPE_REGISTRIES.bpmn ?? []).filter((shape) => !!getShapeGlyphPath(shape.type, 80, 80));
	assert(bpmnGlyphs.length >= 24, `${bpmnGlyphs.length}/40 BPMN types carry a visible inner marker`);
	const bpmnGateway = getRegisteredShapePath('bpmn-xor', 80, 80);
	assert(bpmnGateway && bpmnGateway !== RECT_PATH && !!getShapeGlyphPath('bpmn-xor', 80, 80), 'XOR gateway differs visually from a plain task box');

	const source = [
		'../lib/utils/shapeRegistry.js',
		'../lib/utils/shapeRegistryF2b.js',
		'../lib/utils/shapePaths.js',
		'../lib/utils/shapes.js'
	].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\n');
	assert(!/\b(aws|azure|gcp|cisco|vmware|google cloud)\b/i.test(source), 'shape sources contain no vendor-logo references');
}

console.log(`P3 registry sweep: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
