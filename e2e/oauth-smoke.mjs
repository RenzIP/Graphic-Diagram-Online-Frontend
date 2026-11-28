// OAuth smoke E2E: the provider redirect must carry a non-empty client id and
// an exact callback on the SAME backend port the frontend was built against.
// It never prints or records credentials — only presence and port are checked.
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

if (!config.apiUrl) {
	console.error('OAuth smoke requires E2E_API_URL pointing at the dev backend');
	writeFileSync(new URL('oauth-smoke-results.json', import.meta.url), `${JSON.stringify(summary(), null, 2)}\n`);
	process.exit(1);
}

const apiOrigin = new URL(config.apiUrl).origin;
const expectedPort = new URL(config.apiUrl).port || '80';

function inspectRedirect(location, provider, host) {
	const url = new URL(location);
	const query = url.searchParams;
	const callback = new URL(query.get('redirect_uri') || '');
	return {
		hostOk: url.host === host,
		clientIdPresent: !!query.get('client_id'),
		statePresent: !!query.get('state'),
		callbackPathOk: callback.pathname === `/api/auth/${provider}/callback`,
		callbackPortOk: callback.port === expectedPort
	};
}

let browser = null;
try {
	for (const [provider, host] of [['google', 'accounts.google.com'], ['github', 'github.com']]) {
		const response = await fetch(`${apiOrigin}/api/auth/${provider}`, { redirect: 'manual' });
		const location = response.headers.get('location') || '';
		check(`oauth.${provider}.redirect-status`, response.status === 302 || response.status === 307, `status=${response.status}`);
		if (!location) {
			check(`oauth.${provider}.client-id`, false, 'no Location header');
			continue;
		}
		const result = inspectRedirect(location, provider, host);
		check(`oauth.${provider}.provider-host`, result.hostOk, `host matched=${result.hostOk}`);
		check(`oauth.${provider}.client-id`, result.clientIdPresent, `client_id present=${result.clientIdPresent}`);
		check(`oauth.${provider}.state`, result.statePresent, `state present=${result.statePresent}`);
		check(`oauth.${provider}.callback-path`, result.callbackPathOk, `path matched=${result.callbackPathOk}`);
		check(`oauth.${provider}.callback-port`, result.callbackPortOk,
			`callback port matched=${result.callbackPortOk} (expected ${expectedPort || 'default'})`);
	}

	// Browser check: the actual login button must navigate to that backend,
	// not to a hard-coded 8080 or production URL. A fresh page per provider
	// avoids the shared `loading` flag disabling the second button after the
	// first navigation. Provider-side consent is an external step and is not
	// asserted here — only the URL the frontend builds is under test.
	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext();
	const loginUrl = `${new URL(config.baseUrl).origin}/login`;
	for (const [provider, host] of [['google', 'accounts.google.com'], ['github', 'github.com']]) {
		const page = await context.newPage();
		const captured = [];
		page.on('request', (request) => {
			if (/accounts\.google\.com|github\.com/.test(request.url())) captured.push(request.url());
		});
		await page.goto(loginUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.locator('.auth-oauth').filter({ hasText: provider === 'google' ? 'Google' : 'GitHub' }).first().click();
		await new Promise((resolve) => setTimeout(resolve, 800));
		const navigation = captured.find((value) => value.includes(host));
		check(`oauth.${provider}.button-target`, !!navigation && inspectRedirect(navigation, provider, host).callbackPortOk,
			navigation ? `provider navigation captured, callback port matched=${inspectRedirect(navigation, provider, host).callbackPortOk}` : 'no provider navigation captured');
		await page.close();
	}
	await context.close();
} catch (error) {
	check('oauth.run', false, String(error).slice(0, 500));
} finally {
	if (browser) await browser.close().catch(() => {});
}

const result = summary();
writeFileSync(new URL('oauth-smoke-results.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(`OAuth smoke E2E: ${result.passed} pass, ${result.failed} fail`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
