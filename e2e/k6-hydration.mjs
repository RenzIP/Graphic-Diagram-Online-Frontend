// K6 real-browser test: no hydration warning / dev overlay issue from Minimap.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => {
	if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => pageErrors.push(String(error)));

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(900);

	const state = await page.evaluate(() => {
		const portal = document.querySelector('nextjs-portal');
		const issue = portal?.shadowRoot
			? [...portal.shadowRoot.querySelectorAll('*')]
				.filter((node) => !['STYLE', 'SCRIPT'].includes(node.tagName) && node.children.length === 0)
				.map((node) => (node.textContent || '').replace(/\s+/g, ' ').trim())
				.find((value) => /\bissue(s)?\b/i.test(value)) || null
			: null;
		const rects = [...document.querySelectorAll('.editor-minimap svg rect')];
		const viewportRect = rects[rects.length - 1];
		return {
			issue,
			minimapRects: rects.length,
			viewport: viewportRect ? {
				width: Number(viewportRect.getAttribute('width')),
				height: Number(viewportRect.getAttribute('height'))
			} : null,
			window: { width: window.innerWidth, height: window.innerHeight }
		};
	});

	check('k6.no-dev-overlay-issue', !state.issue, state.issue || 'no issue');
	check('k6.no-hydration-console-error', !consoleErrors.some((text) => /hydrat|server rendered HTML|didn't match/i.test(text)),
		consoleErrors.filter((text) => /hydrat|server rendered HTML|didn't match/i.test(text)).join(' | ') || 'none');
	check('k6.no-console-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
	check('k6.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('k6.minimap-rendered', state.minimapRects > 0, `${state.minimapRects} rect(s)`);
	if (state.viewport) {
		const expectedWidth = Math.max(360, state.window.width - 540);
		const expectedHeight = Math.max(260, state.window.height - 160);
		check('k6.minimap-measures-after-mount',
			Math.abs(state.viewport.width - expectedWidth) < 1 && Math.abs(state.viewport.height - expectedHeight) < 1,
			`viewport=${state.viewport.width}x${state.viewport.height}, expected=${expectedWidth}x${expectedHeight}`);
	}

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('k6-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K6 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
