import { getCommand, runCommand } from '../lib/editor/commands.js';
import { buildVisualUpdates } from '../lib/editor/styleUpdates.js';
import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import {
	ARROW_DIRECTIONS,
	arrowHandle,
	buildAdjacentEdge,
	buildAdjacentNode,
	formatCursor,
	normalizeAngle,
	pointerAngle,
	rotationFromDrag,
	rotationHandlePoint
} from '../lib/utils/affordance.js';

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

const source = {
	id: 'n1',
	type: 'process',
	position: { x: 10, y: 20 },
	width: 100,
	height: 40,
	label: 'Source',
	style: { fill: 'red' },
	data: { notes: 'keep', visual: { rotation: 15 } }
};

console.log('U5 hover arrows build same-type neighbours through pure helpers');
{
	assert(ARROW_DIRECTIONS.join(',') === 'top,right,bottom,left', 'four cardinal hover arrows are exposed');
	const right = arrowHandle(source, 'right');
	assert(right.x === 114 && right.y === 20 && right.handle === 'right' && right.opposite === 'left', 'right arrow sits at the side midpoint with its opposite handle');
	const top = arrowHandle(source, 'top');
	assert(top.x === 50 && top.y === -14 && top.opposite === 'bottom', 'top arrow sits above the shape');
	assert(arrowHandle(source, 'unknown').handle === 'right', 'an unknown direction falls back to right');

	let serial = 1;
	const newNode = buildAdjacentNode(source, 'right', 50, () => `n${++serial}`);
	assert(newNode.id === 'n2' && newNode.type === source.type, 'new node gets a fresh id and the same type');
	assert(newNode.position.x === 160 && newNode.position.y === 20, 'new node is one gap away horizontally');
	assert(newNode.label === '', 'the new shape starts with an empty label');
	assert(newNode.style.fill === 'red' && newNode.data.notes === 'keep', 'style and unrelated data are carried over');
	assert(Object.keys(newNode).sort().join(',') === Object.keys(source).sort().join(','), 'no new top-level document field is introduced');
	const down = buildAdjacentNode(source, 'bottom', 50, () => `n${++serial}`);
	assert(down.position.x === 10 && down.position.y === 110, 'bottom arrow uses the height gap');

	const edge = buildAdjacentEdge(source, newNode, 'right', () => 'e1');
	assert(edge.source === 'n1' && edge.target === 'n2', 'edge builder wires source to the new node id');
	assert(edge.sourceHandle === 'right' && edge.targetHandle === 'left', 'edge uses matching opposite handles');
	assert(edge.type === 'default' && edge.markerEnd === 'arrow', 'edge follows the existing connection defaults');
}

console.log('U5 hover arrows add node + edge in one document history entry');
{
	historyStore.clear();
	documentStore.set({ nodes: [source], edges: [] });
	const before = historyStore.get().past.length;
	const newNode = buildAdjacentNode(source, 'right', 50, () => 'n2');
	const edge = buildAdjacentEdge(source, newNode, 'right', () => 'e1');
	documentStore.beginBatch();
	try {
		documentStore.addNode(newNode);
		documentStore.addEdge(edge);
	} finally {
		documentStore.endBatch();
	}
	assert(documentStore.get().nodes.length === 2 && documentStore.get().edges.length === 1, 'both objects land in the document');
	assert(historyStore.get().past.length === before + 1, 'one undo entry covers the whole arrow click');
	const content = toDocumentContent(documentStore.get());
	const roundTrip = fromApiDocument(content, {});
	assert(roundTrip.nodes.length === 2 && roundTrip.edges.length === 1, 'document survives DSL/save round-trip');
	assert(!('quickArrows' in content) && !('affordance' in content), 'affordance state never becomes a document field');
}

console.log('U5 rotation handle drives the existing visual rotation patch');
{
	assert(normalizeAngle(-15) === 345 && normalizeAngle(375) === 15, 'angles wrap into 0..359');
	assert(pointerAngle({ x: 0, y: 0 }, { x: 10, y: 0 }) === 0, 'pointer to the right is zero degrees');
	assert(pointerAngle({ x: 0, y: 0 }, { x: 0, y: 10 }) === 90, 'pointer downwards is ninety degrees');
	assert(rotationFromDrag({ x: 0, y: 0 }, { x: 0, y: 10 }, 90, 15) === 15, 'an unchanged drag direction keeps the starting rotation');
	assert(rotationHandlePoint(source).x === 60 && rotationHandlePoint(source).y === -8, 'rotation knob sits above the shape centre');
	assert(formatCursor({ x: 12.6, y: -3.2 }) === 'x: 13  y: -3', 'status bar formats rounded coordinates');

	const [patch] = buildVisualUpdates([source], { rotation: 45 });
	assert(patch.id === 'n1' && patch.data.data.visual.rotation === 45, 'rotation is written to node.data.visual');
	assert(patch.data.data.notes === 'keep' && patch.data.data.visual.rotation !== undefined, 'other data keys survive a rotation patch');
	assert(!('rotation' in patch.data) && !('visual' in patch.data), 'rotation is not written as a top-level field');
}

console.log('U5 Lihat → Grid remains a working local preference action');
{
	const calls = [];
	const ctx = { actions: { toggleGrid: () => { calls.push('grid'); return true; } }, state: {} };
	assert(getCommand('view.grid') !== null, 'grid toggle is registered in the menu registry');
	assert(runCommand('view.grid', ctx) === true && calls[0] === 'grid', 'grid menu item dispatches the preference action');
}

historyStore.clear();
documentStore.clear();

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
