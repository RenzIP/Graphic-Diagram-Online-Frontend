// P2 real-browser check: the draw.io-style shell and its shared command paths work.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const shell = await page.evaluate(() => {
		const visible = (selector) => {
			const node = document.querySelector(selector);
			if (!node) return false;
			const box = node.getBoundingClientRect();
			return box.width > 0 && box.height > 0;
		};
		return {
			header: visible('.editor-header-row'),
			toolbar: visible('.editor-tool-row'),
			menu: visible('.editor-menu-bar'),
			status: visible('.editor-status-bar'),
			shapeToolbar: visible('[aria-label="Panel Bentuk"], .editor-icon-button[title="Panel Bentuk"]'),
			minimap: visible('.editor-minimap'),
			canvas: visible('.editor-canvas-surface'),
			statusText: (document.querySelector('.editor-status-bar')?.textContent || '').replace(/\s+/g, ' ').trim()
		};
	});
	for (const [id, value] of Object.entries(shell)) {
		if (id === 'statusText') continue;
		check(`p2.${id}`, value === true, `visible=${value}`);
	}
	check('p2.status-bar-content', /\d+ dipilih/.test(shell.statusText) && /\d+%/.test(shell.statusText) && /(Lokal|Live|Menghubungkan|Luring)/.test(shell.statusText), shell.statusText);

	const shapeButton = page.locator('.editor-icon-button[title="Panel Bentuk"]').first();
	const shapeVisible = () => page.locator('.editor-shape-sidebar').isVisible().catch(() => false);
	const shapeBefore = await shapeVisible();
	await shapeButton.click();
	await page.waitForTimeout(150);
	const shapeAfter = await shapeVisible();
	check('p2.shape-panel-toggles', shapeBefore !== shapeAfter, `${shapeBefore} -> ${shapeAfter}`);
	if (shapeAfter) { await shapeButton.click(); await page.waitForTimeout(120); }

	const formatButton = page.locator('.editor-icon-button[title="Panel Format"]').first();
	const formatVisible = () => page.locator('.editor-property-panel').isVisible().catch(() => false);
	const formatBefore = await formatVisible();
	await formatButton.click();
	await page.waitForTimeout(150);
	const formatAfter = await formatVisible();
	check('p2.format-panel-toggles', formatBefore !== formatAfter, `${formatBefore} -> ${formatAfter}`);
	await formatButton.click();
	await page.waitForTimeout(120);

	await page.keyboard.press('Control+Shift+D');
	await page.locator('.editor-dsl-panel').waitFor({ timeout: 15000 });
	check('p2.dsl-dock-opens', await page.locator('.editor-dsl-code').isVisible(), 'textarea visible');
	check('p2.dsl-dock-actions', await page.locator('.editor-dsl-action').count() >= 3, `${await page.locator('.editor-dsl-action').count()} actions`);
	await page.keyboard.press('Control+Shift+D');
	await page.waitForTimeout(120);

	const surfaceBox = await page.locator('.editor-canvas-surface').boundingBox();
	await page.mouse.click(surfaceBox.x + surfaceBox.width - 60, surfaceBox.y + surfaceBox.height - 60, { button: 'right' });
	await page.locator('.editor-context-menu').waitFor({ timeout: 10000 });
	const contextItems = await page.locator('.editor-context-item').allTextContents();
	check('p2.context-menu-items', contextItems.length > 0, contextItems.map((text) => text.trim()).join(', '));
	await page.locator('.editor-context-item').filter({ hasText: 'Pilih semua' }).first().click();
	await page.waitForTimeout(150);
	const statusAfterSelect = (await page.locator('.editor-status-bar').textContent() || '').replace(/\s+/g, ' ').trim();
	check('p2.context-menu-action-runs', !/^0 dipilih/.test(statusAfterSelect), statusAfterSelect);

	await page.keyboard.press('Control+k');
	await page.locator('.editor-command-search').waitFor({ timeout: 10000 });
	await page.locator('.editor-command-search').fill('Rata tengah');
	const paletteItems = await page.locator('#gradiol-command-list [role="option"]').count();
	check('p2.command-palette-search', paletteItems > 0, `${paletteItems} result(s)`);
	await page.keyboard.press('Enter');
	await page.waitForTimeout(120);
	check('p2.command-palette-runs', await page.locator('.editor-command-search').count() === 0, 'palette closed after Enter');

	for (const width of [375, 768, 1024, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.waitForTimeout(200);
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		check(`p2.no-overflow-${width}`, overflow <= 1, `overflow=${overflow}px`);
	}
	check('p2.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p2-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P2 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
