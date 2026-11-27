import { ALL_SHAPES, NODE_SHAPES } from '../lib/utils/constants.js';
import {
	EXTRA_DSL_BY_TYPE,
	EXTRA_ICON_PATHS,
	EXTRA_SHAPES,
	EXTRA_SHAPE_SIZES,
	EXTRA_SHAPE_TYPES,
	getShapeGlyphPath
} from '../lib/utils/shapeRegistry.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { createNodeFromShape, getDefaultNodeSize } from '../lib/utils/nodes.js';
import { getShapePerimeterPoint } from '../lib/utils/geometry.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { parseDSL } from '../lib/dsl/parser.js';
import { transformAST } from '../lib/dsl/transformer.js';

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

const CATEGORIES = ['general', 'flowchart', 'uml', 'erd', 'bpmn', 'network', 'arrows'];
const QUOTAS = { general: 25, flowchart: 25, uml: 30, erd: 10, bpmn: 40, network: 30, arrows: 15 };

console.log('F2a registry fills the seven existing category quotas');
{
	for (const key of CATEGORIES) {
		assert(Array.isArray(NODE_SHAPES[key]) && NODE_SHAPES[key].length >= QUOTAS[key], `${key}: ${NODE_SHAPES[key]?.length ?? 0} entries (min ${QUOTAS[key]})`);
	}
	assert(Object.keys(NODE_SHAPES).filter((key) => Array.isArray(NODE_SHAPES[key])).length === 9, 'only the seven libraries plus blank/all aliases exist');
	assert(ALL_SHAPES.length === 169, 'additive ids produce 169 unique shapes');
	assert(new Set(EXTRA_SHAPE_TYPES).size === EXTRA_SHAPE_TYPES.length, 'every new type id is unique');
	assert(EXTRA_SHAPES.every((shape) => /^[a-z0-9_-]+$/.test(shape.type)), 'type ids stay lowercase ASCII');
	assert(EXTRA_SHAPES.every((shape) => !CATEGORIES.some((key) => NODE_SHAPES[key].filter((s) => s.type === shape.type).length > 1)), 'new ids do not duplicate an existing id in the same category');
}

console.log('F2a registry metadata never leaks into node data');
{
	const node = createNodeFromShape('bpmn-user-task', 'Tugas', { x: 100, y: 100 });
	assert(Object.keys(node).sort().join(',') === 'height,id,label,position,type,width', 'created node keeps the historical six fields');
	assert(node.position.x === 100 - node.width / 2 && node.position.y === 100 - node.height / 2, 'drop position still centers the node');
	assert(node.width === 120 && node.height === 80, 'BPMN task uses its tuned default size');
}

console.log('F2a paths are renderable and stay inside the bounding box');
{
	let renderable = 0;
	let bounded = 0;
	const unbounded = [];
	let sized = 0;
	let iconPaths = 0;
	for (const type of EXTRA_SHAPE_TYPES) {
		const { width, height } = EXTRA_SHAPE_SIZES[type];
		const d = getShapePath(type, width, height);
		if (typeof d === 'string' && /^M /.test(d)) renderable += 1;
		const points = [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
		if (points.length > 0 && points.every((p) => p.x >= -0.01 && p.x <= width + 0.01 && p.y >= -0.01 && p.y <= height + 0.01)) bounded += 1;
		else unbounded.push(`${type}:${JSON.stringify(points.filter((p) => p.x < -0.01 || p.x > width + 0.01 || p.y < -0.01 || p.y > height + 0.01).slice(0, 2))}`);
		if (getDefaultNodeSize(type).width === width && getDefaultNodeSize(type).height === height) sized += 1;
		if (typeof EXTRA_ICON_PATHS[type] === 'string' && EXTRA_ICON_PATHS[type].startsWith('M')) iconPaths += 1;
	}
	assert(renderable === EXTRA_SHAPE_TYPES.length, `${renderable}/${EXTRA_SHAPE_TYPES.length} new ids have an SVG path`);
	assert(bounded === EXTRA_SHAPE_TYPES.length, `${bounded}/${EXTRA_SHAPE_TYPES.length} paths keep their M/L points inside the box${unbounded.length ? ` (${unbounded.join(', ')})` : ''}`);
	assert(sized === EXTRA_SHAPE_TYPES.length, `${sized}/${EXTRA_SHAPE_TYPES.length} ids have a tuned default size`);
	assert(iconPaths === EXTRA_SHAPE_TYPES.length, `${iconPaths}/${EXTRA_SHAPE_TYPES.length} ids have a local sidebar icon path`);
}

console.log('F2a fixes star and block-arrow geometry');
{
	const star = getShapePath('star', 120, 60);
	const points = [...star.matchAll(/[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
	assert(points.length === 10, 'star still has ten vertices');
	assert(Math.max(...points.map((p) => p.y)) <= 60.01 && Math.min(...points.map((p) => p.y)) >= -0.01, 'star no longer overflows a short bounding box');
	assert(Math.max(...points.map((p) => p.x)) <= 120.01, 'star keeps its horizontal bounds');
	const arrowPath = getShapePath('arrow-right', 120, 60);
	const rectPath = getShapePath('process', 120, 60);
	assert(arrowPath !== rectPath && /L 120 /.test(arrowPath), 'right arrow draws a real arrow head at the right edge');
	assert(getShapePath('arrow-left', 120, 60) !== rectPath, 'left arrow no longer renders as a box');
}

console.log('F2a perimeter families reuse existing silhouette math');
{
	const node = (type, width, height) => ({ type, position: { x: 0, y: 0 }, width, height });
	const ellipseHit = getShapePerimeterPoint(node('bpmn-start-timer', 70, 70), { x: 80, y: 35 });
	const rx = 35;
	const ry = 35;
	const normalized = ((ellipseHit.x - 35) ** 2) / (rx * rx) + ((ellipseHit.y - 35) ** 2) / (ry * ry);
	assert(Math.abs(normalized - 1) < 0.01, 'BPMN event anchors land on its ellipse');
	const diamondHit = getShapePerimeterPoint(node('bpmn-xor', 90, 90), { x: 100, y: 45 });
	assert(Math.abs(diamondHit.x - 90) < 0.01 && Math.abs(diamondHit.y - 45) < 0.01, 'gateway anchor uses the diamond right vertex');
	const rectHit = getShapePerimeterPoint(node('bpmn-pool', 300, 120), { x: 400, y: 60 });
	assert(Math.abs(rectHit.x - 300) < 0.01, 'pool keeps the rectangular perimeter');
}

console.log('F2a inner markers are part of the shape, not document data');
{
	assert(getShapeGlyphPath('bpmn-xor', 90, 90).length > 0, 'XOR gateway has an inner glyph');
	assert(getShapeGlyphPath('bpmn-start-timer', 70, 70).length > 0, 'timer event has an inner glyph');
	assert(getShapeGlyphPath('process', 120, 60) === '', 'legacy process has no new glyph');
}

console.log('F2a shapes round-trip through the existing DSL maps');
{
	let roundTrips = 0;
	const details = [];
	for (const type of EXTRA_SHAPE_TYPES) {
		const node = { id: 'n1', type, label: 'Simpul', width: 120, height: 60, position: { x: 0, y: 0 } };
		const text = serializeToText({ nodes: [node], edges: [] }, 'flowchart', 'F2a');
		const ast = parseDSL(text);
		const transformed = transformAST(ast).nodes[0];
		if (transformed?.type === type) roundTrips += 1;
		else details.push(`${type}->${ast.nodes[0]?.nodeType}->${transformed?.type}`);
	}
	assert(roundTrips === EXTRA_SHAPE_TYPES.length, `${roundTrips}/${EXTRA_SHAPE_TYPES.length} new types survive serialize -> parse -> transform${details.length ? ` (${details.slice(0, 5).join(', ')})` : ''}`);
	assert(Object.values(EXTRA_DSL_BY_TYPE).every((token) => /^\w+$/.test(token)), 'generated DSL tokens match the existing parser grammar');
	const oldText = serializeToText({ nodes: [{ id: 'n1', type: 'start-end', label: 'Mulai', width: 120, height: 60, position: { x: 0, y: 0 } }], edges: [] });
	assert(/^@flowchart "Untitled"\n\nstart "Mulai"/.test(oldText), 'legacy start-end still serializes as start');
	const oldTransform = transformAST(parseDSL('process "Lama"\ndecision "Cek"\n"Lama" -> "Cek"'));
	assert(oldTransform.nodes[0].type === 'process' && oldTransform.nodes[1].type === 'decision' && oldTransform.edges[0].type === 'step', 'legacy DSL transformation is unchanged');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
