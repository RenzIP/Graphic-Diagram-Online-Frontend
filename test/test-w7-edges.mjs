import {
  DEFAULT_EDGE_CORNER_RADIUS,
  DEFAULT_EDGE_TYPE,
  getNewEdgeFields,
  isEdgeType
} from '../lib/utils/constants.js';
import { getEdgeGeometry, getEffectiveEdgeCornerRadius } from '../lib/utils/geometry.js';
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

function node(id, x, y) {
  return { id, type: 'process', label: id, position: { x, y }, width: 120, height: 60 };
}

function firstCornerOffset(path) {
  const match = /L ([-\d.]+) ([-\d.]+) Q ([-\d.]+) ([-\d.]+)/.exec(path);
  if (!match) return null;
  return Math.abs(Number(match[3]) - Number(match[1])) || Math.abs(Number(match[4]) - Number(match[2]));
}

console.log('W7 default routing is a single shared contract');
{
  const fields = getNewEdgeFields();
  assert(fields.type === DEFAULT_EDGE_TYPE && isEdgeType(fields.type), 'the new default type is registered');
  assert(fields.cornerRadius === DEFAULT_EDGE_CORNER_RADIUS, 'the new default stores a real corner radius');
  assert(fields.markerEnd === 'arrow', 'new connections keep the arrow tip');
  assert(JSON.stringify(fields) === JSON.stringify(getNewEdgeFields()), 'the helper returns a fresh, stable value');
}

console.log('W7 radius only changes the new style');
{
  assert(getEffectiveEdgeCornerRadius({}, DEFAULT_EDGE_TYPE) === 12, 'orthogonal-rounded resolves 12px without stored data');
  assert(getEffectiveEdgeCornerRadius({ cornerRadius: 24 }, DEFAULT_EDGE_TYPE) === 24, 'a stored radius still wins');
  assert(getEffectiveEdgeCornerRadius({}, 'step') === 8, 'legacy step keeps its historical radius');
  assert(getEffectiveEdgeCornerRadius({}, 'orthogonal') === 0, 'sharp orthogonal stays sharp');
  assert(getEffectiveEdgeCornerRadius({}, 'default') === 8, 'bezier radius is untouched');
}

console.log('W7 path is orthogonal with genuinely rounded corners');
{
  const a = node('a', 0, 0);
  const b = node('b', 400, 220);
  const edge = { id: 'e', source: 'a', target: 'b', markerEnd: 'arrow', ...getNewEdgeFields() };
  const geometry = getEdgeGeometry(a, b, edge, { index: 0, total: 1 }, [a, b]);
  const step = getEdgeGeometry(a, b, { ...edge, type: 'step' }, { index: 0, total: 1 }, [a, b]);
  const sharpEdge = { ...edge, type: 'orthogonal' };
  delete sharpEdge.cornerRadius;
  const sharp = getEdgeGeometry(a, b, sharpEdge, { index: 0, total: 1 }, [a, b]);

  assert(!geometry.path.includes('NaN') && geometry.path.startsWith('M '), 'the new path is a valid SVG path');
  assert(!geometry.path.includes('C '), 'the new path has no bezier curve');
  assert((geometry.path.match(/ Q /g) || []).length === 2, 'both elbows are rounded');
  const offset = firstCornerOffset(geometry.path);
  assert(offset !== null && Math.abs(offset - DEFAULT_EDGE_CORNER_RADIUS) < 0.01, `the corner uses the full 12px radius (${offset})`);
  assert(firstCornerOffset(step.path) === 1, 'legacy step still renders its historical ~1px corner');
  assert(!sharp.path.includes(' Q '), 'sharp orthogonal has no rounded corners');

  const moved = node('b', 600, 420);
  const rerouted = getEdgeGeometry(a, moved, edge, { index: 0, total: 1 }, [a, moved]);
  assert(rerouted.path !== geometry.path && rerouted.path.includes(' Q '), 'moving a node recomputes the rounded route');

  const withWaypoint = { ...edge, waypoints: [{ x: 250, y: 180 }] };
  const waypointPath = getEdgeGeometry(a, b, withWaypoint, { index: 0, total: 1 }, [a, b]).path;
  assert(waypointPath.includes(' Q ') && Math.abs(firstCornerOffset(waypointPath) - 12) < 0.01, 'user waypoints keep the same rounded corners');
  assert(edge.waypoints === undefined, 'automatic geometry never mutates the stored edge');
}

console.log('W7 style survives the document round-trip');
{
  const original = {
    nodes: [node('a', 0, 0), node('b', 400, 220)],
    edges: [{ id: 'e', source: 'a', target: 'b', label: '', ...getNewEdgeFields() }]
  };
  const restored = fromApiDocument(toDocumentContent(original), toDocumentView(original));
  assert(restored.edges[0].type === DEFAULT_EDGE_TYPE, 'routing type survives save and reload');
  assert(restored.edges[0].cornerRadius === DEFAULT_EDGE_CORNER_RADIUS, 'corner radius survives save and reload');
}

console.log(`\nW7 edges unit test: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
