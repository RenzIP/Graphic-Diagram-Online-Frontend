import {
	EDGE_MARKER_TYPES,
	EDGE_TYPES,
	MAX_ZOOM,
	isEdgeMarker,
	isEdgeType,
	normalizeEdgeMarker,
	normalizeEdgeType
} from '../lib/utils/constants.js';
import {
	getEdgeGeometry,
	getPointAtPolylineRatio,
	getPolylineRatioAtPoint,
	resetEdgeRoute
} from '../lib/utils/geometry.js';
import { getCachedEdgeLabelLayout, resolveEdgeLabelLayout } from '../lib/utils/labelLayout.js';
import { fromApiDocument, toDocumentContent, toDocumentView } from '../lib/stores/document.js';
import { mergeDSL } from '../lib/dsl/merger.js';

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

console.log('F3 registry and zoom');
{
	assert(isEdgeType('bezier'), 'bezier is a registered alias');
	assert(normalizeEdgeType('bezier') === 'default', 'bezier normalizes to default without data migration');
	assert(normalizeEdgeType('unknown') === 'default', 'unknown type falls back to default');
	assert(EDGE_TYPES.some((type) => type.id === 'entity-relation'), 'entity-relation routing is registered');
	assert(isEdgeMarker('crowfoot-many'), 'crow foot marker is registered');
	assert(normalizeEdgeMarker('arrow') === 'classic', 'legacy arrow keeps classic shape');
	assert(normalizeEdgeMarker('arrowclosed') === 'classic', 'legacy arrowclosed keeps classic shape');
	assert(normalizeEdgeMarker('circle') === 'oval', 'legacy circle keeps oval shape');
	assert(EDGE_MARKER_TYPES.some((marker) => marker.id === 'diamond-open'), 'empty diamond marker is registered');
	assert(MAX_ZOOM === 5, 'zoom limit is 5');
}

console.log('F3 routing by type and obstacle avoidance');
{
	const a = node('a', 0, 0);
	const b = node('b', 500, 0);
	const obstacle = node('o', 250, -100, 100, 200);
	const all = [a, b, obstacle];
	const straight = getEdgeGeometry(a, b, { type: 'straight' }, { index: 0, total: 1 }, all);
	for (const type of ['default', 'bezier', 'step', 'orthogonal', 'orthogonal-rounded', 'entity-relation']) {
		const geometry = getEdgeGeometry(a, b, { type }, { index: 0, total: 1 }, all);
		assert(typeof geometry.path === 'string' && !geometry.path.includes('NaN'), `${type} produces a valid path`);
		assert(geometry.path !== straight.path, `${type} detours around the obstacle`);
		assert(Array.isArray(geometry.points) && geometry.points.length >= 2, `${type} exposes pure route points`);
	}
	const plain = getEdgeGeometry(a, b, { type: 'default' });
	const alias = getEdgeGeometry(a, b, { type: 'bezier' });
	assert(plain.path === alias.path, 'bezier alias renders identically to default');
}

console.log('F3 waypoint precedence and reset');
{
	const a = node('a', 0, 0);
	const b = node('b', 500, 0);
	const obstacle = node('o', 250, -100, 100, 200);
	const edge = { type: 'step', waypoints: [{ x: 300, y: 180 }] };
	const geometry = getEdgeGeometry(a, b, edge, { index: 0, total: 1 }, [a, b, obstacle]);
	assert(geometry.points.some((point) => point.x === 300 && point.y === 180), 'user waypoint is used instead of A* result');
	const reset = resetEdgeRoute(edge);
	assert(!Object.prototype.hasOwnProperty.call(reset, 'waypoints'), 'reset removes the waypoints field');
	assert(reset.type === 'step', 'reset keeps unrelated edge properties');
	assert(Object.prototype.hasOwnProperty.call(edge, 'waypoints'), 'reset does not mutate stored edge');
}

console.log('F3 label offset and collision');
{
	const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
	const point = getPointAtPolylineRatio(points, 0.75);
	assert(point.x === 100 && point.y === 50, 'label offset is measured along the route');
	const ratio = getPolylineRatioAtPoint(points, { x: 100, y: 100 });
	assert(Math.abs(ratio - 1) < 0.001, 'label drag maps a pointer back to a route ratio');

	const entries = [
		{ id: 'e1', x: 100, y: 100, width: 120, height: 20 },
		{ id: 'e2', x: 108, y: 102, width: 150, height: 20 }
	];
	const layout = resolveEdgeLabelLayout(entries, []);
	assert(Math.abs(layout.e1.y - layout.e2.y) >= 20, 'overlapping labels are separated');
	assert(getCachedEdgeLabelLayout(entries, []) === getCachedEdgeLabelLayout([...entries], []), 'collision pass is memoized');
}

console.log('F3 self-loop follows handles');
{
	const a = node('a', 0, 0);
	const legacy = getEdgeGeometry(a, a, {});
	assert(legacy.source.x === 120 && legacy.source.y === 30, 'legacy self-loop still exits right');
	assert(legacy.target.x === 60 && legacy.target.y === 60, 'legacy self-loop still enters bottom');
	const custom = getEdgeGeometry(a, a, { sourceHandle: 'top', targetHandle: 'left' });
	assert(custom.source.x === 60 && custom.source.y === 0, 'self-loop source follows stored handle');
	assert(custom.target.x === 0 && custom.target.y === 30, 'self-loop target follows stored handle');
	assert(!custom.path.includes('NaN'), 'custom self-loop path is valid');
}

console.log('F3 persistence round-trip');
{
	const state = {
		nodes: [node('a'), node('b', 300, 0)],
		edges: [{
			id: 'e1',
			source: 'a',
			target: 'b',
			label: 'Email',
			type: 'orthogonal-rounded',
			cornerRadius: 24,
			curvature: 70,
			labelOffset: 0.32,
			markerStart: 'none',
			markerEnd: 'crowfoot-many',
			style: { stroke: '#123456', strokeWidth: 4, opacity: 0.6, strokeLinecap: 'square', strokeLinejoin: 'bevel' },
			sourceHandle: 'right',
			targetHandle: 'left',
			waypoints: [{ x: 200, y: 90 }],
			animated: false
		}]
	};
	const restored = fromApiDocument(toDocumentContent(state), toDocumentView(state));
	const edge = restored.edges[0];
	assert(edge.type === 'orthogonal-rounded', 'edge type survives save and reload');
	assert(edge.cornerRadius === 24 && edge.curvature === 70 && edge.labelOffset === 0.32, 'new edge fields survive save and reload');
	assert(edge.style.opacity === 0.6 && edge.markerEnd === 'crowfoot-many', 'style and marker survive save and reload');
	assert(edge.waypoints.length === 1, 'waypoints survive save and reload');
}

console.log('F3 legacy edges are not normalized');
{
	const a = node('a', 0, 0);
	const b = node('b', 300, 0);
	const legacy = { id: 'old', source: 'a', target: 'b', type: 'default', markerEnd: 'arrow' };
	const snapshot = JSON.stringify(legacy);
	getEdgeGeometry(a, b, legacy, { index: 0, total: 1 }, [a, b, node('o', 150, -80, 80, 160)]);
	assert(JSON.stringify(legacy) === snapshot, 'geometry never writes an automatic route into a legacy edge');
	const state = { nodes: [a, b], edges: [legacy] };
	const view = toDocumentView(state);
	assert(!('cornerRadius' in view.routing.old) && !('curvature' in view.routing.old) && !('labelOffset' in view.routing.old), 'legacy edge gains no new stored fields');
	const restored = fromApiDocument(toDocumentContent(state), view);
	assert(restored.edges[0].type === 'default' && restored.edges[0].markerEnd === 'arrow', 'legacy edge round-trips unchanged');
}

console.log('F3 DSL keeps existing visual properties');
{
	const current = {
		nodes: [node('a'), node('b', 300, 0)],
		edges: [{
			id: 'e1',
			source: 'a',
			target: 'b',
			label: 'Email',
			type: 'default',
			markerEnd: 'block',
			style: { stroke: '#123456', strokeDasharray: '5,5' },
			labelOffset: 0.3,
			waypoints: [{ x: 200, y: 80 }]
		}]
	};
	const merged = mergeDSL('process "a"\nprocess "b"\n"a" -> "b" : Google atau GitHub', current);
	const edge = merged.edges[0];
	assert(edge.id === 'e1' && edge.type === 'default', 'matched edge keeps id and type');
	assert(edge.style.strokeDasharray === '5,5', 'matched edge keeps visual dash pattern');
	assert(edge.markerEnd === 'block', 'matched edge keeps marker');
	assert(edge.labelOffset === 0.3 && edge.waypoints.length === 1, 'matched edge keeps visual-only fields');
	assert(edge.label === 'Google atau GitHub', 'matched edge label follows DSL text');

	const fresh = mergeDSL('process "x"\nprocess "y"\n"x" -> "y"', { nodes: [], edges: [] });
	assert(fresh.edges[0].type === 'step', 'new DSL edges still default to step');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
