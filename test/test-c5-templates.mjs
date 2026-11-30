// C5: ringkasan terukur untuk kesembilan template pada dua palet. Mengulang
// aturan C2 dengan cakupan seluruh registry supaya bukti C5 berdiri sendiri,
// tanpa melemahkan atau menghapus test lama.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { getThumbnailLayout, renderDiagramThumbnail, THUMBNAIL_MIN_FONT_SIZE, THUMBNAIL_PALETTES } from '../lib/web/diagramThumbnail.js';
import { LANDING_TEMPLATES } from '../lib/web/landingData.js';

function channel(hex, index) {
	const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
	return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
	return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
}

function contrast(first, second) {
	const a = luminance(first);
	const b = luminance(second);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const ids = Object.keys(DIAGRAM_TEMPLATES);

test('c5.sembilan template mempertahankan ID dan meta yang sesuai isi', () => {
	assert.equal(ids.length, 9);
	assert.deepEqual(ids, ['flowchart', 'erd', 'usecase', 'sequence', 'mindmap', 'orgchart', 'network', 'bpmn', 'wireframe']);
	assert.equal(LANDING_TEMPLATES.length, 8, 'landing menampilkan delapan dari sembilan template');
	for (const item of LANDING_TEMPLATES) {
		const state = DIAGRAM_TEMPLATES[item.key];
		assert.equal(item.meta, `${state.nodes.length} node · ${state.edges.length} sambungan`, `${item.key}: meta jujur`);
	}
});

test('c5.kontras kedua palet memenuhi batas yang diukur', () => {
	const batas = [
		['node', 'canvas', 3],
		['accent', 'canvas', 3],
		['edge', 'canvas', 3],
		['stroke', 'node', 3],
		['label', 'node', 4.5],
		['accentInk', 'accent', 4.5]
	];
	for (const [name, palette] of Object.entries(THUMBNAIL_PALETTES)) {
		for (const [depan, belakang, minimum] of batas) {
			const rasio = contrast(palette[depan], palette[belakang]);
			assert.ok(rasio >= minimum, `${name} ${depan}/${belakang}: ${rasio.toFixed(2)} >= ${minimum}`);
		}
	}
	assert.deepEqual(Object.keys(THUMBNAIL_PALETTES), ['dark', 'light']);
});

test('c5.skala dan padding menahan seluruh konten pada sembilan template', () => {
	for (const id of ids) {
		const layout = getThumbnailLayout(DIAGRAM_TEMPLATES[id]);
		assert.ok(layout.scale > 0 && layout.scale <= 4, `${id}: skala ${layout.scale}`);
		assert.ok(Math.abs(layout.padX / layout.width - 0.12) < 1e-9, `${id}: padding x 12%`);
		assert.ok(Math.abs(layout.padY / layout.height - 0.12) < 1e-9, `${id}: padding y 12%`);
		assert.ok(layout.bounds.minX >= layout.padX - 0.01 && layout.bounds.maxX <= layout.width - layout.padX + 0.01, `${id}: batas x`);
		assert.ok(layout.bounds.minY >= layout.padY - 0.01 && layout.bounds.maxY <= layout.height - layout.padY + 0.01, `${id}: batas y`);
		for (const node of layout.nodes) {
			assert.ok(node.displayX >= layout.padX - 0.01 && node.displayY >= layout.padY - 0.01, `${id}/${node.id}: kiri atas`);
			assert.ok(node.displayX + node.displayW <= layout.width - layout.padX + 0.01, `${id}/${node.id}: kanan`);
			assert.ok(node.displayY + node.displayH <= layout.height - layout.padY + 0.01, `${id}/${node.id}: bawah`);
		}
	}
});

test('c5.label hanya tampil di atas batas 8px dan selalu punya knock-out', () => {
	assert.equal(THUMBNAIL_MIN_FONT_SIZE, 8, 'batas keterbacaan eksplisit');
	for (const id of ids) {
		const template = DIAGRAM_TEMPLATES[id];
		for (const theme of Object.keys(THUMBNAIL_PALETTES)) {
			const svg = renderDiagramThumbnail(template, { theme });
			assert.ok(svg.startsWith('<svg class="diagram-thumbnail"'), `${id}/${theme}: svg`);
			assert.ok(!/undefined|NaN|gradient|glow|filter=/.test(svg), `${id}/${theme}: svg aman`);
			assert.equal((svg.match(/class="dt-node"/g) ?? []).length, template.nodes.length, `${id}/${theme}: jumlah node`);
			assert.equal((svg.match(/class="dt-edge"/g) ?? []).length, template.edges.length, `${id}/${theme}: jumlah sambungan`);
			const labels = svg.match(/class="dt-(node|edge)-label"/g) ?? [];
			const knockouts = svg.match(/class="dt-(node|edge)-label-knockout"/g) ?? [];
			assert.equal(labels.length, knockouts.length, `${id}/${theme}: knock-out tiap label`);
			for (const match of svg.matchAll(/class="dt-(?:node|edge)-label"[^>]*font-size="([\d.]+)"/g)) {
				assert.ok(Number(match[1]) >= THUMBNAIL_MIN_FONT_SIZE, `${id}/${theme}: font ${match[1]} >= 8`);
			}
		}
	}
	const sequence = renderDiagramThumbnail(DIAGRAM_TEMPLATES.sequence);
	assert.equal((sequence.match(/class="dt-node-label"/g) ?? []).length, 0, 'label aktivasi padat disembunyikan');
	const flowchart = renderDiagramThumbnail(DIAGRAM_TEMPLATES.flowchart);
	assert.equal((flowchart.match(/class="dt-edge-label"/g) ?? []).length, 0, 'label sambungan kecil disembunyikan');
});
