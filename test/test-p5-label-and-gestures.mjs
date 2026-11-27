import { readFileSync } from 'node:fs';
import { getEdgeLabelLayout } from '../lib/utils/edgeLabelLayout.js';
import { documentStore } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { redo, undo } from '../lib/editor/editorActions.js';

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

const a = { id: 'a', type: 'process', label: 'A', position: { x: 0, y: 0 }, width: 120, height: 60 };
const b = { id: 'b', type: 'process', label: 'B', position: { x: 400, y: 0 }, width: 120, height: 60 };

console.log('P5 one label layout feeds renderer and handles');
{
	const doc = {
		nodes: [a, b],
		edges: [
			{ id: 'e1', source: 'a', target: 'b', label: 'Sama' },
			{ id: 'e2', source: 'a', target: 'b', label: 'Sama' }
		]
	};
	const layout = getEdgeLabelLayout(doc);
	assert(layout.prepared.length === 2, 'both edges are prepared once');
	assert(layout.labelPositions.e1 && layout.labelPositions.e2, 'every labelled edge gets a position');
	assert(layout.jumpMarks instanceof Map, 'jump marks come from the same layout pass');
	const raw = layout.prepared[0].geometry.labelPoint;
	assert(JSON.stringify(layout.labelPositions.e1) !== JSON.stringify(layout.labelPositions.e2), 'overlapping labels are separated by the collision pass');
	assert(!Number.isNaN(layout.labelPositions.e2.y) && !Number.isNaN(raw.y), 'shifted position stays finite');
	const renderer = source('components/edges/EdgeRenderer.js');
	const handles = source('components/edges/EdgeHandleRenderer.js');
	assert(renderer.includes('getEdgeLabelLayout(document)'), 'renderer consumes the shared layout');
	assert(handles.includes('getEdgeLabelLayout(document)'), 'handles consume the same shared layout');
	assert(handles.includes('layout.labelPositions[edgeId]'), 'the Geser/Reset handles use the collision-adjusted label point');
	assert(!/\bgetCachedEdgeLabelLayout\b/.test(renderer) && !/\bgetCachedEdgeLabelLayout\b/.test(handles), 'no component runs its own collision pass');
}

console.log('P5 one undo per text / colour / inline gesture');
{
	const doc = {
		nodes: [{ ...a }],
		edges: [{ id: 'e1', source: 'a', target: 'a', label: 'awal', type: 'default' }]
	};
	documentStore.syncDocument(doc);
	const pastBefore = historyStore.get().past.length;

	documentStore.beginBatch();
	documentStore.updateEdge('e1', { label: 'a' });
	documentStore.updateEdge('e1', { label: 'ab' });
	documentStore.updateEdge('e1', { label: 'abc' });
	documentStore.endBatch();
	assert(historyStore.get().past.length === pastBefore + 1, 'three keystrokes in a gesture make one history entry');
	undo();
	assert(documentStore.get().edges[0].label === 'awal', 'one undo restores the whole typing gesture');
	redo();

	const pastAfterGesture = historyStore.get().past.length;
	documentStore.updateEdge('e1', { label: 'x' });
	documentStore.updateEdge('e1', { label: 'xy' });
	assert(historyStore.get().past.length === pastAfterGesture + 2, 'without a batch each keystroke is its own step (proves batching matters)');
	undo();
	undo();
	assert(documentStore.get().edges[0].label === 'abc', 'unbatched edits undo one at a time');

	const shared = source('components/editor/inspector/sharedControls.js');
	assert(/\bSharedText\b/.test(shared) && /gesture\.start\(\); onChange/.test(shared), 'SharedText opens a batch on first change');
	assert(/onBlur: gesture\.end/.test(shared), 'SharedText closes the batch on blur');
	assert(/editor-color-swatch[\s\S]*gesture\.start\(\)/.test(shared), 'colour swatch drags are batched');
	assert(/editor-hex-input[\s\S]*gesture\.start\(\)/.test(shared) === false || /Hex \$\{label\}[\s\S]*gesture\.end/.test(shared), 'hex colour field closes its batch on blur');
	const base = source('components/edges/BaseEdge.js');
	assert(/labelGesture\.start\(\); documentStore\.updateEdge/.test(base), 'inline edge label opens a batch');
	assert(/labelGesture\.end\(\); setIsEditing\(false\)/.test(base), 'inline label closes the batch when editing ends');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
