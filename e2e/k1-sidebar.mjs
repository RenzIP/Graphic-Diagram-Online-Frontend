// K1 real-browser test: every category renders its full list, click and drag add shapes.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(800);
	const nodeCount = () => page.locator('[data-gradiol-node-id]').count();
	const categories = page.locator('.editor-category:has(.editor-category-button)');
	const total = await categories.count();
	check('k1.categories-present', total >= 11, `categories=${total}`);

	for (let index = 0; index < total; index += 1) {
		const category = categories.nth(index);
		const button = category.locator('.editor-category-button');
		const label = ((await button.textContent()) || '').replace(/\s+/g, ' ').trim().slice(0, 32);
		if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
		const rendered = await category.locator('.editor-shape-button').count();
		const countNode = category.locator('.editor-category-count');
		const header = await countNode.count()
			? Number(((await countNode.textContent()) || '0').match(/\d+/)?.[0] || 0)
			: 0;
		check(`k1.${label}.items`, rendered > 0 && (header === 0 || rendered === header), `header=${header}, rendered=${rendered}`);

		const shape = category.locator('.editor-shape-button').first();
		const before = await nodeCount();
		await shape.click();
		await page.waitForTimeout(80);
		const after = await nodeCount();
		check(`k1.${label}.click-adds`, after === before + 1, `${before} -> ${after}`);
	}

	const search = page.locator('[data-testid="editor-shape-search"]');
	await search.fill('process');
	await page.waitForTimeout(120);
	const filtered = await page.locator('.editor-shape-grid .editor-shape-button').count();
	check('k1.search-filters', filtered > 0 && filtered < 200, `filtered=${filtered}`);
	await search.fill('');
	await page.waitForTimeout(120);
	const restored = await page.locator('.editor-shape-grid .editor-shape-button').count();
	check('k1.search-restores', restored > filtered, `filtered=${filtered}, restored=${restored}`);

	const dragShape = page.locator('.editor-category:has([data-testid="editor-shape-category-flowchart"]) .editor-shape-button').first();
	const canvas = page.locator('[role="application"]');
	const beforeDrag = await nodeCount();
	await dragShape.dragTo(canvas, { targetPosition: { x: 420, y: 300 } });
	await page.waitForTimeout(150);
	const afterDrag = await nodeCount();
	check('k1.drag-adds', afterDrag === beforeDrag + 1, `${beforeDrag} -> ${afterDrag}`);

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('k1-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K1 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
