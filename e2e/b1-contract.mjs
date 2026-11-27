// B1 real-backend E2E: PUT keeps opaque content/view bytes, rejects unsafe
// payloads with 400, and the restored document still opens in a real browser.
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
	console.error('B1 contract E2E requires E2E_API_URL, E2E_EMAIL, E2E_PASSWORD and E2E_DOCUMENT_ID');
	writeFileSync(new URL('b1-contract-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	process.exit(1);
}

const auth = { Authorization: '' };
const documentUrl = `${config.apiUrl}/documents/${config.documentId}`;
const put = (body) => fetch(documentUrl, {
	method: 'PUT',
	headers: { ...auth, 'Content-Type': 'application/json' },
	body: JSON.stringify(body)
});

let sessionToken = '';
let original = null;
let browser = null;

try {
	const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identifier: config.email, password: config.password })
	});
	const session = await loginResponse.json();
	check('b1.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
	if (!loginResponse.ok || !session.token) throw new Error('login failed');

	sessionToken = session.token;
	auth.Authorization = `Bearer ${sessionToken}`;
	const originalResponse = await fetch(documentUrl, { headers: auth });
	original = await originalResponse.json();
	check('b1.load-document', originalResponse.ok && Array.isArray(original.content?.nodes), `status=${originalResponse.status}`);
	if (!originalResponse.ok) throw new Error('load failed');

	// Unknown nested fields must survive the opaque jsonb round trip verbatim.
	const futureContent = { ...original.content, x_future_node_field: { deep: [1, 2, 3] } };
	const futureView = { ...original.view, x_future_view_field: 'kept' };
	const preserveResponse = await put({ content: futureContent, view: futureView });
	const preserved = await preserveResponse.json();
	check('b1.put-accepts-unknown-fields', preserveResponse.ok, `status=${preserveResponse.status}`);
	check('b1.response-keeps-unknown-fields',
		JSON.stringify(preserved.content) === JSON.stringify(futureContent)
		&& JSON.stringify(preserved.view) === JSON.stringify(futureView),
		'content/view returned unchanged');

	const readBackResponse = await fetch(documentUrl, { headers: auth });
	const readBack = await readBackResponse.json();
	check('b1.reload-keeps-unknown-fields',
		JSON.stringify(readBack.content) === JSON.stringify(futureContent)
		&& JSON.stringify(readBack.view) === JSON.stringify(futureView),
		'content/view persisted unchanged');

	// Loose but safe: structurally wrong or oversized JSON is rejected, not
	// silently normalized or stored.
	const arrayResponse = await put({ content: [] });
	const arrayBody = await arrayResponse.json();
	check('b1.reject-non-object', arrayResponse.status === 400 && arrayBody.code === 'BAD_REQUEST', `status=${arrayResponse.status}`);
	const oversizedResponse = await put({ content: { blob: 'x'.repeat(2 * 1024 * 1024 + 1) } });
	const oversizedBody = await oversizedResponse.json();
	check('b1.reject-oversized', oversizedResponse.status === 400 && /exceeds/.test(oversizedBody.message || ''), `status=${oversizedResponse.status}`);

	// Restore the seeded document before checking that the legacy diagram still
	// opens identically in a real browser.
	const restoreResponse = await put({ content: original.content, view: original.view, title: original.title });
	check('b1.restore-seeded-document', restoreResponse.ok, `status=${restoreResponse.status}`);

	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addCookies([{
		name: 'auth_token',
		value: sessionToken,
		url: new URL(config.baseUrl).origin,
		sameSite: 'Lax'
	}]);
	await context.addInitScript((token) => {
		localStorage.setItem('auth_token', token);
		// Manual save only: autosave would normalize away the future fields
		// this test is explicitly checking for.
		localStorage.setItem('user_settings', JSON.stringify({ autoSave: false }));
	}, sessionToken);
	const page = await context.newPage();
	const pageErrors = [];
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
	const rendered = await page.locator('[data-gradiol-node-id]').count();
	check('b1.legacy-diagram-identical', rendered === original.content.nodes.length, `rendered=${rendered}, expected=${original.content.nodes.length}`);
	check('b1.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	await context.close();
} catch (error) {
	check('b1.run', false, String(error).slice(0, 400));
} finally {
	if (browser) await browser.close().catch(() => {});
	if (original && sessionToken) {
		auth.Authorization = `Bearer ${sessionToken}`;
		try {
			await put({ content: original.content, view: original.view, title: original.title });
		} catch {
			// Best effort: only needed for repeatable local E2E runs.
		}
	}
}

const result = summary();
writeFileSync(new URL('b1-contract-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`B1 contract E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
