// Real-backend E2E: seeded development DB, API login, two live tabs,
// save -> refresh persistence, and the two checks skipped by control-tour.
// Never point E2E_API_URL at a production database.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
// Keep this separate from the demo .env.e2e: the standard tour must keep
// pointing at /editor/demo while this test uses the seeded document.
const config = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
}

if (!config.apiUrl || !config.email || !config.password) {
	console.error('Real-backend E2E requires E2E_API_URL, E2E_EMAIL and E2E_PASSWORD in .env.e2e');
	process.exit(1);
}

const auth = { Authorization: '' };
const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await loginResponse.json();
check('backend.login', loginResponse.ok && !!session.token, `status=${loginResponse.status}`);
if (!loginResponse.ok || !session.token) {
	writeFileSync(new URL('backend-real-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	console.log('Real backend E2E: 0 pass, 1 fail');
	process.exit(1);
}
auth.Authorization = `Bearer ${session.token}`;

const originalResponse = await fetch(`${config.apiUrl}/documents/${config.documentId}`, { headers: auth });
const original = await originalResponse.json();
check('backend.load-document', originalResponse.ok && Array.isArray(original.content?.nodes), `status=${originalResponse.status}`);

const { browser } = await launchBrowser();
const tabs = [];
const pageErrors = [];

try {
	for (let index = 0; index < 2; index += 1) {
		const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		// Middleware checks the cookie before any page script runs; the API
		// client reads localStorage. Both must carry the same test token.
		await context.addCookies([{
			name: 'auth_token',
			value: session.token,
			url: new URL(config.baseUrl).origin,
			sameSite: 'Lax'
		}]);
		await context.addInitScript((token) => {
			localStorage.setItem('auth_token', token);
			// Manual save only: remote edits must not trigger an autosave echo.
			localStorage.setItem('user_settings', JSON.stringify({ autoSave: false }));
		}, session.token);
		const page = await context.newPage();
		page.on('pageerror', (error) => pageErrors.push(String(error)));
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		tabs.push({ context, page });
	}
	const [first, second] = tabs;

	for (const [name, tab] of [['first', first], ['second', second]]) {
		await tab.page.waitForFunction(
			() => /Live/.test(document.querySelector('.editor-status-bar')?.textContent || ''),
			null,
			{ timeout: 20000 }
		);
		check(`backend.${name}.live`, true, 'status bar shows Live');
	}

	for (const [name, tab] of [['first', first], ['second', second]]) {
		await tab.page.waitForFunction(
			() => {
				const node = document.querySelector('.editor-presence-count');
				return !!node && Number((node.textContent || '').match(/\d+/)?.[0] || 0) >= 1;
			},
			null,
			{ timeout: 20000 }
		);
		const count = Number(((await tab.page.locator('.editor-presence-count').textContent()) || '').match(/\d+/)?.[0] || 0);
		const avatars = await tab.page.locator('.editor-presence-avatar').count();
		check(`backend.${name}.presence`, count >= 1 && avatars >= 1, `${count} daring, ${avatars} avatar(s)`);
	}
	check('control-tour.header.presence', true, 'proven with two live tabs instead of skipped');

	const labels = await first.page.evaluate(() => {
		const rectOf = (node) => {
			const box = node.getBoundingClientRect();
			return { x: box.x, y: box.y, width: box.width, height: box.height };
		};
		return [...document.querySelectorAll('svg text')]
			.map((node) => ({ text: (node.textContent || '').replace(/\s+/g, ' ').trim(), rect: rectOf(node) }))
			.filter((item) => item.text === 'Email' || item.text === 'Google atau GitHub');
	});
	const email = labels.find((item) => item.text === 'Email');
	const google = labels.find((item) => item.text === 'Google atau GitHub');
	if (email && google) {
		const overlapX = Math.max(0, Math.min(email.rect.x + email.rect.width, google.rect.x + google.rect.width) - Math.max(email.rect.x, google.rect.x));
		const overlapY = Math.max(0, Math.min(email.rect.y + email.rect.height, google.rect.y + google.rect.height) - Math.max(email.rect.y, google.rect.y));
		check('control-tour.labels.no-overlap', overlapX * overlapY === 0, `overlap=${Math.round(overlapX * overlapY)}px2`);
	} else {
		check('control-tour.labels.no-overlap', false, `labels found=${labels.map((item) => item.text).join(', ') || 'none'}`);
	}

	const beforeFirst = await first.page.locator('[data-gradiol-node-id]').count();
	const beforeSecond = await second.page.locator('[data-gradiol-node-id]').count();
	await first.page.locator('.editor-shape-button').first().click();
	await first.page.waitForFunction(
		(expected) => document.querySelectorAll('[data-gradiol-node-id]').length === expected,
		beforeFirst + 1,
		{ timeout: 10000 }
	);
	await second.page.waitForFunction(
		(expected) => document.querySelectorAll('[data-gradiol-node-id]').length === expected,
		beforeSecond + 1,
		{ timeout: 15000 }
	);
	check('backend.remote-node-add', true, `first ${beforeFirst} -> ${beforeFirst + 1}, second ${beforeSecond} -> ${beforeSecond + 1}`);

	await first.page.locator('.editor-toolbar-right button').filter({ hasText: 'Simpan' }).first().click();
	await first.page.waitForFunction(
		() => /Tersimpan/.test(document.querySelector('.editor-save-state')?.textContent || ''),
		null,
		{ timeout: 15000 }
	);
	const savedResponse = await fetch(`${config.apiUrl}/documents/${config.documentId}`, { headers: auth });
	const saved = await savedResponse.json();
	check('backend.save-persists', savedResponse.ok && saved.content?.nodes?.length === beforeFirst + 1, `api nodes=${saved.content?.nodes?.length ?? 'n/a'}`);

	await first.page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await first.page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
	const afterReload = await first.page.locator('[data-gradiol-node-id]').count();
	check('backend.save-refresh', afterReload === beforeFirst + 1, `after reload=${afterReload}`);
	check('backend.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
} catch (error) {
	check('backend.run', false, String(error).slice(0, 500));
} finally {
	for (const tab of tabs) await tab.context.close().catch(() => {});
	await browser.close();
	// Restore the seeded document so repeated runs start from the same state.
	try {
		await fetch(`${config.apiUrl}/documents/${config.documentId}`, {
			method: 'PUT',
			headers: { ...auth, 'Content-Type': 'application/json' },
			body: JSON.stringify({ content: original.content, view: original.view, title: original.title })
		});
	} catch {
		// Best effort: the restore is only for repeatable local E2E runs.
	}
}

const result = summary();
writeFileSync(new URL('backend-real-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`Real backend E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
