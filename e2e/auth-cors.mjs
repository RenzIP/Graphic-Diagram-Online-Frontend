// Real-browser regression guard for the CORS bug that made login/register
// fail with "TypeError: Failed to fetch" when the backend only allowed one
// frontend port. Both local origins must reach the same 8081 backend.
// Credentials are read from .env.e2e.backend and are never printed.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('auth-cors-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 400)
});
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	skipped: checks.filter((item) => item.status === 'skip').length,
	checks
});

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
if (!config.apiUrl || !config.email || !config.password) {
	for (const port of [3000, 3001]) {
		check(`auth.cors.${port}`, 'skip', 'set E2E_API_URL, E2E_EMAIL and E2E_PASSWORD in .env.e2e.backend');
	}
	writeFileSync(resultFile, JSON.stringify(summary(), null, 2));
	console.log(`Auth CORS browser test: ${checks.filter((item) => item.status === 'skip').length} skip`);
	process.exit(0);
}

const { browser } = await launchBrowser();
const fetchErrors = (messages) => messages.filter((text) => /Failed to fetch|CORS|Access-Control/i.test(text));

for (const port of [3000, 3001]) {
	const origin = `http://localhost:${port}`;
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
	const page = await context.newPage();
	const consoleErrors = [];
	const pageErrors = [];
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	page.on('pageerror', (error) => pageErrors.push(String(error)));

	try {
		await page.goto(`${origin}/login`, { waitUntil: 'networkidle', timeout: 60000 });
		await page.getByTestId('login-identifier').fill(config.email);
		await page.getByTestId('login-password').fill(config.password);
		await Promise.all([
			page.waitForURL((url) => !/\/login$/.test(url.pathname), { timeout: 20000 }),
			page.getByTestId('login-submit').click()
		]);
		const path = new URL(page.url()).pathname;
		const loginFetchErrors = fetchErrors(consoleErrors);
		check(`auth.cors.login.${port}`, path === '/dashboard' && loginFetchErrors.length === 0 && pageErrors.length === 0,
			`path=${path} fetchErrors=${loginFetchErrors.length} pageErrors=${pageErrors.length}`);

		// A duplicate email is rejected with 422 without creating an account.
		// The point is that the request reaches the backend at all from this origin.
		await page.goto(`${origin}/register`, { waitUntil: 'networkidle', timeout: 60000 });
		await page.getByTestId('register-name').fill('Cors Check');
		await page.getByTestId('register-username').fill('cors-check');
		await page.getByTestId('register-email').fill(config.email);
		await page.getByTestId('register-password').fill(config.password);
		await page.getByTestId('register-confirm').fill(config.password);
		await page.getByTestId('register-agreement').check();
		await page.getByTestId('register-submit').click();
		await page.waitForTimeout(1200);
		const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
		const registerFetchErrors = fetchErrors(consoleErrors);
		check(`auth.cors.register.${port}`, /422|validasi|validation|gagal|error|terdaftar/i.test(body) && registerFetchErrors.length === 0,
			`requestReachedBackend=${/422|validasi|validation|gagal|error|terdaftar/i.test(body)} fetchErrors=${registerFetchErrors.length}`);
	} catch (error) {
		check(`auth.cors.${port}`, false, String(error?.message || error));
	}
	await context.close();
}

await browser.close();
writeFileSync(resultFile, JSON.stringify(summary(), null, 2));
const passed = checks.filter((item) => item.status === 'pass').length;
const failed = checks.filter((item) => item.status === 'fail').length;
console.log(`Auth CORS browser test: ${passed} pass, ${failed} fail`);
if (failed) process.exitCode = 1;
