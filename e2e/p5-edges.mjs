// P5 real-browser proof: edge routing from the context menu, effective radius,
// animated dash, custom connection points, batched inspector typing, and jump line.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

async function labelledEdgeId(text) {
	return page.evaluate((needle) => {
		const group = [...document.querySelectorAll('[data-gradiol-edge-id]')]
			.find((item) => [...item.querySelectorAll('text')].some((node) => node.textContent.trim() === needle));
		return group?.getAttribute('data-gradiol-edge-id') ?? null;
	}, text);
}

async function edgeMidpoint(id) {
	return page.evaluate((edgeId) => {
		const path = document.querySelector(`[data-gradiol-edge-id="${edgeId}"] path.editor-edge-line`);
		if (!path || typeof path.getPointAtLength !== 'function') return null;
		const point = path.getPointAtLength(path.getTotalLength() / 2);
		const matrix = path.getScreenCTM();
		if (!matrix) return null;
		const client = point.matrixTransform(matrix);
		return { x: client.x, y: client.y };
	}, id);
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const edgeCount = await page.locator('path.editor-edge-line').count();
	check('p5.demo.has-edges', edgeCount >= 2, `${edgeCount} visible edges`);

	// C1 mengganti label cabang flowchart menjadi bahasa Indonesia; pilih
	// salah satu label yang memang ada pada templat demo.
	const edgeId = await labelledEdgeId('Ya') ?? await labelledEdgeId('Tidak');
	const point = edgeId ? await edgeMidpoint(edgeId) : null;
	check('p5.edge.labelled-edge-found', Boolean(edgeId && point), `edge=${edgeId ?? 'none'}`);

	if (point) {
		await page.mouse.click(point.x, point.y, { button: 'right' });
		await page.waitForTimeout(150);
		const labels = await page.locator('.editor-context-menu .editor-context-item').allTextContents();
		const wanted = ['Rute Bezier', 'Rute lurus', 'Rute lurus hindar node', 'Rute siku', 'Rute ortogonal', 'Rute ortogonal membulat', 'Rute entity relation', 'Reset rute otomatis'];
		const missing = wanted.filter((label) => !labels.some((text) => text.includes(label)));
		check('p5.context.routing-commands', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `${labels.length} items`);

		const radiusBefore = await page.getByLabel('Radius sudut').inputValue();
		check('p5.radius.bezier-default', radiusBefore === '8', `radius=${radiusBefore}`);
		await page.locator('.editor-context-item', { hasText: 'Rute ortogonal' }).first().click();
		await page.waitForTimeout(180);
		const radiusAfter = await page.getByLabel('Radius sudut').inputValue();
		check('p5.radius.orthogonal-effective', radiusAfter === '0', `radius=${radiusAfter}`);

		// A solid stored pattern must not swallow the animated dash.
		await page.getByLabel('Pola garis').selectOption('none');
		await page.waitForTimeout(120);
		const solid = await page.locator(`[data-gradiol-edge-id="${edgeId}"] path.editor-edge-line`).getAttribute('stroke-dasharray');
		check('p5.animation.solid-before', solid === 'none', `dasharray=${solid}`);
		await page.getByLabel('Garis bergerak').check();
		await page.waitForTimeout(150);
		const animated = await page.locator(`[data-gradiol-edge-id="${edgeId}"] path.editor-edge-line`).evaluate((path) => ({
			dash: path.getAttribute('stroke-dasharray'),
			moving: /animate-/.test(path.getAttribute('class') || '')
		}));
		check('p5.animation.dash-and-class', animated.dash === '5,5' && animated.moving, JSON.stringify(animated));

		await page.getByLabel('Jembatan persilangan').check();
		await page.waitForTimeout(120);
		const jumpOn = await page.getByLabel('Jembatan persilangan').isChecked();
		check('p5.jump.toggle-reachable', jumpOn, `checked=${jumpOn}`);
	}

	// Custom connection point on a node, and one undo for the whole typing gesture.
	const node = page.locator('[data-gradiol-node-id]').first();
	const nodeBox = await node.locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	if (nodeBox) {
		await page.mouse.click(nodeBox.x + nodeBox.width / 2, nodeBox.y + nodeBox.height / 2);
		await page.waitForTimeout(150);
		await page.getByRole('tab', { name: 'Susun' }).click();
		await page.waitForTimeout(120);
		await page.getByLabel('Tambah titik koneksi').click();
		await page.waitForTimeout(150);
		const name = page.getByLabel('Nama titik 1');
		const hasName = await name.count() > 0;
		check('p5.handles.inspector-add', hasName, hasName ? await name.inputValue() : 'field missing');
		if (hasName) {
			await name.click();
			await page.keyboard.press('Control+a');
			await name.pressSequentially('XYZ', { delay: 20 });
			await page.keyboard.press('Tab');
			await page.waitForTimeout(150);
			const typed = await name.inputValue();
			await page.keyboard.press('Control+z');
			await page.waitForTimeout(180);
			const undone = await name.inputValue();
			check('p5.handles.one-undo-per-gesture', typed === 'XYZ' && undone === 'Titik 1', `typed=${typed} undone=${undone}`);
		}
		const dots = await page.locator('.editor-connection-dot').count();
		check('p5.handles.canvas-dots', dots >= 5, `${dots} dots (4 cardinal + custom)`);
	}

	check('p5.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p5-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P5 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
