// B4 real-backend E2E: the menu and the @meta DSL header both change
// top-level diagram_type, survive a manual save + refresh, and an invalid
// enum value is rejected without touching the document.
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
	console.error('B4 diagram type E2E requires a real E2E_API_URL, E2E_EMAIL, E2E_PASSWORD and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b4-diagram-type-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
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

async function waitForDocument(predicate, timeout = 15000) {
	const started = Date.now();
	let latest = null;
	while (Date.now() - started < timeout) {
		latest = await getDocument();
		if (predicate(latest)) return latest;
		await new Promise((resolve) => setTimeout(resolve, 200));
	}
	throw new Error(`diagram_type condition not met (last=${latest?.diagram_type}, version=${latest?.version})`);
}

let browser = null;
let context = null;
let original = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('b4.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');
	auth.Authorization = `Bearer ${session.token}`;

	const base = await getDocument();
	check('b4.load-document', Array.isArray(base.content?.nodes) && Number.isFinite(base.version), `version=${base.version}`);
	if (!Array.isArray(base.content?.nodes)) throw new Error('document has no nodes');
	original = base;

	const invalidResponse = await putDocument({ diagram_type: 'gantt' });
	const invalidBody = await invalidResponse.json();
	const afterInvalid = await getDocument();
	check('b4.invalid-type-rejected', invalidResponse.status === 400 && !invalidBody?.data?.diagram_type,
		`status=${invalidResponse.status} code=${invalidBody?.code || 'n/a'}`);
	check('b4.invalid-type-no-write', afterInvalid.version === base.version && afterInvalid.diagram_type === base.diagram_type,
		`version=${afterInvalid.version} type=${afterInvalid.diagram_type}`);

	const launched = await launchBrowser();
	browser = launched.browser;
	context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addCookies([{
		name: 'auth_token',
		value: session.token,
		url: new URL(config.baseUrl).origin,
		sameSite: 'Lax'
	}]);
	await context.addInitScript(({ token }) => {
		localStorage.setItem('auth_token', token);
		localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false }));
	}, { token: session.token });
	const page = await context.newPage();
	const pageErrors = [];
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector('.editor-type-chip', { timeout: 20000 });
	const chip = page.locator('.editor-type-chip');
	check('b4.chip-loads-api-type', (await chip.innerText()).trim() === base.diagram_type, `chip=${(await chip.innerText()).trim()}`);

	// Menu route: Ekstra is the fifth menu group in the existing registry.
	await page.locator('.editor-menu-trigger').nth(4).click();
	await page.waitForSelector('.editor-menu-dropdown', { timeout: 10000 });
	await page.locator('.editor-menu-item').filter({ hasText: 'Jenis diagram: Sequence' }).first().click();
	check('b4.menu-chips-to-sequence', (await chip.innerText()).trim() === 'sequence', `chip=${(await chip.innerText()).trim()}`);
	await page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const afterMenu = await waitForDocument((doc) => doc.diagram_type === 'sequence' && doc.version > base.version);
	check('b4.menu-save-persists', afterMenu.diagram_type === 'sequence', `version=${afterMenu.version} type=${afterMenu.diagram_type}`);

	// DSL route: edit only the @meta header so the old canvas is untouched.
	await page.keyboard.press('Control+Shift+D');
	const code = page.locator('.editor-dsl-code');
	await code.waitFor({ timeout: 15000 });
	const currentDsl = await code.inputValue();
	const nextDsl = currentDsl.replace(/^@\w+\s+"?[^"]+"?/, `@erd "${afterMenu.title}"`);
	check('b4.dsl-header-edited', nextDsl !== currentDsl && nextDsl.startsWith(`@erd "${afterMenu.title}"`), nextDsl.split('\n')[0]);
	await code.fill(nextDsl);
	await page.locator('.editor-dsl-action.is-accent').click();
	await page.waitForFunction(() => document.querySelector('.editor-type-chip')?.textContent?.trim() === 'erd', null, { timeout: 15000 });
	check('b4.dsl-chips-to-erd', (await chip.innerText()).trim() === 'erd', `chip=${(await chip.innerText()).trim()}`);
	await page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	const afterDsl = await waitForDocument((doc) => doc.diagram_type === 'erd' && doc.version > afterMenu.version);
	check('b4.dsl-save-persists', afterDsl.diagram_type === 'erd', `version=${afterDsl.version} type=${afterDsl.diagram_type}`);
	check('b4.dsl-does-not-add-metadata-to-content',
		!('diagram_type' in (afterDsl.content ?? {})) && !('diagram_type' in (afterDsl.view ?? {})),
		'top-level metadata stays out of content/view');

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await chip.waitFor({ timeout: 20000 });
	check('b4.refresh-keeps-chip', (await chip.innerText()).trim() === 'erd', `chip=${(await chip.innerText()).trim()}`);
	await code.waitFor({ timeout: 15000 });
	check('b4.refresh-keeps-dsl-header', (await code.inputValue()).startsWith(`@erd "${afterDsl.title}"`), 'DSL round-trips after refresh');
	const refreshed = await getDocument();
	check('b4.refresh-keeps-api-type', refreshed.diagram_type === 'erd' && refreshed.version === afterDsl.version,
		`version=${refreshed.version} type=${refreshed.diagram_type}`);
	check('b4.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
} catch (error) {
	check('b4.run', false, String(error).slice(0, 400));
} finally {
	if (context) await context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
	if (original && auth.Authorization) {
		try {
			await putDocument({
				content: original.content,
				view: original.view,
				title: original.title,
				diagram_type: original.diagram_type
			});
		} catch {
			// Best effort: keeps the local seed repeatable across runs.
		}
	}
}

const result = summary();
writeFileSync(new URL('b4-diagram-type-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B4 diagram type E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
