// C7: bukti terukur untuk micro-polish landing/dashboard. Setiap bagian
// memakai browser sungguhan (Edge headless lewat e2e/env.mjs) dan menulis
// hasilnya ke e2e/c7-polish-results.json. Tidak ada akun nyata yang dipakai:
// bagian dashboard memakai akun kosong yang dibuat lewat API development dan
// dihapus sesudahnya bila skrip membuatnya.
import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { greetingName, greetingPart } from '../lib/web/microPolish.js';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const resultFile = new URL('c7-polish-results.json', import.meta.url);
const checks = [];
const check = (id, pass, detail = '') => {
	checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 400) });
	if (!pass) console.error(`GAGAL ${id}: ${detail}`);
};

const themes = [
	{ label: 'gelap', value: 'dark' },
	{ label: 'terang', value: 'light' }
];
const widths = [375, 1440];

function watch(page, label) {
	const errors = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(String(error?.message || error)));
	return () => errors;
}

async function contextFor(browser, theme) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript((themeValue) => {
		const stored = JSON.parse(localStorage.getItem('user_settings') || '{}');
		localStorage.setItem('user_settings', JSON.stringify({ ...stored, schemaVersion: 1, theme: themeValue }));
	}, theme.value);
	return context;
}

async function waitTheme(page, theme) {
	await page.waitForFunction((expected) => {
		const actual = document.documentElement.getAttribute('data-theme');
		return expected === 'light' ? actual === 'light' : actual === null;
	}, theme.value, { timeout: 20000 });
}

const { browser, config } = await launchBrowser();
const origin = new URL(config.baseUrl).origin;

// Bagian dashboard memakai akun uji backend DEVELOPMENT (bukan akun nyata).
// Dokumen sementara dibuat hanya bila akun tidak punya dokumen, lalu dihapus.
const backend = loadE2EEnv(process.env.E2E_BACKEND_ENV_FILE || new URL('../.env.e2e.backend', import.meta.url));
let temporaryDocumentId = null;
let temporaryWorkspaceId = null;

async function api(path, { method = 'GET', body, token } = {}) {
	const headers = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;
	const response = await fetch(`${backend.apiUrl}${path}`, {
		method,
		headers,
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const raw = await response.text();
	const payload = raw ? JSON.parse(raw) : null;
	if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
	return payload;
}

async function dashboardToken() {
	if (!backend.apiUrl || !backend.email || !backend.password) return null;
	const payload = await api('/auth/login', { method: 'POST', body: { identifier: backend.email, password: backend.password } });
	return payload?.token || payload?.data?.token || null;
}

async function ensureDocument(token) {
	const documents = await api('/documents/recent?limit=50', { token });
	const list = Array.isArray(documents) ? documents : (documents?.data ?? []);
	if (list.length) return;
	const spaces = await api('/workspaces?per_page=50', { token });
	const workspaceList = Array.isArray(spaces) ? spaces : (spaces?.data ?? []);
	let workspaceId = workspaceList[0]?.id ?? null;
	if (!workspaceId) {
		const created = await api('/workspaces', { method: 'POST', token, body: { name: `C7 Sementara ${Date.now()}`, description: 'Workspace uji micro-polish, dihapus setelahnya.' } });
		temporaryWorkspaceId = created?.id ?? created?.data?.id ?? null;
		workspaceId = temporaryWorkspaceId;
	}
	const document = await api('/documents', { method: 'POST', token, body: { workspace_id: workspaceId, title: `C7 Sementara ${Date.now()}`, diagram_type: 'flowchart' } });
	temporaryDocumentId = document?.id ?? document?.data?.id ?? null;
}

async function dashboardContext(theme, token, options = {}) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
	if (token) await context.addCookies([{ name: 'auth_token', value: token, url: origin, sameSite: 'Lax' }]);
	await context.addInitScript(({ themeValue, authToken }) => {
		if (authToken) localStorage.setItem('auth_token', authToken);
		const stored = JSON.parse(localStorage.getItem('user_settings') || '{}');
		localStorage.setItem('user_settings', JSON.stringify({ ...stored, schemaVersion: 1, theme: themeValue }));
		// Catat setiap nilai angka statistik agar bukti animasi terukur, bukan
		// sekadar "terlihat naik".
		window.__metricSamples = [];
		document.addEventListener('DOMContentLoaded', () => {
			const record = () => {
				const nodes = document.querySelectorAll('[data-countup-value]');
				if (!nodes.length) return;
				window.__metricSamples.push({
					values: [...nodes].map((node) => Number(node.getAttribute('data-countup-value'))),
					animating: document.querySelectorAll('[data-countup-animating="true"]').length > 0
				});
			};
			const timer = setInterval(record, 16);
			setTimeout(() => clearInterval(timer), 6000);
		});
	}, { themeValue: theme.value, authToken: token });
	return context;
}

try {
	// ---- 1. Tekstur noise hero -------------------------------------------
	for (const theme of themes) {
		const context = await contextFor(browser, theme);
		try {
			const page = await context.newPage();
			const consoleErrors = watch(page, `hero.${theme.label}`);
			await page.goto(`${origin}/`, { waitUntil: 'networkidle', timeout: 60000 });
			await waitTheme(page, theme);
			const texture = page.getByTestId('landing-hero-texture');
			await texture.waitFor({ state: 'attached', timeout: 20000 });
			const measured = await page.evaluate(() => {
				const el = document.querySelector('[data-testid="landing-hero-texture"]');
				const hero = document.querySelector('[data-testid="landing-hero"]');
				const content = hero?.querySelector('.landing-container');
				const style = getComputedStyle(el);
				const contentStyle = content ? getComputedStyle(content) : null;
				const textureBox = el.getBoundingClientRect();
				const heroBox = hero.getBoundingClientRect();
				return {
					opacity: Number(style.opacity),
					pointerEvents: style.pointerEvents,
					color: style.color,
					zIndex: Number(style.zIndex),
					contentZIndex: contentStyle ? Number(contentStyle.zIndex) : null,
					mask: style.maskImage || style.webkitMaskImage || 'none',
					ariaHidden: el.getAttribute('aria-hidden'),
					focusable: el.getAttribute('focusable'),
					covers: Math.abs(textureBox.width - heroBox.width) < 2 && Math.abs(textureBox.height - heroBox.height) < 2,
					turbulence: el.querySelectorAll('feTurbulence').length,
					textOverlap: (() => {
						const heading = hero.querySelector('h1');
						if (!heading) return null;
						const headingBox = heading.getBoundingClientRect();
						return !(headingBox.bottom < textureBox.top || headingBox.top > textureBox.bottom);
					})()
				};
			});
			check(`c7a.hero.opacity.${theme.label}`, measured.opacity > 0.015 && measured.opacity <= 0.03, `opacity=${measured.opacity}`);
			check(`c7a.hero.pointer.${theme.label}`, measured.pointerEvents === 'none', measured.pointerEvents);
			check(`c7a.hero.stack.${theme.label}`, measured.zIndex < measured.contentZIndex, `texture=${measured.zIndex} content=${measured.contentZIndex}`);
			check(`c7a.hero.mask.${theme.label}`, measured.mask && measured.mask !== 'none', String(measured.mask).slice(0, 80));
			check(`c7a.hero.svg.${theme.label}`, measured.turbulence === 1 && measured.ariaHidden === 'true' && measured.focusable === 'false',
				`feTurbulence=${measured.turbulence} aria-hidden=${measured.ariaHidden} focusable=${measured.focusable}`);
			check(`c7a.hero.covers.${theme.label}`, measured.covers, 'lapisan noise menutup seluruh kotak hero');
			check(`c7a.hero.token-color.${theme.label}`, measured.color === (theme.value === 'light' ? 'rgb(18, 18, 18)' : 'rgb(236, 235, 231)'),
				`color=${measured.color}`);

			// Axe hanya pada hero: kontras teks di atas tekstur tetap AA.
			const axe = await new AxeBuilder({ page })
				.include('[data-testid="landing-hero"]')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			const blocking = axe.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
			check(`c7a.hero.axe.${theme.label}`, blocking.length === 0,
				`serious/critical=${blocking.length} ids=${blocking.map((item) => item.id).join(',')}`);
			check(`c7a.hero.console.${theme.label}`, consoleErrors().length === 0, consoleErrors().join(' | '));

			for (const width of widths) {
				await page.setViewportSize({ width, height: 900 });
				await page.waitForTimeout(120);
				const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
				check(`c7a.hero.overflow.${width}.${theme.label}`, overflow <= 1, `overflow=${overflow}px`);
			}
		} finally {
			await context.close();
		}
	}
	// ---- 2. Micro-interaction: kemiringan kartu dan angka menghitung --------
	let token = null;
	try {
		token = await dashboardToken();
	} catch (error) {
		check('c7b.token', false, String(error?.message || error));
	}
	if (!token) {
		check('c7b.bagian-dashboard', false, 'butuh E2E_API_URL dan kredensial akun uji backend development');
	} else {
		try {
			await ensureDocument(token);
		} catch (error) {
			check('c7b.dokumen', false, String(error?.message || error));
		}
		for (const theme of themes) {
			const context = await dashboardContext(theme, token);
			try {
				const page = await context.newPage();
				const consoleErrors = watch(page, `dashboard.${theme.label}`);
				await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
				await waitTheme(page, theme);
				await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
				await page.waitForTimeout(1200);

				const animation = await page.evaluate(() => {
					const nodes = [...document.querySelectorAll('[data-countup-value]')];
					const targets = nodes.map((node) => Number(node.getAttribute('data-countup-target')));
					const samples = window.__metricSamples || [];
					const finalValues = nodes.map((node) => Number(node.getAttribute('data-countup-value')));
					const minByColumn = targets.map((target, index) => Math.min(...samples.map((row) => row.values[index] ?? target), target));
					return {
						targets,
						finalValues,
						minByColumn,
						animated: samples.some((row) => row.animating),
						sessions: window.sessionStorage.getItem('gradiol_metric_counted')
					};
				});
				check(`c7b.countup.gerak.${theme.label}`, animation.animated,
					`target=${JSON.stringify(animation.targets)} animating tercatat=${animation.animated}`);
				check(`c7b.countup.akhir.${theme.label}`, animation.finalValues.every((value, index) => value === animation.targets[index]),
					`final=${JSON.stringify(animation.finalValues)} target=${JSON.stringify(animation.targets)}`);
				check(`c7b.countup.sesi.${theme.label}`, animation.sessions === '1', `sessionStorage=${animation.sessions}`);

				// Sekali per sesi: muat ulang tidak memulai lagi dari 0.
				await page.evaluate(() => { window.__metricSamples = []; });
				await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
				await page.getByTestId('dashboard-metrics').waitFor({ state: 'visible', timeout: 30000 });
				await page.waitForTimeout(900);
				const reloadValues = await page.evaluate(() => {
					const nodes = [...document.querySelectorAll('[data-countup-value]')];
					return {
						values: nodes.map((node) => Number(node.getAttribute('data-countup-value'))),
						targets: nodes.map((node) => Number(node.getAttribute('data-countup-target'))),
						samples: window.__metricSamples || []
					};
				});
				const animatedAgain = reloadValues.samples.some((row) => row.animating);
				check(`c7b.countup.tanpa-ulang.${theme.label}`, !animatedAgain && reloadValues.values.every((value, index) => value === reloadValues.targets[index]),
					`nilai=${JSON.stringify(reloadValues.values)} animasi-ulang=${animatedAgain}`);

				// Gulir naik-turun tidak memicu animasi kedua kali.
				await page.evaluate(() => {
					window.__metricSamples = [];
					const main = document.querySelector('.page-main');
					if (main) main.scrollTop = main.scrollHeight;
				});
				await page.waitForTimeout(160);
				await page.evaluate(() => {
					const main = document.querySelector('.page-main');
					if (main) main.scrollTop = 0;
				});
				await page.waitForTimeout(600);
				const afterScroll = await page.evaluate(() => window.__metricSamples || []);
				const stillFinal = await page.evaluate(() => [...document.querySelectorAll('[data-countup-value]')].every((node) => Number(node.getAttribute('data-countup-value')) === Number(node.getAttribute('data-countup-target'))));
				check(`c7b.countup.tanpa-gulir.${theme.label}`, stillFinal && afterScroll.every((row) => !row.animating), `samples=${afterScroll.length}`);

				// Kemiringan kartu: sudut 0,6° dan transisi 180ms.
				const card = page.locator('.dashboard-card').first();
				const templateCard = page.locator('.dashboard-compact-templates .web-template-card').first();
				const tilt = async (locator) => {
					await locator.hover();
					await page.waitForTimeout(260);
					return locator.evaluate((node) => {
						const style = getComputedStyle(node);
						const match = style.transform.match(/^matrix\(([-\d.e]+), ([-\d.e]+),/);
						const degrees = match ? (Math.atan2(Number(match[2]), Number(match[1])) * 180) / Math.PI : 0;
						return { transform: style.transform, degrees, transition: style.transitionDuration };
					});
				};
				if (await card.count()) {
					const hovered = await tilt(card);
					check(`c7b.tilt.kartu.${theme.label}`, Math.abs(hovered.degrees) >= 0.4 && Math.abs(hovered.degrees) <= 1.1,
						`degrees=${hovered.degrees.toFixed(3)} transform=${hovered.transform}`);
					check(`c7b.tilt.transisi.${theme.label}`, /0\.16s|0\.18s/.test(hovered.transition), hovered.transition);
				}
				if (await templateCard.count()) {
					const hoveredTemplate = await tilt(templateCard);
					check(`c7b.tilt.template.${theme.label}`, Math.abs(hoveredTemplate.degrees) >= 0.4 && Math.abs(hoveredTemplate.degrees) <= 1.1,
						`degrees=${hoveredTemplate.degrees.toFixed(3)}`);
				}

				// Ponsel: media (hover: hover) dan >=768px tidak berlaku.
				await page.setViewportSize({ width: 375, height: 800 });
				if (await card.count()) {
					await card.hover();
					await page.waitForTimeout(200);
					const mobile = await card.evaluate((node) => getComputedStyle(node).transform);
					check(`c7b.tilt.mobile.${theme.label}`, mobile === 'none', mobile);
				}
				const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
				check(`c7b.overflow.375.${theme.label}`, overflow <= 1, `overflow=${overflow}px`);
				check(`c7b.console.${theme.label}`, consoleErrors().length === 0, consoleErrors().join(' | '));
			} finally {
				await context.close();
			}
		}

		// Reduced motion: tanpa kemiringan dan angka langsung final.
		const reduced = await dashboardContext(themes[0], token, { reducedMotion: 'reduce' });
		try {
			const page = await reduced.newPage();
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForTimeout(800);
			const card = page.locator('.dashboard-card').first();
			if (await card.count()) {
				await card.hover();
				await page.waitForTimeout(240);
				const transform = await card.evaluate((node) => getComputedStyle(node).transform);
				check('c7b.reduce.tilt', transform === 'none', transform);
			}
			const values = await page.evaluate(() => ({
				animating: document.querySelectorAll('[data-countup-animating="true"]').length,
				items: [...document.querySelectorAll('[data-countup-value]')].map((node) => ({
					value: Number(node.getAttribute('data-countup-value')),
					target: Number(node.getAttribute('data-countup-target'))
				}))
			}));
			check('c7b.reduce.countup', values.animating === 0 && values.items.every((item) => item.value === item.target), JSON.stringify(values));
		} finally {
			await reduced.close();
		}

		// ---- 3. Sparkline di kartu statistik --------------------------------
		// Bagian ini memakai respons jaringan tiruan (route interception) supaya
		// tren 7 hari bisa diuji tanpa menulis data palsu ke akun mana pun.
		const fixtureNow = Date.now();
		const fixtureDay = (offset, hour = 10) => new Date(fixtureNow - offset * 86_400_000 + hour * 3_600_000).toISOString();
		const fixtureDocuments = [
			{ id: '11111111-1111-4111-8111-111111111111', title: 'C7 Fixture A', diagram_type: 'flowchart', workspace_id: 'fixture', workspace_name: 'Fixture', created_at: fixtureDay(2, 0), updated_at: fixtureDay(0) },
			{ id: '22222222-2222-4222-8222-222222222222', title: 'C7 Fixture B', diagram_type: 'erd', workspace_id: 'fixture', workspace_name: 'Fixture', created_at: fixtureDay(2, 4), updated_at: fixtureDay(0) },
			{ id: '33333333-3333-4333-8333-333333333333', title: 'C7 Fixture C', diagram_type: 'usecase', workspace_id: 'fixture', workspace_name: 'Fixture', created_at: fixtureDay(0, 0), updated_at: fixtureDay(0) }
		];
		const sparkContext = await dashboardContext(themes[0], token);
		try {
			const page = await sparkContext.newPage();
			const consoleErrors = watch(page, 'sparkline');
			await page.route('**/documents/recent*', (route) => route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({ data: fixtureDocuments })
			}));
			await page.route(/\/documents\/[0-9a-fA-F-]{36}(\?.*)?$/, (route) => route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({ data: { content: { nodes: [], edges: [] }, view: {} } })
			}));
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-metrics').waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForTimeout(500);
			const spark = await page.evaluate(() => {
				const read = (key) => {
					const node = document.querySelector(`[data-testid="dashboard-sparkline-${key}"]`);
					if (!node) return null;
					const path = node.querySelector('path');
					const box = node.getBoundingClientRect();
					// Geometri: garis harus di bawah angka dan di dalam kartu, supaya
					// tidak menimpa angka atau meluber melewati tepi kartu.
					const card = node.closest('[data-testid^="dashboard-metric-"]')?.getBoundingClientRect();
					const number = node.parentElement?.querySelector('strong')?.getBoundingClientRect();
					return {
						aria: node.getAttribute('aria-label'),
						d: path?.getAttribute('d') ?? null,
						width: box.width,
						height: box.height,
						color: getComputedStyle(node).color,
						belowNumber: Boolean(number) && box.top >= number.bottom - 0.5,
						insideCard: Boolean(card) && box.left >= card.left - 0.5 && box.right <= card.right + 0.5 && box.bottom <= card.bottom + 0.5
					};
				};
				return {
					diagram: read('diagram'),
					mingguIni: read('mingguIni'),
					workspace: read('workspace'),
					tipeTerbanyak: read('tipeTerbanyak')
				};
			});
			check('c7c.sparkline.diagram', Boolean(spark.diagram?.d), JSON.stringify(spark.diagram));
			check('c7c.sparkline.minggu', Boolean(spark.mingguIni?.d), JSON.stringify(spark.mingguIni));
			check('c7c.sparkline.metrik-lain', spark.workspace === null && spark.tipeTerbanyak === null, JSON.stringify({ workspace: spark.workspace, tipe: spark.tipeTerbanyak }));
			check('c7c.sparkline.label', /^Tren 7 hari: 3 diagram$/.test(spark.diagram?.aria ?? ''), String(spark.diagram?.aria));
			check('c7c.sparkline.ukuran', spark.diagram?.width === 72 && spark.diagram?.height === 18, `${spark.diagram?.width}x${spark.diagram?.height}`);
			check('c7c.sparkline.posisi', spark.diagram?.belowNumber === true && spark.mingguIni?.belowNumber === true, JSON.stringify({ diagram: spark.diagram?.belowNumber, minggu: spark.mingguIni?.belowNumber }));
			check('c7c.sparkline.sisa-kartu', spark.diagram?.insideCard === true && spark.mingguIni?.insideCard === true, JSON.stringify({ diagram: spark.diagram?.insideCard, minggu: spark.mingguIni?.insideCard }));
			check('c7c.sparkline.overflow', await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, 'tanpa overflow horizontal');
			const axe = await new AxeBuilder({ page })
				.include('[data-testid="dashboard-metrics"]')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			const blocking = axe.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
			check('c7c.sparkline.axe', blocking.length === 0, `serious/critical=${blocking.length}`);

			// Tanpa data cukup: satu dokumen saja tidak boleh menggambar tren.
			await page.unroute('**/documents/recent*');
			await page.route('**/documents/recent*', (route) => route.fulfill({
				status: 200,
				contentType: 'application/json',
				body: JSON.stringify({ data: [fixtureDocuments[2]] })
			}));
			await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-metrics').waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForTimeout(400);
			const hidden = await page.evaluate(() => ({
				total: document.querySelectorAll('.dashboard-sparkline').length,
				svgs: [...document.querySelectorAll('.dashboard-sparkline')].map((node) => node.getAttribute('data-testid'))
			}));
			check('c7c.sparkline.tanpa-data', hidden.total === 0, JSON.stringify(hidden));
			check('c7c.sparkline.console', consoleErrors().length === 0, consoleErrors().join(' | '));
		} finally {
			await sparkContext.close();
		}

		// ---- 4. Sapaan personal menurut jam lokal browser --------------------
		// Jam dibaca dari halaman dan dibandingkan dengan fungsi murni yang sama
		// supaya asersi tidak bergantung pada jam mesin uji (batas jam boleh
		// bergeser satu langkah karena waktu berjalan saat uji).
		let profile = null;
		try {
			profile = await api('/auth/me', { token });
		} catch (error) {
			check('c7d.profil', false, String(error?.message || error));
		}
		const profileUser = profile?.data?.user ?? profile?.user ?? profile?.data ?? profile ?? null;
		const expectedName = greetingName(profileUser);
		for (const theme of themes) {
			const context = await dashboardContext(theme, token);
			try {
				const page = await context.newPage();
				const consoleErrors = watch(page, `sapaan.${theme.label}`);
				await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
				await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
				const header = page.getByTestId('dashboard-greeting');
				await header.waitFor({ state: 'visible', timeout: 20000 });
				await page.waitForFunction(() => document.querySelector('[data-testid="dashboard-greeting"]')?.getAttribute('data-greeting-state') === 'siap', null, { timeout: 15000 });
				const measured = await page.evaluate(() => {
					const node = document.querySelector('[data-testid="dashboard-greeting"]');
					const title = node?.closest('h1');
					return {
						hour: new Date().getHours(),
						text: node?.textContent?.trim() ?? '',
						inHeading: Boolean(title),
						headingTag: title?.tagName ?? null,
						emptyState: document.querySelector('[data-testid="dashboard-empty-greeting"]')?.textContent?.trim() ?? null,
						overflow: document.documentElement.scrollWidth - window.innerWidth
					};
				});
				const allowed = new Set([greetingPart(measured.hour), greetingPart((measured.hour + 23) % 24), greetingPart((measured.hour + 1) % 24)]);
				const part = measured.text.split(',')[0];
				check(`c7d.sapaan.jam.${theme.label}`, allowed.has(part), `jam=${measured.hour} teks="${measured.text}"`);
				check(`c7d.sapaan.nama.${theme.label}`, Boolean(expectedName) && measured.text === `${part}, ${expectedName}`, `diharapkan nama="${expectedName}" teks="${measured.text}"`);
				check(`c7d.sapaan.judul.${theme.label}`, measured.inHeading && measured.headingTag === 'H1', `h1=${measured.inHeading} tag=${measured.headingTag}`);
				check(`c7d.sapaan.kosong.${theme.label}`, measured.emptyState === null || /^(Selamat|Halo)/.test(measured.emptyState), String(measured.emptyState));
				check(`c7d.sapaan.overflow.${theme.label}`, measured.overflow <= 1, `overflow=${measured.overflow}px`);
				const axe = await new AxeBuilder({ page }).include('.dashboard-header').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
				const blocking = axe.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
				check(`c7d.sapaan.axe.${theme.label}`, blocking.length === 0, `serious/critical=${blocking.length}`);
				check(`c7d.sapaan.console.${theme.label}`, consoleErrors().length === 0, consoleErrors().join(' | '));
			} finally {
				await context.close();
			}
		}

		// Tamu: sapaan tetap muncul tanpa nama (tidak ada koma atau nama karangan).
		const guestContext = await contextFor(browser, themes[0]);
		try {
			const page = await guestContext.newPage();
			const consoleErrors = watch(page, 'sapaan.tamu');
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-empty').waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForFunction(() => document.querySelector('[data-testid="dashboard-empty-greeting"]')?.getAttribute('data-greeting-state') === 'siap', null, { timeout: 15000 });
			const guest = await page.evaluate(() => ({
				hour: new Date().getHours(),
				header: document.querySelector('[data-testid="dashboard-greeting"]')?.textContent?.trim() ?? '',
				empty: document.querySelector('[data-testid="dashboard-empty-greeting"]')?.textContent?.trim() ?? '',
				emptyHeading: document.querySelector('[data-testid="dashboard-empty-greeting"]')?.closest('h2')?.tagName ?? null,
				headingCount: document.querySelectorAll('h1').length
			}));
			const guestAllowed = new Set([greetingPart(guest.hour), greetingPart((guest.hour + 23) % 24), greetingPart((guest.hour + 1) % 24)]);
			check('c7d.tamu.tanpa-nama', !guest.header.includes(',') && !guest.empty.includes(',') && guestAllowed.has(guest.header.split(',')[0]), `header="${guest.header}" empty="${guest.empty}"`);
			check('c7d.tamu.dua-tempat', guest.empty === guest.header && guest.emptyHeading === 'H2', `empty="${guest.empty}" tag=${guest.emptyHeading}`);
			check('c7d.tamu.satu-h1', guest.headingCount === 1, `h1=${guest.headingCount}`);
			check('c7d.tamu.console', consoleErrors().length === 0, consoleErrors().join(' | '));
		} finally {
			await guestContext.close();
		}

		// ---- 5. Transisi halaman dashboard ↔ editor -----------------------------
		// Animasi diperiksa dari deklarasi CSS + efek yang benar-benar terpasang
		// (bukan "terlihat halus"), termasuk jalur navigasi sungguhan.
		const readTransition = async (page) => page.evaluate((name) => {
			const el = document.querySelector(`[data-testid="page-transition"]`);
			if (!el) return { found: false };
			const style = getComputedStyle(el);
			const box = el.getBoundingClientRect();
			let keyframes = null;
			for (const sheet of document.styleSheets) {
				let rules = [];
				try {
					rules = [...sheet.cssRules];
				} catch {
					continue;
				}
				const found = rules.find((rule) => rule.type === CSSRule.KEYFRAMES_RULE && rule.name === name);
				if (found) {
					keyframes = [...found.cssRules].map((step) => ({
						keyText: step.keyText,
						opacity: step.style.opacity,
						transform: step.style.transform
					}));
					break;
				}
			}
			return {
				found: true,
				animationName: style.animationName,
				duration: style.animationDuration,
				easing: style.animationTimingFunction,
				background: style.backgroundColor,
				inside: el.textContent.trim().length > 0 || el.children.length > 0,
				childElements: el.children.length,
				height: Math.round(box.height),
				width: Math.round(box.width),
				keyframes
			};
		}, 'pageTransitionIn');

		const assertTransition = (prefix, info, expectName = true) => {
			if (expectName) {
				check(`${prefix}.nama`, info.found && info.animationName === 'pageTransitionIn', `animationName=${info.animationName}`);
				check(`${prefix}.durasi`, info.duration === '0.15s', `duration=${info.duration}`);
				check(`${prefix}.gerak`, JSON.stringify(info.keyframes) === JSON.stringify([
					{ keyText: '0%', opacity: '0', transform: 'translateY(4px)' },
					{ keyText: '100%', opacity: '1', transform: 'none' }
				]), JSON.stringify(info.keyframes));
			} else {
				check(`${prefix}.mati`, info.found && info.animationName === 'none', `animationName=${info.animationName}`);
			}
			check(`${prefix}.isin`, info.inside === true && info.childElements > 0, `children=${info.childElements}`);
		};

		const navContext = await dashboardContext(themes[0], token);
		try {
			const page = await navContext.newPage();
			const consoleErrors = watch(page, 'transisi');
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-grid').waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForTimeout(300);
			const dashboardInfo = await readTransition(page);
			assertTransition('c7e.dashboard', dashboardInfo);
			// Latar pembungkus harus warna kanvas aplikasi, bukan putih kosong.
			const canvasColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
			check('c7e.dashboard.latar', dashboardInfo.background === canvasColor, `wrapper=${dashboardInfo.background} body=${canvasColor}`);

			// Navigasi nyata: klik kartu pertama → editor → kembali ke dashboard.
			const firstCard = page.locator('[data-testid^="dashboard-card-"] .dashboard-card-preview').first();
			await firstCard.click();
			await page.waitForURL(/\/editor\//, { timeout: 30000 });
			await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 30000 });
			const editorInfo = await readTransition(page);
			assertTransition('c7e.editor', editorInfo);
			// Selama animasi berjalan, kanvas sudah ada (tidak ada layar kosong).
			const duringAnimation = await page.evaluate(async () => {
				const el = document.querySelector('[data-testid="page-transition"]');
				const animation = el?.getAnimations?.()[0] ?? null;
				const result = { animation: Boolean(animation), opacity: el ? Number(getComputedStyle(el).opacity) : null, hasCanvas: Boolean(document.querySelector('[data-testid="editor-canvas"]')) };
				if (animation) {
					animation.currentTime = 40;
					result.opacityAt40ms = Number(getComputedStyle(el).opacity);
					result.duringFade = Number(getComputedStyle(el).opacity) < 1;
					animation.finish();
				}
				return result;
			});
			check('c7e.editor.animasi-nyata', duringAnimation.animation === true, JSON.stringify(duringAnimation));
			check('c7e.editor.isi-saat-fade', duringAnimation.hasCanvas === true, JSON.stringify(duringAnimation));
			await page.goBack({ waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
			await page.waitForTimeout(300);
			const backInfo = await readTransition(page);
			assertTransition('c7e.kembali', backInfo);
			const backOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			check('c7e.kembali.overflow', backOverflow <= 1, `overflow=${backOverflow}px`);
			check('c7e.konsol', consoleErrors().length === 0, consoleErrors().join(' | '));
		} finally {
			await navContext.close();
		}

		// prefers-reduced-motion: animasi dimatikan sepenuhnya.
		const reducedContext = await dashboardContext(themes[0], token, { reducedMotion: 'reduce' });
		try {
			const page = await reducedContext.newPage();
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
			const reducedInfo = await readTransition(page);
			assertTransition('c7e.reduced-motion', reducedInfo, false);
		} finally {
			await reducedContext.close();
		}

		// Pengaturan "Kurangi animasi" menimpa preferensi sistem.
		const settingContext = await dashboardContext(themes[0], token);
		try {
			const page = await settingContext.newPage();
			await page.addInitScript(() => {
				const stored = JSON.parse(localStorage.getItem('user_settings') || '{}');
				localStorage.setItem('user_settings', JSON.stringify({ ...stored, schemaVersion: 1, reducedMotion: true }));
			});
			await page.goto(`${origin}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
			await page.getByTestId('dashboard-grid').or(page.getByTestId('dashboard-empty')).first().waitFor({ state: 'visible', timeout: 30000 });
			const settingInfo = await readTransition(page);
			assertTransition('c7e.kurangi-animasi', settingInfo, false);
		} finally {
			await settingContext.close();
		}
	}
} finally {
	// Bersihkan dokumen/workspace sementara yang dibuat skrip ini saja.
	if (temporaryDocumentId) {
		try { await api(`/documents/${temporaryDocumentId}`, { method: 'DELETE', token: await dashboardToken() }); } catch { /* dilaporkan lewat hasil */ }
	}
	if (temporaryWorkspaceId) {
		try { await api(`/workspaces/${temporaryWorkspaceId}`, { method: 'DELETE', token: await dashboardToken() }); } catch { /* dilaporkan lewat hasil */ }
	}
	await browser.close();
}


const summary = {
	dibuat: new Date().toISOString(),
	asal: origin,
	total: checks.length,
	pass: checks.filter((item) => item.status === 'pass').length,
	fail: checks.filter((item) => item.status === 'fail').length,
	checks
};
writeFileSync(resultFile, `${JSON.stringify(summary, null, 2)}\n`);
console.log(`C7 polish: ${summary.pass} pass, ${summary.fail} fail`);
if (summary.fail) process.exitCode = 1;
