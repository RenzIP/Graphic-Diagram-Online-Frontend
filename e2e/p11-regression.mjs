// P11 final regression: browser login -> create -> every shape category ->
// connect -> format -> DSL -> save -> refresh -> every export -> undo/redo ->
// two live tabs -> version history -> restore -> console scan.
// Opt-in: requires E2E_BACKEND=1 and the local development backend on 8081.
// Never point E2E_API_URL at a production database.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('p11-regression-results.json', import.meta.url);
const check = (id, status, detail = '') => checks.push({
	id,
	status: status === true ? 'pass' : status === false ? 'fail' : status,
	detail
});

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		skipped: checks.filter((item) => item.status === 'skip').length,
		checks
	};
}

function emit(message, exitCode = 0) {
	const result = summary();
	writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
	console.log(message);
	if (exitCode) process.exit(exitCode);
	if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
}

if (process.env.E2E_BACKEND !== '1') {
	check('p11.backend-opt-in', 'skip', 'set E2E_BACKEND=1 to run the real 8081 backend flow');
	emit('P11 regression: skipped (E2E_BACKEND is not 1)');
	process.exit(0);
}

const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
if (!config.apiUrl || !config.email || !config.password) {
	check('p11.backend-config', 'fail', 'E2E_API_URL, E2E_EMAIL and E2E_PASSWORD are required');
	emit('P11 regression: 0 pass, 1 fail (missing backend config)', 1);
}

const apiUrl = config.apiUrl.replace(/\/$/, '');
let apiOrigin;
try {
	apiOrigin = new URL(apiUrl);
} catch {
	check('p11.backend-url', 'fail', 'E2E_API_URL is not a valid URL');
	emit('P11 regression: 0 pass, 1 fail (invalid backend URL)', 1);
}
if (apiOrigin.hostname !== 'localhost' && apiOrigin.hostname !== '127.0.0.1') {
	check('p11.backend-local-only', 'fail', 'refusing a non-local backend');
	emit('P11 regression: 0 pass, 1 fail (non-local backend refused)', 1);
}
if (apiOrigin.port !== '8081') {
	check('p11.backend-dev-port', 'fail', 'refusing a backend other than the development port 8081');
	emit('P11 regression: 0 pass, 1 fail (wrong backend port refused)', 1);
}
check('p11.backend-local-only', 'pass', `local development backend ${apiOrigin.origin}`);

const origin = new URL(config.baseUrl).origin;
const categories = ['general', 'flowchart', 'arrows', 'uml', 'erd', 'bpmn', 'network', 'wireframe', 'org', 'mindmap', 'sticky'];
const exportFormats = ['png', 'jpg', 'webp', 'svg', 'pdf', 'json', 'dsl'];
const nodeIds = (page) => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((element) => element.getAttribute('data-gradiol-node-id')));
const nodeCount = (page) => page.locator('[data-gradiol-node-id]').count();
const near = (a, b, tolerance = 1) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;

async function nodeOrigin(page, id) {
	return page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((element) => {
		const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

function outline(page, id) {
	return page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first();
}

let browser = null;
const contexts = [];
const logs = [];
let token = '';
let createdDocId = '';

function watch(page, label) {
	const log = { label, pageErrors: [], consoleErrors: [] };
	logs.push(log);
	page.on('pageerror', (error) => log.pageErrors.push(String(error)));
	page.on('console', (message) => {
		if (message.type() === 'error') log.consoleErrors.push(message.text());
	});
	page.on('dialog', (dialog) => dialog.accept());
	return log;
}

async function apiJson(path, options = {}) {
	const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) };
	if (options.body) headers['Content-Type'] = 'application/json';
	const response = await fetch(`${apiUrl}${path}`, { ...options, headers });
	let body = null;
	try {
		body = await response.json();
	} catch {
		body = null;
	}
	return { response, body };
}

async function waitFor(checkFn, timeout = 18000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	return false;
}

async function expandCategory(page, key) {
	const header = page.locator(`[data-testid="editor-shape-category-${key}"]`);
	if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
	return header;
}

async function addShapeFromCategory(page, key, index, canvasBox) {
	await expandCategory(page, key);
	const button = page.locator(`[data-testid="editor-shape-category-${key}"] + .editor-shape-grid .editor-shape-button`).first();
	const shapeTestId = await button.getAttribute('data-testid');
	const before = await nodeIds(page);
	await button.click();
	let after = [];
	const added = await waitFor(async () => {
		after = await nodeIds(page);
		return after.length === before.length + 1;
	}, 10000);
	const newId = after.find((id) => !before.includes(id));
	if (!added || !newId) {
		check(`p11.shape.${key}`, 'fail', `no new node after ${shapeTestId || 'unknown shape'}`);
		return null;
	}

	const target = {
		x: canvasBox.x + 110 + (index % 4) * 190,
		y: canvasBox.y + 120 + Math.floor(index / 4) * 150
	};
	const originBefore = await nodeOrigin(page, newId);
	const box = await outline(page, newId).boundingBox();
	if (box) {
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(target.x, target.y, { steps: 8 });
		await page.mouse.up();
		await page.waitForTimeout(120);
	}
	const originAfter = await nodeOrigin(page, newId);
	const moved = Boolean(originBefore && originAfter && (originAfter.x !== originBefore.x || originAfter.y !== originBefore.y));
	check(`p11.shape.${key}`, 'pass', `${shapeTestId || 'shape'} -> ${newId}, moved=${moved}`);
	return { id: newId, moved };
}

async function saveFromToolbar(page) {
	await page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	await page.waitForFunction(
		() => /Tersimpan/.test(document.querySelector('.editor-save-state')?.textContent || ''),
		null,
		{ timeout: 15000 }
	);
}

function exportValid(format, bytes) {
	if (!bytes.length) return false;
	if (format === 'png') return bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
	if (format === 'jpg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
	if (format === 'webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
	if (format === 'pdf') return bytes.toString('latin1', 0, 5) === '%PDF-';
	if (format === 'svg') return bytes.toString('utf8', 0, 256).includes('<svg');
	if (format === 'json') return bytes.toString('utf8', 0, 1) === '{';
	return bytes.toString('utf8', 0, 1) === '@';
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;

	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		acceptDownloads: true,
		permissions: ['clipboard-read', 'clipboard-write']
	});
	contexts.push(context);
	await context.addInitScript(() => {
		localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false }));
	});
	const page = await context.newPage();
	watch(page, 'A');

	await page.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.fill('input[data-testid="login-identifier"]', config.email);
	await page.fill('input[data-testid="login-password"]', config.password);
	await page.click('button[type="submit"]');
	await page.waitForURL(/\/dashboard(?:\?|$)/, { timeout: 30000 });
	token = await page.evaluate(() => localStorage.getItem('auth_token') || '');
	check('p11.login.ui', Boolean(token), 'UI login stored a session token');

	// W3 mengganti selector teks/HTML lama dengan testid stabil; assertion dan
	// cakupan alur tetap sama persis (workspace → judul → tipe kosong → editor).
	await page.getByTestId('dashboard-header-new').click();
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ timeout: 15000 });
	const noWorkspace = page.getByText('Anda harus memiliki workspace terlebih dahulu.');
	if (await noWorkspace.count()) {
		await noWorkspace.getByRole('button', { name: 'Buat workspace' }).click();
		await page.getByTestId('workspace-name-input').fill(`P11 Workspace ${Date.now()}`);
		await page.getByTestId('workspace-create-submit').click();
		await page.locator('[role="dialog"]').waitFor({ state: 'hidden', timeout: 15000 });
		await page.getByTestId('dashboard-header-new').click();
		await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ timeout: 15000 });
	}
	const workspaceCount = await page.getByTestId('diagram-workspace-select').locator('option').count();
	check('p11.create.workspace', workspaceCount > 0, `${workspaceCount} workspace option(s)`);
	if (!workspaceCount) throw new Error('no workspace available for document creation');
	await page.getByTestId('diagram-title-input').fill(`P11 Regresi ${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`);
	await page.getByTestId('diagram-workspace-select').selectOption({ index: 0 });
	await page.getByTestId('diagram-type-blank').click();
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[0-9a-f-]{36}/, { timeout: 30000 });
	createdDocId = page.url().split('/').filter(Boolean).pop();
	const canvas = page.locator('[role="application"][aria-label="Diagram Canvas"]');
	await canvas.waitFor({ state: 'visible', timeout: 15000 });
	await page.locator('aside[aria-label="Panel Bentuk"]').waitFor({ state: 'visible', timeout: 15000 });
	check('p11.create.canvas', true, `new document ${createdDocId} opened with canvas and shape panel`);

	const canvasBox = await canvas.boundingBox();
	if (!canvasBox) throw new Error('canvas has no bounding box');
	const addedNodes = [];
	for (const [index, key] of categories.entries()) {
		const item = await addShapeFromCategory(page, key, index, canvasBox);
		if (item) addedNodes.push(item);
	}
	check('p11.shapes.all-categories', addedNodes.length === categories.length, `${addedNodes.length}/${categories.length} categories added a node`);
	if (addedNodes.length !== categories.length) throw new Error('not every shape category added a node');

	const origins = await Promise.all(addedNodes.map((item) => nodeOrigin(page, item.id)));
	const distinct = new Set(origins.map((originItem) => originItem && `${originItem.x},${originItem.y}`)).size;
	check('p11.shapes.spread', distinct === addedNodes.length, `${distinct}/${addedNodes.length} distinct positions`);
	if (distinct !== addedNodes.length) throw new Error('new nodes overlap; connection targets would be ambiguous');

	const sourceId = addedNodes[0].id;
	const targetId = addedNodes[1].id;
	await page.locator(`[data-gradiol-node-id="${sourceId}"]`).hover();
	const dotBox = await page.locator(`[data-gradiol-node-id="${sourceId}"] .editor-connection-dot`).first().boundingBox();
	const targetBox = await outline(page, targetId).boundingBox();
	if (!dotBox || !targetBox) throw new Error('connection handle or target outline is missing');
	const edgesBefore = await page.locator('[data-gradiol-edge-id]').count();
	await page.mouse.move(dotBox.x + dotBox.width / 2, dotBox.y + dotBox.height / 2);
	await page.mouse.down();
	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, { steps: 12 });
	await page.mouse.up();
	const connected = await waitFor(
		async () => (await page.locator('[data-gradiol-edge-id]').count()) === edgesBefore + 1,
		10000
	);
	check('p11.connect', connected, `edges ${edgesBefore} -> ${await page.locator('[data-gradiol-edge-id]').count()}`);
	if (!connected) throw new Error('drag connection did not create an edge');

	await outline(page, sourceId).click();
	const formatPanel = page.locator('.editor-property-panel[aria-label="Panel Format"]');
	if (!(await formatPanel.isVisible())) await page.locator('button[title="Panel Format"]').first().click();
	await formatPanel.waitFor({ state: 'visible', timeout: 10000 });
	await formatPanel.getByRole('tab', { name: 'Gaya' }).click();
	const thickness = formatPanel.getByLabel('Ketebalan', { exact: true }).first();
	await thickness.fill('4');
	await thickness.press('Tab');
	const thicknessValue = await thickness.inputValue();
	check('p11.format.style', thicknessValue === '4', `stroke width=${thicknessValue}`);

	await formatPanel.getByRole('tab', { name: 'Teks' }).click();
	const labelField = formatPanel.getByLabel('Teks node', { exact: true }).first();
	await labelField.fill('P11 Format');
	await labelField.press('Tab');
	const labelValue = await labelField.inputValue();
	check('p11.format.text', labelValue === 'P11 Format', `label=${labelValue}`);

	await formatPanel.getByRole('tab', { name: 'Susun' }).click();
	const xField = formatPanel.getByLabel('Posisi X', { exact: true }).first();
	const xBefore = Number(await xField.inputValue());
	const xAfter = xBefore + 25;
	await xField.fill(String(xAfter));
	await xField.press('Tab');
	check('p11.format.arrange', Number(await xField.inputValue()) === xAfter, `x=${xBefore} -> ${xAfter}`);
	await page.locator('button[title="Panel Format"]').first().click();

	await page.keyboard.press('Control+Shift+D');
	const code = page.locator('[data-testid="editor-dsl-code"]');
	await code.waitFor({ state: 'visible', timeout: 10000 });
	await page.waitForTimeout(500);
	const beforeDslNodes = await nodeCount(page);
	const canonical = await code.inputValue();
	const withNode = `${canonical}\nprocess "P11 Dari DSL"`;
	await code.fill(withNode);
	await page.waitForTimeout(150);
	const syncLabel = page.locator('.editor-sync-label');
	check('p11.dsl.edit-marks-modified', (await syncLabel.textContent() || '').trim() === 'Diubah', (await syncLabel.textContent() || '').trim());
	await page.getByTitle('Terapkan DSL ke kanvas').click();
	const applied = await waitFor(
		async () => (await nodeCount(page)) === beforeDslNodes + 1,
		10000
	);
	await page.waitForTimeout(500);
	check('p11.dsl.apply-to-canvas', applied, `nodes ${beforeDslNodes} -> ${await nodeCount(page)}`);
	check('p11.dsl.apply-shows-canonical', (await syncLabel.textContent() || '').trim() === 'Sinkron', (await syncLabel.textContent() || '').trim());
	check('p11.dsl.new-node-visible', await page.getByText('P11 Dari DSL').count() > 0, 'DSL-created node rendered');
	await page.keyboard.press('Control+Shift+D');

	const savedNodeCount = await nodeCount(page);
	await saveFromToolbar(page);
	const firstSaveAt = Date.now();
	const firstSave = await apiJson(`/documents/${createdDocId}`);
	check('p11.save.api', firstSave.response.ok && firstSave.body?.content?.nodes?.length === savedNodeCount,
		`api nodes=${firstSave.body?.content?.nodes?.length ?? 'n/a'}`);
	if (!firstSave.response.ok) throw new Error('saved document could not be read from the API');

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await canvas.waitFor({ state: 'visible', timeout: 15000 });
	const refreshedCount = await nodeCount(page);
	check('p11.refresh', refreshedCount === savedNodeCount, `nodes after refresh=${refreshedCount}`);
	check('p11.refresh.format-survives', await page.getByText('P11 Dari DSL').count() > 0, 'DSL-created label survived refresh');

	for (const format of exportFormats) {
		await page.getByTitle('Ekspor Diagram').first().click();
		await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
		const [download] = await Promise.all([
			page.waitForEvent('download', { timeout: 45000 }),
			page.locator(`[data-testid="editor-export-format-${format}"]`).click()
		]);
		const path = await download.path();
		const bytes = path ? readFileSync(path) : Buffer.alloc(0);
		const valid = download.suggestedFilename().endsWith(`.${format}`) && exportValid(format, bytes);
		check(`p11.export.${format}`, valid, `${download.suggestedFilename()}, ${bytes.length} byte(s)`);
		await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'hidden', timeout: 5000 });
	}

	const nudgeId = addedNodes[0].id;
	await outline(page, nudgeId).click();
	const nudgeBefore = await nodeOrigin(page, nudgeId);
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(150);
	const nudgeAfter = await nodeOrigin(page, nudgeId);
	check('p11.undo.nudge', Boolean(nudgeBefore && nudgeAfter && nudgeAfter.x > nudgeBefore.x),
		`x=${nudgeBefore?.x} -> ${nudgeAfter?.x}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(180);
	const undone = await nodeOrigin(page, nudgeId);
	check('p11.undo.restores', near(undone?.x, nudgeBefore?.x), `x after undo=${undone?.x}`);
	await page.keyboard.press('Control+Shift+Z');
	await page.waitForTimeout(180);
	const redone = await nodeOrigin(page, nudgeId);
	check('p11.redo.reapplies', near(redone?.x, nudgeAfter?.x), `x after redo=${redone?.x}`);

	const peerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	contexts.push(peerContext);
	await peerContext.addCookies([{ name: 'auth_token', value: token, url: origin, sameSite: 'Lax' }]);
	await peerContext.addInitScript((sessionToken) => {
		localStorage.setItem('auth_token', sessionToken);
		localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false }));
	}, token);
	const peer = await peerContext.newPage();
	watch(peer, 'B');
	await peer.goto(`${origin}/editor/${createdDocId}`, { waitUntil: 'networkidle', timeout: 60000 });
	await peer.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
	const bothLive = await waitFor(async () => {
		for (const tab of [page, peer]) {
			const live = await tab.evaluate(() => /Live/.test(document.querySelector('.editor-status-bar')?.textContent || ''));
			if (!live) return false;
		}
		return true;
	});
	check('p11.two-tabs.live', bothLive, 'both tabs show Live');
	const bothPresent = await waitFor(async () => {
		for (const tab of [page, peer]) {
			const count = Number(((await tab.locator('.editor-presence-count').textContent()) || '').match(/\d+/)?.[0] || 0);
			if (count < 1) return false;
		}
		return true;
	});
	check('p11.two-tabs.presence', bothPresent, 'both tabs see a peer');
	check('p11.two-tabs.open', true, `two tabs opened ${createdDocId}`);

	const peerBefore = await nodeCount(peer);
	await expandCategory(page, 'general');
	await page.locator('[data-testid="editor-shape-category-general"] + .editor-shape-grid .editor-shape-button').first().click();
	const relayed = await waitFor(async () => (await nodeCount(peer)) === peerBefore + 1, 15000);
	check('p11.two-tabs.relay', relayed, `peer ${peerBefore} -> ${await nodeCount(peer)}`);
	if (!relayed) throw new Error('shape addition did not reach the second tab');

	// The backend deliberately throttles history snapshots to one per two
	// minutes. Wait past that window so the second save captures the 12-node
	// document as a restorable version instead of reusing the empty snapshot.
	const remainingSnapshotWait = Math.max(0, 130000 - (Date.now() - firstSaveAt));
	if (remainingSnapshotWait) await new Promise((resolve) => setTimeout(resolve, remainingSnapshotWait));
	await saveFromToolbar(page);
	const secondSave = await apiJson(`/documents/${createdDocId}`);
	const currentVersion = Number(secondSave.body?.version || 0);
	check('p11.save.second-version', secondSave.response.ok && currentVersion > Number(firstSave.body?.version || 0),
		`version ${firstSave.body?.version ?? 'n/a'} -> ${currentVersion || 'n/a'}`);

	const versionsResponse = await apiJson(`/documents/${createdDocId}/versions`);
	const versionsBody = versionsResponse.body;
	const versions = Array.isArray(versionsBody?.data) ? versionsBody.data : (Array.isArray(versionsBody) ? versionsBody : []);
	const target = versions
		.filter((version) => Number(version.version) < currentVersion && version.content?.nodes?.length > 0)
		.sort((a, b) => Number(b.version) - Number(a.version))[0];
	check('p11.history.versions', versions.length >= 2 && Boolean(target), `${versions.length} version(s), target=${target?.version ?? 'none'}`);
	if (!target) throw new Error('no earlier version is available for restore');

	await page.locator('button[title="Version History"]').first().click();
	await page.locator('.version-history-panel').waitFor({ state: 'visible', timeout: 15000 });
	const card = page.locator('.editor-history-card').filter({ hasText: `Versi ${target.version}` }).first();
	await card.waitFor({ state: 'visible', timeout: 15000 });
	const cardMeta = await card.locator('.editor-history-meta').innerText();
	check('p11.history.card', /Node:/.test(cardMeta), cardMeta);
	await card.locator('.editor-history-restore').click();
	await page.locator('.version-history-panel').waitFor({ state: 'hidden', timeout: 15000 });
	const targetCount = target.content.nodes.length;
	const restoredCanvas = await waitFor(async () => (await nodeCount(page)) === targetCount, 15000);
	check('p11.restore.canvas', restoredCanvas, `canvas nodes=${await nodeCount(page)}, expected=${targetCount}`);
	const restoredApi = await apiJson(`/documents/${createdDocId}`);
	check('p11.restore.api', restoredApi.response.ok && restoredApi.body?.content?.nodes?.length === targetCount,
		`api nodes=${restoredApi.body?.content?.nodes?.length ?? 'n/a'}`);

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	const restoredAfterReload = await nodeCount(page);
	check('p11.restore.survives-refresh', restoredAfterReload === targetCount, `nodes after reload=${restoredAfterReload}`);

	const pageErrors = logs.flatMap((log) => log.pageErrors);
	const consoleErrors = logs.flatMap((log) => log.consoleErrors);
	check('p11.console.no-page-error', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p11.console.no-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
} catch (error) {
	check('p11.run', 'fail', String(error).slice(0, 500));
} finally {
	for (const context of contexts) await context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
	if (createdDocId && token) {
		try {
			await apiJson(`/documents/${createdDocId}`, { method: 'DELETE' });
		} catch {
			// Best effort: the temporary document belongs only to this run.
		}
	}
}

const result = summary();
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11 regression browser test: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
