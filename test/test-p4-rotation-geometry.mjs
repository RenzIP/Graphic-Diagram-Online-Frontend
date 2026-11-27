import test from 'node:test';
import assert from 'node:assert/strict';
import {
	getBorderPoint,
	getEdgeGeometry,
	getHandlePoint,
	getNearestHandle,
	getShapeConnectionPoint,
	getShapePerimeterPoint
} from '../lib/utils/geometry.js';
import { getNodeBounds as boundsFromBounds } from '../lib/utils/bounds.js';
import {
	arrowHandle,
	rotationHandlePoint,
	visualArrowHandle,
	visualBuildAdjacentEdge,
	visualBuildAdjacentNode,
	visualRotationHandlePoint
} from '../lib/utils/affordance.js';

const box = (id, overrides = {}) => ({
	id,
	type: 'process',
	position: { x: 0, y: 0 },
	width: 100,
	height: 60,
	...overrides
});

const close = (actual, expected) => Math.abs(actual - expected) < 1e-9;

test('zero-transform nodes keep the exact historical geometry', () => {
	const node = box('n1');
	assert.deepEqual(getHandlePoint(node, 'right'), { x: 100, y: 30 });
	assert.deepEqual(getBorderPoint(node, { x: 200, y: 30 }), { x: 100, y: 30 });
	assert.equal(getNearestHandle(node, { x: 100, y: 30 }), 'right');
	assert.deepEqual(boundsFromBounds(node), { x: 0, y: 0, width: 100, height: 60, right: 100, bottom: 60, cx: 50, cy: 30 });
	// U5's original helper contract is deliberately unchanged.
	assert.deepEqual(arrowHandle({ ...node, data: { visual: { rotation: 15 } } }, 'right'), { x: 114, y: 30, handle: 'right', opposite: 'left' });
});

test('rotation moves anchors, borders, handles and hit-testing together', () => {
	const node = box('n1', { data: { visual: { rotation: 90 } } });
	// centre (50,30); a 90° turn maps the right edge to the bottom edge.
	const right = getHandlePoint(node, 'right');
	assert(close(right.x, 50) && close(right.y, 80), 'right handle follows the rotated silhouette');
	const toward = getBorderPoint(node, { x: 50, y: 200 });
	assert(close(toward.x, 50) && close(toward.y, 80), 'border point follows the rotated silhouette');
	const connection = getShapeConnectionPoint(node, { x: 50, y: 200 });
	assert(close(connection.x, 50) && close(connection.y, 80), 'shape connection follows the rotated silhouette');
	assert.equal(getNearestHandle(node, { x: 50, y: 80 }), 'right', 'hit-test finds the rotated handle');
	const rotatedBounds = boundsFromBounds(node);
	assert(close(rotatedBounds.x, 20) && close(rotatedBounds.y, -20), 'marquee bounds use the rotated bounding box');
	assert(close(rotatedBounds.width, 60) && close(rotatedBounds.height, 100), 'marquee extents swap at 90°');
});

test('flipped anchors keep stored handle ids while moving to the mirrored side', () => {
	const node = box('n1', { data: { visual: { flipH: true } } });
	const right = getHandlePoint(node, 'right');
	assert(close(right.x, 0) && close(right.y, 30), 'right handle moves to the visual left side');
	assert.equal(getNearestHandle(node, { x: 0, y: 30 }), 'right', 'the mirrored point still resolves to the stored handle');
	const perimeter = getShapePerimeterPoint({ ...node, type: 'ellipse' }, { x: 200, y: 30 });
	assert(close(perimeter.x, 100) && close(perimeter.y, 30), 'perimeter point is mirrored too');
});

test('edge geometry uses the same rotated endpoints as the handles', () => {
	const source = box('a', { data: { visual: { rotation: 90 } } });
	const target = box('b', { position: { x: 300, y: 0 }, data: { visual: { rotation: 0 } } });
	const geometry = getEdgeGeometry(source, target, { id: 'e1', sourceHandle: 'right', targetHandle: 'left', type: 'straight', markerEnd: 'none' }, { index: 0, total: 1 }, [source, target]);
	assert(close(geometry.source.x, 50) && close(geometry.source.y, 80), 'edge starts at the rotated source handle');
	assert(close(geometry.target.x, 300) && close(geometry.target.y, 30), 'edge ends at the target handle');
});

test('visual affordances and adjacent builders follow rotation and flip', () => {
	const rotated = box('n1', { data: { visual: { rotation: 90 } } });
	const arrow = visualArrowHandle(rotated, 'right');
	assert(close(arrow.x, 50) && close(arrow.y, 94), 'right arrow sits on the visually rotated edge');
	assert.equal(arrow.handle, 'right', 'the stored handle remains stable');
	const knob = visualRotationHandlePoint(rotated);
	assert(close(knob.x, 108) && close(knob.y, 30), 'rotation knob follows the shape');
	assert(close(rotationHandlePoint(rotated).x, 50), 'legacy rotation helper is untouched');

	const flipped = box('n1', { data: { visual: { rotation: 90, flipH: true } } });
	const flippedArrow = visualArrowHandle(flipped, 'right');
	assert(close(flippedArrow.x, 50) && close(flippedArrow.y, -34), 'visual right maps through flip and rotation');
	assert.equal(flippedArrow.handle, 'left', 'the flipped visual side uses the mirrored stored handle');

	const adjacent = visualBuildAdjacentNode(rotated, 'right', 50, () => 'n2');
	assert(close(adjacent.position.x, 0) && close(adjacent.position.y, 150), 'adjacent node is placed along the rotated direction');
	const edge = visualBuildAdjacentEdge(flipped, adjacent, 'right', () => 'e2');
	assert.equal(edge.sourceHandle, 'left', 'adjacent edge uses the flipped source handle');
	assert.equal(edge.targetHandle, 'right', 'adjacent edge uses the mirrored target handle');
});
