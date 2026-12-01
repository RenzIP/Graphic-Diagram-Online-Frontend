// B6 real-backend E2E: pages are additive JSON. Two live tabs prove page tabs,
// page-scoped rendering, save→refresh→GET persistence, and page mutation relay.
// Never point E2E_API_URL at a production database.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const documentId = config.documentId;

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !documentId || documentId === 'demo') {
	console.error('B6 pages E2E requires real backend settings and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b6-pages-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	process.exit(1);
}

const auth = { Authorization: '' };
const documentUrl = `${config.apiUrl}/documents/${documentId}`;
const getDocument = async () => (await fetch(documentUrl, { headers: auth })).json();
const putDocument = (body) => fetch(documentUrl, {
	method: 'PUT',
	headers: { ...auth, 'Content-Type': 'application/json' },
	body: JSON.stringify(body)
});
const editorUrl = `${new URL(config.baseUrl).origin}/editor/${documentId}`;
const tabIds = (page) => page.evaluate(() => [...document.querySelectorAll('[data-testid="editor-page-tab"]')]
	.map((element) => ({ name: element.textContent.trim(), active: element.getAttribute('aria-selected') === 'true' })));
const nodeIds = (page) => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((element) => element.getAttribute('data-gradiol-node-id')));

async function waitFor(checkFn, timeout = 18000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	return false;
}

let browser = null;
let tabs = [];
let original = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('b6.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');
	auth.Authorization = `Bearer ${session.token}`;

	// Reset the seed document to a legacy one-page shape so the test is
	// repeatable and proves no pages/pageId leak into a plain document.
	const base = await getDocument();
	check('b6.load-document', Array.isArray(base.content?.nodes) && Number.isFinite(base.version), `version=${base.version}`);
	if (!Array.isArray(base.content?.nodes)) throw new Error('document has no nodes');
	original = base;
	const legacyContent = {
		nodes: base.content.nodes.slice(0, 2).map((node) => ({ id: node.id, type: node.type, label: node.label, properties: node.properties ?? {} })),
		edges: []
	};
	const legacyView = { positions: {}, styles: {}, routing: {} };
	for (const node of legacyContent.nodes) {
		legacyView.positions[node.id] = base.view?.positions?.[node.id] ?? { x: 40, y: 40 };
	}
	const legacyPut = await putDocument({
		content: legacyContent,
		view: legacyView,
		title: base.title,
		diagram_type: base.diagram_type
	});
	const legacyDoc = await getDocument();
	check('b6.seed-legacy', legacyPut.ok && !Array.isArray(legacyDoc.view?.pages) && !legacyDoc.content.nodes.some((node) => node.properties?.pageId),
		`status=${legacyPut.status}, pages=${Array.isArray(legacyDoc.view?.pages)}, pageIds=${legacyDoc.content.nodes.filter((node) => node.properties?.pageId).length}`);
	if (!legacyPut.ok) throw new Error('failed to seed legacy document');

	const launched = await launchBrowser();
	browser = launched.browser;
	const frames = [];

	for (let index = 0; index < 2; index += 1) {
		const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		await context.addCookies([{
			name: 'auth_token',
			value: session.token,
			url: new URL(config.baseUrl).origin,
			sameSite: 'Lax'
		}]);
		await context.addInitScript((token) => {
			localStorage.setItem('auth_token', token);
			localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false }));
		}, session.token);
		const page = await context.newPage();
		const label = index === 0 ? 'A' : 'B';
		const log = { received: [], error: null };
		page.on('pageerror', (error) => { log.error = String(error); });
		page.on('websocket', (socket) => {
			socket.on('framereceived', (event) => {
				try {
					const parsed = JSON.parse(event.payload);
					log.received.push(parsed);
					frames.push({ label, parsed });
				} catch {
					// Ignore non-JSON frames.
				}
			});
		});
		await page.goto(editorUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		tabs.push({ label, context, page, log });
	}

	const [first, second] = tabs;
	const initialTabs = await tabIds(first.page);
	check('b6.one-tab-for-legacy', initialTabs.length === 1 && initialTabs[0].name === 'Halaman-1' && initialTabs[0].active,
		initialTabs.map((item) => `${item.name}${item.active ? '*' : ''}`).join(',') || 'none');
	const initialNodeIds = await nodeIds(first.page);
	check('b6.legacy-renders-original', initialNodeIds.length === legacyContent.nodes.length,
		`nodes=${initialNodeIds.join(',') || 'none'}`);

	// Tambah halaman di A; B harus menerima replace_document dan menampilkan tab.
	await first.page.locator('[data-testid="page-add"]').click();
	const pageAdded = await waitFor(async () => (await tabIds(first.page)).length === 2);
	check('b6.add-page-local', pageAdded, (await tabIds(first.page)).map((item) => item.name).join(','));
	// Simpan lebih awal supaya resync setelah reconnect tidak menghapus halaman
	// lokal yang belum berada di API. Ini menambah bukti, bukan melonggarkan uji.
	const simpan = () => first.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first();
	await simpan().click();
	const pageTersimpan = await waitFor(async () => {
		const doc = await getDocument();
		return Array.isArray(doc.view?.pages) && doc.view.pages.length === 2;
	});
	check('b6.add-page-persisted', pageTersimpan,
		`pages=${(await getDocument()).view?.pages?.length ?? 0}`);
	const peerHasTab = await waitFor(async () => (await tabIds(second.page)).length === 2);
	check('b6.add-page-relayed', peerHasTab, 'second tab received the new page');
	const relay = frames.find((frame) => frame.label === 'B' && frame.parsed.type === 'replace_document' && Array.isArray(frame.parsed.state?.pages));
	check('b6.page-wire-shape', !!relay, relay ? `pages=${relay.parsed.state.pages.length}` : 'no page-aware replace_document seen');

	// Tambah node pada halaman dua; halaman satu tidak boleh menampilkannya.
	await first.page.locator('.editor-shape-button').first().click();
	const nodeDitambahkan = await waitFor(async () => (await nodeIds(first.page)).length === 1);
	check('b6.page-two-node-added', nodeDitambahkan,
		`nodes=${(await nodeIds(first.page)).length}`);
	await simpan().click();
	const nodeTersimpan = await waitFor(async () => {
		const doc = await getDocument();
		return doc.content.nodes.length === initialNodeIds.length + 1
			&& doc.content.nodes.some((node) => typeof node.properties?.pageId === 'string');
	});
	check('b6.page-two-node-persisted', nodeTersimpan,
		`nodes=${(await getDocument()).content.nodes.length}`);
	const pageTwoNodeIds = await nodeIds(first.page);
	// Halaman baru awalnya kosong, jadi hanya node yang baru ditambahkan yang tampil.
	check('b6.page-two-has-new-node', pageTwoNodeIds.length === 1,
		`page2 nodes=${pageTwoNodeIds.length}`);
	await first.page.locator('[data-testid="editor-page-tab"]').first().click();
	await waitFor(async () => (await nodeIds(first.page)).length === initialNodeIds.length);
	check('b6.page-one-hides-page-two', (await nodeIds(first.page)).length === initialNodeIds.length,
		`page1 nodes=${(await nodeIds(first.page)).length}`);
	await first.page.locator('[data-testid="editor-page-tab"]').nth(1).click();

	// Rename and reorder, then save and prove persistence through GET.
	await first.page.locator('[data-testid="page-rename"]').click();
	await first.page.locator('[data-testid="page-name-input"]').fill('Kedua');
	await first.page.locator('[data-testid="page-name-input"]').press('Enter');
	const renamed = await waitFor(async () => (await tabIds(first.page)).some((item) => item.name === 'Kedua'));
	check('b6.rename-page', renamed, (await tabIds(first.page)).map((item) => item.name).join(','));
	await first.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const persisted = await waitFor(async () => {
		const doc = await getDocument();
		return Array.isArray(doc.view?.pages) && doc.view.pages.length === 2
			&& doc.view.pages.some((page) => page.name === 'Kedua')
			&& doc.content.nodes.some((node) => typeof node.properties?.pageId === 'string');
	});
	const savedDoc = await getDocument();
	check('b6.save-persists-pages', persisted,
		`pages=${savedDoc.view?.pages?.length ?? 0}, pageIds=${savedDoc.content.nodes.filter((node) => node.properties?.pageId).length}`);

	// Refresh: pages and page membership must come back from the API.
	await first.page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await first.page.waitForSelector('[data-testid="editor-page-tab"]', { timeout: 20000 });
	const afterReload = await tabIds(first.page);
	check('b6.refresh-restores-tabs', afterReload.length === 2 && afterReload.some((item) => item.name === 'Kedua'),
		afterReload.map((item) => item.name).join(','));
	await first.page.locator('[data-testid="editor-page-tab"]').first().click();
	const restoredPageOne = await nodeIds(first.page);
	check('b6.refresh-restores-page-scope', restoredPageOne.length === legacyContent.nodes.length,
		`page1 nodes=${restoredPageOne.length}`);

	// Move and delete page. The last remaining page cannot be deleted.
	// After reload the active tab is page one, so select "Kedua" first.
	await first.page.locator('[data-testid="editor-page-tab"]').nth(1).click();
	await first.page.locator('[data-testid="page-move-left"]').click();
	const reordered = await waitFor(async () => (await tabIds(first.page))[0].name === 'Kedua');
	check('b6.move-page', reordered, (await tabIds(first.page)).map((item) => item.name).join(','));
	await first.page.locator('[data-testid="editor-page-tab"]').last().click();
	await first.page.locator('[data-testid="page-delete"]').click();
	const deleted = await waitFor(async () => (await tabIds(first.page)).length === 1);
	check('b6.delete-page', deleted, (await tabIds(first.page)).map((item) => item.name).join(','));
	check('b6.last-page-protected', await first.page.locator('[data-testid="page-delete"]').isDisabled(), 'delete disabled for final page');
	check('b6.no-page-errors', tabs.every((tab) => !tab.log.error), tabs.map((tab) => tab.log.error || '').filter(Boolean).join(' | ') || 'none');
} catch (error) {
	check('b6.run', false, String(error).slice(0, 500));
} finally {
	for (const tab of tabs) await tab.context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
	if (original && auth.Authorization) {
		try {
			await putDocument({ content: original.content, view: original.view, title: original.title, diagram_type: original.diagram_type });
		} catch {
			// Best effort: keeps the local seed repeatable across runs.
		}
	}
}

const result = summary();
writeFileSync(new URL('b6-pages-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B6 pages E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
