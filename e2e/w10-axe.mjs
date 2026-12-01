// W10: automated WCAG 2.1 A/AA audit with axe-core on real pages in both
// themes and at the four supported viewport widths. Results are written to a
// git-ignored JSON artifact; serious/critical violations fail the gate.
import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, loadE2EEnv } from './env.mjs';

const resultFile = new URL('w10-axe-results.json', import.meta.url);
const checks = [];
const scans = [];
const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 400)
});

const { browser, config } = await launchBrowser();
const origin = new URL(config.baseUrl).origin;
const routes = [
	{ path: '/', width: 375, theme: 'light', label: 'landing-mobile-light' },
	{ path: '/', width: 1440, theme: 'dark', label: 'landing-desktop-dark' },
	{ path: '/login', width: 1280, theme: 'light', label: 'login-light' },
	{ path: '/register', width: 1280, theme: 'dark', label: 'register-dark' },
	{ path: '/settings', width: 375, theme: 'light', label: 'settings-mobile-light' },
	{ path: '/settings', width: 1440, theme: 'dark', label: 'settings-desktop-dark' },
	{ path: '/editor/demo', width: 1440, theme: 'light', label: 'editor-light' },
	{ path: '/editor/demo', width: 375, theme: 'dark', label: 'editor-mobile-dark' }
];

// ADM-3: /admin ikut dipindai. Token admin development hanya dipakai di
// memori; kata sandi tidak pernah ditulis ke artefak atau keluaran.
let adminToken = null;
if (process.env.E2E_BACKEND === '1') {
	const backend = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
	if (backend.apiUrl && backend.adminEmail && backend.adminPassword) {
		try {
			const response = await fetch(`${backend.apiUrl}/auth/login`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ identifier: backend.adminEmail, password: backend.adminPassword })
			});
			const payload = await response.json().catch(() => null);
			adminToken = response.ok ? (payload?.token || payload?.data?.token || null) : null;
		} catch {
			adminToken = null;
		}
	}
	check('w10.admin.token', !!adminToken, adminToken ? 'token admin development tersedia' : 'gagal login admin development');
	if (adminToken) {
		routes.push({ path: '/admin', width: 1440, theme: 'light', label: 'admin-desktop-light', token: adminToken });
		routes.push({ path: '/admin', width: 375, theme: 'dark', label: 'admin-mobile-dark', token: adminToken });
	}
}

try {
	for (const route of routes) {
		const context = await browser.newContext({ viewport: { width: route.width, height: 900 } });
		if (route.token) {
			await context.addCookies([{ name: 'auth_token', value: route.token, url: origin, sameSite: 'Lax' }]);
		}
		await context.addInitScript(({ theme, token }) => {
			localStorage.setItem('user_settings', JSON.stringify({ theme }));
			if (token) localStorage.setItem('auth_token', token);
		}, { theme: route.theme, token: route.token });
		const page = await context.newPage();
		const consoleErrors = [];
		const pageErrors = [];
		page.on('console', (message) => {
			if (message.type() === 'error') consoleErrors.push(message.text());
		});
		page.on('pageerror', (error) => pageErrors.push(String(error)));

		try {
			await page.goto(`${origin}${route.path}`, { waitUntil: 'networkidle', timeout: 60000 });
			if (route.path === '/editor/demo') {
				await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 20000 });
			}
			if (route.path === '/admin') {
				await page.getByTestId('admin-overview').waitFor({ state: 'visible', timeout: 20000 });
			}
			// Framer Motion fades auth chrome and mobile editor chrome in; scan
			// only after those transitions settle so axe sees final colours.
			await page.waitForTimeout(1000);

			const appliedTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'dark');
			check(`w10.theme.${route.label}`, appliedTheme === route.theme, `expected=${route.theme} actual=${appliedTheme}`);

			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			check(`w10.overflow.${route.label}`, overflow <= 1, `overflow=${overflow}px`);

			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			const blocking = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
			const other = results.violations.filter((violation) => !['serious', 'critical'].includes(violation.impact));
			scans.push({
				route: route.label,
				path: route.path,
				width: route.width,
				theme: route.theme,
				passes: results.passes.length,
				incomplete: results.incomplete.length,
				violations: results.violations.map((violation) => ({
					id: violation.id,
					impact: violation.impact || 'minor',
					help: violation.help,
					nodes: violation.nodes.length,
					details: violation.nodes.slice(0, 12).map((node) => ({
						target: node.target,
						html: String(node.html || '').slice(0, 300),
						summary: String(node.failureSummary || '').slice(0, 300)
					}))
				}))
			});
			check(`w10.axe.${route.label}`, blocking.length === 0,
				`seriousOrCritical=${blocking.length} other=${other.length} ids=${blocking.map((item) => item.id).join(',')}`);
			check(`w10.console.${route.label}`, consoleErrors.length === 0 && pageErrors.length === 0,
				`consoleErrors=${consoleErrors.length} pageErrors=${pageErrors.length}`);
		} catch (error) {
			check(`w10.scan.${route.label}`, false, String(error?.message || error));
		}
		await context.close();
	}
} finally {
	await browser.close();
}

const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	skipped: 0,
	violations: scans.reduce((total, scan) => total + scan.violations.length, 0),
	scans,
	checks
});

writeFileSync(resultFile, JSON.stringify(summary(), null, 2));
const passed = checks.filter((item) => item.status === 'pass').length;
const failed = checks.filter((item) => item.status === 'fail').length;
console.log(`W10 axe audit: ${passed} pass, ${failed} fail`);
if (failed) process.exitCode = 1;
