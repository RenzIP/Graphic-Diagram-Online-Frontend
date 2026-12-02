// C7: bukti terukur untuk micro-polish landing/dashboard. Setiap bagian
// memakai browser sungguhan (Edge headless lewat e2e/env.mjs) dan menulis
// hasilnya ke e2e/c7-polish-results.json. Tidak ada akun nyata yang dipakai:
// bagian dashboard memakai akun kosong yang dibuat lewat API development dan
// dihapus sesudahnya bila skrip membuatnya.
import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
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
} finally {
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
