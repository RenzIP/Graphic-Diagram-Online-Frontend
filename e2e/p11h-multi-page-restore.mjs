// P11H real-backend E2E: restore a saved version that contains optional B6
// page structure through the real UI. Tabs, page-scoped nodes, positions and
// server content/view must all come back and survive a refresh.
// Never point E2E_API_URL at production or Supabase.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const documentId = config.documentId;
const resultFile = new URL('p11h-multi-page-restore-results.json', import.meta.url);

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !documentId || documentId === 'demo') {
	console.error('P11H multi-page restore E2E requires real backend settings and E2E_DOCUMENT_ID');
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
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
const listVersions = async () => {
	const response = await fetch(`${documentUrl}/versions`, { headers: auth });
	const body = await response.json();
	return Array.isArray(body?.data) ? body.data : (Array.isArray(body) ? body : []);
};
const restoreVersion = (version) => fetch(`${documentUrl}/versions/${version}/restore`, {
	method: 'POST',
	headers: auth
});
const near = (a, b, tolerance = 3) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;

async function nodeOrigin(page, nodeId) {
	return page.locator(`[data-gradiol-node-id="${nodeId}"]`).evaluate((element) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

async function pageTabs(page) {
	return page.locator('[data-testid="editor-page-tab"]').evaluateAll((elements) => elements.map((element) => ({
		name: (element.textContent || '').trim(),
		selected: element.getAttribute('aria-selected') === 'true'
	})));
}

async function visibleNodes(page) {
	return page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
		.map((element) => element.getAttribute('data-gradiol-node-id')).sort());
}

let browser = null;
let original = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('p11h.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');
	auth.Authorization = `Bearer ${session.token}`;

	original = await getDocument();
	check('p11h.load-document', Array.isArray(original.content?.nodes), `nodes=${original.content?.nodes?.length ?? 'n/a'}`);
	if (!Array.isArray(original.content?.nodes) || original.content.nodes.length === 0) throw new Error('seed document has no nodes');

	const secondId = 'p11h-page2-node';
	const pages = [
		{ id: 'page-1', name: 'Halaman-1' },
		{ id: 'page-2', name: 'Kedua' }
	];
	const originalNodes = original.content.nodes.map((node) => ({
		...node,
		properties: { ...(node.properties ?? {}), pageId: 'page-1' }
	}));
	const secondNode = {
		id: secondId,
		type: 'process',
		label: 'Node halaman kedua',
		properties: { pageId: 'page-2' }
	};
	const multiContent = { ...(original.content ?? {}), nodes: [...originalNodes, secondNode] };
	const originalPositions = { ...(original.view?.positions ?? {}) };
	original.content.nodes.forEach((node) => {
		if (!Number.isFinite(originalPositions[node.id]?.x)) {
			originalPositions[node.id] = { x: node.position?.x ?? 120, y: node.position?.y ?? 120 };
		}
	});
	const multiView = {
		...(original.view ?? {}),
		pages,
		positions: { ...originalPositions, [secondId]: { x: 620, y: 360 } }
	};
	const staged = await putDocument({
		content: multiContent,
		view: multiView,
		title: original.title,
		diagram_type: original.diagram_type
	});
	const stagedDoc = await staged.json();
	check('p11h.stage-multi-page',
		staged.ok && Array.isArray(stagedDoc.view?.pages) && stagedDoc.view.pages.length === 2,
		`status=${staged.status}, pages=${stagedDoc.view?.pages?.length ?? 'n/a'}`);
	if (!staged.ok || stagedDoc.view?.pages?.length !== 2) throw new Error('could not stage multi-page state');

	// A restore call snapshots the current document before restoring an older
	// version, so the 2-minute snapshot throttle cannot make this test flaky.
	const earlier = await listVersions();
	check('p11h.versions-available', earlier.length > 0, `versions=${earlier.length}`);
	if (earlier.length === 0) throw new Error('no version exists to trigger an immediate snapshot');
	const seedVersion = Math.min(...earlier.map((version) => Number(version.version)).filter(Number.isFinite));
	const snapshotResponse = await restoreVersion(seedVersion);
	check('p11h.snapshot-triggered', snapshotResponse.ok, `status=${snapshotResponse.status}`);
	if (!snapshotResponse.ok) throw new Error('could not snapshot multi-page state');

	const versions = await listVersions();
	const target = versions
		.filter((version) => Array.isArray(version.view?.pages) && version.view.pages.length === 2)
		.filter((version) => version.view?.positions?.[secondId])
		.sort((a, b) => Number(b.version) - Number(a.version))[0];
	check('p11h.version-with-pages', !!target, `versions=${versions.length}, node=${secondId}`);
	if (!target) throw new Error('no saved version carries the multi-page state');
	const targetIds = target.content.nodes.map((node) => node.id).sort();
	const pageOneIds = target.content.nodes
		.filter((node) => (node.properties?.pageId ?? 'page-1') === 'page-1')
		.map((node) => node.id).sort();
	const pageTwoIds = target.content.nodes
		.filter((node) => node.properties?.pageId === 'page-2')
		.map((node) => node.id).sort();
	check('p11h.target-has-both-pages', pageOneIds.length > 0 && pageTwoIds.includes(secondId),
		`page1=${pageOneIds.length}, page2=${pageTwoIds.join(',')}`);

	// Move the live document away from the target so the UI restore has a real
	// effect: one page, no second node, first node displaced.
	const awayNodes = originalNodes.map((node) => ({
		...node,
		properties: { ...(node.properties ?? {}), pageId: 'page-1' }
	}));
	const awayView = {
		...multiView,
		pages: [pages[0]],
		positions: { ...multiView.positions, [awayNodes[0].id]: { x: 910, y: 610 } }
	};
	delete awayView.positions[secondId];
	const awayResponse = await putDocument({
		content: { ...multiContent, nodes: awayNodes },
		view: awayView,
		title: original.title,
		diagram_type: original.diagram_type
	});
	check('p11h.stage-away-state', awayResponse.ok, `status=${awayResponse.status}`);
	if (!awayResponse.ok) throw new Error('could not stage away state');

	const launched = await launchBrowser();
	browser = launched.browser;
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
	const pageErrors = [];
	const requests = [];
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	page.on('dialog', (dialog) => dialog.accept());
	page.on('request', (request) => {
		if (request.url().includes(`/documents/${documentId}/versions/`) && request.method() === 'POST') requests.push('POST');
	});

	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector('[data-testid="editor-page-tab"]', { timeout: 20000 });
	const tabsBefore = await pageTabs(page);
	check('p11h.before-restore-one-tab', tabsBefore.length === 1, JSON.stringify(tabsBefore));
	check('p11h.before-restore-no-second-node', !(await visibleNodes(page)).includes(secondId), 'second page node absent');

	await page.locator('button[title="Version History"]').first().click();
	await page.waitForSelector('.version-history-panel', { timeout: 15000 });
	const card = page.locator('.editor-history-card').filter({ hasText: `Versi ${target.version}` }).first();
	await card.waitFor({ timeout: 15000 });
	const cardMeta = await card.locator('.editor-history-meta').innerText();
	check('p11h.history-card-visible', /Node:/.test(cardMeta), cardMeta.replace(/\s+/g, ' ').slice(0, 160));
	await card.locator('.editor-history-restore').click();
	await page.waitForSelector('.version-history-panel', { state: 'hidden', timeout: 15000 });
	await page.waitForFunction((count) => document.querySelectorAll('[data-testid="editor-page-tab"]').length === count,
		pages.length, { timeout: 20000 });
	const postsAfterRestore = requests.length;
	check('p11h.restore-was-a-real-post', postsAfterRestore === 1, `restore POSTs=${postsAfterRestore}`);

	const tabsAfter = await pageTabs(page);
	check('p11h.restore-tabs-match-version',
		tabsAfter.length === pages.length && tabsAfter.every((tab, index) => tab.name === pages[index].name),
		JSON.stringify(tabsAfter));

	await page.locator('[data-testid="editor-page-tab"]').nth(1).click();
	await page.waitForFunction((id) => !!document.querySelector(`[data-gradiol-node-id="${id}"]`), secondId, { timeout: 15000 });
	const pageTwoVisible = await visibleNodes(page);
	check('p11h.page-two-scope',
		pageTwoVisible.length === pageTwoIds.length && pageTwoVisible.includes(secondId),
		`visible=${pageTwoVisible.join(',')}`);
	const secondOrigin = await nodeOrigin(page, secondId);
	const expectedSecond = target.view.positions[secondId];
	check('p11h.page-two-position',
		near(secondOrigin?.x, expectedSecond.x) && near(secondOrigin?.y, expectedSecond.y),
		`canvas=${JSON.stringify(secondOrigin)} version=${JSON.stringify(expectedSecond)}`);

	await page.locator('[data-testid="editor-page-tab"]').nth(0).click();
	await page.waitForFunction((id) => !!document.querySelector(`[data-gradiol-node-id="${id}"]`), pageOneIds[0], { timeout: 15000 });
	const pageOneVisible = await visibleNodes(page);
	check('p11h.page-one-scope',
		pageOneVisible.length === pageOneIds.length && !pageOneVisible.includes(secondId),
		`visible=${pageOneVisible.join(',')}`);
	const firstId = targetIds.find((id) => target.view.positions?.[id]) ?? pageOneIds[0];
	const firstOrigin = await nodeOrigin(page, firstId);
	const expectedFirst = target.view.positions[firstId];
	check('p11h.page-one-position',
		!expectedFirst || (near(firstOrigin?.x, expectedFirst.x) && near(firstOrigin?.y, expectedFirst.y)),
		`canvas=${JSON.stringify(firstOrigin)} version=${JSON.stringify(expectedFirst)}`);

	const restoredApi = await getDocument();
	check('p11h.restored-content-on-server',
		JSON.stringify(restoredApi.content) === JSON.stringify(target.content),
		`nodes=${restoredApi.content?.nodes?.length ?? 'n/a'}`);
	check('p11h.restored-pages-on-server',
		JSON.stringify(restoredApi.view?.pages) === JSON.stringify(target.view?.pages),
		JSON.stringify(restoredApi.view?.pages));

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector('[data-testid="editor-page-tab"]', { timeout: 20000 });
	const tabsAfterRefresh = await pageTabs(page);
	check('p11h.pages-survive-refresh',
		tabsAfterRefresh.length === pages.length && tabsAfterRefresh.every((tab, index) => tab.name === pages[index].name),
		JSON.stringify(tabsAfterRefresh));
	await page.locator('[data-testid="editor-page-tab"]').nth(1).click();
	await page.waitForFunction((id) => !!document.querySelector(`[data-gradiol-node-id="${id}"]`), secondId, { timeout: 15000 });
	check('p11h.second-node-survives-refresh', (await visibleNodes(page)).includes(secondId), secondId);
	check('p11h.no-extra-restore-post', requests.length === postsAfterRestore, `restore POSTs=${requests.length}`);
	check('p11h.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	await context.close();
} catch (error) {
	check('p11h.run', false, String(error).slice(0, 500));
} finally {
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
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11H multi-page restore E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
