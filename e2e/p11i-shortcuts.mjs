// P11i real-browser proof for the ten shortcut rows still marked unproven in
// docs/CONTROLS.md. Events come from Playwright in a real browser; this file makes
// no screen-reader or physical-device claim.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('p11i-shortcuts-results.json', import.meta.url);
const editorSettings = {
	autoSave: false,
	snapToGrid: false,
	gridVisible: true,
	smartGuides: true,
	statusBarVisible: true
};

function check(id, status, detail = '') {
	checks.push({
		id,
		status: status === true ? 'pass' : status === false ? 'fail' : status,
		detail
	});
}

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		skipped: checks.filter((item) => item.status === 'skip').length,
		checks
	};
}

function emit(message, exitCode = 0) {
	const result = summary();
	writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
	console.log(message);
	if (exitCode) process.exit(exitCode);
	if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
}

const near = (a, b, tolerance = 1) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
const config = loadE2EEnv();
const demoUrl = config.baseUrl || 'http://localhost:3000/editor/demo';
const logs = [];

function watch(target, label) {
	const log = { label, pageErrors: [], consoleErrors: [] };
	logs.push(log);
	target.on('pageerror', (error) => log.pageErrors.push(String(error)));
	target.on('console', (message) => {
		if (message.type() === 'error') log.consoleErrors.push(message.text());
	});
	target.on('dialog', (dialog) => dialog.accept().catch(() => {}));
}

const nodeIds = (target) => target.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((element) => element.getAttribute('data-gradiol-node-id')));

const selectedIds = (target) => target.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.filter((element) => element.querySelector('.editor-node-selection'))
	.map((element) => element.getAttribute('data-gradiol-node-id')));

async function canvasState(target) {
	return target.evaluate(() => {
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		const group = svg?.querySelector('g[transform]');
		const match = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)\s*scale\(\s*(-?[\d.]+)\s*\)/
			.exec(group?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) } : null;
	});
}

async function nodeOrigin(target, idOrIndex) {
	return target.evaluate((value) => {
		const elements = [...document.querySelectorAll('[data-gradiol-node-id]')];
		const node = typeof value === 'number'
			? elements[value]
			: elements.find((element) => element.getAttribute('data-gradiol-node-id') === String(value));
		const match = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	}, idOrIndex);
}

async function waitForNodeCount(target, expected) {
	await target.waitForFunction(
		(count) => document.querySelectorAll('[data-gradiol-node-id]').length === count,
		expected,
		{ timeout: 8000 }
	).catch(() => {});
}

async function waitForOrigin(target, idOrIndex, expected, tolerance = 1.5) {
	await target.waitForFunction(({ value, x, y, tolerance: limit }) => {
		const elements = [...document.querySelectorAll('[data-gradiol-node-id]')];
		const node = typeof value === 'number'
			? elements[value]
			: elements.find((element) => element.getAttribute('data-gradiol-node-id') === String(value));
		const match = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
		return Boolean(match)
			&& Math.abs(Number(match[1]) - x) <= limit
			&& Math.abs(Number(match[2]) - y) <= limit;
	}, { value: idOrIndex, x: expected.x, y: expected.y, tolerance }, { timeout: 8000 }).catch(() => {});
}

async function waitForZoom(target, minimum) {
	await target.waitForFunction((min) => {
		const group = document.querySelector('[role="application"][aria-label="Diagram Canvas"] g[transform]');
		const match = /scale\(\s*(-?[\d.]+)\s*\)/.exec(group?.getAttribute('transform') || '');
		return Boolean(match) && Number(match[1]) >= min;
	}, minimum, { timeout: 8000 }).catch(() => {});
}

async function waitForZoomReset(target) {
	await target.waitForFunction(() => {
		const group = document.querySelector('[role="application"][aria-label="Diagram Canvas"] g[transform]');
		const match = /scale\(\s*(-?[\d.]+)\s*\)/.exec(group?.getAttribute('transform') || '');
		return Boolean(match) && Math.abs(Number(match[1]) - 1) <= 0.02;
	}, null, { timeout: 8000 }).catch(() => {});
}

async function selectNode(target, index = 0) {
	const outline = target.locator('[data-gradiol-node-id]').nth(index)
		.locator('path.editor-node-outline, rect.editor-node-outline').first();
	const box = await outline.boundingBox();
	if (!box) throw new Error(`node ${index} outline has no bounding box`);
	await target.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await target.waitForFunction((nodeIndex) => {
		const node = document.querySelectorAll('[data-gradiol-node-id]')[nodeIndex];
		return Boolean(node?.querySelector('.editor-node-selection'));
	}, index, { timeout: 6000 }).catch(() => {});
}

async function emptyCanvasPoint(target) {
	const box = await target.locator('[data-testid="editor-canvas"]').boundingBox();
	if (!box) throw new Error('canvas has no bounding box');
	const candidates = [
		{ x: box.x + 40, y: box.y + box.height - 50 },
		{ x: box.x + box.width - 60, y: box.y + 50 },
		{ x: box.x + box.width - 80, y: box.y + box.height - 80 },
		{ x: box.x + 30, y: box.y + 30 }
	];
	for (const point of candidates) {
		const free = await target.evaluate(({ x, y }) => {
			const svg = document.querySelector('[data-testid="editor-canvas"]');
			const hit = document.elementFromPoint(x, y);
			return Boolean(hit && svg?.contains(hit) && !hit.closest('[data-gradiol-node-id], [data-gradiol-edge-id]'));
		}, point);
		if (free) return point;
	}
	return candidates[0];
}

async function runFlow(name, fn) {
	try {
		await fn();
	} catch (error) {
		check(`${name}.run`, 'fail', String(error).slice(0, 300));
	}
}

let browser = null;
let page = null;

async function openDemo() {
	await page.goto(demoUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.evaluate(() => {
		localStorage.removeItem('diagram-demo');
		localStorage.removeItem('diagram-demo-title');
		localStorage.removeItem('diagram-demo-type');
	});
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForFunction(
		() => document.querySelectorAll('[data-gradiol-node-id]').length > 0,
		null,
		{ timeout: 20000 }
	);
	await page.waitForTimeout(150);
}

async function runSaveFlow() {
	const backend = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
	const apiUrl = backend.apiUrl.replace(/\/+$/, '');
	const localDevApi = /^https?:\/\/(localhost|127\.0\.0\.1):8081(?:\/api)?\/?$/.test(apiUrl);
	if (!localDevApi || !backend.email || !backend.password || !backend.documentId) {
		check('p11i.shortcut.save.config', 'fail', 'backend config requires a local 8081 API, credentials and documentId');
		return;
	}

	let auth = null;
	let original = null;
	let saveContext = null;
	try {
		const loginResponse = await fetch(`${apiUrl}/auth/login`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ identifier: backend.email, password: backend.password })
		});
		const session = await loginResponse.json().catch(() => ({}));
		if (!loginResponse.ok || !session.token) {
			check('p11i.shortcut.save.login', 'fail', `login status=${loginResponse.status}`);
			return;
		}
		check('p11i.shortcut.save.login', 'pass', `login status=${loginResponse.status}`);
		auth = { Authorization: `Bearer ${session.token}` };

		const originalResponse = await fetch(`${apiUrl}/documents/${backend.documentId}`, { headers: auth });
		original = await originalResponse.json().catch(() => null);
		if (!originalResponse.ok || !Array.isArray(original?.content?.nodes) || original.content.nodes.length === 0) {
			check('p11i.shortcut.save.document', 'fail', `GET status=${originalResponse.status}`);
			return;
		}

		const newLabel = `P11I Ctrl+S ${Date.now()}`;
		const origin = new URL(backend.baseUrl).origin;
		saveContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
		await saveContext.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
		await saveContext.addInitScript(({ settings, token }) => {
			localStorage.setItem('user_settings', JSON.stringify(settings));
			localStorage.setItem('auth_token', token);
		}, { settings: editorSettings, token: session.token });
		const savePage = await saveContext.newPage();
		watch(savePage, 'save');
		await savePage.goto(`${origin}/editor/${backend.documentId}`, { waitUntil: 'networkidle', timeout: 60000 });
		await savePage.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		await selectNode(savePage, 0);

		const formatPanel = savePage.locator('.editor-property-panel[aria-label="Panel Format"]');
		if (!(await formatPanel.isVisible())) {
			await savePage.locator('button[title="Panel Format"]').first().click();
		}
		await formatPanel.waitFor({ state: 'visible', timeout: 10000 });
		await formatPanel.getByRole('tab', { name: 'Teks' }).click();
		const labelField = formatPanel.getByLabel('Teks node', { exact: true }).first();
		await labelField.fill(newLabel);
		await labelField.press('Tab');
		await savePage.waitForFunction((label) => [...document.querySelectorAll('svg text')]
			.some((element) => (element.textContent || '').replace(/\s+/g, ' ').trim() === label),
		newLabel, { timeout: 6000 }).catch(() => {});

		await savePage.keyboard.press('Control+s');
		await savePage.waitForFunction(
			() => /Tersimpan/.test(document.querySelector('.editor-save-state')?.textContent || ''),
			null,
			{ timeout: 15000 }
		);
		const saveState = ((await savePage.locator('.editor-save-state').textContent()) || '').trim();
		check('p11i.shortcut.save.state', /Tersimpan/.test(saveState), saveState);

		const savedResponse = await fetch(`${apiUrl}/documents/${backend.documentId}`, { headers: auth });
		const saved = await savedResponse.json().catch(() => ({}));
		const persisted = savedResponse.ok
			&& (saved?.content?.nodes || []).some((node) => node.label === newLabel);
		check('p11i.shortcut.save', persisted,
			persisted ? 'changed label present in GET document' : `GET status=${savedResponse.status}`);
	} catch (error) {
		check('p11i.shortcut.save.run', 'fail', String(error).slice(0, 300));
	} finally {
		if (saveContext) await saveContext.close().catch(() => {});
		if (original && auth) {
			try {
				await fetch(`${apiUrl}/documents/${backend.documentId}`, {
					method: 'PUT',
					headers: { ...auth, 'Content-Type': 'application/json' },
					body: JSON.stringify({ content: original.content, view: original.view, title: original.title })
				});
			} catch {
				// Best effort: restore is only for repeatable local E2E runs.
			}
		}
	}
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript((settings) => {
		localStorage.setItem('user_settings', JSON.stringify(settings));
	}, editorSettings);
	page = await context.newPage();
	watch(page, 'demo');

	await runFlow('p11i.shortcut.duplicate', async () => {
		await openDemo();
		await selectNode(page, 0);
		const before = await nodeIds(page);
		await page.keyboard.press('Control+d');
		await waitForNodeCount(page, before.length + 1);
		const after = await nodeIds(page);
		const added = after.filter((id) => !before.includes(id));
		check('p11i.shortcut.duplicate', after.length === before.length + 1 && added.length === 1,
			`nodes ${before.length} -> ${after.length}, new=${added.join(',') || 'none'}`);
	});

	await runFlow('p11i.shortcut.nudge10', async () => {
		await openDemo();
		await selectNode(page, 0);
		const id = (await nodeIds(page))[0];
		const before = await nodeOrigin(page, id);
		await page.keyboard.press('Shift+ArrowRight');
		await waitForOrigin(page, id, { x: before.x + 10, y: before.y });
		const after = await nodeOrigin(page, id);
		check('p11i.shortcut.nudge10',
			near(after?.x, before.x + 10, 1.5) && near(after?.y, before.y, 1.5),
			`origin ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);

		await page.locator('[data-testid="editor-toolbar-zoom-in"]').focus();
		const gateBefore = await nodeOrigin(page, id);
		await page.keyboard.press('Shift+ArrowRight');
		await page.waitForTimeout(150);
		const gateAfter = await nodeOrigin(page, id);
		check('p11i.shortcut.nudge10.canvas-only',
			near(gateAfter?.x, gateBefore?.x, 0.5) && near(gateAfter?.y, gateBefore?.y, 0.5),
			`toolbar-focused origin ${JSON.stringify(gateBefore)} -> ${JSON.stringify(gateAfter)}`);
	});

	await runFlow('p11i.shortcut.undo', async () => {
		await openDemo();
		await selectNode(page, 0);
		const id = (await nodeIds(page))[0];
		const original = await nodeOrigin(page, id);
		await page.keyboard.press('Shift+ArrowRight');
		await waitForOrigin(page, id, { x: original.x + 10, y: original.y });
		const moved = await nodeOrigin(page, id);
		check('p11i.shortcut.undo.change', near(moved?.x, original.x + 10, 1.5),
			`x ${original.x} -> ${moved?.x}`);
		await page.keyboard.press('Control+z');
		await waitForOrigin(page, id, original);
		const undone = await nodeOrigin(page, id);
		check('p11i.shortcut.undo', near(undone?.x, original.x, 1.5) && near(undone?.y, original.y, 1.5),
			`origin restored to ${JSON.stringify(undone)}`);
	});

	await runFlow('p11i.shortcut.redo', async () => {
		await openDemo();
		await selectNode(page, 0);
		const id = (await nodeIds(page))[0];
		const original = await nodeOrigin(page, id);
		const moved = { x: original.x + 10, y: original.y };
		await page.keyboard.press('Shift+ArrowRight');
		await waitForOrigin(page, id, moved);
		await page.keyboard.press('Control+z');
		await waitForOrigin(page, id, original);
		await page.keyboard.press('Control+Shift+z');
		await waitForOrigin(page, id, moved);
		const redone = await nodeOrigin(page, id);
		check('p11i.shortcut.redo', near(redone?.x, moved.x, 1.5) && near(redone?.y, moved.y, 1.5),
			`Control+Shift+Z origin ${JSON.stringify(redone)}`);

		await page.keyboard.press('Control+z');
		await waitForOrigin(page, id, original);
		await page.keyboard.press('Control+y');
		await waitForOrigin(page, id, moved);
		const yRedone = await nodeOrigin(page, id);
		check('p11i.shortcut.redo.ctrl-y', near(yRedone?.x, moved.x, 1.5) && near(yRedone?.y, moved.y, 1.5),
			`Control+Y origin ${JSON.stringify(yRedone)}`);
	});

	await runFlow('p11i.shortcut.zoom-reset', async () => {
		await openDemo();
		await page.locator('[data-testid="editor-toolbar-zoom-in"]').click();
		await waitForZoom(page, 1.01);
		const zoomed = await canvasState(page);
		check('p11i.shortcut.zoom-reset.zoomed', Boolean(zoomed && zoomed.k > 1.01),
			`k=${zoomed?.k ?? 'n/a'}`);

		await page.keyboard.press('Control+0');
		await waitForZoomReset(page);
		const reset = await canvasState(page);
		const status = ((await page.locator('[data-testid="editor-status-zoom"]').textContent()) || '').trim();
		check('p11i.shortcut.zoom-reset',
			Boolean(reset && near(reset.k, 1, 0.02)) && /100%/.test(status),
			`k=${reset?.k ?? 'n/a'}, status=${status}`);

		await page.locator('[data-testid="editor-toolbar-zoom-in"]').click();
		await waitForZoom(page, 1.01);
		const input = page.locator('[data-testid="editor-toolbar-zoom-input"]');
		await input.focus();
		const beforeEditable = await canvasState(page);
		await page.keyboard.press('Control+0');
		await page.waitForTimeout(150);
		const afterEditable = await canvasState(page);
		const focusKept = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'editor-toolbar-zoom-input');
		check('p11i.shortcut.zoom-reset.editable-gating',
			Boolean(beforeEditable && afterEditable
				&& near(afterEditable.k, beforeEditable.k, 0.02)
				&& near(afterEditable.x, beforeEditable.x, 0.5)
				&& near(afterEditable.y, beforeEditable.y, 0.5)
				&& focusKept),
			`k ${beforeEditable?.k} -> ${afterEditable?.k}, focusKept=${focusKept}`);
	});

	await runFlow('p11i.shortcut.delete', async () => {
		await openDemo();
		const before = await nodeIds(page);
		await selectNode(page, 0);
		await page.keyboard.press('Delete');
		await waitForNodeCount(page, before.length - 1);
		const afterDelete = await nodeIds(page);
		check('p11i.shortcut.delete',
			afterDelete.length === before.length - 1 && !afterDelete.includes(before[0]),
			`nodes ${before.length} -> ${afterDelete.length}, removed=${before[0]}`);

		await selectNode(page, 0);
		const secondId = (await nodeIds(page))[0];
		await page.keyboard.press('Backspace');
		await waitForNodeCount(page, before.length - 2);
		const afterBackspace = await nodeIds(page);
		check('p11i.shortcut.delete.backspace',
			afterBackspace.length === before.length - 2 && !afterBackspace.includes(secondId),
			`nodes ${afterDelete.length} -> ${afterBackspace.length}, removed=${secondId}`);

		await page.locator('[data-testid="editor-shape-search"]').focus();
		const countBeforeGate = (await nodeIds(page)).length;
		await page.keyboard.press('Backspace');
		await page.waitForTimeout(150);
		const countAfterGate = (await nodeIds(page)).length;
		check('p11i.shortcut.delete.editable-gating', countAfterGate === countBeforeGate,
			`search-focused nodes ${countBeforeGate} -> ${countAfterGate}`);
	});

	await runFlow('p11i.shortcut.shape-search', async () => {
		await openDemo();
		const search = page.locator('[data-testid="editor-shape-search"]');
		await search.fill('');
		await page.evaluate(() => {
			if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
		});
		await page.keyboard.press('/');
		await page.waitForFunction(
			() => document.activeElement?.getAttribute('data-testid') === 'editor-shape-search',
			null,
			{ timeout: 6000 }
		).catch(() => {});
		const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
		check('p11i.shortcut.shape-search', focused === 'editor-shape-search',
			`activeElement=${focused ?? 'none'}`);

		const beforeCount = await page.locator('.editor-shape-button:visible').count();
		await page.keyboard.type('lifeline');
		await page.waitForTimeout(200);
		const afterCount = await page.locator('.editor-shape-button:visible').count();
		const lifelineVisible = await page.locator('[data-testid="editor-shape-uml-lifeline"]')
			.isVisible().catch(() => false);
		check('p11i.shortcut.shape-search.filter',
			afterCount > 0 && afterCount < beforeCount && lifelineVisible,
			`visible shapes ${beforeCount} -> ${afterCount}, lifeline=${lifelineVisible}`);

		await search.fill('');
		await page.locator('button[data-testid="editor-header-title"]').click();
		const titleInput = page.locator('input[data-testid="editor-header-title"]');
		await titleInput.waitFor({ state: 'visible', timeout: 6000 });
		await titleInput.fill('Shortcut');
		const valueBefore = await titleInput.inputValue();
		await page.keyboard.press('/');
		await page.waitForTimeout(120);
		const valueAfter = await titleInput.inputValue();
		const focusAfter = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
		check('p11i.shortcut.shape-search.editable-gating',
			valueAfter === `${valueBefore}/` && focusAfter === 'editor-header-title',
			`value=${valueAfter}, activeElement=${focusAfter ?? 'none'}`);
	});

	await runFlow('p11i.shortcut.space-pan', async () => {
		await openDemo();
		const before = await canvasState(page);
		const originBefore = await nodeOrigin(page, 0);
		const point = await emptyCanvasPoint(page);
		await page.keyboard.down('Space');
		await page.mouse.move(point.x, point.y);
		await page.mouse.down();
		await page.mouse.move(point.x + 90, point.y + 60, { steps: 8 });
		await page.mouse.up();
		await page.keyboard.up('Space');
		await page.waitForTimeout(150);
		const after = await canvasState(page);
		const originAfter = await nodeOrigin(page, 0);
		check('p11i.shortcut.space-pan',
			Boolean(before && after
				&& (Math.abs(after.x - before.x) > 2 || Math.abs(after.y - before.y) > 2)
				&& near(after.k, before.k, 0.001)
				&& near(originAfter?.x, originBefore?.x, 0.5)
				&& near(originAfter?.y, originBefore?.y, 0.5)),
			`transform ${JSON.stringify(before)} -> ${JSON.stringify(after)}, origin ${JSON.stringify(originBefore)} -> ${JSON.stringify(originAfter)}`);

		await page.locator('[data-testid="editor-shape-search"]').focus();
		const gatePoint = await emptyCanvasPoint(page);
		const gateBefore = await canvasState(page);
		await page.keyboard.down('Space');
		await page.mouse.move(gatePoint.x, gatePoint.y);
		await page.mouse.down();
		await page.mouse.move(gatePoint.x + 70, gatePoint.y + 40, { steps: 6 });
		await page.mouse.up();
		await page.keyboard.up('Space');
		await page.waitForTimeout(150);
		const gateAfter = await canvasState(page);
		check('p11i.shortcut.space-pan.editable-gating',
			Boolean(gateBefore && gateAfter
				&& near(gateAfter.x, gateBefore.x, 0.5)
				&& near(gateAfter.y, gateBefore.y, 0.5)
				&& near(gateAfter.k, gateBefore.k, 0.001)),
			`search-focused transform ${JSON.stringify(gateBefore)} -> ${JSON.stringify(gateAfter)}`);
	});

	await runFlow('p11i.shortcut.middle-pan', async () => {
		await openDemo();
		await selectNode(page, 0);
		const selectedBefore = await selectedIds(page);
		const before = await canvasState(page);
		const originBefore = await nodeOrigin(page, 0);
		const point = await emptyCanvasPoint(page);
		await page.mouse.move(point.x, point.y);
		await page.mouse.down({ button: 'middle' });
		await page.mouse.move(point.x + 80, point.y + 55, { steps: 8 });
		await page.mouse.up({ button: 'middle' });
		await page.waitForTimeout(150);
		const after = await canvasState(page);
		const originAfter = await nodeOrigin(page, 0);
		const selectedAfter = await selectedIds(page);
		const panned = Boolean(before && after
			&& (Math.abs(after.x - before.x) > 2 || Math.abs(after.y - before.y) > 2)
			&& near(after.k, before.k, 0.001)
			&& near(originAfter?.x, originBefore?.x, 0.5)
			&& near(originAfter?.y, originBefore?.y, 0.5)
			&& JSON.stringify(selectedAfter) === JSON.stringify(selectedBefore));
		check('p11i.shortcut.middle-pan', panned,
			`transform ${JSON.stringify(before)} -> ${JSON.stringify(after)}, selection ${JSON.stringify(selectedBefore)} -> ${JSON.stringify(selectedAfter)}, origin ${JSON.stringify(originBefore)} -> ${JSON.stringify(originAfter)}`);
	});

	if (process.env.E2E_BACKEND === '1') {
		await runFlow('p11i.shortcut.save', runSaveFlow);
	} else {
		check('p11i.shortcut.save', 'skip', 'set E2E_BACKEND=1 with .env.e2e.backend to prove Ctrl+S against the local 8081 backend');
	}
} catch (error) {
	check('p11i.run', 'fail', String(error).slice(0, 500));
} finally {
	if (browser) await browser.close().catch(() => {});
}

const pageErrors = logs.flatMap((log) => log.pageErrors);
const consoleErrors = logs.flatMap((log) => log.consoleErrors);
check('p11i.no-error', pageErrors.length === 0 && consoleErrors.length === 0,
	`pageerror=${pageErrors.length}, consoleError=${consoleErrors.length}`
		+ (pageErrors.length || consoleErrors.length ? ` | ${[...pageErrors, ...consoleErrors].join(' | ')}` : ''));

const result = summary();
emit(`P11i shortcut browser test: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
