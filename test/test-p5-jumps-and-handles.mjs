import { readFileSync } from 'node:fs';
import { getEdgeJumpMarks } from '../lib/utils/edgeJumps.js';
import { getCustomHandles, getEdgeAnchor, getHandlePoint, getNearestHandle } from '../lib/utils/geometry.js';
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

function source(path) {
	return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}

console.log('P5 jump lines are visual-only crossing bridges');
{
	const crossing = [
		{ edge: { id: 'e1', style: { jumpLine: true, strokeWidth: 2 } }, geometry: { points: [{ x: 0, y: 0 }, { x: 300, y: 300 }] } },
		{ edge: { id: 'e2', style: { strokeWidth: 2 } }, geometry: { points: [{ x: 0, y: 300 }, { x: 300, y: 0 }] } }
	];
	const marks = getEdgeJumpMarks(crossing);
	assert(marks.size === 1 && marks.has('e1'), 'only the opted-in edge draws the crossing bridge');
	const mark = marks.get('e1')[0];
	assert(mark && /^M .* Q /.test(mark.path) && !mark.path.includes('NaN'), 'the bridge is a valid quadratic curve');
	assert(Math.abs(mark.point.x - 150) < 0.01 && Math.abs(mark.point.y - 150) < 0.01, 'the bridge lands on the real crossing point');
	const disabled = crossing.map((item, index) => index === 0
		? { ...item, edge: { ...item.edge, style: { strokeWidth: 2 } } }
		: item);
	assert(getEdgeJumpMarks(disabled).size === 0, 'no bridge is drawn without the inspector toggle');
	const both = crossing.map((item) => ({ ...item, edge: { ...item.edge, style: { ...item.edge.style, jumpLine: true } } }));
	assert(getEdgeJumpMarks(both).size === 1, 'a crossing where both edges opt in is not doubled');
}

console.log('P5 custom connection points follow rotation and persist');
{
	const node = {
		id: 'a', type: 'process', label: 'A', position: { x: 100, y: 50 }, width: 200, height: 100,
		data: { customHandles: [{ id: 'h1', label: 'Tengah kiri', x: 0.25, y: 0.5 }, { id: 'h2', x: 4, y: -3 }] }
	};
	const handles = getCustomHandles(node);
	assert(handles.length === 2, 'custom handles are read from node data');
	assert(handles[1].x === 1 && handles[1].y === 0, 'custom handle ratios are clamped to the shape');
	const point = getHandlePoint(node, 'custom:h1');
	assert(point.x === 150 && point.y === 100, 'custom handle resolves to its ratio on the shape');
	assert(JSON.stringify(getEdgeAnchor(node, 'custom:h1', { x: 999, y: 999 })) === JSON.stringify(point), 'edge anchors can use the custom handle');
	assert(getNearestHandle(node, { x: 151, y: 101 }) === 'custom:h1', 'reconnect hit-testing finds the custom handle');
	const rotated = { ...node, data: { ...node.data, visual: { rotation: 90 } } };
	assert(JSON.stringify(getHandlePoint(rotated, 'custom:h1')) !== JSON.stringify(point), 'custom handle follows visual rotation');
	const state = { nodes: [node], edges: [] };
	const restored = fromApiDocument(toDocumentContent(state), toDocumentView(state));
	assert(restored.nodes[0].data.customHandles.length === 2, 'custom handles survive save and reload');
	assert(getHandlePoint(restored.nodes[0], 'custom:h1').x === 150, 'restored handle keeps its position');
}

console.log('P5 renderer and inspector are wired to the new helpers');
{
	assert(source('components/edges/EdgeRenderer.js').includes('getEdgeLabelLayout(document)'), 'edge renderer consumes the shared layout pass');
	assert(source('lib/utils/edgeLabelLayout.js').includes('getEdgeJumpMarks(prepared)'), 'shared layout derives jump marks from route geometry');
	assert(source('components/edges/BaseEdge.js').includes('jumpMarks.map'), 'visible edge paints every bridge');
	assert(source('components/edges/BaseEdge.js').includes('data-gradiol-edge="true"'), 'bridges remain diagram content for export');
	assert(source('components/nodes/NodeItem.js').includes('getCustomHandles(node)'), 'node canvas renders the custom connector dots');
	assert(source('components/editor/inspector/NodeArrangeSection.js').includes('Tambah titik koneksi'), 'inspector can add, edit, and remove custom handles');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
