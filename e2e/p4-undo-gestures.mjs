// P4 real-browser proof: each edit gesture is exactly one undo entry.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const near = (a, b, tolerance = 2) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const nodes = () => page.locator('[data-gradiol-node-id]');
const canvas = () => page.locator('[role="application"][aria-label="Diagram Canvas"]');

async function clearSelection() {
	const box = await canvas().boundingBox();
	await page.mouse.click(box.x + 8, box.y + 8);
	await page.keyboard.press('Escape');
	await page.waitForTimeout(100);
}

async function selectFirst() {
	await clearSelection();
	const box = await nodes().nth(0).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.waitForTimeout(120);
	return box;
}

const selectedIds = () => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')].filter((node) => node.querySelector('.editor-node-selection')).map((node) => node.getAttribute('data-gradiol-node-id')));

async function originById(id) {
	return page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((node) => {
		const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(node?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

async function snapshot() {
	return nodes().nth(0).evaluate((node) => {
		const origin = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(node?.getAttribute('transform') || '');
		const outline = node.querySelector('path.editor-node-outline, rect.editor-node-outline');
		const transform = [...node.querySelectorAll('g[transform]')].map((group) => group.getAttribute('transform') || '').join(' | ');
		return {
			x: origin ? Number(origin[1]) : NaN,
			y: origin ? Number(origin[2]) : NaN,
			width: Number(outline?.getAttribute('width') ?? outline?.getBoundingClientRect().width ?? NaN),
			rotated: /rotate\((?!0\b)/.test(transform)
		};
	});
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const beforeDrag = await snapshot();
	const shape = await selectFirst();
	await page.mouse.move(shape.x + shape.width / 2, shape.y + shape.height / 2);
	await page.mouse.down();
	await page.mouse.move(shape.x + shape.width / 2 + 40, shape.y + shape.height / 2 + 20, { steps: 10 });
	await page.mouse.up();
	await page.waitForTimeout(150);
	const afterDrag = await snapshot();
	check('p4.gesture.drag', !near(afterDrag.x, beforeDrag.x) || !near(afterDrag.y, beforeDrag.y), `${JSON.stringify(beforeDrag)} -> ${JSON.stringify(afterDrag)}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(150);
	const afterDragUndo = await snapshot();
	check('p4.undo.drag', near(afterDragUndo.x, beforeDrag.x) && near(afterDragUndo.y, beforeDrag.y), `restored ${JSON.stringify(afterDragUndo)}`);

	const beforeResize = await snapshot();
	await selectFirst();
	const handle = await page.locator('rect.editor-node-handle').last().boundingBox();
	if (handle) {
		await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
		await page.mouse.down();
		await page.mouse.move(handle.x + handle.width / 2 + 30, handle.y + handle.height / 2 + 20, { steps: 10 });
		await page.mouse.up();
		await page.waitForTimeout(150);
	}
	const afterResize = await snapshot();
	check('p4.gesture.resize', !near(afterResize.width, beforeResize.width, 1), `width ${beforeResize.width} -> ${afterResize.width}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(150);
	const afterResizeUndo = await snapshot();
	check('p4.undo.resize', near(afterResizeUndo.width, beforeResize.width, 1), `restored width ${afterResizeUndo.width}`);

	const beforeNudge = await snapshot();
	await selectFirst();
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(120);
	const afterNudge = await snapshot();
	check('p4.gesture.nudge', afterNudge.x > beforeNudge.x, `${beforeNudge.x} -> ${afterNudge.x}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(120);
	const afterNudgeUndo = await snapshot();
	check('p4.undo.nudge', near(afterNudgeUndo.x, beforeNudge.x), `restored ${afterNudgeUndo.x}`);

	const beforeRotate = await snapshot();
	const shapeAgain = await selectFirst();
	const center = { x: shapeAgain.x + shapeAgain.width / 2, y: shapeAgain.y + shapeAgain.height / 2 };
	const knob = await page.locator('.editor-rotate-handle .editor-rotate-knob').first().boundingBox();
	if (knob) {
		await page.mouse.move(knob.x + knob.width / 2, knob.y + knob.height / 2);
		await page.mouse.down();
		await page.mouse.move(center.x + 90, center.y, { steps: 12 });
		await page.mouse.up();
		await page.waitForTimeout(150);
	}
	const afterRotate = await snapshot();
	check('p4.gesture.rotate', afterRotate.rotated, `rotated=${afterRotate.rotated}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(150);
	const afterRotateUndo = await snapshot();
	check('p4.undo.rotate', !afterRotateUndo.rotated, `rotated=${afterRotateUndo.rotated}`);

	// Typing a numeric inspector field is one undo entry, not one per keystroke.
	await clearSelection();
	const inspectorBox = await nodes().nth(0).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	await page.mouse.click(inspectorBox.x + inspectorBox.width / 2, inspectorBox.y + inspectorBox.height / 2);
	await page.waitForTimeout(120);
	const xInput = page.locator('input[aria-label="Posisi X"]');
	if (await page.locator('.editor-property-panel').count() === 0) {
		await page.locator('button[aria-label="Panel Format"]').click();
		await page.waitForTimeout(150);
	}
	await page.locator('button[role="tab"]').filter({ hasText: 'Susun' }).first().click();
	await page.waitForTimeout(120);
	const originalX = Number(await xInput.inputValue());
	await xInput.click();
	await page.keyboard.press('Control+a');
	await xInput.pressSequentially('777');
	await page.keyboard.press('Tab');
	await page.waitForTimeout(180);
	const typedX = Number(await xInput.inputValue());
	check('p4.inspector.typing', typedX === 777 && typedX !== originalX, `${originalX} -> ${typedX}`);
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(180);
	check('p4.undo.inspector-typing', Number(await xInput.inputValue()) === originalX, `restored ${await xInput.inputValue()}`);

	// Grouped nodes are selected and dragged together, still as one undo entry.
	await clearSelection();
	let box = await nodes().nth(0).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.keyboard.down('Shift');
	box = await nodes().nth(1).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.keyboard.up('Shift');
	await page.waitForTimeout(120);
	const grouped = await selectedIds();
	await page.keyboard.press('Control+k');
	await page.locator('.editor-command-search').waitFor({ timeout: 10000 });
	await page.locator('.editor-command-search').fill('Kelompokkan');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(180);
	await clearSelection();
	box = await nodes().nth(0).locator('path.editor-node-outline, rect.editor-node-outline').first().boundingBox();
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.waitForTimeout(120);
	const groupSelection = await selectedIds();
	check('p4.group.select', grouped.length === 2 && groupSelection.length === 2, `${grouped.join(',')} -> ${groupSelection.join(',')}`);
	const groupBefore = await Promise.all(groupSelection.map((id) => originById(id)));
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2 + 25, { steps: 10 });
	await page.mouse.up();
	await page.waitForTimeout(150);
	const groupAfter = await Promise.all(groupSelection.map((id) => originById(id)));
	const deltas = groupAfter.map((origin, index) => ({ x: origin.x - groupBefore[index].x, y: origin.y - groupBefore[index].y }));
	check('p4.group.drag', deltas.every((delta) => !near(delta.x, 0) || !near(delta.y, 0)) && near(deltas[0].x, deltas[1].x) && near(deltas[0].y, deltas[1].y), JSON.stringify(deltas));
	await page.keyboard.press('Control+z');
	await page.waitForTimeout(150);
	const groupRestored = await Promise.all(groupSelection.map((id) => originById(id)));
	check('p4.undo.group-drag', groupRestored.every((origin, index) => near(origin.x, groupBefore[index].x) && near(origin.y, groupBefore[index].y)), JSON.stringify(groupRestored));

	check('p4.undo.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p4-undo-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P4 undo-gesture test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
