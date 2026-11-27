// P3 real-browser check: category search, click-at-center and real-size drag preview.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

function countOf(canvasTransform) {
	const match = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(canvasTransform || '');
	return match ? { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) } : null;
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(800);

	const search = page.locator('[data-testid="editor-shape-search"]');
	const countFor = async (key) => Number(((await page.locator(`[data-testid="editor-shape-category-${key}"] .editor-category-count`).textContent()) || '0').match(/\d+/)?.[0] || 0);
	const expandedFor = async (key) => (await page.locator(`[data-testid="editor-shape-category-${key}"]`).getAttribute('aria-expanded')) === 'true';

	for (const [query, key, expected] of [['Organisasi', 'org', 6], ['jaringan', 'network', 30], ['Mind Map', 'mindmap', 7], ['BPMN', 'bpmn', 40]]) {
		await search.fill(query);
		await page.waitForTimeout(140);
		const found = await countFor(key);
		const other = await countFor(key === 'org' ? 'network' : 'org');
		const expanded = await expandedFor(key);
		check(`p3.search.${key}`, found === expected && other === 0 && expanded, `query=${query}, ${key}=${found}, other=${other}, expanded=${expanded}`);
	}
	await search.fill('process');
	await page.waitForTimeout(140);
	check('p3.search.shape-query', await countFor('network') === 0 && await countFor('flowchart') > 0, 'plain shape query does not open a whole library');
	await search.fill('');
	await page.waitForTimeout(140);

	// Click-to-add lands on the visible viewport centre, not a fixed 200,150.
	const canvas = page.locator('[role="application"][aria-label="Diagram Canvas"]');
	const beforeIds = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	const geometry = await page.evaluate(() => {
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		const box = svg.getBoundingClientRect();
		const group = svg.querySelector('g[transform]');
		return { width: box.width, height: box.height, transform: group?.getAttribute('transform') || '' };
	});
	const transform = countOf(geometry.transform);
	const expectedCenter = transform ? { x: (geometry.width / 2 - transform.x) / transform.k, y: (geometry.height / 2 - transform.y) / transform.k } : null;

	const umlButton = page.locator('[data-testid="editor-shape-category-uml"]');
	if ((await umlButton.getAttribute('aria-expanded')) !== 'true') await umlButton.click();
	await page.locator('[data-testid="editor-shape-uml-lifeline"]').click();
	await page.waitForTimeout(160);
	const afterIds = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	const newId = afterIds.find((id) => !beforeIds.includes(id));
	check('p3.click.adds', afterIds.length === beforeIds.length + 1 && !!newId, `${beforeIds.length} -> ${afterIds.length}, new=${newId}`);

	const placed = await page.evaluate((id) => {
		const node = document.querySelector(`[data-gradiol-node-id="${id}"]`);
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(node?.getAttribute('transform') || '');
		const path = node?.querySelector('path.editor-node-outline');
		const box = path?.getBBox();
		return match ? { x: Number(match[1]), y: Number(match[2]), width: box?.width, height: box?.height } : null;
	}, newId);
	const near = (value, target) => Number.isFinite(value) && Number.isFinite(target) && Math.abs(value - target) <= 1;
	// createNodeFromShape centres the node on the point it receives, so compare
	// the node's box centre with the visible viewport centre.
	const placedCenter = placed ? { x: placed.x + placed.width / 2, y: placed.y + placed.height / 2 } : null;
	check('p3.click.viewport-center', !!expectedCenter && near(placedCenter?.x, expectedCenter?.x) && near(placedCenter?.y, expectedCenter?.y), `center=${JSON.stringify(placedCenter)}, expected=${JSON.stringify(expectedCenter)}, geometry=${JSON.stringify(geometry)}`);
	check('p3.click.real-size', placed?.width === 60 && placed?.height === 140, `bbox=${placed?.width}x${placed?.height}`);

	// Drag preview is the actual 60x140 lifeline silhouette, not a generic box.
	const preview = await page.evaluate(() => {
		const button = document.querySelector('[data-testid="editor-shape-uml-lifeline"]');
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		const transfer = new DataTransfer();
		button.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }));
		const box = svg.getBoundingClientRect();
		svg.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }));
		return transfer.getData('application/gradiol-node');
	});
	const payload = JSON.parse(preview || '{}');
	await page.waitForTimeout(120);
	const previewBox = await page.evaluate(() => {
		const groups = [...document.querySelectorAll('g[data-gradiol-ui="true"]')];
		const previewGroup = groups.find((group) => group.style.opacity === '0.65' && group.querySelector('path.editor-node-outline'));
		const path = previewGroup?.querySelector('path.editor-node-outline');
		const box = path?.getBBox();
		return box ? { width: box.width, height: box.height, d: path.getAttribute('d') } : null;
	});
	check('p3.drag.payload-size', payload.width === 60 && payload.height === 140, preview);
	check('p3.drag.preview-size', previewBox?.width === 60 && previewBox?.height === 140, JSON.stringify(previewBox));
	check('p3.drag.preview-shape', /^M 30 0 L 30 140/.test(previewBox?.d || ''), previewBox?.d || 'no preview path');

	check('p3.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p3-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P3 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
