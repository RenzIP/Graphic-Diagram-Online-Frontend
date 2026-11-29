// S0 local experiment: isolate which root height/overflow lock removes
// the duplicate document scroller. Diagnostic only, not part of the gate.
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const response = await fetch(`${config.apiUrl}/auth/login`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await response.json();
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
	const read = () => page.evaluate(() => ({
		doc: document.scrollingElement.scrollHeight,
		client: document.scrollingElement.clientHeight,
		htmlHeight: getComputedStyle(document.documentElement).height,
		htmlOverflow: getComputedStyle(document.documentElement).overflowY,
		bodyHeight: getComputedStyle(document.body).height,
		bodyOverflow: getComputedStyle(document.body).overflowY,
		shellHeight: getComputedStyle(document.querySelector('.page-shell')).height
	}));
	const candidates = await page.evaluate(() => Array.from(document.querySelectorAll('*'))
		.map((el) => {
			const r = el.getBoundingClientRect();
			const style = getComputedStyle(el);
			return {
				tag: el.tagName.toLowerCase(),
				cls: String(el.className || '').slice(0, 70),
				top: Math.round(r.top),
				bottom: Math.round(r.bottom),
				scrollHeight: el.scrollHeight,
				clientHeight: el.clientHeight,
				position: style.position,
				overflowY: style.overflowY,
				offsetParent: el.offsetParent?.tagName?.toLowerCase() || null
			};
		})
		.filter((item) => item.bottom > 1200 || item.scrollHeight > 1200)
		.slice(0, 40));
	console.log('candidates', JSON.stringify(candidates));
	console.log('baseline', JSON.stringify(await read()));
	const scrollerDetails = await page.evaluate(() => Array.from(document.querySelectorAll('*'))
		.filter((el) => el.scrollHeight > el.clientHeight + 1)
		.map((el) => {
			const ancestors = [];
			for (let p = el.parentElement; p; p = p.parentElement) {
				const s = getComputedStyle(p);
				if (s.overflowY !== 'visible') ancestors.push(`${p.tagName.toLowerCase()}.${String(p.className || '').slice(0, 40)}:${s.overflowY}`);
			}
			return {
				tag: el.tagName.toLowerCase(),
				cls: String(el.className || '').slice(0, 60),
				sh: el.scrollHeight,
				ch: el.clientHeight,
				top: Math.round(el.getBoundingClientRect().top),
				ancestors
			};
		}).slice(0, 20));
	console.log('scrollers', JSON.stringify(scrollerDetails));
	const lowElements = await page.evaluate(() => Array.from(document.querySelectorAll('input, [tabindex], button, a, textarea, select'))
		.map((el) => {
			const r = el.getBoundingClientRect();
			const s = getComputedStyle(el);
			return {
				tag: el.tagName.toLowerCase(),
				cls: String(el.className || '').slice(0, 50),
				id: el.id,
				testId: el.getAttribute('data-testid'),
				top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height),
				position: s.position,
				offsetParent: el.offsetParent ? `${el.offsetParent.tagName.toLowerCase()}.${String(el.offsetParent.className || '').slice(0, 40)}` : null
			};
		})
		.filter((item) => item.bottom > 3300)
		.slice(0, 20));
	console.log('lowElements', JSON.stringify(lowElements));
	const lowInput = await page.evaluate(() => {
		const el = Array.from(document.querySelectorAll('input')).find((node) => node.getBoundingClientRect().bottom > 3300);
		if (!el) return null;
		const chain = [];
		for (let p = el; p; p = p.parentElement) {
			const s = getComputedStyle(p);
			chain.push(`${p.tagName.toLowerCase()}.${String(p.className || '').slice(0, 60)} pos=${s.position}`);
			if (chain.length > 8) break;
		}
		return { html: el.outerHTML.slice(0, 500), chain };
	});
	console.log('lowInput', JSON.stringify(lowInput));
	await page.evaluate(() => { document.querySelector('.settings-layout').style.display = 'none'; });
	console.log('layout hidden', JSON.stringify(await read()));
	await page.evaluate(() => { document.querySelector('.settings-layout').style.display = ''; document.querySelector('aside.app-sidebar').style.display = 'none'; });
	console.log('sidebar hidden', JSON.stringify(await read()));
	await page.evaluate(() => { document.querySelector('aside.app-sidebar').style.display = ''; document.querySelector('.page-main').style.overflow = 'hidden'; });
	console.log('main hidden', JSON.stringify(await read()));
	await page.evaluate(() => { document.documentElement.style.height = '100%'; });
	console.log('html 100%', JSON.stringify(await read()));
	await page.evaluate(() => { document.body.style.height = '100%'; document.body.style.overflow = 'hidden'; });
	console.log('body 100% hidden', JSON.stringify(await read()));
	await page.evaluate(() => { document.documentElement.style.overflow = 'hidden'; });
	console.log('html hidden', JSON.stringify(await read()));
	await context.close();
} finally {
	await browser.close();
}
