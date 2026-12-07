import { readFileSync } from 'node:fs';
import { COMMANDS, KEYBOARD_SHORTCUTS, commandsForGroup, searchCommands } from '../lib/editor/commands.js';
import { createFrameScheduler } from '../lib/utils/raf.js';
import {
	getEdgeBundleIndex,
	getEdgeBundleIndexes,
	getEdgeGeometry,
	getRouteCacheStats
} from '../lib/utils/geometry.js';
import { getCachedEdgeLabelLayout, resolveEdgeLabelLayout, getLabelLayoutCacheStats } from '../lib/utils/labelLayout.js';
import { snapDrag, snapPoint, snapSize, snapValue } from '../lib/utils/snap.js';
import { computeSnapGuides, getNodeBounds } from '../lib/utils/bounds.js';
import { alignNodes, distributeNodes } from '../lib/utils/layout.js';
import { autoLayout, AUTO_LAYOUT_TYPES } from '../lib/utils/autoLayout.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { mergeDSL } from '../lib/dsl/merger.js';
import { documentStore } from '../lib/stores/document.js';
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

const root = new URL('../', import.meta.url);
const page = readFileSync(new URL('app/(app)/editor/[id]/page.js', root), 'utf8');
const canvas = readFileSync(new URL('components/canvas/Canvas.js', root), 'utf8');
const nodeItem = readFileSync(new URL('components/nodes/NodeItem.js', root), 'utf8');
const menu = readFileSync(new URL('components/editor/MenuBar.js', root), 'utf8');
const context = readFileSync(new URL('components/editor/ContextMenu.js', root), 'utf8');
const palette = readFileSync(new URL('components/editor/CommandPalette.js', root), 'utf8');
const css = readFileSync(new URL('app/globals.css', root), 'utf8');
const raf = readFileSync(new URL('lib/utils/raf.js', root), 'utf8');

console.log('F7 frame scheduler coalesces bursts and stays testable');
{
	const frames = [];
	let nextId = 1;
	const scheduler = createFrameScheduler({
		request: (task) => { const id = nextId; nextId += 1; frames.push({ id, task }); return id; },
		cancel: (id) => { const index = frames.findIndex((frame) => frame.id === id); if (index >= 0) frames.splice(index, 1); }
	});
	const calls = [];
	scheduler.schedule('a', () => calls.push('old'));
	scheduler.schedule('b', () => calls.push('b'));
	scheduler.schedule('a', () => calls.push('a'));
	assert(frames.length === 1, 'a pointer burst requests only one frame');
	assert(scheduler.pendingCount === 2, 'two distinct keys stay pending');
	frames.shift().task();
	assert(calls.join(',') === 'b,a', 'the newest task per key wins');
	assert(scheduler.pendingCount === 0, 'the frame drains all keys');

	scheduler.schedule('c', () => calls.push('c'));
	scheduler.flush();
	assert(calls.join(',') === 'b,a,c', 'flush applies pending work immediately');
	scheduler.schedule('d', () => calls.push('d'));
	scheduler.cancel();
	assert(frames.length === 0 && scheduler.pendingCount === 0, 'cancel drops work after unmount');
	assert(canvas.includes("scheduler.schedule('pointer'") && canvas.includes("scheduler.schedule('wheel'"), 'canvas pointer and wheel updates use the scheduler');
	assert(nodeItem.includes("scheduler.schedule('node-gesture'"), 'node gestures use the same scheduler');
	assert(canvas.includes('scheduler.cancel()') && nodeItem.includes('scheduler.cancel()'), 'listeners clean up pending frames');
	assert(raf.includes('requestAnimationFrame') && raf.includes('cancelAnimationFrame'), 'browser frames use requestAnimationFrame with a timer fallback');
}

console.log('F7 300-node benchmark uses one bundle pass and pure geometry');
{
	const nodes = [];
	for (let i = 0; i < 300; i += 1) {
		nodes.push({ id: `n${i}`, label: `Node ${i}`, position: { x: (i % 20) * 180, y: Math.floor(i / 20) * 100 }, width: 120, height: 60, type: 'process' });
	}
	const edges = nodes.slice(1).map((node, index) => ({ id: `e${index}`, source: `n${index}`, target: node.id, type: 'straight', label: index % 10 === 0 ? `label ${index}` : '' }));
	const snapshot = JSON.stringify({ nodes, edges });
	const bundles = getEdgeBundleIndexes(edges);
	let legacyMatches = true;
	for (const edge of edges) {
		const single = getEdgeBundleIndex(edges, edge);
		const batch = bundles.get(edge.id);
		if (single.index !== batch.index || single.total !== batch.total) legacyMatches = false;
	}
	assert(nodes.length === 300 && edges.length === 299, 'benchmark builds 300 nodes and 299 edges');
	assert(bundles.size === edges.length && legacyMatches, 'one bundle pass matches every legacy per-edge result');

	const started = Date.now();
	let paths = 0;
	for (const edge of edges) {
		const source = nodes.find((node) => node.id === edge.source);
		const target = nodes.find((node) => node.id === edge.target);
		const geometry = getEdgeGeometry(source, target, edge, bundles.get(edge.id), nodes);
		if (geometry.path.startsWith('M ')) paths += 1;
	}
	const entries = edges.filter((edge) => edge.label).map((edge, index) => ({ id: `x${index}`, x: index * 40, y: index * 20, width: 60, height: 20 }));
	const obstacles = nodes.map((node) => ({ left: node.position.x, top: node.position.y, right: node.position.x + 120, bottom: node.position.y + 60 }));
	const labelLayout = resolveEdgeLabelLayout(entries, obstacles);
	assert(paths === edges.length, 'all 299 geometries are produced');
	assert(Object.keys(labelLayout).length === entries.length, 'label collision pass places every label');
	assert(JSON.stringify({ nodes, edges }) === snapshot, 'benchmark never mutates the document');
	console.log(`  300-node geometry + label pass: ${Date.now() - started} ms (informational, not a threshold)`);
}

console.log('F7 routing and label caches hit on repeated geometry');
{
	const nodes = [
		{ id: 'a', label: 'A', position: { x: 0, y: 0 }, width: 100, height: 50, type: 'process' },
		{ id: 'block', label: 'Block', position: { x: 220, y: 0 }, width: 100, height: 180, type: 'process' },
		{ id: 'b', label: 'B', position: { x: 480, y: 0 }, width: 100, height: 50, type: 'process' }
	];
	const edge = { id: 'ab', source: 'a', target: 'b', type: 'step' };
	const before = getRouteCacheStats().hits;
	getEdgeGeometry(nodes[0], nodes[2], edge, { index: 0, total: 1 }, nodes);
	const middle = getRouteCacheStats().hits;
	getEdgeGeometry(nodes[0], nodes[2], edge, { index: 0, total: 1 }, nodes);
	const after = getRouteCacheStats().hits;
	console.log(`  route cache: before=${before} first=${middle} second=${after}`);
	assert(getRouteCacheStats().size > 0, 'the first routing pass populates the route cache');
	assert(middle >= before && after > middle, 'the second routing pass reads the route cache');

	const entry = [{ id: 'l1', x: 20, y: 20, width: 40, height: 20 }];
	const obstacle = [{ left: 10, top: 10, right: 30, bottom: 30 }];
	const first = getCachedEdgeLabelLayout(entry, obstacle);
	const hitsBefore = getLabelLayoutCacheStats().hits;
	const second = getCachedEdgeLabelLayout(entry, obstacle);
	assert(first === second, 'memoized label layout returns the same object');
	assert(getLabelLayoutCacheStats().hits === hitsBefore + 1, 'label cache records the hit');
}

console.log('F7 pure snapping, align/distribute, layout and DSL round-trip');
{
	assert(snapValue(23, 10, true) === 20 && snapValue(23, 10, false) === 23, 'snapValue respects the enabled flag');
	assert(JSON.stringify(snapPoint({ x: 26, y: 14 }, 10, true)) === JSON.stringify({ x: 30, y: 10 }), 'snapPoint snaps both axes');
	assert(JSON.stringify(snapDrag({ x: 13, y: 17 }, 7, 3, 10, true)) === JSON.stringify({ x: 20, y: 20, dx: 7, dy: 3 }), 'snapDrag keeps grid deltas');
	const sized = snapSize(53, 32, 10, true);
	assert(sized.width === 50 && sized.height === 30, 'snapSize keeps the legacy minimums');

	const moving = getNodeBounds({ position: { x: 101, y: 40 }, width: 100, height: 50 });
	const others = [getNodeBounds({ position: { x: 100, y: 100 }, width: 100, height: 50 })];
	const guide = computeSnapGuides(moving, others, 6);
	assert(guide.dx === -1 && guide.lines.length === 1, 'computeSnapGuides returns one pixel offset and one guide');

	const three = [
		{ id: 'a', position: { x: 0, y: 0 }, width: 100, height: 50 },
		{ id: 'b', position: { x: 200, y: 100 }, width: 100, height: 50 },
		{ id: 'c', position: { x: 500, y: 200 }, width: 100, height: 50 }
	];
	const aligned = alignNodes(three, 'left');
	assert(aligned.every((node) => node.position.x === 0), 'alignNodes left aligns every node');
	const distributed = distributeNodes(three, 'horizontal');
	assert(distributed.map((node) => node.position.x).join(',') === '0,250,500', 'distributeNodes spaces three nodes evenly');
	assert(three[1].position.x === 200, 'align/distribute never mutate their input');
	assert(AUTO_LAYOUT_TYPES.some((type) => type.value === 'tidy'), 'the F5 layout picker still exposes tidy');
	for (const type of AUTO_LAYOUT_TYPES) {
		const laidOut = autoLayout(three, [{ source: 'a', target: 'b' }], type.value);
		assert(laidOut.length === 3 && laidOut.some((node) => node.position.x !== 0 || node.position.y !== 0), `auto layout ${type.value} produces positions`);
	}

	const original = {
		nodes: [
			{ id: 'n1', label: 'Mulai', type: 'start-end', position: { x: 10, y: 20 }, width: 120, height: 60, data: { perimeter: 6, visual: { rotation: 15 } } },
			{ id: 'n2', label: 'Selesai', type: 'start-end', position: { x: 300, y: 20 }, width: 120, height: 60, data: {} }
		],
		edges: [{ id: 'e1', source: 'n1', target: 'n2', type: 'step', label: 'ya', waypoints: [{ x: 200, y: 90 }] }]
	};
	const originalSnapshot = JSON.stringify(original);
	const text = serializeToText(original, 'flowchart', 'Round Trip');
	assert(text.includes('@flowchart "Round Trip"') && text.includes('"Mulai" -> "Selesai" : ya'), 'serializer still emits canonical DSL');
	const merged = mergeDSL(text, original);
	assert(merged.nodes[0].data.perimeter === 6 && merged.nodes[0].data.visual.rotation === 15, 'merge keeps node visual properties');
	assert(JSON.stringify(merged.edges[0].waypoints) === JSON.stringify([{ x: 200, y: 90 }]), 'merge keeps user waypoints');
	assert(JSON.stringify(original) === originalSnapshot, 'round-trip never mutates the source document');
}

console.log('F7 registry accessibility and shortcut audit');
{
	const fullContext = { state: { hasObjects: true, hasSelection: true, hasEdges: true, hasUnlockedEdges: true, hasLockedEdges: true, canArrangeEdges: true, canPaste: true, canAlign: true, canDistribute: true, canStyleNodes: true, canUndo: true, canRedo: true, nodeCount: 300 } };
	assert(COMMANDS.length > 0 && COMMANDS.every((command) => typeof command.ariaLabel === 'string' && command.ariaLabel.trim().length > 0), 'every command has a non-empty accessible name');
	assert(COMMANDS.every((command) => searchCommands(command.label, fullContext).includes(command)), 'every action is reachable from the command palette');
	assert(COMMANDS.every((command) => !command.shortcut || command.ariaLabel.includes(command.shortcut)), 'declared shortcuts appear in accessible names');
	assert(commandsForGroup('bantuan', fullContext).some((command) => command.id === 'help.shortcuts'), 'help menu is still present');
	assert(COMMANDS.some((command) => command.id === 'view.fullscreen'), 'fullscreen action is still registered');

	const registryShortcuts = COMMANDS.map((command) => command.shortcut).filter(Boolean);
	assert(new Set(registryShortcuts).size === registryShortcuts.length, 'registry shortcuts stay unique');
	const sheetShortcuts = KEYBOARD_SHORTCUTS.map((item) => item.shortcut);
	assert(new Set(sheetShortcuts).size === sheetShortcuts.length, 'cheat-sheet shortcuts stay unique');
	for (const key of ['find', 'duplicate', 'dsl', 'nudge', 'cycle', 'cancel']) {
		assert(sheetShortcuts.includes(KEYBOARD_SHORTCUTS.find((item) => item.id === key)?.shortcut), `cheat sheet keeps ${key}`);
	}
	assert(menu.includes('aria-label={command.ariaLabel}') && context.includes('aria-label={command.ariaLabel}') && palette.includes('aria-label={command.ariaLabel}'), 'menu, context menu and palette expose registry accessible names');
	assert(page.includes("key === 'f'") && page.includes("new CustomEvent('gradiol:find')"), 'Ctrl+F remains wired in the editor page');
}

console.log('F7 empty/loading/error states and regression guards');
{
	assert(page.includes('<CanvasStatusOverlay') && page.includes('setLoading(false)') && page.includes('setLoadError('), 'page wires loading and error state');
	assert(page.includes('retryKey') && page.includes('loadRetryable'), 'retry is offered only for a retryable load failure');
	assert(css.includes('.editor-canvas-status') && css.includes('data-gradiol-ui'), 'status overlay is styled and marked UI-only');
	assert(css.includes("@media print"), 'print stylesheet still excludes editor chrome');
	assert(canvas.includes('role="application"') && canvas.includes('aria-label="Diagram Canvas"'), 'canvas keeps its accessible name');
}

console.log('F7 undo/redo and collaboration state boundaries survive');
{
	documentStore.clear();
	const base = { nodes: [{ id: 'n1', label: 'A', position: { x: 0, y: 0 }, width: 120, height: 60, type: 'process' }], edges: [] };
	documentStore.replaceDocument(base);
	documentStore.updateNode('n1', { label: 'B' });
	assert(historyStore.get().canUndo, 'a local edit pushes one history entry');
	const edited = documentStore.get();
	const previous = historyStore.undo(edited);
	documentStore.syncDocument(previous);
	assert(documentStore.get().nodes[0].label === 'A', 'undo restores the previous label');
	const redoState = historyStore.redo(documentStore.get());
	documentStore.syncDocument(redoState);
	assert(documentStore.get().nodes[0].label === 'B', 'redo restores the edited label');
	const historySize = historyStore.get().past.length;
	documentStore.replaceRemote(base);
	assert(historyStore.get().past.length === historySize, 'inbound remote replace never pushes history');
	assert(documentStore.get().nodes[0].label === 'A', 'remote replace converges to the shared document');
	documentStore.clear();
	historyStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
