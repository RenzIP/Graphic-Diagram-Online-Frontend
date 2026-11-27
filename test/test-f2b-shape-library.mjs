import { ALL_SHAPE_REGISTRIES, NODE_SHAPES, NODE_SHAPES_F2B } from '../lib/utils/constants.js';
import {
	EXTRA_DSL_BY_TYPE,
	EXTRA_ICON_PATHS,
	EXTRA_SHAPE_BY_TYPE,
	EXTRA_SHAPE_SIZES,
	getShapeDefaultFill,
	getShapeGlyphPath,
	getShapePerimeterFamily,
	SHAPE_ALIASES
} from '../lib/utils/shapeRegistry.js';
import {
	F2B_SHAPES,
	F2B_SHAPE_TYPES,
	F2B_ALIASES,
	F2B_DEFAULT_FILLS,
	F2B_DSL_BY_TYPE,
	F2B_ICON_PATHS,
	F2B_SHAPE_SIZES,
	F2B_TYPE_BY_DSL
} from '../lib/utils/shapeRegistryF2b.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { createNodeFromShape, getDefaultNodeSize } from '../lib/utils/nodes.js';
import { getShapePerimeterPoint } from '../lib/utils/geometry.js';
import {
	buildShapeDragPayload,
	F2B_CATEGORY_ORDER,
	getViewportCenterPoint,
	matchesShapeQuery,
	normalizeShapeTypes,
	pushRecentShape,
	SHAPE_CATEGORY_ORDER,
	toggleFavoriteShape
} from '../lib/editor/shapeLibrary.js';
import { DEFAULT_UI_PREFERENCES, readUIPreferences, writeUIPreferences } from '../lib/editor/uiPreferences.js';
import { fromApiDocument, toDocumentContent, toDocumentView } from '../lib/stores/document.js';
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

console.log('F2b adds four libraries without mutating the frozen seven');
{
	assert(SHAPE_CATEGORY_ORDER.join(',') === 'general,flowchart,arrows,uml,erd,bpmn,network,wireframe,org,mindmap,sticky', 'navigation order includes the four new libraries last');
	assert(F2B_CATEGORY_ORDER.every((key) => Array.isArray(NODE_SHAPES_F2B[key])), 'wireframe/org/mindmap/sticky libraries exist');
	assert(NODE_SHAPES_F2B.wireframe.length >= 25, `wireframe has ${NODE_SHAPES_F2B.wireframe.length} shapes`);
	assert(NODE_SHAPES_F2B.org.length >= 5 && NODE_SHAPES_F2B.mindmap.length >= 5 && NODE_SHAPES_F2B.sticky.length >= 5, 'org, mindmap and sticky are populated');
	assert(Object.keys(NODE_SHAPES).length === 9, 'NODE_SHAPES still has seven libraries plus blank/all aliases');
	assert(NODE_SHAPES.all.length === 169, 'legacy ALL_SHAPES stays at 169 unique ids');
	const f2bLabels = F2B_SHAPES.map((shape) => shape.label);
	const legacyLabels = new Set(NODE_SHAPES.all.map((shape) => shape.label));
	assert(new Set(f2bLabels).size === f2bLabels.length && f2bLabels.every((label) => !legacyLabels.has(label)), 'new labels are unique and do not collide with legacy labels');
	assert(new Set(F2B_SHAPE_TYPES).size === F2B_SHAPE_TYPES.length, 'new type ids are unique');
	assert(F2B_SHAPE_TYPES.every((type) => !NODE_SHAPES.all.some((shape) => shape.type === type)), 'new ids do not collide with frozen ids');
}

console.log('F2b shapes are wired through path, size, icon, glyph and perimeter');
{
	let renderable = 0;
	let bounded = 0;
	let sized = 0;
	let icons = 0;
	let glyphs = 0;
	const unbounded = [];
	for (const type of F2B_SHAPE_TYPES) {
		const { width, height } = F2B_SHAPE_SIZES[type];
		const d = getShapePath(type, width, height);
		if (typeof d === 'string' && /^M /.test(d)) renderable += 1;
		const points = [...d.matchAll(/[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
		const bad = points.filter((p) => p.x < -0.01 || p.x > width + 0.01 || p.y < -0.01 || p.y > height + 0.01);
		if (points.length > 0 && bad.length === 0) bounded += 1;
		else unbounded.push(`${type}:${JSON.stringify(bad.slice(0, 2))}`);
		if (getDefaultNodeSize(type).width === width && getDefaultNodeSize(type).height === height) sized += 1;
		if (typeof EXTRA_ICON_PATHS[type] === 'string' && EXTRA_ICON_PATHS[type].startsWith('M')) icons += 1;
		if (typeof getShapeGlyphPath(type, width, height) === 'string' && getShapeGlyphPath(type, width, height).length > 0) glyphs += 1;
	}
	assert(renderable === F2B_SHAPE_TYPES.length, `${renderable}/${F2B_SHAPE_TYPES.length} ids have a local SVG path`);
	assert(bounded === F2B_SHAPE_TYPES.length, `${bounded}/${F2B_SHAPE_TYPES.length} paths stay inside the box${unbounded.length ? ` (${unbounded.join(', ')})` : ''}`);
	assert(sized === F2B_SHAPE_TYPES.length, `${sized}/${F2B_SHAPE_TYPES.length} ids have a tuned default size`);
	assert(icons === F2B_SHAPE_TYPES.length, `${icons}/${F2B_SHAPE_TYPES.length} ids have a local sidebar icon`);
	assert(glyphs >= F2B_SHAPE_TYPES.length - 1, `${glyphs}/${F2B_SHAPE_TYPES.length} ids have an inner detail marker`);
	assert(getShapePerimeterFamily('wireframe-browser') === 'rect', 'wireframes keep the rectangular perimeter');
	assert(getShapePerimeterFamily('mindmap-question') === 'ellipse', 'ellipse-shaped mindmap nodes use ellipse anchors');
}

console.log('F2b does not write visual defaults into the document');
{
	const node = createNodeFromShape('sticky-yellow', 'Ide penting', { x: 100, y: 100 });
	assert(Object.keys(node).sort().join(',') === 'height,id,label,position,type,width', 'created node still has only the six historical fields');
	assert(node.style === undefined && node.data === undefined, 'sticky fill is not persisted');
	assert(getShapeDefaultFill('sticky-yellow').includes('--sticky-yellow'), 'sticky fill is a render-time CSS token');
	assert(getShapeDefaultFill('process') === null, 'legacy shapes keep their historical fill');
	assert(getShapeGlyphPath('sticky-yellow', 140, 110).length > 0, 'sticky rule marker is part of the shape, not UI chrome');
}

console.log('F2b sticky colours and ellipse anchors render from registry data');
{
	assert(Object.keys(F2B_DEFAULT_FILLS).length === 6, 'six muted sticky colours are defined');
	assert(Object.values(F2B_DEFAULT_FILLS).every((fill) => fill.startsWith('var(--sticky-')), 'all sticky colours use themed tokens');
	const node = { type: 'mindmap-question', position: { x: 0, y: 0 }, width: 120, height: 70 };
	const hit = getShapePerimeterPoint(node, { x: 140, y: 35 });
	const normalized = ((hit.x - 60) ** 2) / (60 * 60) + ((hit.y - 35) ** 2) / (35 * 35);
	assert(Math.abs(normalized - 1) < 0.01, 'mindmap question anchors land on its ellipse');
}

console.log('F2b search works across libraries, ids, English and Indonesian');
{
	const labelFor = (shape) => shape.label;
	assert(matchesShapeQuery({ type: 'wireframe-browser', label: 'Bingkai browser' }, 'browser', SHAPE_ALIASES, labelFor, labelFor), 'English alias finds a wireframe');
	assert(matchesShapeQuery({ type: 'wireframe-browser', label: 'Bingkai browser' }, 'jendela', SHAPE_ALIASES, labelFor, labelFor), 'Indonesian synonym finds the same shape');
	assert(matchesShapeQuery({ type: 'sticky-yellow', label: 'Catatan kuning' }, 'kuning', SHAPE_ALIASES, labelFor, labelFor), 'local colour word finds a sticky note');
	assert(matchesShapeQuery({ type: 'org-report-line', label: 'Garis pelaporan' }, 'reporting', SHAPE_ALIASES, labelFor, labelFor), 'organization synonym finds a report line');
	assert(matchesShapeQuery({ type: 'mindmap-root', label: 'Node pusat' }, 'mindmap_root', SHAPE_ALIASES, labelFor, labelFor), 'DSL token also matches the shape id');
	assert(matchesShapeQuery({ type: 'process', label: 'Rectangle' }, 'proses', SHAPE_ALIASES, labelFor, labelFor), 'legacy aliases still match');
	assert(matchesShapeQuery({ type: 'process', label: 'Rectangle' }, 'persegi', SHAPE_ALIASES, labelFor, labelFor), 'legacy display synonym still matches');
	assert(F2B_SHAPES.every((shape) => Array.isArray(F2B_ALIASES[shape.type]) && F2B_ALIASES[shape.type].includes(shape.type)), 'every new shape has an indexed id alias');
}

console.log('F2b Recent and Favorit are browser-local id lists');
{
	assert(Array.isArray(DEFAULT_UI_PREFERENCES.recentShapes) && DEFAULT_UI_PREFERENCES.recentShapes.length === 0, 'recent shapes default to an empty local list');
	assert(Array.isArray(DEFAULT_UI_PREFERENCES.favoriteShapes) && DEFAULT_UI_PREFERENCES.favoriteShapes.length === 0, 'favorites default to an empty local list');
	const valid = new Set(F2B_SHAPE_TYPES);
	const first = pushRecentShape([], 'wireframe-browser', valid);
	const second = pushRecentShape(first, 'sticky-yellow', valid);
	const third = pushRecentShape(second, 'wireframe-browser', valid);
	assert(third.join(',') === 'wireframe-browser,sticky-yellow', 'recent is most-recent-first and deduplicated');
	assert(normalizeShapeTypes([...third, 'unknown-type', 'sticky-yellow', 42], valid, 12).join(',') === 'wireframe-browser,sticky-yellow', 'unknown and malformed entries are dropped');
	const favorite = toggleFavoriteShape([], 'sticky-blue', valid);
	assert(favorite.join(',') === 'sticky-blue', 'favorite can be added');
	assert(toggleFavoriteShape(favorite, 'sticky-blue', valid).length === 0, 'favorite can be removed');
	assert(toggleFavoriteShape(favorite, 'unknown-type', valid).join(',') === 'sticky-blue', 'unknown favorites are ignored');
	const data = new Map();
	globalThis.localStorage = {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key)
	};
	writeUIPreferences({ recentShapes: third, favoriteShapes: favorite });
	const stored = readUIPreferences();
	delete globalThis.localStorage;
	assert(stored.recentShapes.join(',') === 'wireframe-browser,sticky-yellow', 'recent list persists across UI preference reads');
	assert(stored.favoriteShapes.join(',') === 'sticky-blue', 'favorite list persists across UI preference reads');
	assert(Object.keys(stored).length === Object.keys(DEFAULT_UI_PREFERENCES).length, 'new local lists add no extra preference keys');
}

console.log('F2b click-to-add and drag preview use the real viewport and size');
{
	const point = getViewportCenterPoint(
		{ width: 100, height: 60 },
		{ x: 50, y: 20, k: 2 },
		{ left: 100, top: 80, width: 400, height: 200 }
	);
	assert(point.x === 125 && point.y === 80, 'visible center converts to SVG coordinates under zoom/pan');
	const fallback = getViewportCenterPoint({ width: 100, height: 60 }, null, null);
	assert(fallback.x === 0 && fallback.y === 0, 'missing transform/viewport is safe');
	const payload = JSON.parse(buildShapeDragPayload({ type: 'sticky-yellow', label: 'Catatan kuning' }, { width: 140, height: 110 }));
	assert(payload.type === 'sticky-yellow' && payload.width === 140 && payload.height === 110, 'drag payload carries the tuned size for the canvas preview');
	assert(payload.label === 'Catatan kuning', 'drag payload keeps the display label');
}

console.log('F2b shapes survive the existing save/load path without new fields');
{
	const node = createNodeFromShape('sticky-blue', 'Ide', { x: 120, y: 80 });
	const state = { nodes: [node], edges: [] };
	const content = toDocumentContent(state);
	const restored = fromApiDocument(content, toDocumentView(state)).nodes[0];
	assert(content.nodes[0].type === 'sticky-blue', 'content keeps the new type id');
	assert(restored.type === 'sticky-blue' && restored.position.x === node.position.x, 'save/load keeps type and position');
	assert(restored.style === undefined && Object.keys(restored.data).length === 0, 'render-time fill adds no persisted style or data');
	assert(Object.keys(restored).sort().join(',') === 'data,height,id,label,position,type,width', 'restored node has no new top-level field');
}

console.log('F2b shapes round-trip through the existing DSL maps');
{
	let roundTrips = 0;
	for (const type of F2B_SHAPE_TYPES) {
		const node = { id: 'n1', type, label: 'Simpul', width: 120, height: 60, position: { x: 0, y: 0 } };
		const text = serializeToText({ nodes: [node], edges: [] }, 'flowchart', 'F2b');
		const transformed = transformAST(parseDSL(text)).nodes[0];
		if (transformed?.type === type) roundTrips += 1;
	}
	assert(roundTrips === F2B_SHAPE_TYPES.length, `${roundTrips}/${F2B_SHAPE_TYPES.length} new types survive serialize -> parse -> transform`);
	assert(Object.values(F2B_DSL_BY_TYPE).every((token) => /^\w+$/.test(token)), 'DSL tokens match the unchanged parser grammar');
	assert(Object.keys(EXTRA_DSL_BY_TYPE).length === 121 + F2B_SHAPE_TYPES.length, 'DSL maps have no token collisions with F2a');
	assert(Object.keys(EXTRA_SHAPE_SIZES).length === 121 + F2B_SHAPE_TYPES.length && EXTRA_SHAPE_BY_TYPE.size === 121 + F2B_SHAPE_TYPES.length, 'combined maps stay additive');
	assert(F2B_SHAPE_TYPES.every((type) => F2B_TYPE_BY_DSL[F2B_DSL_BY_TYPE[type]] === type), 'DSL token -> type inverse is stable');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
