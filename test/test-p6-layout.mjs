// P6 real-unit proof for the pinned dagre auto-layout and selection scope.
// Existing F5 tests stay untouched; these assertions cover the new contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyAutoLayout } from '../lib/editor/editorActions.js';
import { documentStore, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { selectionStore } from '../lib/stores/selection.js';
import { autoLayout, AUTO_LAYOUT_TYPES } from '../lib/utils/autoLayout.js';

let passed = 0;
let failed = 0;
function check(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

const node = (id, x, y, width = 120, height = 60) => ({
	id,
	type: 'process',
	position: { x, y },
	label: id,
	width,
	height,
	data: { notes: `${id}-note`, visual: { rotation: 15 } }
});

const overlaps = (a, b) => (
	a.position.x < b.position.x + b.width
	&& b.position.x < a.position.x + a.width
	&& a.position.y < b.position.y + b.height
	&& b.position.y < a.position.y + a.height
);

console.log('P6 dependency is pinned and advertised');
{
	const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
	check(pkg.dependencies.dagre === '0.8.5', 'dagre is pinned to the exact approved version');
	check(AUTO_LAYOUT_TYPES.some((item) => item.value === 'hierarchical-tb'), 'top-to-bottom hierarchy is advertised');
	check(AUTO_LAYOUT_TYPES.some((item) => item.value === 'hierarchical-lr'), 'left-to-right hierarchy is advertised');
	check(AUTO_LAYOUT_TYPES.length >= 6, 'tree, radial, circular and tidy remain available');
}

console.log('P6 dagre layout is ordered, deterministic and collision-free');
{
	const nodes = [node('a', 500, 500), node('b', -300, 200), node('c', 100, 900)];
	const edges = [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }];
	const before = JSON.stringify(nodes);
	const tb = autoLayout(nodes, edges, 'hierarchical-tb');
	check(JSON.stringify(nodes) === before && JSON.stringify(edges) === JSON.stringify([{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }]), 'layout does not mutate inputs');
	check(tb[0].position.y < tb[1].position.y && tb[1].position.y < tb[2].position.y, 'TB ranks follow edge direction');
	check(!overlaps(tb[0], tb[1]) && !overlaps(tb[1], tb[2]), 'ranked nodes do not overlap');
	const lr = autoLayout(nodes, edges, 'hierarchical-lr');
	check(lr[0].position.x < lr[1].position.x && lr[1].position.x < lr[2].position.x, 'LR ranks follow edge direction');
	check(!overlaps(lr[0], lr[1]) && !overlaps(lr[1], lr[2]), 'LR nodes do not overlap');
	const tree = autoLayout(nodes, edges, 'tree');
	check(new Set(tree.map((item) => item.position.y)).size === 3, 'tree keeps one row per depth');
	const repeat = autoLayout(nodes, edges, 'hierarchical-tb');
	check(JSON.stringify(repeat) === JSON.stringify(tb), 'the pinned engine is deterministic across calls');
	check(tb.every((item) => item.data.notes === `${item.id}-note` && item.data.visual.rotation === 15), 'data survives the new engine');
	check(tb.every((item) => item.width === 120 && item.height === 60 && item.type === 'process'), 'geometry and type survive the new engine');
	const content = toDocumentContent({ nodes: tb, edges });
	check(content.nodes.every((item) => !('layoutType' in item) && !('dagre' in item)), 'no engine field leaks into saved content');
}

console.log('P6 selection scope and one undo step');
{
	const nodes = [node('a', 0, 0), node('b', 900, 900), node('c', -400, 300)];
	const edges = [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }];
	documentStore.clear();
	documentStore.set({
		nodes: nodes.map((item) => ({ ...item, data: { ...item.data, visual: { ...item.data.visual } } })),
		edges: edges.map((edge) => ({ ...edge }))
	});
	historyStore.clear();
	selectionStore.selectNodes(['a', 'b']);
	check(applyAutoLayout('hierarchical-lr') === true, 'the shared command runs on a scoped selection');
	const arranged = documentStore.get().nodes;
	check(arranged[0].position.x < arranged[1].position.x, 'selected nodes follow the requested direction');
	check(arranged[2].position.x === -400 && arranged[2].position.y === 300, 'unselected nodes stay untouched');
	check(arranged.every((item) => item.data.notes === `${item.id}-note`), 'all node data survives scoped layout');
	const historyDepth = historyStore.get().past.length;
	check(historyDepth === 1, 'scoped layout creates exactly one history entry');
	const restored = historyStore.undo(documentStore.get());
	check(restored.nodes[0].position.x === 0 && restored.nodes[1].position.x === 900, 'one undo restores both selected nodes');
	selectionStore.clear();
	documentStore.clear();
	historyStore.clear();
}

console.log('P6 scales to at least 300 nodes');
{
	const nodes = Array.from({ length: 300 }, (_, index) => node(`n${index}`, index * 40, index * 20, 32, 18));
	const edges = nodes.slice(1).map((item, index) => ({ id: `e${index}`, source: nodes[index].id, target: item.id }));
	const started = performance.now();
	const arranged = autoLayout(nodes, edges, 'hierarchical-tb');
	const elapsed = performance.now() - started;
	check(arranged.length === 300 && arranged.every((item) => Number.isFinite(item.position.x) && Number.isFinite(item.position.y)), 'all 300 nodes receive finite positions');
	check(elapsed < 4000, `layout finishes promptly (${Math.round(elapsed)}ms)`);
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
