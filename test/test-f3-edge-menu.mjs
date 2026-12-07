import { COMMANDS, contextMenuIds, getCommand, runCommand } from '../lib/editor/commands.js';
import { buildEdgeDuplicates } from '../lib/editor/styleUpdates.js';
import {
	applyEdgeStyleClipboard,
	buildEdgeStyleClipboard,
	shiftFollowEndWaypoints
} from '../lib/utils/edgeVisuals.js';
import { stepNodeOrder } from '../lib/utils/nodeArrange.js';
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

const NEW_EDGE_IDS = [
	'edge.sketch',
	'edge.shadow',
	'edge.animated',
	'edge.followEnd',
	'edge.labelAuto',
	'edge.lock',
	'edge.unlock',
	'arrange.front',
	'arrange.back',
	'arrange.stepUp',
	'arrange.stepDown',
	'edit.duplicate',
	'edit.copyStyle',
	'edit.pasteStyle',
	'edit.editLink'
];

console.log('E2 edge context menu is complete and ordered');
{
	const ids = contextMenuIds('edge');
	for (const id of NEW_EDGE_IDS) assert(ids.includes(id), `${id} is reachable from the edge context menu`);
	assert(ids.indexOf('arrange.front') < ids.indexOf('arrange.stepUp'), 'front precedes step up');
	assert(ids.indexOf('arrange.stepUp') < ids.indexOf('arrange.stepDown'), 'step up precedes step down');
	assert(ids.indexOf('arrange.stepDown') < ids.indexOf('arrange.back'), 'step down precedes back');
	assert(ids.indexOf('edge.sketch') < ids.indexOf('edge.routeBezier'), 'effects precede routing');
	assert(!ids.includes('arrange.group'), 'node-only grouping stays out of the edge menu');
	assert(COMMANDS.every((command) => !command.id.startsWith('edge.') || command.menuHidden === true), 'edge commands stay out of the menu bar');
}

console.log('E2 commands enable and dispatch for edge selections');
{
	const edgeCtx = { state: { hasEdges: true, canArrangeEdges: true }, actions: {} };
	for (const id of ['arrange.front', 'arrange.back', 'arrange.stepUp', 'arrange.stepDown', 'edit.duplicate', 'edit.copyStyle', 'edit.editLink']) {
		assert(getCommand(id).enabled(edgeCtx) === true, `${id} enables for an edge-only selection`);
	}
	assert(getCommand('edit.duplicate').enabled({ state: { canStyleNodes: false } }) === false, 'node-only fallback still disables duplicate without an edge');
	assert(getCommand('edit.pasteStyle').keepWhenDisabled === true, 'empty style clipboard item stays visible');
	assert(getCommand('edit.pasteStyle').disabledReason.length > 0, 'disabled paste style explains why');
	assert(getCommand('edge.lock').enabled({ state: { hasEdges: true, hasUnlockedEdges: true } }) === true, 'lock enables for an unlocked edge');
	assert(getCommand('edge.unlock').enabled({ state: { hasEdges: true, hasLockedEdges: true } }) === true, 'unlock enables for a locked edge');

	const calls = [];
	const ctx = {
		state: { hasEdges: true, canArrangeEdges: true, hasLockedEdges: true, hasUnlockedEdges: true },
		actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return true; } })
	};
	for (const id of ['edge.sketch', 'edge.shadow', 'edge.animated', 'edge.followEnd', 'edge.labelAuto', 'edge.lock', 'edge.unlock', 'arrange.front', 'edit.duplicate']) {
		assert(runCommand(id, ctx) === true, `${id} dispatches through the shared registry`);
	}
	assert(calls.some(([name]) => name === 'toggleEdgeSketch'), 'sketch dispatches to the edge action');
	assert(calls.some(([name, value]) => name === 'lock' && value === true), 'lock passes the locked value');
	assert(calls.some(([name]) => name === 'toggleEdgeAnimation'), 'animation reuses the edge action');
}

console.log('E2 new edge fields round-trip through save and reload');
{
	const edge = {
		id: 'e9',
		source: 'a',
		target: 'b',
		type: 'step',
		label: 'ya',
		sketch: true,
		shadow: true,
		followEnd: true,
		labelAuto: false,
		link: 'https://example.com',
		locked: true,
		animated: true,
		waypoints: [{ x: 1, y: 2 }]
	};
	const state = { nodes: [{ id: 'a', position: { x: 0, y: 0 } }, { id: 'b', position: { x: 1, y: 1 } }], edges: [edge] };
	const view = toDocumentView(state);
	assert(view.routing.e9.sketch === true && view.routing.e9.shadow === true, 'sketch and shadow are persisted');
	assert(view.routing.e9.followEnd === true && view.routing.e9.labelAuto === false, 'follow-end and label-auto are persisted');
	assert(view.routing.e9.link === edge.link && view.routing.e9.locked === true, 'link and lock are persisted');
	const reloaded = fromApiDocument(toDocumentContent(state), view);
	const restored = reloaded.edges[0];
	assert(restored.sketch === true && restored.shadow === true, 'sketch and shadow survive reload');
	assert(restored.followEnd === true && restored.labelAuto === false, 'follow-end and label-auto survive reload');
	assert(restored.link === edge.link && restored.locked === true, 'link and lock survive reload');
	assert(restored.waypoints[0].x === 1, 'waypoints still survive reload');
}

console.log('E2 duplicate, style clipboard, follow-end and z-order helpers');
{
	const original = {
		id: 'e1',
		source: 'a',
		target: 'b',
		type: 'step',
		waypoints: [{ x: 10, y: 10 }, { x: 20, y: 20 }],
		style: { stroke: '#111', strokeWidth: 3 }
	};
	const [copy] = buildEdgeDuplicates([original], 5, () => 'e2');
	assert(copy.id === 'e2' && copy.source === 'a' && copy.target === 'b', 'duplicate keeps endpoints and gets a fresh id');
	assert(copy.waypoints[0].x === 15 && copy.waypoints[1].y === 25, 'duplicate shifts waypoints so it is visible');
	assert(original.waypoints[0].x === 10, 'duplicate does not mutate the original');

	const style = buildEdgeStyleClipboard({ ...original, animated: true, markerEnd: 'diamond', label: 'keep me', waypoints: original.waypoints });
	assert(style.kind === 'gradiol-edge-style' && style.style.stroke === '#111' && style.top.animated === true, 'style clipboard keeps visual fields');
	assert(style.style.label === undefined && style.top.label === undefined, 'style clipboard never copies identity or text');
	const applied = applyEdgeStyleClipboard(original, style);
	assert(applied.style.strokeWidth === 3 && applied.animated === true, 'paste merges the style');
	assert(applied.waypoints === original.waypoints, 'paste never replaces waypoints');
	assert(applyEdgeStyleClipboard(original, null) === null, 'invalid clipboard is rejected');

	const edges = [
		{ id: 'e1', source: 'a', target: 'b', followEnd: true, waypoints: [{ x: 10, y: 10 }] },
		{ id: 'e2', source: 'b', target: 'c', followEnd: false, waypoints: [{ x: 20, y: 20 }] },
		{ id: 'e3', source: 'a', target: 'b', followEnd: true }
	];
	const shifted = shiftFollowEndWaypoints(edges, new Map([['a', { dx: 5, dy: -3 }]]));
	assert(shifted.length === 1 && shifted[0].id === 'e1', 'only opted-in edges with waypoints shift');
	assert(shifted[0].waypoints[0].x === 15 && shifted[0].waypoints[0].y === 7, 'waypoint follows the moved endpoint');
	assert(edges[0].waypoints[0].x === 10, 'follow-end does not mutate the input');
	const both = shiftFollowEndWaypoints([edges[0]], new Map([
		['a', { dx: 10, dy: 0 }],
		['b', { dx: 0, dy: 10 }]
	]));
	assert(both[0].waypoints[0].x === 15 && both[0].waypoints[0].y === 15, 'both endpoints moved uses the average delta');

	const order = [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }];
	assert(stepNodeOrder(order, 'e1', 'up')[1].id === 'e1', 'existing one-step helper moves an edge forward');
	assert(stepNodeOrder(order, 'e3', 'down')[1].id === 'e3', 'existing one-step helper moves an edge backward');
}

if (failed > 0) {
	console.error(`\n${failed} test(s) failed, ${passed} passed`);
	process.exit(1);
}
console.log(`\nAll ${passed} edge menu tests passed`);
