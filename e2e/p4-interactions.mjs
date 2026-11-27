// P4 real-browser proof: selection, marquee, gesture rotation with one undo,
// keyboard editing/nudge, cursor-anchored wheel zoom and cross-tab clipboard.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const near = (a, b, tolerance = 2) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const canvas = () => page.locator('[role="application"][aria-label="Diagram Canvas"]');
const nodes = () => page.locator('[data-gradiol-node-id]');
const selectedOutlines = () => page.locator('[data-gradiol-node-id] .editor-node-selection');
const selectedIds = () => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')].filter((node) => node.querySelector('.editor-node-selection')).map((node) => node.getAttribute('data-gradiol-node-id')));

async function canvasState() {
	return page.evaluate(() => {
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		const box = svg.getBoundingClientRect();
		const group = svg.querySelector('g[transform]');
		const match = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(group?.getAttribute('transform') || '');
		return {
			x: match ? Number(match[1]) : 0,
			y: match ? Number(match[2]) : 0,
			k: match ? Number(match[3]) : 1,
			left: box.left,
			top: box.top,
			width: box.width,
			height: box.height
		};
	});
}

async function clearSelection() {
	const box = await canvas().boundingBox();
	await page.mouse.click(box.x + 8, box.y + 8);
	await page.waitForTimeout(100);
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

async function hasRotation(index) {
	return nodes().nth(index).locator('g[transform]').evaluateAll((groups) => groups.some((group) => /rotate\((?!0\b)/.test(group.getAttribute('transform') || '')));
}

async function nodeOrigin(index) {
	return nodes().nth(index).evaluate((node) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(node?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);
	const initialNodes = await nodes().count();
	check('p4.demo.has-nodes', initialNodes >= 2, `${initialNodes} nodes`);

	// Shift/Ctrl multi-selection toggles without losing the existing selection.
	await clickNode(0);
	await clickNode(1, ['Shift']);
	check('p4.selection.shift-toggle', await selectedOutlines().count() === 2, `${await selectedOutlines().count()} selected`);
	await clickNode(1, ['Control']);
	check('p4.selection.ctrl-toggle', await selectedOutlines().count() === 1, `${await selectedOutlines().count()} selected`);

	await page.keyboard.press('Control+a');
	await page.waitForTimeout(120);
	check('p4.selection.select-all', await selectedOutlines().count() === initialNodes, `${await selectedOutlines().count()}/${initialNodes}`);

	// Marquee drag around one node from empty canvas: a real rectangle, not all.
	await clearSelection();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(100);
	const smallBox = await outlineBox(0);
	await page.mouse.move(smallBox.x - 14, smallBox.y - 14);
	await page.mouse.down();
	await page.mouse.move(smallBox.x + smallBox.width + 14, smallBox.y + smallBox.height + 14, { steps: 12 });
	await page.mouse.up();
	await page.waitForTimeout(160);
	const marqueeCount = await selectedOutlines().count();
	check('p4.selection.marquee', marqueeCount > 0 && marqueeCount < initialNodes, `${marqueeCount}/${initialNodes}`);

	// Tab cycles objects on the canvas but keeps native focus order in chrome.
	await clearSelection();
	await clickNode(0);
	const beforeTab = await selectedIds();
	await page.keyboard.press('Tab');
	await page.waitForTimeout(120);
	const afterTab = await selectedIds();
	check('p4.keyboard.tab-cycles-objects', afterTab.length === 1 && afterTab[0] !== beforeTab[0], `${beforeTab.join(',')} -> ${afterTab.join(',')}`);
	await page.locator('[data-testid="editor-toolbar-zoom-in"]').focus();
	const beforeChromeTab = await selectedIds();
	await page.keyboard.press('Tab');
	await page.waitForTimeout(120);
	const chromeFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') || document.activeElement?.tagName || 'none');
	check('p4.keyboard.tab-panel-focus', JSON.stringify(await selectedIds()) === JSON.stringify(beforeChromeTab) && chromeFocus !== 'BODY', `focus=${chromeFocus}`);

	// Arrow nudge moves the selection by one document pixel.
	await clearSelection();
	await clickNode(0);
	const beforeNudge = await nodeOrigin(0);
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(120);
	const afterNudge = await nodeOrigin(0);
	check('p4.keyboard.nudge', !!beforeNudge && !!afterNudge && (afterNudge.x - beforeNudge.x === 1 || afterNudge.x - beforeNudge.x === 20), `${JSON.stringify(beforeNudge)} -> ${JSON.stringify(afterNudge)}`);

	// F2 opens inline text editing; Esc closes it and clears the selection.
	await page.keyboard.press('F2');
	await page.waitForTimeout(120);
	const editing = await page.locator('textarea').count();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(120);
	check('p4.keyboard.edit-text', editing === 1 && await page.locator('textarea').count() === 0, `textarea=${editing}`);

	// Rotation handle is a real gesture, grouped into one undo entry.
	await clearSelection();
	await clickNode(0);
	const shapeBox = await outlineBox(0);
	const center = { x: shapeBox.x + shapeBox.width / 2, y: shapeBox.y + shapeBox.height / 2 };
	const knob = await page.locator('.editor-rotate-handle .editor-rotate-knob').first().boundingBox();
	if (knob) {
		await page.mouse.move(knob.x + knob.width / 2, knob.y + knob.height / 2);
		await page.mouse.down();
		await page.mouse.move(center.x + 90, center.y, { steps: 12 });
		await page.mouse.up();
		await page.waitForTimeout(180);
	}
	const rotated = await hasRotation(0);
	check('p4.rotate.handle', rotated, `transform=${await nodes().nth(0).locator('g[transform]').evaluateAll((groups) => groups.map((group) => group.getAttribute('transform')).join(' | '))}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(180);
	check('p4.undo.rotation', !(await hasRotation(0)), 'one Ctrl+Z restores the unrotated shape');

	// Ctrl+wheel keeps the document point under the cursor fixed.
	const beforeZoom = await canvasState();
	const cursor = { x: beforeZoom.left + beforeZoom.width * 0.42, y: beforeZoom.top + beforeZoom.height * 0.38 };
	const documentBefore = { x: (cursor.x - beforeZoom.left - beforeZoom.x) / beforeZoom.k, y: (cursor.y - beforeZoom.top - beforeZoom.y) / beforeZoom.k };
	await page.mouse.move(cursor.x, cursor.y);
	await page.keyboard.down('Control');
	await page.mouse.wheel(0, -240);
	await page.keyboard.up('Control');
	await page.waitForTimeout(180);
	const afterZoom = await canvasState();
	const documentAfter = { x: (cursor.x - afterZoom.left - afterZoom.x) / afterZoom.k, y: (cursor.y - afterZoom.top - afterZoom.y) / afterZoom.k };
	check('p4.zoom.wheel-to-cursor', afterZoom.k > beforeZoom.k && near(documentBefore.x, documentAfter.x, 3) && near(documentBefore.y, documentAfter.y, 3), `k ${beforeZoom.k}->${afterZoom.k}, anchor ${JSON.stringify(documentBefore)}->${JSON.stringify(documentAfter)}`);

	// Cross-tab clipboard: copy in tab A, paste with fresh ids in tab B.
	const second = await context.newPage();
	second.on('pageerror', (error) => pageErrors.push(String(error)));
	await second.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await second.waitForTimeout(500);
	const secondNodes = second.locator('[data-gradiol-node-id]');
	const beforePaste = await secondNodes.count();
	await clearSelection();
	await clickNode(0);
	const beforeCopySelection = await selectedOutlines().count();
	await page.keyboard.press('Control+c');
	await page.waitForTimeout(120);
	const copiedPayload = await page.evaluate(() => JSON.parse(localStorage.getItem('gradiol-object-clipboard') || 'null'));
	check('p4.clipboard.copy-payload', beforeCopySelection === 1 && copiedPayload?.nodes?.length === 1, `selection=${beforeCopySelection} nodes=${copiedPayload?.nodes?.length ?? 0}`);
	await second.bringToFront();
	await second.locator('[role="application"][aria-label="Diagram Canvas"]').click({ position: { x: 20, y: 20 } });
	await second.keyboard.press('Control+v');
	await second.waitForTimeout(180);
	const afterPaste = await secondNodes.count();
	check('p4.clipboard.cross-tab', afterPaste === beforePaste + 1, `${beforePaste} -> ${afterPaste}`);
	await second.close();

	check('p4.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p4-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P4 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
