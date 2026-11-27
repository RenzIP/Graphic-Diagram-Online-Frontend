// P6 real-browser proof: editable wireframe tables and opt-in container collapse.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
const nodeGroup = (id) => page.locator(`[data-gradiol-node-id="${id}"]`);
const tableRects = (id) => nodeGroup(id).locator('[data-testid="editor-table-grid"] rect').count();

async function clickNode(id, modifiers = []) {
	const outline = nodeGroup(id).locator('path.editor-node-outline, rect.editor-node-outline').first();
	const box = await outline.boundingBox();
	if (!box) return false;
	for (const modifier of modifiers) await page.keyboard.down(modifier);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	for (const modifier of modifiers) await page.keyboard.up(modifier);
	await page.waitForTimeout(140);
	return true;
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const beforeIds = await nodeIds();
	check('p6.demo.has-nodes', beforeIds.length >= 3, `${beforeIds.length} nodes`);

	// Add the wireframe table through the real shape library.
	await page.locator('[data-testid="editor-shape-search"]').fill('tabel');
	await page.waitForTimeout(160);
	const tableButton = page.locator('[data-testid="editor-shape-wireframe-wireframe-table"]');
	check('p6.table.shape-reachable', await tableButton.count() === 1, `count=${await tableButton.count()}`);
	await tableButton.click();
	await page.waitForTimeout(200);
	await page.locator('[data-testid="editor-shape-search"]').fill('');
	const afterIds = await nodeIds();
	const tableId = afterIds.find((id) => !beforeIds.includes(id));
	check('p6.table.added', Boolean(tableId) && afterIds.length === beforeIds.length + 1, `${beforeIds.length} -> ${afterIds.length}, new=${tableId ?? 'none'}`);
	if (!tableId) throw new Error('table node was not added');

	const fallbackRects = await tableRects(tableId);
	check('p6.table.legacy-fallback-2x2', fallbackRects >= 5, `${fallbackRects} rects (outline + 4 cells)`);

	await clickNode(tableId);
	await page.getByRole('tab', { name: 'Properti' }).click();
	await page.waitForTimeout(120);
	const rowInput = page.getByLabel('Jumlah baris tabel');
	check('p6.table.inspector-reachable', await rowInput.count() === 1, `rows input count=${await rowInput.count()}`);
	await rowInput.fill('3');
	await rowInput.press('Tab');
	await page.waitForTimeout(180);
	const grownRects = await tableRects(tableId);
	check('p6.table.resize-renders', grownRects >= 7, `${fallbackRects} -> ${grownRects} rects`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(180);
	check('p6.table.one-undo', await tableRects(tableId) === fallbackRects, `${await tableRects(tableId)} rects after undo`);

	const cellInput = page.getByLabel('Sel baris 1 kolom 1');
	check('p6.table.cell-reachable', await cellInput.count() === 1, `cell input count=${await cellInput.count()}`);
	await cellInput.fill('P6');
	await cellInput.press('Tab');
	await page.waitForTimeout(180);
	const cellText = await nodeGroup(tableId).locator('text').allTextContents();
	check('p6.table.cell-renders-in-svg', cellText.some((text) => text.trim() === 'P6'), cellText.join(' | '));

	// Turn the first original node into a container and parent the table to it.
	const containerId = beforeIds[0];
	await clickNode(containerId);
	await page.getByLabel('Jadikan kontainer').check();
	await page.waitForTimeout(180);
	const toggle = page.locator(`[data-testid="editor-container-toggle-${containerId}"]`);
	check('p6.container.toggle-reachable', await toggle.count() === 1 && await toggle.getAttribute('data-gradiol-ui') === 'true', `count=${await toggle.count()}, ui=${await toggle.getAttribute('data-gradiol-ui')}`);
	const clickToggle = async () => toggle.evaluate((element) => element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));

	await clickNode(tableId);
	await page.getByLabel('Induk kontainer').selectOption(containerId);
	await page.waitForTimeout(180);

	await clickToggle();
	await page.waitForTimeout(180);
	check('p6.container.badge-counts-child', (await toggle.textContent() || '').includes('+1'), `badge=${await toggle.textContent()}`);
	check('p6.container.collapse-hides-child', await nodeGroup(tableId).count() === 0, `${await nodeGroup(tableId).count()} table nodes visible`);
	await clickToggle();
	await page.waitForTimeout(180);
	check('p6.container.expand-restores-child', await nodeGroup(tableId).count() === 1, `${await nodeGroup(tableId).count()} table nodes visible`);

	await clickToggle();
	await page.waitForTimeout(150);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(180);
	check('p6.container.collapse-one-undo', await nodeGroup(tableId).count() === 1, `${await nodeGroup(tableId).count()} table nodes after undo`);

	check('p6.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p6-structure-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P6 structure browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
