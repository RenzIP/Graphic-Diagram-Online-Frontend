import {
	applyDefaultNodeStyle,
	blendHex,
	buildDefaultStyle,
	buildPresetStyle,
	buildPresetUpdates,
	normalizeDefaultStyle,
	STYLE_PRESETS,
	STYLE_PRESET_PAGES
} from '../lib/editor/stylePresets.js';
import { DEFAULT_UI_PREFERENCES } from '../lib/editor/uiPreferences.js';
import { getEdgeGeometry, getNodePerimeterPad } from '../lib/utils/geometry.js';
import { fromApiDocument, toDocumentContent, toDocumentView } from '../lib/stores/document.js';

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

console.log('U4 style presets: 6 pages x 8 token-aligned swatches');
{
	assert(STYLE_PRESET_PAGES.length === 6, 'six preset pages');
	assert(STYLE_PRESETS.length === 48, '48 presets in total');
	assert(STYLE_PRESET_PAGES.every((page) => page.presets.length === 8), 'eight presets per page');
	assert(new Set(STYLE_PRESETS.map((preset) => preset.id)).size === 48, 'preset ids are unique');
	assert(STYLE_PRESET_PAGES.map((page) => page.id).join(',') === 'neutral,champagne,sage,brick,slateblue,ivory', 'pages follow the existing token palette');
	assert(STYLE_PRESETS.every((preset) => ['fill', 'stroke', 'color'].every((key) => typeof preset.style[key] === 'string')), 'every preset owns fill, stroke and color');
	const copy = buildPresetStyle(STYLE_PRESETS[0]);
	copy.fill = 'changed';
	assert(STYLE_PRESETS[0].style.fill !== 'changed', 'preset registry is immutable through a copy');
	assert(blendHex('#000000', '#ffffff', 0.5) === '#808080', 'hex blending is deterministic');
}

console.log('U4 preset application is one batch and keeps other style fields');
{
	const nodes = [
		{ id: 'a', style: { fontSize: 18 } },
		{ id: 'b', style: {} }
	];
	const updates = buildPresetUpdates(nodes, STYLE_PRESETS[9]);
	assert(updates.length === 2, 'one update bag per selected node');
	assert(updates[0].data.style.fontSize === 18, 'unrelated style keys survive');
	assert(updates[0].data.style.color === STYLE_PRESETS[9].style.color, 'preset text color is applied');
	assert(nodes[0].style.fill === undefined, 'source nodes are not mutated');
	assert(buildPresetUpdates(null, STYLE_PRESETS[0]).length === 0, 'empty selection is safe');
}

console.log('U4 default style is local and does not rewrite existing nodes');
{
	assert(DEFAULT_UI_PREFERENCES.defaultNodeStyle === null, 'no default style is stored by default');
	assert(DEFAULT_UI_PREFERENCES.inspectorSections && typeof DEFAULT_UI_PREFERENCES.inspectorSections === 'object', 'fold state is a UI preference');
	const defaults = normalizeDefaultStyle({ fill: '#123456', stroke: '#654321', color: '#ffffff', width: 999, shadow: true });
	assert(Object.keys(defaults).length === 3, 'only known style keys are kept');
	assert(buildDefaultStyle({ style: { fill: '#111111', fontSize: 12 } }).fill === '#111111', 'default is captured from explicit style only');
	const fresh = applyDefaultNodeStyle({ id: 'new', type: 'process' }, defaults);
	assert(fresh.style.fill === '#123456' && fresh.style.color === '#ffffff', 'new nodes inherit the local default');
	const explicit = applyDefaultNodeStyle({ id: 'new', style: { fill: '#000000' } }, defaults);
	assert(explicit.style.fill === '#000000' && explicit.style.stroke === '#654321', 'explicit node style wins');
	const original = { id: 'old' };
	assert(applyDefaultNodeStyle(original, null) === original, 'no default means no object is written');
}

console.log('U4 perimeter is stored in node.data and changes the edge anchor');
{
	assert(getNodePerimeterPad({ data: { perimeter: 12 } }) === 12, 'numeric perimeter is read from node.data');
	assert(getNodePerimeterPad({ data: { perimeter: 999 } }) === 40, 'perimeter is clamped');
	assert(getNodePerimeterPad({ data: { perimeter: '12' } }) === 0, 'invalid values fall back to legacy geometry');
	const source = { id: 's', type: 'process', position: { x: 0, y: 0 }, width: 120, height: 60 };
	const target = { id: 't', type: 'process', position: { x: 400, y: 0 }, width: 120, height: 60 };
	const edge = { id: 'e', source: 's', target: 't' };
	const bundle = { index: 0, total: 1 };
	const baseline = getEdgeGeometry(source, target, edge, bundle, [source, target]);
	const inset = { ...source, data: { perimeter: 20 } };
	const padded = getEdgeGeometry(inset, target, edge, bundle, [inset, target]);
	assert(Math.abs((padded.source.x - baseline.source.x) - 20) < 0.5, 'auto anchor moves outward by the perimeter inset');
	const pinnedEdge = { ...edge, sourceHandle: 'right' };
	const pinnedBase = getEdgeGeometry(source, target, pinnedEdge, bundle, [source, target]);
	const pinnedPad = getEdgeGeometry(inset, target, pinnedEdge, bundle, [inset, target]);
	assert(Math.abs((pinnedPad.source.x - pinnedBase.source.x) - 20) < 0.5, 'pinned handle honours the same inset');
	assert(source.data === undefined, 'perimeter is never written to the source node');
}

console.log('U4 data regression: perimeter and preset style survive save/load');
{
	const state = {
		nodes: [{ id: 'n1', type: 'process', label: 'A', position: { x: 10, y: 20 }, style: { fill: '#123456' }, data: { perimeter: 20, notes: 'keep' } }],
		edges: []
	};
	const content = toDocumentContent(state);
	assert(content.nodes[0].properties.perimeter === 20, 'perimeter is stored under properties');
	assert(!Object.prototype.hasOwnProperty.call(content.nodes[0], 'perimeter'), 'no new top-level node field is written');
	const restored = fromApiDocument(content, toDocumentView(state));
	assert(restored.nodes[0].data.perimeter === 20, 'perimeter survives an API round trip');
	assert(restored.nodes[0].data.notes === 'keep', 'unrelated node data survives');
	assert(restored.nodes[0].style.fill === '#123456', 'preset style survives an API round trip');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
