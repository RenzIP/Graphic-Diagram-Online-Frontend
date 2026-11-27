import { EDGE_TYPES, isEdgeType, normalizeEdgeType } from '../lib/utils/constants.js';
import { COMMANDS, contextMenuIds, getCommand, runCommand } from '../lib/editor/commands.js';
import { getEffectiveEdgeCornerRadius, getEdgeGeometry } from '../lib/utils/geometry.js';
import { ANIMATED_DASH, getAnimatedEdgePatch, getEffectiveStrokeDasharray, hasJumpLine } from '../lib/utils/edgeVisuals.js';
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

function node(id, x = 0, y = 0, width = 120, height = 60) {
	return { id, type: 'process', label: id, position: { x, y }, width, height };
}

console.log('P5 routing styles and node avoidance');
{
	const a = node('a', 0, 0);
	const b = node('b', 500, 0);
	const obstacle = node('o', 250, -100, 100, 200);
	const all = [a, b, obstacle];
	const legacy = getEdgeGeometry(a, b, { type: 'straight' }, { index: 0, total: 1 }, all);
	const avoiding = getEdgeGeometry(a, b, { type: 'straight-avoid' }, { index: 0, total: 1 }, all);
	assert(isEdgeType('straight-avoid'), 'straight-avoid is a registered routing type');
	assert(normalizeEdgeType('straight-avoid') === 'straight-avoid', 'new routing type does not normalize into a legacy type');
	assert(EDGE_TYPES.filter((type) => !type.aliasOf).length >= 7, 'inspector exposes every canonical routing style');
	assert((legacy.path.match(/ L /g) || []).length <= 1, 'legacy straight remains a direct line');
	assert(avoiding.path !== legacy.path, 'straight-avoid detours around a blocking node');
	assert(!avoiding.path.includes('NaN'), 'straight-avoid path is valid');
	const clear = getEdgeGeometry(a, node('c', 500, 0), { type: 'straight-avoid' }, { index: 0, total: 1 }, [a, node('c', 500, 0)]);
	assert((clear.path.match(/ L /g) || []).length <= 1, 'straight-avoid stays direct when no node blocks it');
}

console.log('P5 effective radius and animated dash');
{
	assert(getEffectiveEdgeCornerRadius({ type: 'orthogonal' }, 'orthogonal') === 0, 'orthogonal shows the radius the renderer uses');
	assert(getEffectiveEdgeCornerRadius({ type: 'default' }, 'default') === 8, 'bezier keeps its historical radius');
	assert(getEffectiveEdgeCornerRadius({ cornerRadius: 24 }, 'orthogonal') === 24, 'stored radius wins over the type default');
	assert(getEffectiveStrokeDasharray({ style: { strokeDasharray: 'none' }, animated: true }) === ANIMATED_DASH, 'a stored solid pattern cannot cancel the animation');
	const patch = getAnimatedEdgePatch(true);
	assert(patch.top.animated === true && patch.style.strokeDasharray === ANIMATED_DASH, 'enabling animation writes a real dash pattern');
	assert(getEffectiveStrokeDasharray({ ...patch.top, style: patch.style }) === ANIMATED_DASH, 'animated edge paints a moving dash');
	assert(getAnimatedEdgePatch(false).style === undefined, 'disabling animation keeps the user dash pattern');
}

console.log('P5 routing commands use the shared registry');
{
	const ids = contextMenuIds('edge');
	for (const id of ['edge.routeBezier', 'edge.routeStraight', 'edge.routeStraightAvoid', 'edge.routeStep', 'edge.routeOrthogonal', 'edge.routeRounded', 'edge.routeEntityRelation']) {
		assert(ids.includes(id), `${id} is reachable from the edge context menu`);
	}
	assert(COMMANDS.every((command) => !command.id.startsWith('edge.') || command.menuHidden === true), 'routing commands do not clutter the menu bar');
	assert(getCommand('edge.routeStraightAvoid').enabled({ state: { hasEdges: true } }) === true, 'routing needs a selected edge');
	assert(getCommand('edge.routeStraightAvoid').enabled({ state: { hasEdges: false } }) === false, 'routing is disabled without an edge');
	const calls = [];
	const ctx = {
		state: { hasEdges: true },
		actions: {
			setEdgeType: (type) => { calls.push(['setEdgeType', type]); return true; },
			resetRoute: () => { calls.push(['resetRoute']); return true; }
		}
	};
	runCommand('edge.routeOrthogonal', ctx);
	runCommand('edge.resetRoute', ctx);
	assert(JSON.stringify(calls) === JSON.stringify([['setEdgeType', 'orthogonal'], ['resetRoute']]), 'context commands call existing editor actions');
}

console.log('P5 visual-only edge fields survive save and reload');
{
	const state = {
		nodes: [node('a'), node('b', 300, 0)],
		edges: [{
			id: 'e1', source: 'a', target: 'b', type: 'straight-avoid',
			style: { strokeDasharray: ANIMATED_DASH, jumpLine: true },
			animated: true
		}]
	};
	const restored = fromApiDocument(toDocumentContent(state), toDocumentView(state));
	const edge = restored.edges[0];
	assert(edge.type === 'straight-avoid', 'straight-avoid survives save and reload');
	assert(hasJumpLine(edge) && edge.animated === true, 'jump-line toggle and animation survive save and reload');
	assert(getEffectiveStrokeDasharray(edge) === ANIMATED_DASH, 'restored animation paints a dash');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
