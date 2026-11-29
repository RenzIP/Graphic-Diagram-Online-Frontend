// A0/A2 real-browser regression: no stray UI-only stroke may appear when a
// node is selected, connection previews are cleaned up on every cancellation
// path, and the rotation knob is a fixed 24px screen-space affordance.
// Written against the unfixed build on purpose: it must be red before A1.
import { readFileSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('w13-line-results.json', import.meta.url);
const evidenceFile = new URL('w13-line-evidence.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 400)
});

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(String(error)));
page.on('dialog', (dialog) => dialog.accept().catch(() => {}));

const measured = [];
const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
const outline = (id) => page.locator(`[data-gradiol-node-id="${id}"] .editor-node-outline`).first();

async function setZoom(value) {
	const field = page.getByTestId('editor-toolbar-zoom-input');
	await field.click();
	await field.fill(String(value));
	await field.press('Enter');
	await page.waitForTimeout(180);
}

async function addShape(category, type) {
	const before = await nodeIds();
	const header = page.locator(`[data-testid="editor-shape-category-${category}"]`);
	if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
	const button = page.locator(`[data-testid="editor-shape-${category}-${type}"]`).first();
	await button.waitFor({ state: 'visible', timeout: 15000 });
	await button.click();
	for (let attempt = 0; attempt < 40; attempt += 1) {
		const after = await nodeIds();
		if (after.length === before.length + 1) return after.find((id) => !before.includes(id));
		await page.waitForTimeout(100);
	}
	return null;
}

async function measureSelected(id, label, zoom) {
	const result = await page.evaluate((nodeId) => {
		const group = document.querySelector(`[data-gradiol-node-id="${nodeId}"]`);
		const svg = group?.ownerSVGElement;
		const nodeRect = group?.querySelector('.editor-node-outline')?.getBoundingClientRect();
		const screenPoint = (element, x, y) => {
			const matrix = element.getScreenCTM();
			return matrix ? new DOMPoint(x, y).matrixTransform(matrix) : null;
		};
		const strokes = [];
		for (const element of svg?.querySelectorAll('[data-gradiol-ui="true"] line, [data-gradiol-ui="true"] path') || []) {
			if (!group.contains(element)) continue;
			const className = element.getAttribute('class') || '';
			let start = null;
			let end = null;
			if (element.tagName.toLowerCase() === 'line') {
				start = screenPoint(element, Number(element.getAttribute('x1')), Number(element.getAttribute('y1')));
				end = screenPoint(element, Number(element.getAttribute('x2')), Number(element.getAttribute('y2')));
			} else {
				const matrix = element.getScreenCTM();
				const scale = matrix ? Math.hypot(matrix.a, matrix.b) : 1;
				const length = element.getTotalLength() * scale;
				strokes.push({ className, length, path: true, outside: false });
				continue;
			}
			const length = start && end ? Math.hypot(end.x - start.x, end.y - start.y) : 0;
			const outside = Boolean(nodeRect && start && end && (
				start.x < nodeRect.left - 40 || start.y < nodeRect.top - 40 ||
				start.x > nodeRect.right + 40 || start.y > nodeRect.bottom + 40 ||
				end.x < nodeRect.left - 40 || end.y < nodeRect.top - 40 ||
				end.x > nodeRect.right + 40 || end.y > nodeRect.bottom + 40
			));
			strokes.push({ className, length, outside, start: start && { x: +start.x.toFixed(1), y: +start.y.toFixed(1) }, end: end && { x: +end.x.toFixed(1), y: +end.y.toFixed(1) } });
		}
		const stem = group?.querySelector('.editor-rotate-stem');
		let stemScreenLength = null;
		if (stem) {
			const a = screenPoint(stem, Number(stem.getAttribute('x1')), Number(stem.getAttribute('y1')));
			const b = screenPoint(stem, Number(stem.getAttribute('x2')), Number(stem.getAttribute('y2')));
			if (a && b) stemScreenLength = +Math.hypot(b.x - a.x, b.y - a.y).toFixed(1);
		}
		const knob = group?.querySelector('.editor-rotate-knob')?.getBoundingClientRect();
		const previewCount = svg?.querySelectorAll('.editor-connection-preview').length || 0;
		return { strokes, stemScreenLength, knob: knob && { x: +knob.x.toFixed(1), y: +knob.y.toFixed(1) }, previewCount };
	}, id);
	measured.push({ id, label, zoom, ...result });
	const longStroke = result.strokes.find((stroke) => stroke.length > 48);
	check(`w13.garis.${label}.${zoom}.pendek`, !longStroke, longStroke ? `${longStroke.className} ${longStroke.length.toFixed(1)}px ${JSON.stringify(longStroke.start)}→${JSON.stringify(longStroke.end)}` : 'tidak ada garis UI lebih dari 48px');
	const escaped = result.strokes.find((stroke) => stroke.outside);
	check(`w13.garis.${label}.${zoom}.dalam`, !escaped, escaped ? `${escaped.className} keluar kotak node + 40px` : 'semua garis UI berada di dalam kotak node + 40px');
	check(`w13.putar.${label}.${zoom}.pendek`, result.stemScreenLength !== null && result.stemScreenLength >= 16 && result.stemScreenLength <= 30, `tangkai=${result.stemScreenLength}`);
}

async function selectNode(id) {
	const target = outline(id);
	const box = await target.boundingBox();
	if (!box) return false;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.waitForTimeout(130);
	return true;
}

const previewCount = () => page.locator('.editor-connection-preview').count();

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.waitForTimeout(400);

	const stored = await page.evaluate(() => {
		try { return JSON.parse(localStorage.getItem('diagram-demo') || 'null'); } catch { return null; }
	});
	const edges = stored?.edges || [];
	check('w13.dokumen.edge-valid', edges.length > 0 && edges.every((edge) => edge.source && edge.target), `${edges.length} sambungan, ${edges.filter((edge) => !edge.source || !edge.target).length} cacat`);
	check('w13.dokumen.waypoint-wajar', edges.every((edge) => !Array.isArray(edge.waypoints) || edge.waypoints.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y) && Math.abs(point.x) < 100000 && Math.abs(point.y) < 100000)), 'tidak ada waypoint di luar jangkauan');

	for (const zoom of [66, 100, 150]) {
		await setZoom(zoom);
		const ids = await nodeIds();
		for (const id of ids.slice(0, 5)) {
			if (await selectNode(id)) await measureSelected(id, `demo-${id}`, zoom);
		}
	}

	const kinds = [
		['general', 'process', 'persegi'],
		['flowchart', 'decision', 'belah-ketupat'],
		['general', 'ellipse', 'elips'],
		['uml', 'actor', 'aktor'],
		['general', 'cylinder', 'silinder'],
		['bpmn', 'bpmn-group', 'grup'],
		['general', 'process', 'berputar']
	];
	for (const [category, type, label] of kinds) {
		const id = await addShape(category, type);
		check(`w13.jenis.${label}.ditambah`, Boolean(id), id || 'bentuk tidak ditambahkan');
		if (!id) continue;
		if (label === 'berputar') {
			await selectNode(id);
			const knob = page.locator(`[data-gradiol-node-id="${id}"] .editor-rotate-handle`).first();
			await knob.focus();
			await knob.press('Enter');
			await page.waitForTimeout(120);
		}
		for (const zoom of [66, 100, 150]) {
			await setZoom(zoom);
			if (await selectNode(id)) await measureSelected(id, label, zoom);
		}
	}

	// Cancellation paths for a live connection preview.
	await setZoom(100);
	const sourceId = (await nodeIds())[0];
	await selectNode(sourceId);
	await page.locator(`[data-gradiol-node-id="${sourceId}"]`).hover();
	// The top dot can sit under the floating toolbar at some zoom levels. Pick
	// a dot that is genuinely hit-testable instead of assuming the first one.
	const dots = page.locator(`[data-gradiol-node-id="${sourceId}"] .editor-connection-dot`);
	let dotBox = null;
	let startX = 0;
	let startY = 0;
	for (let index = 0; index < await dots.count(); index += 1) {
		const candidate = await dots.nth(index).boundingBox();
		if (!candidate) continue;
		const x = candidate.x + candidate.width / 2;
		const y = candidate.y + candidate.height / 2;
		const hittable = await page.evaluate(({ px, py }) => Boolean(document.elementFromPoint(px, py)?.closest?.('.editor-connection-dot')), { px: x, py: y });
		if (hittable) {
			dotBox = candidate;
			startX = x;
			startY = y;
			break;
		}
	}
	if (!dotBox) throw new Error('no hittable connection dot');

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 120, startY + 80, { steps: 6 });
	check('w13.pratinjau.aktif', (await previewCount()) === 1, `${await previewCount()} pratinjau saat drag`);
	await page.keyboard.press('Escape');
	await page.mouse.up();
	await page.waitForTimeout(150);
	check('w13.pratinjau.escape', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah Escape`);

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 90, startY + 40, { steps: 5 });
	await page.evaluate(() => {
		const dotElement = document.activeElement || document.querySelector('.editor-connection-dot');
		dotElement?.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 }));
	});
	await page.mouse.up();
	await page.waitForTimeout(150);
	check('w13.pratinjau.pointercancel', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah pointercancel`);

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 70, startY + 30, { steps: 4 });
	await page.evaluate(() => window.dispatchEvent(new Event('blur')));
	await page.mouse.up();
	await page.waitForTimeout(150);
	check('w13.pratinjau.blur', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah blur jendela`);

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 60, startY + 30, { steps: 4 });
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	await page.mouse.up();
	await page.waitForTimeout(150);
	check('w13.pratinjau.visibilitychange', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah visibilitychange`);

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 100, startY + 50, { steps: 4 });
	// Playwright cannot move the physical pointer beyond the viewport, so the
	// release outside the window is delivered as a pointerup with negative
	// client coordinates after moving to the viewport edge.
	await page.mouse.move(1439, 899);
	await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: -20, clientY: -20, pointerId: 1 })));
	await page.mouse.up();
	await page.waitForTimeout(150);
	check('w13.pratinjau.lepas-luar', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah lepas di luar jendela`);

	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + 100, startY + 50, { steps: 4 });
	await page.evaluate(() => window.dispatchEvent(new Event('blur')));
	await page.mouse.up();
	await selectNode((await nodeIds())[1]);
	check('w13.pratinjau.perubahan-seleksi', (await previewCount()) === 0, `${await previewCount()} pratinjau setelah seleksi lain`);

	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	await setZoom(100);
	const afterReload = await nodeIds();
	if (afterReload.length) {
		await selectNode(afterReload[0]);
		await measureSelected(afterReload[0], 'setelah-reload', 100);
	}
	check('w13.pratinjau.setelah-reload', (await previewCount()) === 0, 'tidak ada pratinjau tersisa setelah reload');

	// The affordance is UI-only and must never reach an exported document.
	await page.getByTitle('Ekspor Diagram').first().click();
	await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
	const [download] = await Promise.all([
		page.waitForEvent('download', { timeout: 45000 }),
		page.locator('[data-testid="editor-export-format-svg"]').click()
	]);
	const path = await download.path();
	const svgText = path ? readFileSync(path, 'utf8') : '';
	check('w13.ekspor.tanpa-putar', !svgText.includes('editor-rotate-stem') && !svgText.includes('editor-rotate-knob'), `SVG ${svgText.length} byte`);

	check('w13.konsol.error', consoleErrors.length === 0 && pageErrors.length === 0, `${consoleErrors.length} error konsol, ${pageErrors.length} page error`);
} catch (error) {
	check('w13.penjalankan', false, String(error?.stack || error));
} finally {
	writeFileSync(resultFile, JSON.stringify({ checks, consoleErrors, pageErrors }, null, '\t'));
	writeFileSync(evidenceFile, JSON.stringify(measured, null, '\t'));
	await browser.close();
}

const failed = checks.filter((item) => item.status === 'fail');
console.log(`w13-line: ${checks.length - failed.length} pass, ${failed.length} fail`);
for (const item of failed.slice(0, 24)) console.log(`FAIL ${item.id}: ${item.detail}`);
if (failed.length) process.exit(1);
