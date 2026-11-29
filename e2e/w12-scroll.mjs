// W12 real-browser proof: one content scroller, fixed shell/sidebar,
// non-overlapping settings header/nav, bounded tail, and working anchors.
// Measurements are authoritative; screenshots are never used as assertions.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const resultsFile = fileURLToPath(new URL('./w12-scroll-results.json', import.meta.url));
const evidenceFile = fileURLToPath(new URL('./w12-scroll-evidence.json', import.meta.url));
const checks = [];
const evidence = [];
const consoleErrors = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

async function api(path, { method = 'GET', body, token } = {}) {
	const response = await fetch(`${config.apiUrl}${path}`, {
		method,
		headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const raw = await response.text();
	if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
	return raw ? JSON.parse(raw) : null;
}

const session = await api('/auth/login', { method: 'POST', body: { identifier: config.email, password: config.password } });
if (!session.token) throw new Error('login tidak mengembalikan token');
const workspacePayload = await api('/workspaces?per_page=50', { token: session.token });
const workspaces = Array.isArray(workspacePayload) ? workspacePayload : (workspacePayload?.data ?? []);
const workspaceId = workspaces[0]?.id;
if (!workspaceId) throw new Error('workspace E2E tidak tersedia');

const baseViewports = [
	{ name: '1920x930', width: 1920, height: 930 },
	{ name: '1366x768', width: 1366, height: 768 },
	{ name: '1024x768', width: 1024, height: 768 },
	{ name: '768x1024', width: 768, height: 1024 },
	{ name: '375x812', width: 375, height: 812 }
];
const scales = [1, 1.25, 1.5];
const themes = ['dark', 'light'];
const pages = [
	{ key: 'settings', path: '/settings', ready: '.settings-sections .setting-row' },
	{ key: 'dashboard', path: '/dashboard', ready: '.app-page-title' },
	{ key: 'team', path: '/team', ready: '.app-page-title' },
	{ key: 'workspace', path: `/workspace/${workspaceId}`, ready: '.app-page-title' }
];
const sections = ['profil', 'tampilan', 'editor', 'kolaborasi', 'ekspor', 'akun', 'data', 'tentang'];

const { browser } = await launchBrowser();
try {
	for (const theme of themes) {
		for (const scale of scales) {
			const context = await browser.newContext({ viewport: { width: 1920, height: 930 }, deviceScaleFactor: 1 });
			await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
			await context.addInitScript(({ token, themeValue }) => {
				localStorage.setItem('auth_token', token);
				localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme: themeValue, autoSave: false }));
			}, { token: session.token, themeValue: theme });
			try {
				for (const viewport of baseViewports) {
					const width = Math.round(viewport.width / scale);
					const height = Math.round(viewport.height / scale);
					for (const pageInfo of pages) {
						const page = await context.newPage();
						await page.setViewportSize({ width, height });
						const caseId = `${pageInfo.key}/${viewport.name}@${scale}x/${theme}`;
						page.on('console', (message) => {
							if (message.type() === 'error') consoleErrors.push(`${caseId}: ${message.text()}`);
						});
						page.on('pageerror', (error) => consoleErrors.push(`${caseId}: ${error.message || error}`));
						try {
							await page.goto(`${origin}${pageInfo.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
							await page.locator(pageInfo.ready).first().waitFor({ state: 'visible', timeout: 30000 });
							await page.evaluate(() => document.fonts.ready);
							await page.waitForTimeout(120);

							const initial = await page.evaluate(() => {
								const rect = (el) => {
									if (!el) return null;
									const r = el.getBoundingClientRect();
									return {
										x: Math.round(r.x), y: Math.round(r.y),
										width: Math.round(r.width), height: Math.round(r.height),
										right: Math.round(r.right), bottom: Math.round(r.bottom)
									};
								};
								const intersects = (a, b) => Boolean(a && b && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom);
								const doc = document.scrollingElement;
								const main = document.querySelector('.page-main');
								const sidebar = document.querySelector('aside.app-sidebar');
								const userBlock = document.querySelector('.app-user-block');
								const header = document.querySelector('.settings-header') || document.querySelector('.page-header');
								const description = document.querySelector('.settings-header .app-page-description');
								const nav = document.querySelector('.settings-nav');
								const rows = Array.from(document.querySelectorAll('.settings-sections .setting-row'));
								const storageNote = document.querySelector('.settings-storage-note');
								const chain = [];
								for (let el = main; el; el = el.parentElement) {
									const style = getComputedStyle(el);
									const canScroll = el.scrollHeight > el.clientHeight + 1;
									chain.push({
										tag: el.tagName.toLowerCase(),
										className: String(el.className || '').slice(0, 100),
										overflowY: style.overflowY,
										overflowX: style.overflowX,
										height: style.height,
										minHeight: style.minHeight,
										scrollHeight: el.scrollHeight,
										clientHeight: el.clientHeight,
										canScroll
									});
								}
								return {
									viewport: { width: innerWidth, height: innerHeight },
									doc: { scrollHeight: doc.scrollHeight, clientHeight: doc.clientHeight, scrollTop: doc.scrollTop, scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth },
									chain,
									contentScrollers: chain.filter((item) => item.canScroll && ['auto', 'scroll'].includes(item.overflowY) && item.tag !== 'html'),
									sidebar: rect(sidebar),
									userBlock: rect(userBlock),
									main: rect(main),
									header: rect(header),
									description: rect(description),
									nav: rect(nav),
									firstRow: rect(rows[0]),
									lastRow: rect(rows[rows.length - 1]),
									storageNote: rect(storageNote),
									rowCount: rows.length,
									overlaps: {
										descriptionNav: intersects(rect(description), rect(nav)),
										navFirstRow: intersects(rect(nav), rect(rows[0])),
										storageDescription: intersects(rect(storageNote), rect(description)),
										storageFirstRow: intersects(rect(storageNote), rect(rows[0]))
									}
								};
							});

							// Late-rendered setting rows can grow the scroller after the
							// first jump. Keep pinning to the bottom until it settles so
							// the tail is measured at the real end of the content.
							await page.waitForFunction(() => {
								const main = document.querySelector('.page-main');
								if (!main) return false;
								const before = main.scrollTop;
								main.scrollTop = main.scrollHeight;
								return Math.abs(main.scrollTop - before) <= 1 && main.scrollTop + main.clientHeight >= main.scrollHeight - 1;
							}, null, { timeout: 10000 }).catch(() => {});
							await page.waitForTimeout(100);
							const bottom = await page.evaluate(() => {
								const main = document.querySelector('.page-main');
								const rows = Array.from(document.querySelectorAll('.settings-sections .setting-row'));
								const last = rows[rows.length - 1];
								const rect = (el) => {
									if (!el) return null;
									const r = el.getBoundingClientRect();
									return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
								};
								return {
									mainScrollTop: Math.round(main.scrollTop),
									mainScrollHeight: main.scrollHeight,
									mainClientHeight: main.clientHeight,
									sidebar: rect(document.querySelector('aside.app-sidebar')),
									userBlock: rect(document.querySelector('.app-user-block')),
									main: rect(main),
									header: rect(document.querySelector('.settings-header') || document.querySelector('.page-header')),
									nav: rect(document.querySelector('.settings-nav')),
									lastRow: rect(last),
									gapAfterLastRow: last ? Math.round(main.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
									docScrollTop: Math.round(document.scrollingElement.scrollTop)
								};
							});

							await page.evaluate(() => window.scrollTo(0, 10000));
							await page.waitForTimeout(80);
							const windowScroll = await page.evaluate(() => {
								const rect = (el) => {
									if (!el) return null;
									const r = el.getBoundingClientRect();
									return { y: Math.round(r.y), bottom: Math.round(r.bottom), height: Math.round(r.height) };
								};
								return {
									docScrollTop: Math.round(document.scrollingElement.scrollTop),
									shellY: Math.round(document.querySelector('.page-shell').getBoundingClientRect().y),
									sidebar: rect(document.querySelector('aside.app-sidebar')),
									userBlock: rect(document.querySelector('.app-user-block'))
								};
							});
							await page.evaluate(() => window.scrollTo(0, 0));

							check(`w12.${caseId}.document-does-not-scroll`, initial.doc.scrollHeight <= initial.doc.clientHeight + 1 && windowScroll.docScrollTop <= 1,
								{ doc: initial.doc, windowScroll });
							check(`w12.${caseId}.one-content-scroller`, initial.contentScrollers.length <= 1
								&& (pageInfo.key !== 'settings' || initial.contentScrollers.length === 1),
								{ expected: pageInfo.key === 'settings' ? 1 : '0 atau 1', actual: initial.contentScrollers.length, chain: initial.chain });
							check(`w12.${caseId}.sidebar-fixed`, initial.sidebar.y === 0 && initial.sidebar.height === initial.viewport.height
								&& bottom.sidebar.y === 0 && bottom.sidebar.height === initial.viewport.height
								&& windowScroll.sidebar.y === 0 && windowScroll.sidebar.height === initial.viewport.height,
							{ viewport: initial.viewport, before: initial.sidebar, afterContentScroll: bottom.sidebar, afterWindowScroll: windowScroll.sidebar });
							check(`w12.${caseId}.account-block-visible`, initial.userBlock.bottom <= initial.viewport.height + 1
								&& bottom.userBlock.bottom <= initial.viewport.height + 1
								&& windowScroll.userBlock.bottom <= initial.viewport.height + 1,
							{ before: initial.userBlock, afterContentScroll: bottom.userBlock, afterWindowScroll: windowScroll.userBlock, viewport: initial.viewport });
							check(`w12.${caseId}.no-horizontal-overflow`, initial.doc.scrollWidth <= initial.doc.clientWidth + 1,
								{ scrollWidth: initial.doc.scrollWidth, clientWidth: initial.doc.clientWidth });
							if (pageInfo.key === 'settings') {
								check(`w12.${caseId}.no-header-overlap`, !initial.overlaps.descriptionNav && !initial.overlaps.navFirstRow
									&& !initial.overlaps.storageDescription && !initial.overlaps.storageFirstRow
									&& initial.description.bottom <= initial.header.bottom + 1,
								{ header: initial.header, description: initial.description, nav: initial.nav, firstRow: initial.firstRow, storageNote: initial.storageNote, overlaps: initial.overlaps });
								check(`w12.${caseId}.bounded-tail`, bottom.gapAfterLastRow !== null && bottom.gapAfterLastRow >= -1 && bottom.gapAfterLastRow <= 64
									&& bottom.lastRow.bottom <= bottom.main.bottom + 1,
								{ gap: bottom.gapAfterLastRow, lastRow: bottom.lastRow, main: bottom.main, scrollTop: bottom.mainScrollTop });

								const anchorStates = [];
								for (const id of sections) {
									await page.evaluate(() => {
										document.querySelector('.page-main').scrollTop = 0;
										history.replaceState(null, '', location.pathname);
									});
									try {
										await page.locator(`[data-testid="settings-nav-${id}"]`).click({ timeout: 3000 });
									} catch (error) {
										anchorStates.push({ id, error: String(error.message || error).split('\n')[0] });
										continue;
									}
									await page.waitForTimeout(420);
									const state = await page.evaluate((sectionId) => {
										const main = document.querySelector('.page-main');
										const header = document.querySelector('.settings-header');
										const nav = document.querySelector('.settings-nav');
										const section = document.querySelector(`#pengaturan-${sectionId}`);
										const active = document.querySelector(`.settings-nav [data-testid="settings-nav-${sectionId}"]`);
										const stickyNav = getComputedStyle(nav).position === 'sticky';
										const rect = (el) => el.getBoundingClientRect();
										const intersects = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
										return {
											hash: location.hash,
											active: active?.getAttribute('aria-current') === 'true' || active?.classList.contains('is-active'),
											sectionTop: Math.round(rect(section).top),
											obscured: intersects(rect(section), rect(header)) || intersects(rect(section), rect(nav)),
											stickyNav,
											boundary: Math.round(stickyNav
												? Math.max(header.getBoundingClientRect().bottom, nav.getBoundingClientRect().bottom)
												: header.getBoundingClientRect().bottom),
											scrollMarginTop: getComputedStyle(section).scrollMarginTop,
											scrollTop: Math.round(main.scrollTop)
										};
									}, id);
									anchorStates.push({ id, ...state });
								}
								const anchorsOk = anchorStates.every((state) => state.hash === `#pengaturan-${state.id}`
									&& state.active && !state.obscured && state.sectionTop >= 0 && state.scrollTop >= 0);
								check(`w12.${caseId}.section-anchors`, anchorsOk, anchorStates);
							}
							evidence.push({ caseId, viewport: initial.viewport, scale, theme, page: pageInfo.key, initial, bottom, windowScroll });
						} finally {
							await page.close();
						}
					}
				}
			} finally {
				await context.close();
			}
		}
	}
} finally {
	await browser.close();
}

check('w12.no-console-errors', consoleErrors.length === 0, consoleErrors.slice(0, 20));
const passed = checks.filter((item) => item.status === 'pass').length;
const failed = checks.length - passed;
mkdirSync(fileURLToPath(new URL('./export-debug/', import.meta.url)), { recursive: true });
writeFileSync(resultsFile, `${JSON.stringify({ passed, failed, checks }, null, 2)}\n`);
writeFileSync(evidenceFile, `${JSON.stringify(evidence, null, 2)}\n`);
console.log(`W12 browser test: ${passed} pass, ${failed} fail`);
if (failed > 0) process.exitCode = 1;
