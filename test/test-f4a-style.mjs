import {
	MIXED,
	addRecentColor,
	applyNodeStyleClipboard,
	buildNodeStyleClipboard,
	getDiagramThemeDefaults,
	getNodeVisual,
	normalizeCustomProps,
	normalizeNodeVisual,
	normalizeRecentColors,
	preserveNodeData,
	resolveNodeStyle,
	resolveTextDecoration,
	sharedValue,
	supportsNodeCornerRadius
} from '../lib/utils/nodeStyle.js';
import { getShapePath, supportsCornerRadius } from '../lib/utils/shapes.js';
import { alignNodes, distributeNodes } from '../lib/utils/layout.js';
import { mergeDSL } from '../lib/dsl/merger.js';
import { fromApiDocument, toDocumentContent, toDocumentView } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';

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

console.log('F4a shared values');
{
	assert(sharedValue([4, 4, 4]) === 4, 'shared value collapses equal numbers');
	assert(sharedValue(['a', 'b']) === MIXED, 'different values become MIXED');
	assert(sharedValue([undefined, undefined]) === undefined, 'empty selection has no shared value');
	assert(sharedValue([undefined, 7]) === 7, 'undefined values do not create a mixed result');
}

console.log('F4a visual normalization');
{
	assert(getNodeVisual({}) && Object.keys(getNodeVisual({})).length === 0, 'missing visual bag does not materialize defaults');
	const visual = { cornerRadius: 99, gradientType: 'conic', lineHeight: 0.1, wrap: 'yes', strokeLinecap: 'square', unknown: 1 };
	const normalized = normalizeNodeVisual(visual);
	assert(normalized.cornerRadius === 40, 'corner radius is clamped to 40');
	assert(normalized.lineHeight === 0.8, 'line height is clamped');
	assert(normalized.gradientType === undefined, 'invalid enum is dropped');
	assert(normalized.strokeLinecap === 'square', 'valid cap is kept');
	assert(normalized.wrap === true, 'booleans are coerced');
	assert(!('unknown' in normalized), 'unknown keys are discarded');
	assert(!('letterSpacing' in normalized), 'absent keys are not added');
	assert(visual.cornerRadius === 99, 'normalization does not mutate input');

	const legacy = { style: { fill: '#111111', gradientType: 'linear' } };
	const visualNode = { style: { fill: '#111111', gradientType: 'linear' }, data: { visual: { gradientType: 'radial', cornerRadius: 12 } } };
	assert(resolveNodeStyle(legacy).gradientType === 'linear', 'legacy style value still renders');
	assert(resolveNodeStyle(visualNode).gradientType === 'radial', 'visual bag wins over legacy style');
	assert(resolveNodeStyle(visualNode).cornerRadius === 12, 'new visual key reaches the renderer');
	assert(!('cornerRadius' in visualNode.style), 'resolve does not write defaults into stored style');
	assert(resolveTextDecoration({ textDecoration: 'underline', strikethrough: true }) === 'underline line-through', 'underline and strikethrough combine');
	assert(resolveTextDecoration({ textDecoration: 'none' }) === 'none', 'explicit none is preserved');
}

console.log('F4a palette, recent colours and clipboard');
{
	assert(normalizeRecentColors(['#ABCDEF', '#abcdef', 'oops', '#fff']).join(',') === '#abcdef,#fff', 'recent colours are unique and validated');
	assert(addRecentColor(['#111111', '#222222'], '#111111')[0] === '#111111', 'reused colour moves to the front');
	assert(addRecentColor(['#111111'], '#333333', 2).length === 2, 'recent colour list is bounded');
	const node = { style: { fill: '#123456' }, data: { visual: { innerStroke: 0.2 }, attributes: [] } };
	const clipboard = buildNodeStyleClipboard(node);
	const pasted = applyNodeStyleClipboard({ style: {}, data: {} }, clipboard);
	assert(pasted.style.fill === '#123456' && pasted.data.visual.innerStroke === 0.2, 'copy/paste carries style and visual fields');
	assert(applyNodeStyleClipboard({ style: {}, data: {} }, { style: {}, visual: {} }).data.visual === undefined, 'empty paste does not create a visual bag');
}

console.log('F4a corner radius and theme defaults');
{
	assert(supportsCornerRadius('process') && !supportsCornerRadius('ellipse'), 'only supported shapes expose radius');
	assert(supportsNodeCornerRadius({ type: 'entity' }), 'entity supports corner radius');
	const plain = getShapePath('process', 120, 60);
	assert(getShapePath('process', 120, 60, 0) === plain, 'radius 0 keeps the legacy path');
	assert(getShapePath('process', 120, 60, undefined) === plain, 'absent radius keeps the legacy path');
	assert(getShapePath('process', 120, 60, 12) !== plain, 'non-zero radius changes the outline');
	assert(getShapePath('ellipse', 120, 60, 12) === getShapePath('ellipse', 120, 60), 'unsupported shape ignores radius');
	assert(Object.keys(getDiagramThemeDefaults('quiet')).length === 0, 'quiet theme injects no render override');
	assert(getDiagramThemeDefaults('mono').stroke === 'var(--text-muted)', 'other themes only change render defaults');
}

console.log('F4a align and distribute');
{
	const nodes = [
		{ id: 'a', position: { x: 10, y: 20 }, width: 100, height: 40 },
		{ id: 'b', position: { x: 200, y: 120 }, width: 60, height: 80 },
		{ id: 'c', position: { x: 400, y: 260 }, width: 40, height: 20 }
	];
	assert(alignNodes(nodes, 'left')[0].position.x === 10, 'align left uses the shared left edge');
	assert(alignNodes(nodes, 'right')[0].position.x === 340, 'align right uses the shared right edge');
	assert(alignNodes(nodes, 'center')[1].position.x === 195, 'align center uses the shared centre');
	assert(alignNodes(nodes, 'top')[1].position.y === 20, 'align top uses the shared top edge');
	assert(alignNodes(nodes, 'middle')[2].position.y === 140, 'align middle uses the shared centre vertically');
	assert(alignNodes(nodes, 'bottom')[2].position.y === 260, 'align bottom uses the shared bottom edge');
	const distributed = distributeNodes(nodes, 'horizontal');
	assert(distributed[1].position.x === 205, 'horizontal distribution is evenly spaced');
	assert(distributeNodes(nodes, 'vertical')[1].position.y === 140, 'vertical distribution is evenly spaced');
	assert(nodes[1].position.x === 200, 'pure layout does not mutate inputs');
}

console.log('F4a DSL and save round-trip preserve new fields');
{
	const current = {
		nodes: [{
			id: 'n1',
			type: 'process',
			label: 'a',
			position: { x: 10, y: 20 },
			width: 140,
			style: { fill: '#123456' },
			data: { visual: { cornerRadius: 12, textAlign: 'right' }, link: 'https://example.test', notes: 'catatan', customProps: [{ key: 'k', value: 'v' }], attributes: [{ name: 'old' }] }
		}, {
			id: 'n2',
			type: 'process',
			label: 'b',
			position: { x: 300, y: 20 },
			width: 140,
			data: { attributes: [] }
		}],
		edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'Email', type: 'default', style: { strokeDasharray: '2,2' } }]
	};
	const merged = mergeDSL('process "a"\nprocess "b"\n"a" -> "b" : Teks baru', current);
	const node = merged.nodes[0];
	assert(node.data.visual.cornerRadius === 12 && node.data.visual.textAlign === 'right', 'DSL apply keeps visual node data');
	assert(node.data.link === 'https://example.test' && node.data.customProps.length === 1, 'DSL apply keeps object metadata');
	assert(node.data.attributes.length === 0, 'DSL still owns the attributes bag');
	assert(node.style.fill === '#123456', 'DSL apply keeps legacy style');
	assert(merged.edges[0].style.strokeDasharray === '2,2', 'DSL apply keeps edge dash pattern');

	const preserved = preserveNodeData({ visual: { wrap: true }, link: 'x' }, { attributes: [], visual: { wrap: false } });
	assert(preserved.visual.wrap === false && preserved.link === 'x', 'fresh visual fields merge over existing ones while metadata survives');

	const restored = fromApiDocument(toDocumentContent(current), { positions: { n1: { x: 10, y: 20 } }, styles: {} });
	assert(restored.nodes[0].data.visual.cornerRadius === 12, 'node.data visual survives save/load');
	assert(restored.nodes[0].data.link === 'https://example.test', 'object metadata survives save/load');
	assert(!('visual' in restored.nodes[0]), 'no new top-level node field is introduced');
	assert(normalizeCustomProps(restored.nodes[0].data.customProps)[0].key === 'k', 'custom properties round-trip');

	const edgeWithLabelStyle = {
		...current.edges[0],
		style: { strokeDasharray: '2,2', labelColor: '#abcdef', labelFontSize: 14, markerSize: 7 }
	};
	const edgeView = toDocumentView({ nodes: [], edges: [edgeWithLabelStyle] });
	assert(edgeView.routing.e1.style.labelFontSize === 14, 'label font size is stored in the existing edge style bag');
	const restoredEdge = fromApiDocument({ nodes: [], edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'x', type: 'default' }] }, edgeView);
	assert(restoredEdge.edges[0].style.labelColor === '#abcdef' && restoredEdge.edges[0].style.markerSize === 7, 'edge label style and marker size survive save/load');
	assert(!('labelFontSize' in restoredEdge.edges[0]), 'no new top-level edge field is introduced');
}

console.log('F4a one undo step per multi-object action');
{
	historyStore.clear();
	const before = { nodes: [], edges: [] };
	const after = { nodes: [{ id: 'n' }], edges: [] };
	historyStore.beginBatch(before);
	historyStore.push(before);
	historyStore.push(after);
	historyStore.endBatch();
	assert(historyStore.get().past.length === 1, 'a batch produces a single history snapshot');
	assert(historyStore.undo(after) === before, 'one undo restores the whole gesture');
	historyStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
