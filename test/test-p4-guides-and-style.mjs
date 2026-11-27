import test from 'node:test';
import assert from 'node:assert/strict';
import { getCommand } from '../lib/editor/commands.js';
import { copyStyleSelection, nudgeSelection, pasteStyleSelection } from '../lib/editor/editorActions.js';
import { canvasStore, getLastPointer, setLastPointer } from '../lib/stores/canvas.js';
import { documentStore } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { preferencesStore } from '../lib/stores/preferences.js';
import { selectionStore } from '../lib/stores/selection.js';
import { computeSnapGuides } from '../lib/utils/bounds.js';

const memory = new Map();
globalThis.localStorage = {
	getItem: (key) => (memory.has(key) ? memory.get(key) : null),
	setItem: (key, value) => memory.set(key, String(value)),
	removeItem: (key) => memory.delete(key),
	clear: () => memory.clear()
};

const node = (id, x, y, extra = {}) => ({
	id,
	type: 'process',
	position: { x, y },
	width: 100,
	height: 60,
	label: id,
	...extra
});

const box = (x, y) => ({ x, y, right: x + 100, bottom: y + 60, cx: x + 50, cy: y + 30 });

test('smart guides include equal spacing between two neighbours', () => {
	const moving = box(146, 0);
	const others = [box(0, 0), box(300, 0)];
	const guide = computeSnapGuides(moving, others, 6);
	assert.equal(guide.dx, 4, 'moving box snaps halfway between the neighbours');
	assert.equal(guide.dy, 0, 'no vertical guide is invented');
	const xLines = guide.lines.filter((line) => line.axis === 'x').map((line) => line.at).sort((a, b) => a - b);
	assert.deepEqual(xLines, [100, 300], 'both gap boundaries are drawn');
});

test('arrow nudge stays effective when snap is on', () => {
	preferencesStore.save({ snapToGrid: true, gridSize: 20 });
	documentStore.set({ nodes: [node('a', 20, 20)], edges: [] });
	historyStore.clear();
	selectionStore.selectNodes(['a']);
	assert.equal(nudgeSelection(1, 0), true);
	assert.equal(documentStore.get().nodes[0].position.x, 40, 'a 1px nudge from an on-grid node advances one grid step');
	assert.equal(historyStore.get().canUndo, true, 'the nudge is still undoable');

	documentStore.set({ nodes: [node('b', 19, 19)], edges: [] });
	selectionStore.selectNodes(['b']);
	nudgeSelection(1, 1);
	assert.equal(documentStore.get().nodes[0].position.x, 20, 'the original snapped nudge stays pixel-identical');
	assert.equal(documentStore.get().nodes[0].position.y, 20);
	preferencesStore.save({ snapToGrid: false });
});

test('toolbar zoom presets keep the last canvas cursor point fixed', () => {
	canvasStore.set({ x: 40, y: -20, k: 1 });
	setLastPointer({ x: 100, y: 50 });
	assert.deepEqual(getLastPointer(), { x: 100, y: 50 }, 'pointer is tracked outside document state');
	const anchor = getLastPointer();
	const before = {
		x: (anchor.x - canvasStore.get().x) / canvasStore.get().k,
		y: (anchor.y - canvasStore.get().y) / canvasStore.get().k
	};
	canvasStore.zoomTo(2, getLastPointer());
	const after = {
		x: (anchor.x - canvasStore.get().x) / canvasStore.get().k,
		y: (anchor.y - canvasStore.get().y) / canvasStore.get().k
	};
	assert.equal(canvasStore.get().k, 2, 'preset reaches the requested scale');
	assert(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9, 'the cursor document point does not drift');
	setLastPointer(null);
	canvasStore.set({ x: 0, y: 0, k: 1 });
});

test('copy/paste style is reachable from the shared command registry', () => {
	let copyCalls = 0;
	let pasteCalls = 0;
	assert.equal(getCommand('edit.copyStyle')?.run({ actions: { copyStyle: () => { copyCalls += 1; return true; } } }), true);
	assert.equal(getCommand('edit.pasteStyle')?.run({ actions: { pasteStyle: () => { pasteCalls += 1; return true; } } }), true);
	assert.equal(copyCalls, 1, 'copy style command dispatches its action');
	assert.equal(pasteCalls, 1, 'paste style command dispatches its action');
	const source = node('a', 0, 0, { style: { fill: 'rgb(1, 2, 3)', stroke: '#123456' }, data: { visual: { rotation: 45 }, notes: 'keep' } });
	const target = node('b', 200, 0, { style: { fill: 'white' }, data: { notes: 'target' } });
	documentStore.set({ nodes: [source, target], edges: [] });
	historyStore.clear();

	selectionStore.selectNodes(['a']);
	assert.equal(copyStyleSelection(), true);
	selectionStore.selectNodes(['b']);
	assert.equal(pasteStyleSelection(), true);
	const pasted = documentStore.get().nodes[1];
	assert.deepEqual(pasted.style, source.style, 'style fields are copied');
	assert.equal(pasted.data.visual.rotation, 45, 'visual transform is copied');
	assert.equal(pasted.data.notes, 'target', 'unrelated data is preserved');
	assert.equal(historyStore.get().canUndo, true, 'style paste is one undoable change');
	documentStore.set(historyStore.undo(documentStore.get()));
	const restored = documentStore.get().nodes[1];
	assert.equal(restored.style.fill, 'white', 'one undo restores the target style');
	assert.equal(restored.data.visual, undefined, 'the copied visual bag is removed by that same undo');
});
