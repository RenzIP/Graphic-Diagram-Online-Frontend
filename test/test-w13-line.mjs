// A0/A2 contract for the selection stroke bug. This file is deliberately red
// on the unfixed build: the helpers and cleanup listeners do not exist yet.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { rotationHandleGeometry, rotationHandlePoint } from '../lib/utils/affordance.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const canvasSource = read('components/canvas/Canvas.js');
const nodeSource = read('components/nodes/NodeItem.js');
const edgeSource = read('components/edges/BaseEdge.js');
const report = read('docs/LINE-REPORT.md');

const node = { id: 'n1', position: { x: 400, y: 50 }, width: 140, height: 60 };

test('w13. geometrici handle putar tetap 24px pada layar dan lokal terhadap grup node', () => {
	const at100 = rotationHandleGeometry(node, 1);
	const at66 = rotationHandleGeometry(node, 0.66);
	const at150 = rotationHandleGeometry(node, 1.5);
	for (const [geometry, zoom] of [[at100, 1], [at66, 0.66], [at150, 1.5]]) {
		assert.ok(geometry && geometry.stemStart && geometry.knob, 'geometri handle tersedia');
		const distance = Math.hypot(geometry.knob.x - geometry.stemStart.x, geometry.knob.y - geometry.stemStart.y) * zoom;
		assert.ok(Math.abs(distance - 24) < 0.01, `jarak layar ${distance}px pada zoom ${zoom}`);
		assert.ok(geometry.knob.x < node.width && geometry.knob.y < 0, 'knob berada di atas tengah node dalam koordinat lokal');
	}
	assert.equal(rotationHandlePoint(node).x, 470, 'helper lama tidak diubah');
});

test('w13. state sementara dibersihkan pada semua jalur pembatalan', () => {
	for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'visibilitychange', 'gradiol:cancel-interaction']) {
		assert.ok(canvasSource.includes(`'${event}'`) || canvasSource.includes(`"${event}"`), `event ${event} belum ditangani kanvas`);
	}
	assert.match(canvasSource, /endConnection\(\)/);
	assert.match(nodeSource, /rotationHandleGeometry\(node, canvas\.k\)/);
	assert.match(edgeSource, /data-gradiol-ui="true"[\s\S]{0,120}foreignObject|foreignObject[\s\S]{0,120}data-gradiol-ui="true"/);
});

test('w13. edge tanpa endpoint valid ditolak dan dilaporkan tanpa mengubah data', async () => {
	assert.ok(existsSync(new URL('../lib/utils/edgeValidation.js', import.meta.url)), 'modul validasi edge belum ada');
	const { isValidEdge, findInvalidEdges } = await import('../lib/utils/edgeValidation.js');
	assert.equal(isValidEdge({ id: 'e1', source: 'a', target: 'b' }, [{ id: 'a' }, { id: 'b' }]), true);
	assert.equal(isValidEdge({ id: 'e2', source: 'a', target: '' }, [{ id: 'a' }]), false);
	assert.equal(isValidEdge({ id: 'e3', source: 'a', target: 'missing' }, [{ id: 'a' }]), false);
	const edges = [{ id: 'ok', source: 'a', target: 'b' }, { id: 'bad', source: 'a', target: 'z' }];
	assert.deepEqual(findInvalidEdges(edges, [{ id: 'a' }, { id: 'b' }]).map((edge) => edge.id), ['bad']);
});

test('w13. laporan memuat bukti pengukuran dan akar masalah', () => {
	assert.match(report, /editor-rotate-stem/);
	assert.match(report, /data-gradiol-ui/);
	assert.match(report, /translate\(400 50\)/);
	assert.match(report, /## Uji manual/);
});
