// P10 real-browser proof: 300-node interaction frames, keyboard access,
// dialog semantics, theme, responsive drawers and clean console.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));
page.on('console', (message) => {
	if (message.type() === 'error') consoleErrors.push(message.text());
});

const canvas = () => page.locator('[role="application"][aria-label="Diagram Canvas"]');
const nodes = () => page.locator('[data-gradiol-node-id]');

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	check('p10.document-language', await page.evaluate(() => document.documentElement.lang) === 'id', await page.evaluate(() => document.documentElement.lang));
	check('p10.toast-live-region', await page.locator('[role="status"][aria-label="Notifikasi"]').count() === 1, 'notification region exists');

	// Dialog: the shortcut sheet uses the shared Modal component.
	await page.keyboard.type('?');
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 5000 });
	await page.waitForTimeout(150);
	const dialogFocus = await page.evaluate(() => Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')?.contains(document.activeElement)));
	check('p10.dialog-focus', dialogFocus, 'focus moved into the dialog');
	check('p10.dialog-labelled', Boolean(await page.locator('[role="dialog"][aria-modal="true"]').getAttribute('aria-labelledby')), 'dialog points at its heading');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(150);
	check('p10.dialog-escape', await page.locator('[role="dialog"][aria-modal="true"]').count() === 0, 'Escape closes the dialog');

	// Tab from the untouched page body must reach editor chrome instead of
	// being swallowed as "cycle canvas selection".
	await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
	await page.keyboard.press('Tab');
	await page.waitForTimeout(100);
	const tabTarget = await page.evaluate(() => {
		const active = document.activeElement;
		return { tag: active?.tagName, inEditor: Boolean(active?.closest?.('.editor-root')) };
	});
	check('p10.tab-reaches-chrome', tabTarget.inEditor && tabTarget.tag !== 'BODY', `${tabTarget.tag} inEditor=${tabTarget.inEditor}`);

	// Theme is applied before hydration from the saved preference.
	await page.evaluate(() => localStorage.setItem('user_settings', JSON.stringify({ theme: 'light' })));
	await page.reload({ waitUntil: 'domcontentloaded' });
	check('p10.theme-light', await page.evaluate(() => document.documentElement.getAttribute('data-theme')) === 'light', 'saved light theme applied');
	await page.evaluate(() => localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark' })));
	await page.reload({ waitUntil: 'domcontentloaded' });
	await page.waitForTimeout(600);

	// Responsive drawers keep the page free of horizontal overflow.
	for (const width of [375, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.waitForTimeout(120);
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		check(`p10.no-overflow-${width}`, overflow <= 1, `overflow=${overflow}px`);
	}
	await page.setViewportSize({ width: 1440, height: 900 });

	// 300-node stress: build the diagram through the real DSL dock, then
	// drive wheel zoom and minimap drags and sample real animation frames.
	await page.keyboard.press('Control+Shift+D');
	const code = page.locator('[data-testid="editor-dsl-code"]');
	await code.waitFor({ state: 'visible', timeout: 10000 });
	const stress = ['@flowchart "Stress 300"', ''];
	for (let index = 0; index < 300; index += 1) stress.push(`process "Node ${index}"`);
	await code.fill(stress.join('\n'));
	await page.getByTitle('Terapkan DSL ke kanvas').click();
	await page.waitForTimeout(900);
	const count = await nodes().count();
	check('p10.renders-300-nodes', count === 300, `${count} nodes rendered`);

	const zoom = await page.evaluate(async () => {
		const surface = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		if (!surface) return { frames: [], transform: '' };
		const frames = [];
		let previous = 0;
		let running = true;
		function tick(now) {
			if (previous > 0) frames.push(now - previous);
			previous = now;
			if (running) requestAnimationFrame(tick);
		}
		// Warm up two frames before sampling so a slow first paint after the
		// 300-node DSL apply does not dominate a two-frame median.
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		previous = performance.now();
		requestAnimationFrame(tick);
		for (let index = 0; index < 60; index += 1) {
			surface.dispatchEvent(new WheelEvent('wheel', {
				bubbles: true,
				cancelable: true,
				ctrlKey: true,
				clientX: 700,
				clientY: 420,
				deltaX: 0,
				deltaY: index % 2 === 0 ? -6 : 6
			}));
		}
		await new Promise((resolve) => setTimeout(resolve, 1600));
		running = false;
		return {
			frames,
			transform: document.querySelector('[role="application"] > g[transform*="scale"]')?.getAttribute('transform') || ''
		};
	});
	const sorted = [...zoom.frames].sort((a, b) => a - b);
	const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : Infinity;
	check('p10.zoom-reaches-canvas', zoom.transform.includes('scale('), zoom.transform);
	check('p10.zoom-frames-smooth', median <= 100 && zoom.frames.length >= 5, `median=${median.toFixed(1)}ms over ${zoom.frames.length} frames`);

	const minimapDrag = await page.evaluate(async () => {
		const map = document.querySelector('[data-testid="editor-minimap"]');
		if (!map) return { moved: false };
		const before = document.querySelector('[role="application"] > g[transform*="scale"]')?.getAttribute('transform') || '';
		const rect = map.getBoundingClientRect();
		const options = { bubbles: true, cancelable: true, pointerId: 1, button: 0, isPrimary: true };
		map.dispatchEvent(new PointerEvent('pointerdown', { ...options, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }));
		for (let index = 0; index < 30; index += 1) {
			map.dispatchEvent(new PointerEvent('pointermove', { ...options, clientX: rect.left + 12 + index * 3, clientY: rect.top + 12 }));
		}
		map.dispatchEvent(new PointerEvent('pointerup', { ...options, clientX: rect.left + 100, clientY: rect.top + 12 }));
		await new Promise((resolve) => setTimeout(resolve, 250));
		const after = document.querySelector('[role="application"] > g[transform*="scale"]')?.getAttribute('transform') || '';
		return { moved: before !== after, before, after };
	});
	check('p10.minimap-drag-centres', minimapDrag.moved, `${minimapDrag.before} -> ${minimapDrag.after}`);

	check('p10.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p10.no-console-errors', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p10-quality-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P10 quality browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
