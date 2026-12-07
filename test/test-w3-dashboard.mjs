import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
	SORT_OPTIONS,
	deriveMetrics,
	filterDocuments,
	onboardingSteps,
	partitionFavorites,
	sortDocuments,
	typeLabel
} from '../lib/web/dashboard.js';
import { MAX_PARALLEL, cachedThumbnail, clearThumbnailCache, requestThumbnail, thumbnailQueueState } from '../lib/web/thumbnailQueue.js';

const dashboardNow = Date.now();
const dashboardDay = 24 * 60 * 60 * 1000;
const daysAgo = (days) => new Date(dashboardNow - days * dashboardDay).toISOString();
const docs = [
	{ id: 'a', title: 'Alpha', diagram_type: 'flowchart', workspace_id: 'w1', workspace_name: 'Satu', updated_at: daysAgo(2), created_at: daysAgo(9) },
	{ id: 'b', title: 'Beta', diagram_type: 'erd', workspace_id: 'w2', workspace_name: 'Dua', updated_at: daysAgo(30), created_at: daysAgo(30) },
	{ id: 'c', title: 'Gamma', diagram_type: 'flowchart', workspace_id: 'w1', workspace_name: 'Satu', updated_at: daysAgo(1), created_at: daysAgo(1) }
];

test('w3.filter and sort are derived from real fields', () => {
	assert.deepEqual(filterDocuments(docs, { query: 'ALP' }).map((doc) => doc.id), ['a']);
	assert.deepEqual(filterDocuments(docs, { type: 'flowchart' }).map((doc) => doc.id), ['a', 'c']);
	assert.deepEqual(filterDocuments(docs, { workspace: 'w1' }).map((doc) => doc.id), ['a', 'c']);
	assert.deepEqual(sortDocuments(docs, 'name', 'asc').map((doc) => doc.id), ['a', 'b', 'c']);
	assert.deepEqual(sortDocuments(docs, 'updated', 'desc').map((doc) => doc.id), ['c', 'a', 'b']);
	assert.deepEqual(sortDocuments(docs, 'updated', 'asc').map((doc) => doc.id), ['b', 'a', 'c']);
	assert.equal(SORT_OPTIONS.length, 4);
	assert.equal(typeLabel('flowchart'), 'Diagram alur');
});

test('w3.metrics and onboarding never invent data', () => {
	const metrics = deriveMetrics(docs, [{ id: 'w1' }, { id: 'w2' }]);
	assert.deepEqual(metrics.map((item) => item.value), [3, 2, 2, 'Diagram alur']);
	const empty = deriveMetrics([], []);
	assert.deepEqual(empty.map((item) => item.value), [0, 0, 0, '—']);
	const steps = onboardingSteps([]);
	assert.deepEqual(steps.map((item) => item.selesai), [false, false, false]);
	assert.deepEqual(onboardingSteps(docs).map((item) => item.selesai), [true, true, false]);
	assert.deepEqual(partitionFavorites(docs, ['c']).pinned.map((doc) => doc.id), ['c']);
	assert.equal(partitionFavorites(docs, ['c']).rest.length, 2);
});

test('w3.thumbnail queue caches and limits parallel work', async () => {
	clearThumbnailCache();
	let running = 0;
	let peak = 0;
	const loader = (id) => () => new Promise((resolve) => {
		running += 1;
		peak = Math.max(peak, running);
		setTimeout(() => { running -= 1; resolve(`svg:${id}`); }, 5);
	});
	const first = requestThumbnail('a', loader('a'));
	const second = requestThumbnail('b', loader('b'));
	const third = requestThumbnail('c', loader('c'));
	assert.equal(thumbnailQueueState().active, 2);
	assert.equal(thumbnailQueueState().queued, 1);
	assert.deepEqual(await Promise.all([first, second, third]), ['svg:a', 'svg:b', 'svg:c']);
	assert.equal(peak, 2);
	assert.equal(cachedThumbnail('a'), 'svg:a');
	assert.equal(thumbnailQueueState().cached, 3);
	assert.equal(await requestThumbnail('a', () => { throw new Error('must not reload'); }), 'svg:a');
	const failed = await requestThumbnail('d', () => Promise.reject(new Error('offline')));
	assert.equal(failed, '', 'fallback is cached instead of throwing');
	clearThumbnailCache();
	assert.equal(cachedThumbnail('a'), null);
	assert.equal(MAX_PARALLEL, 2);
});

test('w3.dashboard source installs stable test ids and real actions', () => {
	const source = readFileSync(new URL('../app/(app)/dashboard/page.js', import.meta.url), 'utf8');
	for (const id of [
		'dashboard-header-new', 'dashboard-import', 'dashboard-guest-banner', 'dashboard-search',
		'dashboard-filter-type', 'dashboard-filter-workspace', 'dashboard-sort',
		'dashboard-view-grid', 'dashboard-view-list', 'dashboard-pinned',
		'dashboard-card-', 'dashboard-menu-', 'dashboard-bulk-delete', 'dashboard-bulk-move'
	]) {
		assert.ok(source.includes(id), `missing test id: ${id}`);
	}
	assert.ok(source.includes('documentsApi.get('), 'thumbnails load real document content');
	assert.ok(source.includes('requestThumbnail('), 'thumbnail requests are queued');
	assert.ok(source.includes('renderDiagramThumbnail('), 'thumbnails come from real nodes and edges');
	assert.ok(!source.includes('Dashboard Utama'), 'English-era heading is gone');
});
