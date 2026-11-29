// S1 local probe: inspect computed geometry of the settings header.
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const login = await fetch(`${config.apiUrl}/auth/login`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await login.json();
const { browser } = await launchBrowser();
try {
	const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
	await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
	await context.addInitScript(({ token }) => {
		localStorage.setItem('auth_token', token);
		localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme: 'dark', autoSave: false }));
	}, { token: session.token });
	const page = await context.newPage();
	await page.goto(`${origin}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('.settings-sections .setting-row').first().waitFor({ state: 'visible' });
	console.log(JSON.stringify(await page.evaluate(() => {
		const header = document.querySelector('.settings-header');
		const title = header.querySelector('h1');
		const desc = header.querySelector('p');
		const info = (el) => {
			const r = el.getBoundingClientRect();
			const s = getComputedStyle(el);
			return {
				rect: { top: r.top, bottom: r.bottom, height: r.height },
				flex: `${s.flexGrow}/${s.flexShrink}/${s.flexBasis}`,
				minHeight: s.minHeight,
				height: s.height,
				padding: s.padding,
				margin: s.margin,
				alignSelf: s.alignSelf,
				overflow: s.overflow
			};
		};
		const main = document.querySelector('.page-main');
		return { header: info(header), title: info(title), desc: info(desc), main: info(main) };
	}), null, 2));
	await context.close();
} finally {
	await browser.close();
}
