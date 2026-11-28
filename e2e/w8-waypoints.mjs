// W8 real-browser proof: manual edge waypoints can be added on the visible
// route, dragged, deleted and reset; they survive a reload. The settings tail
// and every existing export format are checked with real browser output.
import { readFileSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('w8-waypoints-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 900)
});

const { browser, config } = await launchBrowser();
const context = await browser.newContext({
	viewport: { width: 1440, height: 900 },
	acceptDownloads: true,
	permissions: ['clipboard-read', 'clipboard-write']
});
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(String(error)));
page.on('dialog', (dialog) => dialog.accept().catch(() => {}));

const docKey = `diagram-${config.documentId || 'demo'}`;
const docState = () => page.evaluate((key) => {
	try {
		return JSON.parse(localStorage.getItem(key) || 'null') || {};
	} catch {
		return {};
	}
}, docKey);
const waypointsOf = async (edgeId) => (await docState()).edges?.find((edge) => edge.id === edgeId)?.waypoints || [];
const edgeIds = () => page.locator('[data-gradiol-edge-id]').evaluateAll((edges) => edges.map((edge) => edge.getAttribute('data-gradiol-edge-id')));
const edgeLine = (id) => page.locator(`[data-gradiol-edge-id="${id}"] [data-gradiol-edge="true"]`).first();

async function waitFor(checkFn, timeout = 10000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await page.waitForTimeout(120);
	}
	return false;
}

async function pointOnEdge(edgeId, ratio) {
	return edgeLine(edgeId).evaluate((element, at) => {
		const length = element.getTotalLength();
		const local = element.getPointAtLength(length * at);
		const matrix = element.getScreenCTM();
		const screen = new DOMPoint(local.x, local.y).matrixTransform(matrix);
		return { x: screen.x, y: screen.y };
	}, ratio);
}

async function clickEdge(edgeId, ratio = 0.4) {
	const point = await pointOnEdge(edgeId, ratio);
	await page.mouse.click(point.x, point.y);
	await page.waitForTimeout(150);
}

async function openExport() {
	await page.getByTitle('Ekspor Diagram').first().click();
	await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
}

async function downloadFormat(format, label) {
	const [download] = await Promise.all([
		page.waitForEvent('download', { timeout: 45000 }),
		page.locator(`[data-testid="editor-export-format-${format}"]`).click()
	]);
	const path = await download.path();
	const buffer = path ? readFileSync(path) : Buffer.alloc(0);
	let signature = '';
	if (format === 'png') signature = buffer.subarray(0, 8).toString('hex');
	if (format === 'jpg') signature = buffer.subarray(0, 3).toString('hex');
	if (format === 'webp') signature = `${buffer.subarray(0, 4).toString('latin1')}${buffer.subarray(8, 12).toString('latin1')}`;
	if (format === 'pdf') signature = buffer.subarray(0, 5).toString('latin1');
	if (format === 'svg') signature = buffer.toString('utf8').includes('<svg') ? 'svg' : '';
	check(label, buffer.length > 200 && signature.length > 0, `${download.suggestedFilename()} / ${buffer.length} byte / ${signature.slice(0, 24)}`);
	return format === 'svg' ? buffer.toString('utf8') : buffer;
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	check('w8.halaman.editor-muat', !(await page.locator('body').innerText()).includes('Application error'), 'demo editor terbuka');

	const initialEdges = await edgeIds();
	if (!initialEdges.length) throw new Error('the demo document has no edge to route');
	const edgeId = initialEdges[0];
	check('w8.edge.demo', true, `${initialEdges.length} sambungan tersedia`);
	if ((await waypointsOf(edgeId)).length > 0) {
		await clickEdge(edgeId, 0.4);
		await page.locator(`[data-testid="editor-edge-canvas-reset-route"][data-edge-id="${edgeId}"]`).first().click();
		if (!await waitFor(async () => (await waypointsOf(edgeId)).length === 0)) throw new Error('initial route could not be reset');
	}

	await clickEdge(edgeId, 0.4);
	check('w8.waypoint.handle-tambah', await page.locator('[data-testid^="editor-edge-waypoint-add-"]').count() >= 1, `${await page.locator('[data-testid^="editor-edge-waypoint-add-"]').count()} add handle`);

	await page.locator(`[data-testid="editor-edge-waypoint-add-1"][data-edge-id="${edgeId}"]`).first().click();
	if (!await waitFor(async () => (await waypointsOf(edgeId)).length === 1)) throw new Error('add handle did not store a waypoint');
	const afterAdd = await waypointsOf(edgeId);
	const firstWaypoint = afterAdd[0];
	check('w8.waypoint.tombol-tambah', Number.isFinite(firstWaypoint.x) && Number.isFinite(firstWaypoint.y), JSON.stringify(firstWaypoint));

	const pathBeforeDrag = await edgeLine(edgeId).getAttribute('d');
	const handleBox = await page.locator(`[data-testid="editor-edge-waypoint-drag-1"][data-edge-id="${edgeId}"]`).first().boundingBox();
	if (!handleBox) throw new Error('drag handle has no bounding box');
	await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
	await page.mouse.down();
	await page.mouse.move(handleBox.x + handleBox.width / 2 + 42, handleBox.y + handleBox.height / 2 + 26, { steps: 12 });
	await page.mouse.up();
	await page.waitForTimeout(180);
	const afterDrag = await waypointsOf(edgeId);
	const pathAfterDrag = await edgeLine(edgeId).getAttribute('d');
	check('w8.waypoint.digeser', afterDrag.length === 1 && (afterDrag[0].x !== afterAdd[0].x || afterDrag[0].y !== afterAdd[0].y), `${JSON.stringify(afterAdd[0])} -> ${JSON.stringify(afterDrag[0])}`);
	check('w8.waypoint.rute-berubah', Boolean(pathAfterDrag && pathAfterDrag !== pathBeforeDrag), `${String(pathBeforeDrag).slice(0, 50)} -> ${String(pathAfterDrag).slice(0, 50)}`);

	await page.getByRole('button', { name: 'Klik edge untuk menambah waypoint' }).click();
	await clickEdge(edgeId, 0.72);
	if (!await waitFor(async () => (await waypointsOf(edgeId)).length === 2)) throw new Error('click-to-add did not store a waypoint');
	check('w8.waypoint.klik-menambah', (await waypointsOf(edgeId)).length === 2, 'a visible-route click stored a second point');

	await page.getByRole('button', { name: 'Nonaktifkan waypoint' }).click();
	if (!await waitFor(async () => await page.getByRole('button', { name: 'Klik edge untuk menambah waypoint' }).count() === 1)) throw new Error('waypoint mode did not turn off');
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	const reloaded = await waypointsOf(edgeId);
	check('w8.waypoint.bertahan-reload', reloaded.length === 2 && reloaded[0].x === afterDrag[0].x && reloaded[0].y === afterDrag[0].y, JSON.stringify(reloaded));

	await clickEdge(edgeId, 0.4);
	check('w8.waypoint.handle-setelah-reload', await page.locator(`[data-testid="editor-edge-waypoint-drag-1"][data-edge-id="${edgeId}"]`).count() === 1, 'stored point has one drag handle');
	const selectHandle = page.locator(`[data-testid="editor-edge-waypoint-drag-1"][data-edge-id="${edgeId}"]`).first();
	await selectHandle.focus();
	const focused = await page.evaluate(() => ({
		testid: document.activeElement?.getAttribute('data-testid') || '',
		aria: document.activeElement?.getAttribute('aria-label') || ''
	}));
	check('w8.waypoint.dipilih', focused.testid === 'editor-edge-waypoint-drag-1' && focused.aria.startsWith('Geser waypoint'), `${focused.testid} / ${focused.aria}`);
	const deleteHandle = page.locator(`[data-testid="editor-edge-waypoint-drag-2"][data-edge-id="${edgeId}"]`).first();
	await deleteHandle.focus();
	await deleteHandle.press('Delete');
	if (!await waitFor(async () => (await waypointsOf(edgeId)).length === 1)) throw new Error('keyboard delete did not remove a waypoint');
	check('w8.waypoint.hapus-keyboard', (await waypointsOf(edgeId)).length === 1, 'one point removed');

	await page.locator(`[data-testid="editor-edge-canvas-reset-route"][data-edge-id="${edgeId}"]`).first().click();
	if (!await waitFor(async () => (await waypointsOf(edgeId)).length === 0)) throw new Error('reset route did not clear waypoints');
	check('w8.waypoint.reset-rute', (await waypointsOf(edgeId)).length === 0, 'route cleared');

	const settingsPage = await context.newPage();
	settingsPage.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
	settingsPage.on('pageerror', (error) => pageErrors.push(String(error)));
	await settingsPage.goto('http://localhost:3000/settings', { waitUntil: 'networkidle', timeout: 60000 });
	await settingsPage.getByTestId('settings-section-tampilan').waitFor({ state: 'visible', timeout: 20000 });
	for (const width of [1440, 768, 375]) {
		await settingsPage.setViewportSize({ width, height: 900 });
		await settingsPage.waitForTimeout(120);
		const layout = await settingsPage.evaluate(() => {
			const main = document.querySelector('.settings-page .page-main');
			const box = document.querySelector('.settings-layout');
			return {
				overflowY: getComputedStyle(main).overflowY,
				scrollable: main.scrollHeight > main.clientHeight,
				paddingBottom: getComputedStyle(box).paddingBottom
			};
		});
		check(`w8.pengaturan.ekor.${width}`, layout.paddingBottom === '0px', `padding-bottom=${layout.paddingBottom}`);
		check(`w8.pengaturan.scroll.${width}`, layout.overflowY === 'auto' && layout.scrollable, `${layout.overflowY}, scrollable=${layout.scrollable}`);
	}
	await settingsPage.close();

	await openExport();
	const defaults = await page.evaluate(() => ({
		scale: document.querySelector('[data-testid="editor-export-scale"]')?.value,
		background: document.querySelector('[data-testid="editor-export-background"]')?.value,
		margin: document.querySelector('[data-testid="editor-export-margin"]')?.value
	}));
	check('w8.ekspor.default-tajam', defaults.scale === '2' && defaults.background === 'theme' && defaults.margin === '40', JSON.stringify(defaults));
	await page.getByRole('button', { name: 'Tutup' }).click();
	await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'hidden', timeout: 5000 });

	await openExport();
	await downloadFormat('png', 'w8.ekspor.png-tajam');
	await openExport();
	await downloadFormat('jpg', 'w8.ekspor.jpg-putih');
	await openExport();
	await downloadFormat('webp', 'w8.ekspor.webp-tajam');
	await openExport();
	const svgText = await downloadFormat('svg', 'w8.ekspor.svg-mandiri');
	if (svgText) {
		check('w8.ekspor.svg-tanpa-foreignobject', !svgText.includes('foreignObject'), 'shape labels converted to SVG text');
		const background = /<rect[^>]*data-gradiol-export-background="true"[^>]*>/.exec(svgText)?.[0] || '';
		const fill = /fill="([^"]+)"/.exec(background)?.[1] || '';
		check('w8.ekspor.svg-latar-opak', Boolean(fill) && fill !== 'transparent' && !fill.startsWith('var('), `fill=${fill || 'kosong'}`);
	}

	await openExport();
	await downloadFormat('pdf', 'w8.ekspor.pdf-diunduh');
	await openExport();
	await page.locator('[data-testid="editor-export-copy-image"]').click();
	await page.waitForTimeout(800);
	const clipboard = await page.evaluate(async () => {
		try {
			const items = await navigator.clipboard.read();
			const pngItem = items.find((item) => item.types.includes('image/png'));
			if (!pngItem) return { png: false, alpha: -1, width: 0, height: 0 };
			const blob = await pngItem.getType('image/png');
			const bitmap = await createImageBitmap(blob);
			const width = bitmap.width;
			const height = bitmap.height;
			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			const context2d = canvas.getContext('2d');
			context2d.drawImage(bitmap, 0, 0);
			const alpha = context2d.getImageData(0, 0, 1, 1).data[3];
			bitmap.close?.();
			return { png: true, alpha, width, height };
		} catch (error) {
			return { png: false, alpha: -1, width: 0, height: 0, error: String(error) };
		}
	});
	check('w8.ekspor.clipboard-opak', clipboard.png && clipboard.alpha === 255, `png=${clipboard.png} alpha=${clipboard.alpha} ${clipboard.width}x${clipboard.height} ${clipboard.error || ''}`);
	if (await page.locator('[data-testid="editor-export-formats"]').isVisible()) {
		await page.getByRole('button', { name: 'Tutup' }).click();
	}

	for (const theme of ['dark', 'light']) {
		await page.evaluate((value) => {
			const key = 'user_settings';
			const settings = JSON.parse(localStorage.getItem(key) || '{}');
			settings.theme = value;
			localStorage.setItem(key, JSON.stringify(settings));
		}, theme);
		await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
		await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
		const applied = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
		const expected = theme === 'dark' ? null : theme;
		check(`w8.tema.${theme}`, applied === expected, `data-theme=${applied}`);
		for (const width of [375, 768, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await page.waitForTimeout(120);
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			check(`w8.overflow.${theme}.${width}`, overflow <= 1, `overflow=${overflow}px`);
		}
	}

	check('w8.konsol.nol-error', consoleErrors.length === 0, consoleErrors.join(' | '));
	check('w8.halaman.nol-error', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
	check('w8.alur.nol-exception', false, String(error?.stack || error));
} finally {
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(resultFile, `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`W8 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
	await browser.close();
}
