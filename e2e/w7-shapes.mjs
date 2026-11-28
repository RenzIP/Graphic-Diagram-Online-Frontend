// W7c real-browser proof: the shape panel has one tidy section order, every
// visible shape button drags through the same size-aware payload, and a real
// panel-to-canvas drop restores the same outline and box as the preview.
// Runs against the local demo editor; no backend credentials are required.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';
import { getDefaultNodeSize } from '../lib/utils/nodes.js';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(String(error)));

const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));

async function waitFor(checkFn, timeout = 10000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await page.waitForTimeout(150);
	}
	return false;
}

async function payloadOf(selector) {
	return page.evaluate((target) => {
		const button = document.querySelector(target);
		if (!button) return { found: false, draggable: false };
		const transfer = new DataTransfer();
		button.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }));
		const raw = transfer.getData('application/gradiol-node');
		try {
			return { found: true, draggable: button.draggable === true, payload: JSON.parse(raw || 'null') };
		} catch {
			return { found: true, draggable: button.draggable === true, payload: null, raw };
		}
	}, selector);
}

function sizeMatches(payload, expected) {
	return Boolean(payload && payload.width === expected.width && payload.height === expected.height);
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	check('w7.panel.editor-muat', !(await page.locator('body').innerText()).includes('Application error'), 'demo editor terbuka');

	const panel = page.locator('[data-testid="editor-shape-panel"]');
	const heading = await panel.locator('.editor-shape-head h3').innerText();
	check('w7.panel.judul-indonesia', heading.trim() === 'Bentuk', `judul=${heading}`);

	const order = await page.evaluate(() => {
		const root = document.querySelector('[data-testid="editor-shape-panel"] .custom-scrollbar');
		return [...root.children].filter((node) => node.classList.contains('editor-category')).map((node) => ({
			id: node.getAttribute('data-testid'),
			head: (node.querySelector('.editor-category-button, .editor-scratchpad-head')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20),
			library: Boolean(node.querySelector('[data-testid^="editor-shape-category-"]'))
		}));
	});
	const indexOfId = (id) => order.findIndex((section) => section.id === id);
	const libraryAt = order.findIndex((section) => section.library);
	check('w7.panel.urutan-rapi', indexOfId('editor-category-scratchpad') === 0 && indexOfId('editor-category-diagram') > 0 && indexOfId('editor-category-tools') > indexOfId('editor-category-diagram') && libraryAt > indexOfId('editor-category-tools'), JSON.stringify(order.map((section) => section.id || section.head)));

	const layout = await page.evaluate(() => {
		const first = document.querySelector('[data-testid="editor-shape-panel"] .custom-scrollbar > .editor-category');
		const grid = document.querySelector('[data-testid="editor-shape-panel"] .editor-shape-grid');
		const button = document.querySelector('[data-testid="editor-shape-panel"] .editor-shape-button');
		const panelNode = document.querySelector('[data-testid="editor-shape-panel"]');
		return {
			borderTop: Number.parseFloat(getComputedStyle(first).borderTopWidth),
			columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
			buttonWidth: button.getBoundingClientRect().width,
			gridWidth: grid.getBoundingClientRect().width,
			panelOverflow: panelNode.scrollWidth - panelNode.clientWidth
		};
	});
	check('w7.panel.tata-letak', layout.borderTop === 1 && layout.columns >= 2 && layout.buttonWidth > 40 && layout.buttonWidth <= layout.gridWidth && layout.panelOverflow <= 1, JSON.stringify(layout));

	const umlHeader = page.locator('[data-testid="editor-shape-category-uml"]');
	if ((await umlHeader.getAttribute('aria-expanded')) !== 'true') await umlHeader.click();
	const toolsHeader = page.locator('[data-testid="editor-category-tools"] .editor-category-button');
	if ((await toolsHeader.getAttribute('aria-expanded')) !== 'true') await toolsHeader.click();

	const lifelineSize = getDefaultNodeSize('lifeline');
	const library = await payloadOf('[data-testid="editor-shape-uml-lifeline"]');
	check('w7.drag.payload-pustaka', library.found && library.draggable && sizeMatches(library.payload, lifelineSize) && library.payload?.label === 'Lifeline', JSON.stringify(library.payload));

	const beforeClick = await nodeIds();
	await page.locator('[data-testid="editor-shape-uml-lifeline"]').click();
	const afterClick = await waitFor(async () => (await nodeIds()).length === beforeClick.length + 1) ? await nodeIds() : [];
	const clickedId = afterClick.find((id) => !beforeClick.includes(id));
	check('w7.klik.menambah-node', Boolean(clickedId), `${beforeClick.length} -> ${afterClick.length || beforeClick.length}`);

	const diagram = await payloadOf('[data-testid="editor-shape-diagram-lifeline"]');
	check('w7.drag.payload-diagram', diagram.found && diagram.draggable && sizeMatches(diagram.payload, lifelineSize), JSON.stringify(diagram.payload));

	const textSize = getDefaultNodeSize('text');
	const tool = await payloadOf('[data-testid="editor-shape-tools-text"]');
	check('w7.drag.payload-alat', tool.found && tool.draggable && sizeMatches(tool.payload, textSize) && tool.payload?.label === 'Teks', JSON.stringify(tool.payload));

	if (clickedId) {
		const outline = page.locator(`[data-gradiol-node-id="${clickedId}"] path.editor-node-outline, [data-gradiol-node-id="${clickedId}"] rect.editor-node-outline`).first();
		const box = await outline.boundingBox();
		if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
		await page.waitForTimeout(120);
	}
	const capture = page.locator('[data-testid="editor-category-scratchpad"] .editor-scratchpad-capture');
	check('w7.scratchpad.tombol-aktif', await capture.isEnabled(), 'seleksi node mengaktifkan Tambah seleksi');
	if (await capture.isEnabled()) await capture.click();
	await page.waitForTimeout(120);
	const scratchButton = page.locator('[data-testid^="editor-shape-scratchpad-"]').first();
	check('w7.scratchpad.entri-baru', await scratchButton.count() === 1, `entri=${await scratchButton.count()}`);
	const scratch = await payloadOf('[data-testid^="editor-shape-scratchpad-"]');
	check('w7.drag.payload-scratchpad', scratch.found && scratch.draggable && sizeMatches(scratch.payload, lifelineSize) && scratch.payload?.label === 'Lifeline', JSON.stringify(scratch.payload));

	const buttons = await panel.locator('.editor-shape-button').evaluateAll((items) => items.map((item) => ({ draggable: item.draggable === true, title: item.title || '', id: item.dataset.testid || '' })));
	check('w7.drag.semua-tombol-draggable', buttons.length > 0 && buttons.every((item) => item.draggable), `total=${buttons.length}, tidak-draggable=${buttons.filter((item) => !item.draggable).map((item) => item.id).join(',') || 'nol'}`);
	check('w7.drag.semua-tombol-berukuran', buttons.every((item) => /\d+ × \d+ px/.test(item.title)), `tanpa-ukuran=${buttons.filter((item) => !/\d+ × \d+ px/.test(item.title)).map((item) => item.id).join(',') || 'nol'}`);

	const canvas = page.locator('[role="application"][aria-label="Diagram Canvas"]');
	const beforeDrop = await nodeIds();
	await page.locator('[data-testid="editor-shape-uml-lifeline"]').dragTo(canvas, { targetPosition: { x: 760, y: 420 } });
	const dropped = await waitFor(async () => (await nodeIds()).length === beforeDrop.length + 1) ? await nodeIds() : [];
	const droppedId = dropped.find((id) => !beforeDrop.includes(id));
	check('w7.drop.menambah-node', Boolean(droppedId), `${beforeDrop.length} -> ${dropped.length || beforeDrop.length}`);
	if (droppedId) {
		const placed = await page.evaluate((id) => {
			const node = document.querySelector(`[data-gradiol-node-id="${id}"]`);
			const shape = node?.querySelector('path.editor-node-outline');
			const box = shape?.getBBox();
			return box ? { width: box.width, height: box.height, d: shape.getAttribute('d') } : null;
		}, droppedId);
		check('w7.drop.ukuran-sama-dengan-preview', placed?.width === lifelineSize.width && placed?.height === lifelineSize.height, JSON.stringify(placed));
		check('w7.drop.bentuk-sama-dengan-preview', /^M 30 0 L 30 140/.test(placed?.d || ''), placed?.d || 'tanpa path');
	}

	for (const theme of ['light', 'dark']) {
		const themeContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		await themeContext.addInitScript((value) => {
			localStorage.setItem('user_settings', JSON.stringify({ autoSave: false, notifications: false, schemaVersion: 1, theme: value }));
		}, theme);
		const themePage = await themeContext.newPage();
		themePage.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
		themePage.on('pageerror', (error) => pageErrors.push(String(error)));
		await themePage.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await themePage.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
		const applied = await themePage.evaluate(() => document.documentElement.getAttribute('data-theme'));
		check(`w7.tema.${theme}`, theme === 'dark' ? applied === null : applied === theme, `data-theme=${applied ?? 'tidak ada'}`);
		for (const width of [375, 768, 1024, 1440]) {
			await themePage.setViewportSize({ width, height: 900 });
			await themePage.waitForTimeout(120);
			const overflow = await themePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			check(`w7.tanpa-overflow.${theme}.${width}`, overflow <= 1, `overflow=${overflow}px`);
		}
		await themeContext.close();
	}

	check('w7.konsol.nol-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'nol');
	check('w7.halaman.nol-error', pageErrors.length === 0, pageErrors.join(' | ') || 'nol');
} catch (error) {
	check('w7.alur.nol-exception', false, String(error?.stack || error));
} finally {
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync('e2e/w7-shapes-results.json', `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`W7 shapes browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
	await browser.close();
}
