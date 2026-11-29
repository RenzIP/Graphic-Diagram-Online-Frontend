// P7 real-browser proof: interactive minimap, find, palette, cheat sheet,
// presentation, fullscreen and status bar.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const transform = () => page.locator('.editor-canvas-surface svg g[transform]').first().getAttribute('transform');
const minimap = () => page.locator('[data-testid="editor-minimap"]');

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const before = await transform();
	const box = await minimap().boundingBox();
	check('p7.view.minimap-visible', Boolean(box && box.width > 100), `${Math.round(box?.width || 0)}x${Math.round(box?.height || 0)}`);
	await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.35);
	await page.waitForTimeout(150);
	const afterClick = await transform();
	check('p7.view.minimap-click-pans', afterClick !== before, `${before} -> ${afterClick}`);

	await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.8, { steps: 6 });
	await page.mouse.up();
	await page.waitForTimeout(150);
	const afterDrag = await transform();
	check('p7.view.minimap-drag-pans', afterDrag !== afterClick, `${afterClick} -> ${afterDrag}`);
	// Bring the diagram back into view before interacting with node geometry.
	await page.locator('[data-testid="editor-toolbar-zoom-fit"]').click();
	await page.waitForTimeout(200);

	// Status bar reflects real selection/zoom, never a fake counter.
	await page.locator('[data-gradiol-node-id]').first().click();
	await page.waitForTimeout(120);
	check('p7.view.status-selection', (await page.locator('[data-testid="editor-status-selection"]').textContent()).includes('1 dipilih'), await page.locator('[data-testid="editor-status-selection"]').textContent());
	const zoomBefore = await page.locator('[data-testid="editor-status-zoom"]').textContent();
	await page.locator('[data-testid="editor-toolbar-zoom-in"]').click();
	await page.waitForTimeout(120);
	const zoomAfter = await page.locator('[data-testid="editor-status-zoom"]').textContent();
	check('p7.view.status-zoom', zoomBefore !== zoomAfter, `${zoomBefore} -> ${zoomAfter}`);
	check('p7.view.status-coords', Boolean((await page.locator('[data-testid="editor-status-coords"]').textContent()).trim()), await page.locator('[data-testid="editor-status-coords"]').textContent());

	await page.keyboard.press('Control+f');
	await page.locator('[data-testid="editor-find-bar"]').waitFor({ state: 'visible', timeout: 10000 });
	// C1 mengganti label demo menjadi bahasa Indonesia; cari kata yang memang
	// ada pada template flowchart baru.
	await page.locator('[data-testid="editor-find-input"]').fill('stok');
	await page.waitForTimeout(150);
	const findCount = await page.locator('[data-testid="editor-find-count"]').textContent();
	check('p7.view.find-matches', /^[1-9]\d*\/\d+$/.test(findCount.trim()), findCount.trim());
	await page.locator('[data-testid="editor-find-next"]').click();
	await page.waitForTimeout(100);
	check('p7.view.find-next', /^[1-9]\d*\/\d+$/.test((await page.locator('[data-testid="editor-find-count"]').textContent()).trim()), 'next result stays inside the match list');
	await page.locator('[data-testid="editor-find-close"]').click();

	await page.keyboard.press('Control+k');
	await page.locator('[data-testid="editor-palette-search"]').waitFor({ state: 'visible', timeout: 10000 });
	await page.locator('[data-testid="editor-palette-search"]').fill('Mode presentasi');
	await page.waitForTimeout(120);
	check('p7.view.palette-registry', await page.locator('[data-testid="editor-palette-item-view.presentation"]').count() === 1, 'palette finds the registered presentation command');
	await page.locator('[data-testid="editor-palette-item-view.presentation"]').click();
	await page.waitForTimeout(180);
	check('p7.view.presentation-on', await page.locator('.editor-root.is-presentation').count() === 1 && await page.locator('[data-testid="editor-presentation-exit"]').isVisible(), 'presentation hides chrome and shows exit');
	await page.keyboard.press('Escape');
	await page.waitForTimeout(150);
	check('p7.view.presentation-esc', await page.locator('.editor-root.is-presentation').count() === 0, 'Esc exits presentation');

	await page.keyboard.press('?');
	await page.locator('[data-testid="editor-shortcut-sheet"]').waitFor({ state: 'visible', timeout: 10000 });
	const sheetText = await page.locator('[data-testid="editor-shortcut-sheet"]').textContent();
	check('p7.view.cheat-sheet', sheetText.includes('Ctrl+F') && sheetText.includes('Ctrl+K') && sheetText.includes('?'), 'sheet lists real shortcuts');
	await page.getByRole('button', { name: 'Tutup' }).click();

	await page.locator('[data-testid="editor-toolbar-fullscreen"]').click();
	await page.waitForTimeout(250);
	const fullscreen = await page.evaluate(() => Boolean(document.fullscreenElement));
	check('p7.view.fullscreen', fullscreen, `fullscreenElement=${fullscreen}`);
	if (fullscreen) await page.evaluate(() => document.exitFullscreen());

	check('p7.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p7-view-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P7 view browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
