import assert from 'node:assert/strict';
import test from 'node:test';
import { WEB_COPY } from '../lib/web/copy.js';
import { typeLabel } from '../lib/web/dashboard.js';
import {
	filterTemplateGallery,
	projectsForWorkspace,
	templateDiagramType,
	templateTypeOptions
} from '../lib/web/dashboardTemplates.js';
import { LANDING_TEMPLATES } from '../lib/web/landingData.js';

const gallery = LANDING_TEMPLATES;

test('C4: galeri memakai delapan ID template yang sama dengan landing', () => {
	assert.equal(gallery.length, 8, 'delapan kartu, bukan daftar baru');
	assert.deepEqual(gallery.map((item) => item.key), [
		'flowchart', 'orgchart', 'erd', 'network',
		'sequence', 'bpmn', 'wireframe', 'mindmap'
	]);
	assert.ok(gallery.every((item) => item.href === `/dashboard?template=${encodeURIComponent(item.key)}`), 'tautan lama tidak berubah');
	assert.ok(gallery.every((item) => item.deskripsi && item.icon && item.meta), 'tiap kartu punya deskripsi, ikon, dan meta');
});

test('C4: pencarian dan filter tipe galeri bekerja tanpa mengubah data', () => {
	assert.equal(filterTemplateGallery(gallery).length, 8);
	assert.deepEqual(filterTemplateGallery(gallery, { query: 'ERD' }).map((item) => item.key), ['erd']);
	assert.deepEqual(filterTemplateGallery(gallery, { query: 'jaringan' }).map((item) => item.key), ['network']);
	assert.deepEqual(filterTemplateGallery(gallery, { type: 'sequence' }).map((item) => item.key), ['sequence']);
	assert.equal(filterTemplateGallery(gallery, { type: 'erd', query: 'jaringan' }).length, 0);
	assert.equal(filterTemplateGallery(gallery, { query: 'tidak ada' }).length, 0);
	assert.equal(gallery.length, 8, 'filter tidak memutasikan sumber');
});

test('C4: label tipe dan opsi filter seluruhnya bahasa Indonesia', () => {
	assert.equal(typeLabel('flowchart'), 'Diagram alur');
	assert.equal(typeLabel('erd'), 'Diagram entitas');
	assert.equal(typeLabel('sequence'), 'Diagram urutan');
	assert.equal(typeLabel('mindmap'), 'Peta pikiran');
	assert.equal(typeLabel('blank'), 'Kosong');
	const options = templateTypeOptions(gallery);
	assert.deepEqual(options.map((option) => option.value), ['flowchart', 'erd', 'sequence', 'mindmap']);
	assert.ok(options.every((option) => !/^(Flowchart|ER Diagram|Sequence|Mind Map)$/.test(option.label)), 'tanpa label Inggris lama');
	assert.equal(templateDiagramType(gallery.find((item) => item.key === 'sequence')), 'sequence');
});

test('C4: proyek difilter berdasarkan ruang kerja yang dipilih', () => {
	const projects = [
		{ id: 'p1', name: 'Satu', workspace_id: 'w1' },
		{ id: 'p2', name: 'Dua', workspace_id: 'w2' },
		{ id: 'p3', name: 'Tiga', workspace: { id: 'w1' } }
	];
	assert.deepEqual(projectsForWorkspace(projects, 'w1').map((item) => item.id), ['p1', 'p3']);
	assert.equal(projectsForWorkspace(projects, '').length, 3);
	assert.equal(projectsForWorkspace(null, 'w1').length, 0, 'input rusak aman');
});

test('C4: salinan dashboard menjelaskan tiga jalan masuk dan pilihan tersimpan', () => {
	const copy = WEB_COPY.dashboard;
	assert.equal(copy.templat.judulRingkas, 'Mulai dari template');
	assert.ok(copy.kosong.deskripsi.includes('template'));
	assert.equal(copy.kosong.kanvasKosong, 'Mulai dari kanvas kosong');
	assert.equal(copy.kosong.imporBerkas, 'Impor berkas');
	assert.equal(copy.templat.tersimpan, 'Pilihan tersimpan di browser ini');
	assert.equal(copy.templat.tanpaProyek, 'Tanpa proyek');
});
