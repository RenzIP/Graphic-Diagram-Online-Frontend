import { COMMANDS, contextMenuIds, getCommand, runCommand } from '../lib/editor/commands.js';
import {
	copySelection,
	cutSelection,
	cycleSelection,
	duplicateSelection,
	nudgeSelection,
	pasteClipboard,
	selectAllObjects,
	selectSameType
} from '../lib/editor/editorActions.js';
import { DEFAULT_UI_PREFERENCES } from '../lib/editor/uiPreferences.js';
import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { preferencesStore } from '../lib/stores/preferences.js';
import { selectionStore } from '../lib/stores/selection.js';
import { nodesInRectangle, edgesInRectangle, computeSnapGuides, cycleTarget } from '../lib/utils/bounds.js';
import { buildClipboard, buildPasteObjects, readClipboard, writeClipboard } from '../lib/utils/clipboard.js';
import { snapDrag, snapPoint, snapSize, snapValue } from '../lib/utils/snap.js';

const memory = new Map();
globalThis.localStorage = {
	getItem: (key) => (memory.has(key) ? memory.get(key) : null),
	setItem: (key, value) => memory.set(key, String(value)),
	removeItem: (key) => memory.delete(key),
	clear: () => memory.clear()
};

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

const node = (id, x = 0, y = 0, type = 'process') => ({
	id,
	type,
	position: { x, y },
	width: 120,
	height: 60,
	label: id,
	data: { link: `${id}-link` }
});
const edge = (id, source, target) => ({ id, source, target, type: 'default' });

function reset(nodes, edges = []) {
	memory.clear();
	historyStore.clear();
	documentStore.clear();
	documentStore.set({ nodes, edges });
	selectionStore.clear();
}

console.log('F1 grid snapping and visual guides');
{
	assert(snapValue(27, 20, true) === 20, 'snap rounds to the nearest grid line');
	assert(snapValue(27, 20, false) === 27, 'snap leaves raw values when disabled');
	assert(snapPoint({ x: 11, y: 29 }, 20, true).x === 20, 'snapPoint applies to both axes');
	const drag = snapDrag({ x: 10, y: 10 }, 7, 12, 20, true);
	assert(drag.x === 20 && drag.y === 20 && drag.dx === 10, 'snapDrag reports the applied delta');
	assert(snapSize(52, 34, 20, true).width === 60, 'snapSize respects the grid and minimum');
	assert(snapSize(10, 10, 20, true).height === 30, 'snapSize keeps the minimum height');
	const guide = computeSnapGuides(
		{ x: 98, cx: 158, right: 218, y: 0, cy: 30, bottom: 60 },
		[{ x: 100, cx: 160, right: 220, y: 5, cy: 65, bottom: 125 }],
		6
	);
	assert(guide.dx === 2 && guide.lines.some((line) => line.axis === 'x'), 'guides produce a small x correction only');
	assert(computeSnapGuides({ x: 0, cx: 60, right: 120, y: 0, cy: 30, bottom: 60 }, [], 6).lines.length === 0, 'no guides without neighbours');
}

console.log('F1 rectangle hit-testing and selection cycling');
{
	const nodes = [node('a', 0, 0), node('b', 200, 0), node('c', 0, 200)];
	const edges = [edge('e1', 'a', 'b'), edge('e2', 'b', 'c')];
	assert(nodesInRectangle(nodes, { x: 0, y: 0, right: 150, bottom: 100 }).join(',') === 'a', 'marquee hit-tests node boxes');
	assert(edgesInRectangle(edges, nodes, { x: 0, y: 0, right: 350, bottom: 100 }).join(',') === 'e1', 'marquee keeps edges fully inside');
	assert(cycleTarget(nodes, 'a', 1) === 'b' && cycleTarget(nodes, 'a', -1) === 'c', 'Tab cycling wraps both ways');
}

console.log('F1 object clipboard stays outside the document');
{
	reset([node('a', 40, 60), node('b', 200, 60)], [edge('e1', 'a', 'b')]);
	selectionStore.selectMany(['a', 'b'], ['e1']);
	assert(copySelection() === true, 'copy writes the selected objects');
	const payload = readClipboard();
	assert(payload?.nodes.length === 2 && payload.edges.length === 1, 'clipboard carries linked edges');
	const pasted = buildPasteObjects(payload, 20, (() => { let n = 0; return () => `copy-${++n}`; })());
	assert(pasted.nodes[0].id === 'copy-1' && pasted.nodes[0].position.x === 60, 'paste uses fresh ids and an offset');
	assert(pasted.edges[0].source === 'copy-1' && pasted.edges[0].target === 'copy-2', 'pasted edges point to copied nodes');
	assert(pasted.nodes[0].data.link === 'a-link', 'paste preserves unrelated data');
	assert(pasteClipboard() === true, 'paste applies through the shared action');
	assert(documentStore.get().nodes.length === 4 && documentStore.get().edges.length === 2, 'paste adds nodes and remapped edges');
	assert(selectionStore.get().edges.length === 1, 'paste selects the new edge too');
	const content = toDocumentContent(documentStore.get());
	assert(!('clipboard' in content) && !('selection' in content), 'clipboard never becomes a document field');
}

console.log('F1 selection actions use one document history entry');
{
	reset([node('a', 3, 7), node('b', 103, 7), node('c', 203, 7)], [edge('e1', 'a', 'b')]);
	selectionStore.selectNodes(['a', 'b']);
	assert(nudgeSelection(1, 0) === true, 'arrow nudge moves the node selection');
	assert(documentStore.get().nodes[0].position.x === 4, 'nudge applies one pixel by default');
	assert(historyStore.get().canUndo === true, 'nudge is undoable');

	preferencesStore.save({ snapToGrid: true, gridSize: 20 });
	reset([node('a', 19, 19), node('b', 103, 7)], [edge('e1', 'a', 'b')]);
	selectionStore.selectNodes(['a']);
	nudgeSelection(1, 1);
	assert(documentStore.get().nodes[0].position.x === 20, 'snapped nudge aligns to the grid');
	assert(documentStore.get().nodes[0].position.y === 20, 'snapped nudge applies to both axes');
	preferencesStore.save({ snapToGrid: false });

	reset([node('a'), node('b')], [edge('e1', 'a', 'b')]);
	selectionStore.selectMany(['a', 'b'], ['e1']);
	assert(duplicateSelection() === true, 'duplicate also copies edges between selected nodes');
	assert(documentStore.get().edges.length === 2, 'duplicate remaps the copied edge');
	const selection = selectionStore.get();
	assert(selection.nodes.length === 2 && selection.edges.length === 1, 'the copies become the new selection');

	reset([node('a'), node('b')], [edge('e1', 'a', 'b')]);
	assert(selectAllObjects() === true, 'select all covers nodes and edges');
	assert(selectionStore.get().nodes.length === 2 && selectionStore.get().edges.length === 1, 'select all fills both selection arrays');
	selectionStore.selectNodes(['a']);
	assert(selectSameType() === true, 'select same type works for nodes');
	assert(selectionStore.get().nodes.length === 2, 'all matching node types are selected');
	assert(cycleSelection(1) !== null, 'Tab cycling selects a real object id');

	reset([node('a')], []);
	selectionStore.selectNode('a');
	assert(cutSelection() === true, 'cut removes the selection after copying it');
	assert(documentStore.get().nodes.length === 0 && readClipboard()?.nodes.length === 1, 'cut leaves a reusable payload');
}

console.log('F1 menu and context registry');
{
	const ids = COMMANDS.map((command) => command.id);
	[
		'edit.cut', 'edit.copy', 'edit.paste', 'edit.selectAll', 'edit.selectSameType',
		'edit.editText', 'edit.editLink', 'view.snap', 'view.layers'
	].forEach((id) => assert(ids.includes(id), `${id} is registered`));
	assert(getCommand('edit.editText').shortcut === 'F2', 'edit text advertises F2');
	assert(contextMenuIds('node').includes('arrange.group'), 'node context menu includes grouping');
	assert(contextMenuIds('edge').includes('edit.editText') && !contextMenuIds('edge').includes('arrange.group'), 'edge context menu omits node-only arrange commands');
	assert(contextMenuIds('canvas').includes('edit.selectAll'), 'canvas context menu includes select all');
	assert(DEFAULT_UI_PREFERENCES.layersPanelOpen === false, 'layers panel starts closed as a local preference');
	const calls = [];
	const ctx = { state: { hasSelection: true, canPaste: true, hasObjects: true, canStyleNodes: true }, actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return true; } }) };
	assert(runCommand('edit.cut', ctx) === true && runCommand('edit.paste', ctx) === true, 'clipboard commands dispatch through the registry');
	assert(runCommand('view.layers', ctx) === true && runCommand('view.snap', ctx) === true, 'view commands dispatch through the registry');
	const roundTrip = fromApiDocument(toDocumentContent(documentStore.get()), {});
	assert(Array.isArray(roundTrip.nodes) && Array.isArray(roundTrip.edges), 'document still round-trips after F1 actions');
}

selectionStore.clear();
historyStore.clear();
documentStore.clear();
memory.clear();

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
