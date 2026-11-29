// S0 local diagnostic only: measure the real app shell before changing layout.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const loginResponse = await fetch(`${config.apiUrl}/auth/login`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identifier: config.email, password: config.password })
});
const session = await loginResponse.json();
if (!loginResponse.ok || !session.token) throw new Error('login gagal untuk probe S0');

const { browser } = await launchBrowser();
const out = [];
try {
	for (const theme of ['dark', 'light']) {
		const context = await browser.newContext({ viewport: { width: 1920, height: 930 }, deviceScaleFactor: 1 });
		await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
		await context.addInitScript(({ token, themeValue }) => {
			localStorage.setItem('auth_token', token);
			localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme: themeValue, autoSave: false }));
		}, { token: session.token, themeValue: theme });
		const page = await context.newPage();
		const errors = [];
		page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
		page.on('pageerror', (error) => errors.push(error.message || String(error)));
		await page.goto(`${origin}/settings`, { waitUntil: 'networkidle', timeout: 60000 });
		await page.evaluate(() => document.fonts.ready);
		await page.locator('.settings-sections .setting-row').first().waitFor({ state: 'visible', timeout: 30000 });

		const before = await page.evaluate(() => {
			const box = (el) => {
				if (!el) return null;
				const r = el.getBoundingClientRect();
				return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height), bottom: Math.round(r.bottom) };
			};
			const doc = document.scrollingElement;
			const main = document.querySelector('.page-main');
			const chain = [];
			let node = main;
			while (node) {
				const style = getComputedStyle(node);
				chain.push({
					tag: node.tagName.toLowerCase(),
					className: String(node.className || '').slice(0, 120),
					overflowY: style.overflowY,
					overflowX: style.overflowX,
					height: style.height,
					minHeight: style.minHeight,
					scrollHeight: node.scrollHeight,
					clientHeight: node.clientHeight,
					canScroll: node.scrollHeight > node.clientHeight + 1
				});
				node = node.parentElement;
			}
			const rows = Array.from(document.querySelectorAll('.settings-sections .setting-row'));
			return {
				viewport: { width: innerWidth, height: innerHeight },
				doc: { scrollHeight: doc.scrollHeight, clientHeight: doc.clientHeight, scrollTop: doc.scrollTop },
				html: { overflowY: getComputedStyle(document.documentElement).overflowY, scrollHeight: document.documentElement.scrollHeight, clientHeight: document.documentElement.clientHeight },
				body: { overflowY: getComputedStyle(document.body).overflowY, scrollHeight: document.body.scrollHeight, clientHeight: document.body.clientHeight, height: getComputedStyle(document.body).height },
				chain,
				sidebar: box(document.querySelector('aside.app-sidebar')),
				sidebarScroll: box(document.querySelector('.app-sidebar-scroll')),
				userBlock: box(document.querySelector('.app-user-block')),
				main: box(main),
				header: box(document.querySelector('.settings-header')),
				description: box(document.querySelector('.settings-header .app-page-description')),
				nav: box(document.querySelector('.settings-nav')),
				firstRow: box(rows[0]),
				lastRow: box(rows[rows.length - 1]),
				rowCount: rows.length,
				storageNote: box(document.querySelector('.settings-storage-note')),
				bodyChildren: Array.from(document.body.children).map((el) => ({
					tag: el.tagName.toLowerCase(),
					className: String(el.className || '').slice(0, 120),
					box: box(el),
					scrollHeight: el.scrollHeight,
					clientHeight: el.clientHeight,
					position: getComputedStyle(el).position,
					minHeight: getComputedStyle(el).minHeight,
					height: getComputedStyle(el).height,
					overflowY: getComputedStyle(el).overflowY
				}))
			};
		});

		await page.evaluate(() => {
			const main = document.querySelector('.page-main');
			main.scrollTop = main.scrollHeight;
		});
		await page.waitForTimeout(250);
		const after = await page.evaluate(() => {
			const box = (el) => {
				if (!el) return null;
				const r = el.getBoundingClientRect();
				return { y: Math.round(r.y), bottom: Math.round(r.bottom), height: Math.round(r.height) };
			};
			const main = document.querySelector('.page-main');
			const rows = Array.from(document.querySelectorAll('.settings-sections .setting-row'));
			const last = rows[rows.length - 1];
			return {
				mainScrollTop: Math.round(main.scrollTop),
				mainScrollHeight: main.scrollHeight,
				mainClientHeight: main.clientHeight,
				sidebar: box(document.querySelector('aside.app-sidebar')),
				userBlock: box(document.querySelector('.app-user-block')),
				nav: box(document.querySelector('.settings-nav')),
				description: box(document.querySelector('.settings-header .app-page-description')),
				lastRow: box(last),
				gapAfterLastRow: Math.round(main.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom),
				docScrollTop: Math.round(document.scrollingElement.scrollTop)
			};
		});
		await page.evaluate(() => window.scrollTo(0, 10000));
		await page.waitForTimeout(250);
		const windowScroll = await page.evaluate(() => {
			const box = (el) => {
				if (!el) return null;
				const r = el.getBoundingClientRect();
				return { y: Math.round(r.y), bottom: Math.round(r.bottom) };
			};
			return {
				docScrollTop: Math.round(document.scrollingElement.scrollTop),
				windowScrollY: Math.round(window.scrollY),
				shell: box(document.querySelector('.page-shell')),
				sidebar: box(document.querySelector('aside.app-sidebar')),
				userBlock: box(document.querySelector('.app-user-block')),
				main: box(document.querySelector('.page-main')),
				mainScrollTop: Math.round(document.querySelector('.page-main').scrollTop)
			};
		});
		await page.evaluate(() => window.scrollTo(0, 0));
		out.push({ theme, errors, before, after, windowScroll });
		await context.close();
	}
} finally {
	await browser.close();
}
mkdirSync(fileURLToPath(new URL('./export-debug/', import.meta.url)), { recursive: true });
writeFileSync(fileURLToPath(new URL('./export-debug/x-scroll-probe.json', import.meta.url)), `${JSON.stringify(out, null, 2)}\n`);
for (const item of out) {
	const { before, after } = item;
	console.log(`\n=== ${item.theme} ===`);
	console.log('doc', JSON.stringify(before.doc));
	console.log('body', JSON.stringify(before.body));
	console.log('bodyChildren', JSON.stringify(before.bodyChildren));
	console.log('chain', JSON.stringify(before.chain.map((x) => ({ tag: x.tag, cls: x.className, oy: x.overflowY, can: x.canScroll, sh: x.scrollHeight, ch: x.clientHeight }))));
	console.log('sidebar before', JSON.stringify(before.sidebar), 'after', JSON.stringify(after.sidebar));
	console.log('user before', JSON.stringify(before.userBlock), 'after', JSON.stringify(after.userBlock));
	console.log('desc', JSON.stringify(before.description), 'nav', JSON.stringify(before.nav), 'first', JSON.stringify(before.firstRow));
	console.log('overlap desc-nav', before.nav.y - before.description.bottom, 'nav-first', before.firstRow.y - before.nav.bottom);
	console.log('after', JSON.stringify(after));
	console.log('windowScroll', JSON.stringify(item.windowScroll));
	console.log('errors', JSON.stringify(item.errors));
}
