// C0 audit proof: the existing editor can hold a real sequence message without
// inventing a shape, marker, edge type, or DSL field.
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDSL } from '../lib/dsl/parser.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { EDGE_TYPES, isEdgeMarker } from '../lib/utils/constants.js';
import { getEdgeGeometry } from '../lib/utils/geometry.js';
import { isRegisteredShapeType } from '../lib/utils/shapeCatalog.js';

test('c0. sequence messages use only registered shapes and edges', () => {
	for (const type of ['lifeline', 'process', 'start-end', 'decision', 'entity', 'org-manager-card', 'bpmn-xor', 'wireframe-browser', 'mindmap-root']) {
		assert.ok(isRegisteredShapeType(type), `${type} terdaftar`);
	}
	const ids = new Set(EDGE_TYPES.map((type) => type.id));
	for (const id of ['straight', 'default', 'step', 'bezier']) assert.ok(ids.has(id), `${id} ada di registry edge`);
	assert.ok(isEdgeMarker('arrow'), 'alias panah tersedia');
	assert.ok(isEdgeMarker('crowfoot-one'), 'crow foot satu tersedia');
	assert.ok(isEdgeMarker('crowfoot-many'), 'crow foot banyak tersedia');
});

test('c0. activation boxes produce a horizontal labelled message', () => {
	const source = { id: 'a1', type: 'process', label: '1', position: { x: 163, y: 156 }, width: 16, height: 28 };
	const target = { id: 'a2', type: 'process', label: '2', position: { x: 383, y: 156 }, width: 16, height: 28 };
	const geometry = getEdgeGeometry(source, target, {
		id: 'm1', source: 'a1', target: 'a2', type: 'straight',
		sourceHandle: 'right', targetHandle: 'left', label: 'Masukkan kredensial', markerEnd: 'arrow'
	});
	assert.equal(Math.round(geometry.source.y), Math.round(geometry.target.y), 'pesan sejajar secara horizontal');
	assert.ok(geometry.target.x > geometry.source.x, 'arah pesan ke kanan');
	assert.ok(geometry.midPoint.x > geometry.source.x && geometry.midPoint.x < geometry.target.x, 'label berada di tengah pesan');
});

test('c0. serialize then parse keeps sequence lifelines, activation boxes and messages', () => {
	const state = {
		nodes: [
			{ id: 'l1', type: 'lifeline', label: 'Pengguna', position: { x: 140, y: 50 }, width: 60, height: 680, style: { verticalAlign: 'top' } },
			{ id: 'l2', type: 'lifeline', label: 'Aplikasi web', position: { x: 360, y: 50 }, width: 60, height: 680, style: { verticalAlign: 'top' } },
			{ id: 'a1', type: 'process', label: '1', position: { x: 163, y: 156 }, width: 16, height: 28 },
			{ id: 'a2', type: 'process', label: '2', position: { x: 383, y: 156 }, width: 16, height: 28 }
		],
		edges: [
			{ id: 'm1', source: 'a1', target: 'a2', type: 'straight', label: 'Masukkan kredensial', sourceHandle: 'right', targetHandle: 'left', markerEnd: 'arrow' }
		]
	};
	const ast = parseDSL(serializeToText(state, 'sequence', 'Masuk ke aplikasi'));
	assert.equal(ast.nodes.length, state.nodes.length, 'empat node bertahan');
	assert.equal(ast.edges.length, state.edges.length, 'satu pesan bertahan');
	assert.deepEqual(ast.nodes.map((node) => node.label), ['Pengguna', 'Aplikasi web', '1', '2']);
	assert.equal(ast.edges[0].edgeLabel, 'Masukkan kredensial', 'label pesan bertahan');
});
