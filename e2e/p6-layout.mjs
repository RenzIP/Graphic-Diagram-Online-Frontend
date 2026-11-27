// P6 real-browser proof: pinned dagre auto-layout, selection scope and undo.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const canvas = () => page.locator('[role="application"][aria-label="Diagram Canvas"]');
const nodes = () => page.locator('[data-gradiol-node-id]');

async function origins() {
	return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-gradiol-node-id]')].map((node) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(node.getAttribute('transform') || '');
		return [node.getAttribute('data-gradiol-node-id'), match ? { x: Number(match[1]), y: Number(match[2]) } : null];
	})));
}

async function outlineBox(index) {
	return nodes().nth(index).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
}

async function clickNode(index, modifiers = []) {
	const box = await outlineBox(index);
	if (!box) return false;
	for (const modifier of modifiers) await page.keyboard.down(modifier);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	for (const modifier of modifiers) await page.keyboard.up(modifier);
	await page.waitForTimeout(120);
	return true;
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const initial = await origins();
	const ids = Object.keys(initial);
	check('p6.demo.has-nodes', ids.length >= 3, `${ids.length} nodes`);
	check('p6.demo.has-origins', ids.every((id) => initial[id] && Number.isFinite(initial[id].x)), 'all node transforms readable');

	const box = await canvas().boundingBox();
	await page.mouse.click(box.x + 8, box.y + 8);
	await page.keyboard.press('Control+a');
	await page.waitForTimeout(120);
	await page.getByLabel('Jenis tata letak otomatis').selectOption('hierarchical-lr');
	await page.getByTitle('Terapkan tata letak otomatis').click();
	await page.waitForTimeout(220);
	const arranged = await origins();
	const moved = ids.filter((id) => !same(initial[id], arranged[id]));
	check('p6.layout.all-selection-moves', moved.length >= 2, `${moved.length}/${ids.length} nodes moved`);
	const lrOrdered = arranged[ids[0]] && arranged[ids[1]] && arranged[ids[0]].x !== arranged[ids[1]].x;
	check('p6.layout.lr-applied', Boolean(lrOrdered), JSON.stringify({ before: initial[ids[0]], after: arranged[ids[0]] }));

	await page.keyboard.press('Control+z');
	await page.waitForTimeout(220);
	const undone = await origins();
	check('p6.layout.one-undo', same(initial, undone), `${ids.filter((id) => !same(initial[id], undone[id])).length} nodes differ after undo`);

	// A two-node selection must scope the next layout; the rest stays put.
	await page.keyboard.press('Escape');
	await clickNode(0);
	await clickNode(1, ['Shift']);
	const selectedCount = await page.locator('.editor-node-selection').count();
	check('p6.layout.selection-scope-ready', selectedCount === 2, `${selectedCount} selected`);
	await page.getByLabel('Jenis tata letak otomatis').selectOption('radial');
	await page.getByTitle('Terapkan tata letak otomatis').click();
	await page.waitForTimeout(220);
	const scoped = await origins();
	const scopedIds = ids.slice(0, 2);
	const outsideIds = ids.slice(2);
	check('p6.layout.selected-nodes-move', scopedIds.some((id) => !same(undone[id], scoped[id])), `${scopedIds.filter((id) => !same(undone[id], scoped[id])).length}/2 moved`);
	check('p6.layout.unselected-nodes-stable', outsideIds.every((id) => same(undone[id], scoped[id])), `${outsideIds.filter((id) => !same(undone[id], scoped[id])).length} unselected nodes moved`);

	check('p6.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p6-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P6 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
