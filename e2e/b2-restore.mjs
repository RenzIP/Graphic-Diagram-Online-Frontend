// B2 real-backend E2E: a saved version restores content AND view through the
// UI, survives refresh, and the legacy diagram remains intact.
// Never point E2E_API_URL at a production database.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password || !config.documentId) {
	console.error('B2 restore E2E requires E2E_API_URL, E2E_EMAIL, E2E_PASSWORD and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b2-restore-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	process.exit(1);
}

const auth = { Authorization: '' };
const documentUrl = `${config.apiUrl}/documents/${config.documentId}`;
const getDocument = async () => (await fetch(documentUrl, { headers: auth })).json();
const putDocument = (body) => fetch(documentUrl, {
	method: 'PUT',
	headers: { ...auth, 'Content-Type': 'application/json' },
	body: JSON.stringify(body)
});

let sessionToken = '';
let original = null;
let browser = null;

async function nodeOrigin(page, nodeId) {
	return page.locator(`[data-gradiol-node-id="${nodeId}"]`).evaluate((element) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('b2.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');

	sessionToken = session.token;
	auth.Authorization = `Bearer ${sessionToken}`;
	original = await getDocument();
	check('b2.load-document', Array.isArray(original.content?.nodes), `nodes=${original.content?.nodes?.length ?? 'n/a'}`);

	const versionsResponse = await fetch(`${documentUrl}/versions`, { headers: auth });
	const versionsBody = await versionsResponse.json();
	const versions = Array.isArray(versionsBody?.data) ? versionsBody.data : (Array.isArray(versionsBody) ? versionsBody : []);
	const target = versions.find((version) =>
		version.content?.nodes?.length > 0
		&& version.view?.positions
		&& Object.keys(version.view.positions).length > 0
	);
	check('b2.version-with-view', !!target, `versions=${versions.length}`);
	if (!target) throw new Error('no saved version carries positions');

	const nodeId = Object.keys(target.view.positions).find((id) => target.content.nodes.some((node) => node.id === id));
	check('b2.target-node', !!nodeId, `nodeId=${nodeId || 'n/a'}`);
	if (!nodeId) throw new Error('version has no node with a saved position');

	const expected = target.view.positions[nodeId];
	const modifiedView = JSON.parse(JSON.stringify(target.view ?? {}));
	modifiedView.positions[nodeId] = { x: 910, y: 610 };
	const changedResponse = await putDocument({ view: modifiedView });
	const changed = await changedResponse.json();
	check('b2.put-modified-view', changedResponse.ok && changed.view?.positions?.[nodeId]?.x === 910, `status=${changedResponse.status}`);
	if (!changedResponse.ok) throw new Error('could not stage a modified view');

	const { browser: launched } = await launchBrowser();
	browser = launched;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addCookies([{
		name: 'auth_token',
		value: sessionToken,
		url: new URL(config.baseUrl).origin,
		sameSite: 'Lax'
	}]);
	await context.addInitScript((token) => {
		localStorage.setItem('auth_token', token);
		// Manual save only: restoring must not trigger an autosave echo.
		localStorage.setItem('user_settings', JSON.stringify({ autoSave: false }));
	}, sessionToken);
	const page = await context.newPage();
	const pageErrors = [];
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	page.on('dialog', (dialog) => dialog.accept());

	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector(`[data-gradiol-node-id="${nodeId}"]`, { timeout: 20000 });
	await page.waitForFunction(
		({ id, x, y }) => {
			const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
			return !!match && Number(match[1]) === x && Number(match[2]) === y;
		},
		{ id: nodeId, x: 910, y: 610 },
		{ timeout: 20000 }
	);
	check('b2.before-restore-view', true, `${nodeId} at 910,610`);

	await page.locator('button[title="Version History"]').first().click();
	await page.waitForSelector('.version-history-panel', { timeout: 15000 });
	const card = page.locator('.editor-history-card').filter({ hasText: `Versi ${target.version}` }).first();
	await card.waitFor({ timeout: 15000 });
	const cardMeta = await card.locator('.editor-history-meta').innerText();
	check('b2.history-shows-version', /Node:/.test(cardMeta), cardMeta);
	await card.locator('.editor-history-restore').click();
	await page.waitForSelector('.version-history-panel', { state: 'hidden', timeout: 15000 });

	await page.waitForFunction(
		({ id, x, y }) => {
			const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
			return !!match && Number(match[1]) === x && Number(match[2]) === y;
		},
		{ id: nodeId, x: expected.x, y: expected.y },
		{ timeout: 20000 }
	);
	const afterOrigin = await nodeOrigin(page, nodeId);
	check('b2.restore-view-in-canvas', afterOrigin?.x === expected.x && afterOrigin?.y === expected.y, JSON.stringify(afterOrigin));

	const restoredApi = await getDocument();
	check('b2.restore-content-on-server',
		JSON.stringify(restoredApi.content) === JSON.stringify(target.content),
		`nodes=${restoredApi.content?.nodes?.length ?? 'n/a'}`);
	check('b2.restore-view-on-server',
		JSON.stringify(restoredApi.view) === JSON.stringify(target.view),
		`view keys=${Object.keys(restoredApi.view ?? {}).join(',')}`);

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector(`[data-gradiol-node-id="${nodeId}"]`, { timeout: 20000 });
	await page.waitForFunction(
		({ id, x, y }) => {
			const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(document.querySelector(`[data-gradiol-node-id="${id}"]`)?.getAttribute('transform') || '');
			return !!match && Number(match[1]) === x && Number(match[2]) === y;
		},
		{ id: nodeId, x: expected.x, y: expected.y },
		{ timeout: 20000 }
	);
	check('b2.restore-survives-refresh', true, `${nodeId} still at ${expected.x},${expected.y}`);
	check('b2.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	await context.close();
} catch (error) {
	check('b2.run', false, String(error).slice(0, 400));
} finally {
	if (browser) await browser.close().catch(() => {});
	if (original && sessionToken) {
		auth.Authorization = `Bearer ${sessionToken}`;
		try {
			await putDocument({ content: original.content, view: original.view, title: original.title });
		} catch {
			// Best effort: only needed for repeatable local E2E runs.
		}
	}
}

const result = summary();
writeFileSync(new URL('b2-restore-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B2 restore E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
