// P11H real-backend E2E: force a genuine HTTP 409, then click "Muat ulang".
// The browser must keep the rejected draft in a local backup and load the
// server revision without issuing another PUT. Never point E2E_API_URL at
// production or Supabase.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
const documentId = config.documentId;
const resultFile = new URL('p11h-conflict-reload-results.json', import.meta.url);

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !documentId || documentId === 'demo') {
	console.error('P11H conflict reload E2E requires real backend settings and E2E_DOCUMENT_ID');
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
const near = (a, b, tolerance = 3) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;

async function waitForVersion(predicate, timeout = 15000) {
	const started = Date.now();
	let latest = null;
	while (Date.now() - started < timeout) {
		latest = await getDocument();
		if (predicate(latest)) return latest;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	throw new Error(`version condition not met (last=${latest?.version})`);
}

async function nodeOrigin(page, nodeId) {
	return page.locator(`[data-gradiol-node-id="${nodeId}"]`).evaluate((element) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

async function dragNode(page, nodeId, dx, dy) {
	const node = page.locator(`[data-gradiol-node-id="${nodeId}"]`);
	await node.waitFor({ timeout: 20000 });
	const outline = node.locator('path.editor-node-outline, rect.editor-node-outline').first();
	const box = await outline.boundingBox();
	if (!box) throw new Error(`no outline box for ${nodeId}`);
	const before = await nodeOrigin(page, nodeId);
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 10 });
	await page.mouse.up();
	await page.waitForFunction(({ id, x, y }) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
		return !!match && (Math.abs(Number(match[1]) - x) > 2 || Math.abs(Number(match[2]) - y) > 2);
	}, { id: nodeId, x: before.x, y: before.y }, { timeout: 10000 });
}

let browser = null;
const contexts = [];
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

	let base = await getDocument();
	check('p11h.load-document', Array.isArray(base.content?.nodes) && Number.isFinite(base.version), `version=${base.version}`);
	if (!Array.isArray(base.content?.nodes)) throw new Error('document has no nodes');

	if (!base.content.nodes.every((node) => Number.isFinite(base.view?.positions?.[node.id]?.x))) {
		const stagedView = { ...(base.view ?? {}) };
		stagedView.positions = Object.fromEntries(base.content.nodes.map((node) => [node.id, { x: node.position?.x ?? 0, y: node.position?.y ?? 0 }]));
		const stagedResponse = await putDocument({ view: stagedView });
		check('p11h.stage-view', stagedResponse.ok, `status=${stagedResponse.status}`);
		if (!stagedResponse.ok) throw new Error('could not stage view positions');
		base = await getDocument();
	}
	original = base;

	const nodeId = Object.keys(base.view?.positions ?? {}).find((id) => base.content.nodes.some((node) => node.id === id))
		|| base.content.nodes[0]?.id;
	check('p11h.target-node', !!nodeId, `nodeId=${nodeId || 'n/a'}`);
	if (!nodeId) throw new Error('no usable target node');

	const launched = await launchBrowser();
	browser = launched.browser;

	async function openTab(label) {
		const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		contexts.push(context);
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
		const errors = [];
		const audit = { puts: [], gets: [] };
		page.on('pageerror', (error) => errors.push(String(error)));
		page.on('request', (request) => {
			if (!request.url().includes(`/documents/${documentId}`)) return;
			if (request.method() === 'PUT') audit.puts.push(request.url());
			if (request.method() === 'GET') audit.gets.push(request.url());
		});
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector(`[data-gradiol-node-id="${nodeId}"]`, { timeout: 20000 });
		return { label, context, page, errors, audit };
	}

	const tabB = await openTab('B');
	const tabA = await openTab('A');

	await dragNode(tabB.page, nodeId, 44, 26);
	const movedB = await nodeOrigin(tabB.page, nodeId);
	await tabB.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const savedB = await waitForVersion((doc) => doc.version > base.version);
	check('p11h.server-writer-saved', savedB.version === base.version + 1, `${base.version} -> ${savedB.version}`);

	await dragNode(tabA.page, nodeId, 88, 34);
	const localA = await nodeOrigin(tabA.page, nodeId);
	check('p11h.local-edit-before-conflict', !!localA, JSON.stringify(localA));
	await tabA.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	await tabA.page.waitForSelector('[data-testid="editor-conflict-dialog"]', { timeout: 15000 });
	const dialogText = await tabA.page.locator('.editor-conflict-dialog').innerText();
	check('p11h.conflict-dialog-revisions',
		dialogText.includes(String(base.version)) && dialogText.includes(String(savedB.version)),
		dialogText.replace(/\s+/g, ' ').slice(0, 180));
	check('p11h.local-edit-survives-dialog', near((await nodeOrigin(tabA.page, nodeId))?.x, localA.x), JSON.stringify(localA));

	const putsBeforeReload = tabA.audit.puts.length;
	const getsBeforeReload = tabA.audit.gets.length;
	await tabA.page.locator('.editor-conflict-reload').click();
	await tabA.page.waitForSelector('[data-testid="editor-conflict-dialog"]', { state: 'hidden', timeout: 15000 });
	await tabA.page.waitForFunction(({ id, x, y }) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
		return !!match && Math.abs(Number(match[1]) - x) <= 3 && Math.abs(Number(match[2]) - y) <= 3;
	}, { id: nodeId, x: movedB.x, y: movedB.y }, { timeout: 20000 });
	const afterReload = await nodeOrigin(tabA.page, nodeId);
	check('p11h.reload-canvas-is-server-state',
		near(afterReload?.x, movedB.x) && near(afterReload?.y, movedB.y),
		`canvas=${JSON.stringify(afterReload)} server=${JSON.stringify(movedB)}`);
	check('p11h.reload-reads-latest', tabA.audit.gets.length > getsBeforeReload, `GETs ${getsBeforeReload} -> ${tabA.audit.gets.length}`);
	check('p11h.reload-does-not-put', tabA.audit.puts.length === putsBeforeReload, `PUTs=${tabA.audit.puts.length}`);

	const backup = await tabA.page.evaluate((key) => {
		const raw = localStorage.getItem(key);
		if (!raw) return null;
		try { return JSON.parse(raw); } catch { return null; }
	}, `diagram-${documentId}-conflict-backup`);
	const backupNode = backup?.state?.nodes?.find((node) => node.id === nodeId);
	check('p11h.backup-key-written', !!backup && typeof backup.savedAt === 'string', `savedAt=${backup?.savedAt || 'none'}`);
	check('p11h.backup-keeps-local-position',
		near(backupNode?.position?.x, localA.x) && near(backupNode?.position?.y, localA.y),
		`backup=${JSON.stringify(backupNode?.position)} local=${JSON.stringify(localA)}`);
	check('p11h.backup-records-revisions',
		backup?.expectedVersion === base.version && backup?.currentVersion === savedB.version,
		`expected=${backup?.expectedVersion} current=${backup?.currentVersion}`);

	const latest = await getDocument();
	check('p11h.server-unchanged-by-reload',
		latest.version === savedB.version && near(latest.view?.positions?.[nodeId]?.x, movedB.x),
		`version=${latest.version}`);

	const allErrors = [...tabA.errors, ...tabB.errors];
	check('p11h.no-page-errors', allErrors.length === 0, allErrors.join(' | ') || 'none');
} catch (error) {
	check('p11h.run', false, String(error).slice(0, 500));
} finally {
	for (const context of contexts.reverse()) await context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
	if (original && auth.Authorization) {
		try {
			await putDocument({ content: original.content, view: original.view, title: original.title });
		} catch {
			// Best effort: keeps the local seed repeatable across runs.
		}
	}
}

const result = summary();
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11H conflict reload E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
