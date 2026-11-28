// W2 nyata-browser: landing memakai DSL serializer, jangkar, tab, FAQ,
// menu seluler, delapan template, responsif 375/768/1024/1440, dark/light.
import { writeFileSync } from 'node:fs';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const checks = [];
const resultFile = new URL('w2-landing-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	checks
});

const config = loadE2EEnv();
const origin = new URL(config.baseUrl).origin;
const pageErrors = [];
const consoleErrors = [];
let browser = null;

async function overflowAt(page, width, height = 900) {
	await page.setViewportSize({ width, height });
	await page.waitForTimeout(120);
	return page.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth
	}));
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript(() => {
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const page = await context.newPage();
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	await page.goto(`${origin}/`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForSelector('[data-testid="landing-features"]', { timeout: 20000 });

	check('w2.title', (await page.title()).includes('GraDiOl'), await page.title());
	const meta = await page.evaluate(() => ({
		description: document.querySelector('meta[name="description"]')?.content || '',
		ogTitle: document.querySelector('meta[property="og:title"]')?.content || '',
		lang: document.documentElement.lang
	}));
	check('w2.metadata', meta.lang === 'id' && meta.description.includes('kolaborasi langsung') && meta.ogTitle.includes('GraDiOl'), JSON.stringify(meta));
	check('w2.satu-h1', (await page.locator('h1').count()) === 1, `h1=${await page.locator('h1').count()}`);

	const nav = await page.evaluate(() => [...document.querySelectorAll('.landing-nav-links a')].map((item) => item.getAttribute('href')));
	check('w2.nav-jangkar', ['#fitur', '#cara', '#template', '#faq'].every((href) => nav.includes(href)), nav.join(','));
	for (const id of ['fitur', 'cara', 'template', 'faq']) {
		check(`w2.bagian-${id}`, (await page.locator(`#${id}`).count()) === 1, `section #${id}`);
	}

	const featureCount = await page.locator('[data-testid="landing-features"] > article').count();
	check('w2.enam-fitur', featureCount === 6, `fitur=${featureCount}`);
	const templateCards = page.locator('[data-testid="landing-templates"] > a');
	check('w2.delapan-template', (await templateCards.count()) === 8, `template=${await templateCards.count()}`);
	const templates = await templateCards.evaluateAll((items) => items.map((item) => ({
		href: item.getAttribute('href'),
		svg: !!item.querySelector('svg.diagram-thumbnail'),
		label: item.getAttribute('aria-label') || item.textContent
	})));
	check('w2.template-thumbnail', templates.every((item) => item.svg && item.href?.startsWith('/dashboard?template=') && item.label?.startsWith('Buka template:')), JSON.stringify(templates.map((item) => item.href)));

	await page.getByTestId('dsl-tab-dsl').click();
	await page.getByTestId('dsl-source').waitFor({ state: 'visible' });
	const dslText = await page.locator('[data-testid="dsl-source"] pre').innerText();
	check('w2.dsl-asli', dslText.startsWith('@flowchart "Alur checkout"') && dslText.includes('"Keranjang" -> "Periksa pembayaran" : Lanjut'), dslText.split('\n')[0]);
	await page.getByTestId('dsl-tab-kanvas').click();
	check('w2.tab-kanvas', await page.getByTestId('dsl-canvas').isVisible(), 'kanvas kembali tampil');

	const firstFaq = page.getByTestId('faq-trigger-0');
	const secondFaq = page.getByTestId('faq-trigger-1');
	check('w2.faq-awal', (await firstFaq.getAttribute('aria-expanded')) === 'true' && (await secondFaq.getAttribute('aria-expanded')) === 'false', 'FAQ awal');
	await secondFaq.click();
	check('w2.faq-beralih', (await secondFaq.getAttribute('aria-expanded')) === 'true' && (await firstFaq.getAttribute('aria-expanded')) === 'false', 'FAQ beralih');
	await secondFaq.click();
	check('w2.faq-tutup', (await secondFaq.getAttribute('aria-expanded')) === 'false', 'FAQ dapat ditutup');

	const heroColumns = await page.locator('.landing-hero-grid').evaluate((element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length);
	check('w2.hero-dua-kolom', heroColumns === 2, `kolom=${heroColumns}`);
	const bodyText = (await page.locator('body').innerText()).toLowerCase();
	const banned = ['visual speed', 'collaboration built', 'production-grade', 'hybrid workflow', 'create workspace', 'checkout flow'];
	check('w2.satu-bahasa', !banned.some((text) => bodyText.includes(text)), banned.filter((text) => bodyText.includes(text)).join(',') || 'bersih');

	for (const width of [1440, 1024, 768, 375]) {
		const measured = await overflowAt(page, width);
		check(`w2.tanpa-overflow-${width}`, measured.scrollWidth <= measured.clientWidth + 1, `${measured.scrollWidth}/${measured.clientWidth}`);
	}

	await page.setViewportSize({ width: 375, height: 812 });
	const menuButton = page.getByTestId('landing-menu-button');
	check('w2.menu-mobile-terlihat', await menuButton.isVisible(), 'tombol menu');
	await menuButton.click();
	check('w2.menu-mobile-terbuka', await page.getByTestId('landing-mobile-menu').isVisible(), 'drawer');
	await page.locator('[data-testid="landing-mobile-menu"] a[href="#faq"]').click();
	check('w2.menu-mobile-tertutup', (await page.getByTestId('landing-mobile-menu').count()) === 0 && page.url().endsWith('#faq'), page.url());

	await context.close();
	const light = await browser.newContext({ viewport: { width: 1024, height: 800 } });
	await light.addInitScript(() => {
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'light', schemaVersion: 1 }));
	});
	const lightPage = await light.newPage();
	lightPage.on('pageerror', (error) => pageErrors.push(String(error)));
	lightPage.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	await lightPage.goto(`${origin}/`, { waitUntil: 'networkidle', timeout: 60000 });
	const theme = await lightPage.evaluate(() => document.documentElement.getAttribute('data-theme'));
	check('w2.mode-terang', theme === 'light', `data-theme=${theme}`);
	const lightOverflow = await overflowAt(lightPage, 375);
	check('w2.terang-tanpa-overflow', lightOverflow.scrollWidth <= lightOverflow.clientWidth + 1, `${lightOverflow.scrollWidth}/${lightOverflow.clientWidth}`);
	await light.close();

	check('w2.console-bersih', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | ') || '0 error');
	check('w2.pageerror-bersih', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | ') || '0 error');
} catch (error) {
	check('w2.fatal', false, String(error?.message || error).slice(0, 500));
} finally {
	if (browser) await browser.close();
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	console.log(`W2 landing: ${summary().passed}/${summary().total} lulus, ${summary().failed} gagal`);
	if (summary().failed > 0) process.exitCode = 1;
}
