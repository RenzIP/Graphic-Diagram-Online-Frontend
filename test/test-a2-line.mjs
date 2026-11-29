// A2 pure geometry and edge-validation contracts. No browser, no document
// mutation: the same helpers are used by the rendered affordance and renderer.
import assert from 'node:assert/strict';
import test from 'node:test';
import { rotationHandleGeometry, rotationHandlePoint } from '../lib/utils/affordance.js';
import { findInvalidEdges, isValidEdge } from '../lib/utils/edgeValidation.js';

const base = { id: 'n1', position: { x: 400, y: 50 }, width: 140, height: 60 };
const distance = (geometry) => Math.hypot(geometry.knob.x - geometry.stemStart.x, geometry.knob.y - geometry.stemStart.y);

test('a2. handle putar memakai koordinat lokal grup pada semua zoom', () => {
	for (const zoom of [0.1, 0.5, 0.66, 1, 1.5, 3]) {
		const geometry = rotationHandleGeometry(base, zoom);
		assert.ok(Math.abs(distance(geometry) * zoom - 24) < 1e-9, `tangkai layar ${zoom}`);
		assert.equal(geometry.stemStart.x, 70, 'pangkal tidak menambah posisi node');
		assert.equal(geometry.stemStart.y, 0, 'pangkal berada di tepi atas lokal');
		assert.equal(geometry.screenDistance, 24);
	}
	// Historical helper still returns document-space coordinates.
	assert.deepEqual(rotationHandlePoint(base), { x: 470, y: 22 });
});

test('a2. handle mengikuti rotasi dan flip visual tanpa mengubah jarak layar', () => {
	for (const rotation of [0, 90, 180, 270, 45, -30]) {
		const node = { ...base, data: { visual: { rotation } } };
		const geometry = rotationHandleGeometry(node, 0.66);
		assert.ok(Math.abs(distance(geometry) - 24 / 0.66) < 1e-9, `rotasi ${rotation}`);
		const centre = { x: base.width / 2, y: base.height / 2 };
		const radians = rotation * Math.PI / 180;
		const rotate = (point) => ({
			x: centre.x + (point.x - centre.x) * Math.cos(radians) - (point.y - centre.y) * Math.sin(radians),
			y: centre.y + (point.x - centre.x) * Math.sin(radians) + (point.y - centre.y) * Math.cos(radians)
		});
		const expected = rotate({ x: base.width / 2, y: -24 / 0.66 });
		assert.ok(Math.hypot(geometry.knob.x - expected.x, geometry.knob.y - expected.y) < 1e-9);
	}
	const flipped = { ...base, data: { visual: { flipV: true } } };
	const flippedGeometry = rotationHandleGeometry(flipped, 1);
	assert.equal(flippedGeometry.stemStart.y, base.height, 'flip vertikal memindahkan pangkal ke bawah');
	assert.ok(flippedGeometry.knob.y > base.height, 'knob tetap di luar tepi visual');
});

test('a2. input zoom cacat jatuh ke 1 tanpa menghasilkan NaN', () => {
	for (const zoom of [0, -1, Number.NaN, 'abc', null]) {
		const geometry = rotationHandleGeometry(base, zoom);
		assert.equal(geometry.zoom, 1);
		assert.equal(geometry.screenDistance, 24);
		assert.ok(Number.isFinite(geometry.knob.x) && Number.isFinite(geometry.knob.y));
	}
});

test('a2. validasi edge menolak endpoint hilang, kosong, dan tidak dikenal', () => {
	const nodes = [{ id: 'a' }, { id: 'b' }];
	assert.equal(isValidEdge({ source: 'a', target: 'b' }, nodes), true);
	assert.equal(isValidEdge({ source: 'a', target: '' }, nodes), false);
	assert.equal(isValidEdge({ source: '', target: 'b' }, nodes), false);
	assert.equal(isValidEdge({ source: 'a', target: 'b', id: undefined }, nodes), true);
	assert.equal(isValidEdge({ source: 1, target: 'b' }, nodes), false);
	assert.equal(isValidEdge({ source: 'a', target: 'missing' }, nodes), false);
	assert.equal(isValidEdge(null, nodes), false);
	// Without a node list, only endpoint shape is asserted.
	assert.equal(isValidEdge({ source: 'a', target: 'b' }), true);
});

test('a2. edge cacat dilaporkan tanpa mengubah objek asli', () => {
	const edges = [
		{ id: 'ok', source: 'a', target: 'b' },
		{ id: 'bad-target', source: 'a', target: 'z' },
		{ id: 'bad-source', source: null, target: 'b' }
	];
	const nodes = [{ id: 'a' }, { id: 'b' }];
	const snapshot = JSON.stringify(edges);
	assert.deepEqual(findInvalidEdges(edges, nodes).map((edge) => edge.id), ['bad-target', 'bad-source']);
	assert.equal(JSON.stringify(edges), snapshot, 'data tersimpan tidak dimutasi');
	assert.deepEqual(findInvalidEdges(null, nodes), []);
});
