// B3 real-backend E2E: two browser tabs race on one document. A stale save
// opens an honest conflict dialog, "overwrite" wins explicitly, and an
// inbound peer edit never schedules an autosave echo.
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
	console.error('B3 conflict E2E requires a real E2E_API_URL, E2E_EMAIL, E2E_PASSWORD and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b3-conflict-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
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
	// Use the visible outline, not the <g> bounds: selection handles and
	// hidden affordances can distort the group box.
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
	check('b3.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');

	auth.Authorization = `Bearer ${session.token}`;
	let base = await getDocument();
	check('b3.load-document', Array.isArray(base.content?.nodes) && Number.isFinite(base.version), `version=${base.version}`);
	if (!Array.isArray(base.content?.nodes)) throw new Error('document has no nodes');

	// The seed can carry positions only inside content.nodes while view.positions
	// is empty; the editor reads positions from view. Stage them once so the
	// drag gesture has a real target, and restore that usable state at the end.
	if (!base.content.nodes.every((node) => Number.isFinite(base.view?.positions?.[node.id]?.x))) {
		const stagedView = { ...(base.view ?? {}) };
		stagedView.positions = Object.fromEntries(base.content.nodes.map((node) => [node.id, { x: node.position?.x ?? 0, y: node.position?.y ?? 0 }]));
		const stagedResponse = await putDocument({ view: stagedView });
		const staged = await stagedResponse.json();
		check('b3.stage-view', stagedResponse.ok && !!staged.view?.positions, `status=${stagedResponse.status}`);
		if (!stagedResponse.ok) throw new Error('could not stage view positions');
		base = await getDocument();
	}
	original = base;

	const nodeId = Object.keys(base.view?.positions ?? {}).find((id) => base.content.nodes.some((node) => node.id === id))
		|| base.content.nodes[0]?.id;
	check('b3.target-node', !!nodeId, `nodeId=${nodeId || 'n/a'}`);
	if (!nodeId) throw new Error('no usable target node');

	const launched = await launchBrowser();
	browser = launched.browser;

	async function openTab(label, autoSave) {
		const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		contexts.push(context);
		await context.addCookies([{
			name: 'auth_token',
			value: session.token,
			url: new URL(config.baseUrl).origin,
			sameSite: 'Lax'
		}]);
		await context.addInitScript(({ token, autoSaveEnabled }) => {
			localStorage.setItem('auth_token', token);
			localStorage.setItem('user_settings', JSON.stringify({ autoSave: autoSaveEnabled, notifications: false }));
		}, { token: session.token, autoSaveEnabled: autoSave });
		const page = await context.newPage();
		const errors = [];
		const puts = [];
		page.on('pageerror', (error) => errors.push(String(error)));
		page.on('request', (request) => {
			if (request.method() === 'PUT' && request.url().includes(`/documents/${documentId}`)) puts.push(request.url());
		});
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector(`[data-gradiol-node-id="${nodeId}"]`, { timeout: 20000 });
		return { label, context, page, errors, puts };
	}

	// Both tabs load the same revision before either one writes.
	const tabB = await openTab('B', false);
	const tabA = await openTab('A', false);

	// Tab B saves first. REST saves do not broadcast, so tab A keeps its stale
	// revision while the WS drag still updates its canvas honestly.
	await dragNode(tabB.page, nodeId, 44, 26);
	const movedB = await nodeOrigin(tabB.page, nodeId);
	check('b3.tab-b-drag', !!movedB, JSON.stringify(movedB));
	await tabB.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const savedB = await waitForVersion((doc) => doc.version > base.version);
	check('b3.tab-b-saved', savedB.version === base.version + 1, `${base.version} -> ${savedB.version}`);
	check('b3.tab-b-position-on-server',
		near(savedB.view?.positions?.[nodeId]?.x, movedB.x) && near(savedB.view?.positions?.[nodeId]?.y, movedB.y),
		`server=${JSON.stringify(savedB.view?.positions?.[nodeId])} canvas=${JSON.stringify(movedB)}`);

	// Tab A makes its own edit and saves with the revision it loaded.
	await dragNode(tabA.page, nodeId, 88, 34);
	const localA = await nodeOrigin(tabA.page, nodeId);
	check('b3.tab-a-local-edit', !!localA, JSON.stringify(localA));
	await tabA.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	await tabA.page.waitForSelector('[data-testid="editor-conflict-dialog"]', { timeout: 15000 });
	const dialogText = await tabA.page.locator('.editor-conflict-dialog').innerText();
	check('b3.conflict-dialog-visible', true, 'dialog opened on HTTP 409');
	check('b3.conflict-shows-both-revisions',
		dialogText.includes(String(base.version)) && dialogText.includes(String(savedB.version)),
		dialogText.replace(/\s+/g, ' ').slice(0, 200));
	check('b3.rejected-edit-still-on-canvas', near((await nodeOrigin(tabA.page, nodeId))?.x, localA.x), JSON.stringify(localA));

	const duringConflict = await getDocument();
	check('b3.no-silent-overwrite',
		duringConflict.version === savedB.version
		&& near(duringConflict.view?.positions?.[nodeId]?.x, movedB.x),
		`version=${duringConflict.version}`);

	// Explicit overwrite re-checks against the current revision and wins.
	await tabA.page.locator('.editor-conflict-overwrite').click();
	await tabA.page.waitForSelector('[data-testid="editor-conflict-dialog"]', { state: 'hidden', timeout: 15000 });
	const overwritten = await waitForVersion((doc) => doc.version > savedB.version);
	check('b3.overwrite-wins',
		overwritten.version === savedB.version + 1
		&& near(overwritten.view?.positions?.[nodeId]?.x, localA.x)
		&& near(overwritten.view?.positions?.[nodeId]?.y, localA.y),
		`version=${overwritten.version} position=${JSON.stringify(overwritten.view?.positions?.[nodeId])}`);

	// Separate tabs with autosave ON: a peer's canvas edit must not echo back.
	const actor = await openTab('actor', true);
	const observer = await openTab('observer', true);
	const beforeRemote = await nodeOrigin(observer.page, nodeId);
	await dragNode(actor.page, nodeId, 52, 18);
	await observer.page.waitForFunction(({ id, x, y }) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
		return !!match && (Math.abs(Number(match[1]) - x) > 2 || Math.abs(Number(match[2]) - y) > 2);
	}, { id: nodeId, x: beforeRemote.x, y: beforeRemote.y }, { timeout: 15000 });
	check('b3.remote-edit-applied', true, `${nodeId} moved on observer`);

	await observer.page.waitForTimeout(4000);
	check('b3.remote-edit-no-autosave-echo', observer.puts.length === 0, `observer PUTs=${observer.puts.length}`);
	check('b3.remote-edit-no-conflict-dialog', await observer.page.locator('[data-testid="editor-conflict-dialog"]').count() === 0, 'observer stayed clean');

	const allErrors = [...tabA.errors, ...tabB.errors, ...actor.errors, ...observer.errors];
	check('b3.no-page-errors', allErrors.length === 0, allErrors.join(' | ') || 'none');
} catch (error) {
	check('b3.run', false, String(error).slice(0, 400));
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
writeFileSync(new URL('b3-conflict-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B3 conflict E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
