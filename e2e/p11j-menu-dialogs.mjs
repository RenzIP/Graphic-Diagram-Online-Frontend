// P11j real-browser proof for the 14 command-matrix rows and three editor
// dialogs that were previously only covered by inventory tests.
// Demo/local documents only: no backend, no credentials, no app changes.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('p11j-menu-dialogs-results.json', import.meta.url);
const check = (id, status, detail = '') => checks.push({
	id,
	status: status === true ? 'pass' : status === false ? 'fail' : status,
	detail
});
const summary = () => ({
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	skipped: checks.filter((item) => item.status === 'skip').length,
	checks
});

const config = loadE2EEnv();
const pageErrors = [];
const consoleErrors = [];
let browser = null;
let page = null;

async function flow(id, fn) {
	try {
		await fn();
	} catch (error) {
		check(id, 'fail', String(error?.message || error).slice(0, 400));
	}
}

async function openMenu(group, id) {
	await page.getByTestId(`editor-menu-trigger-${group}`).click();
	await page.getByTestId(`editor-menu-item-${id}`).click();
}

async function ready() {
	await page.waitForSelector('[data-testid="editor-menu-bar"]', { timeout: 30000 });
	await page.waitForSelector('[data-gradiol-node-id]', { timeout: 30000 });
	// The canvas hydrates progressively: the first painted nodes can be a
	// subset of the document. Wait for a stable count before taking a snapshot,
	// otherwise before/after comparisons race hydration after navigation.
	let previous = -1;
	let stable = 0;
	for (let attempt = 0; attempt < 40; attempt += 1) {
		const count = await page.locator('[data-gradiol-node-id]').count();
		if (count > 0 && count === previous) stable += 1;
		else { stable = 0; previous = count; }
		if (stable >= 3) break;
		await page.waitForTimeout(100);
	}
}

const nodeIds = () => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((element) => element.getAttribute('data-gradiol-node-id')));
const outline = (id) => page.locator(`[data-gradiol-node-id="${id}"] .editor-node-outline`).first();
const documentId = () => decodeURIComponent((page.url().split('/').filter(Boolean).pop() || 'demo'));
const readPrefs = () => page.evaluate(() => JSON.parse(localStorage.getItem('user_settings') || '{}'));
const pref = (key) => page.evaluate((name) => JSON.parse(localStorage.getItem('user_settings') || '{}')[name], key);
const storedDocument = () => page.evaluate((key) => {
	try {
		return JSON.parse(localStorage.getItem(key) || '{}');
	} catch {
		return {};
	}
}, `diagram-${documentId()}`);

async function ensureFormatPanel() {
	const panel = page.locator('.editor-property-panel[aria-label="Panel Format"]');
	if (!(await panel.isVisible())) await page.locator('button[title="Panel Format"]').first().click();
	await panel.waitFor({ state: 'visible', timeout: 10000 });
	return panel;
}

async function rotationOf(id) {
	// A neutral node has no <g transform> at all, so read the stored visual
	// rotation (which also proves the command wrote a real document field).
	return page.evaluate(({ docKey, nodeId }) => {
		try {
			const doc = JSON.parse(localStorage.getItem(docKey) || '{}');
			const node = (doc.nodes || []).find((item) => item.id === nodeId);
			const value = node?.data?.visual?.rotation ?? 0;
			return Number.isFinite(Number(value)) ? Number(value) : 0;
		} catch {
			return null;
		}
	}, { docKey: `diagram-${documentId()}`, nodeId: id });
}

async function edgeMidpoint(edgeId) {
	return page.locator(`[data-gradiol-edge-id="${edgeId}"] path`).first().evaluate((path) => {
		const point = path.getPointAtLength(path.getTotalLength() / 2);
		const svgPoint = path.ownerSVGElement.createSVGPoint();
		svgPoint.x = point.x;
		svgPoint.y = point.y;
		const screen = svgPoint.matrixTransform(path.getScreenCTM());
		return { x: screen.x, y: screen.y };
	});
}

async function guidePair() {
	const candidates = [];
	for (const id of await nodeIds()) {
		const box = await outline(id).boundingBox();
		if (box) candidates.push({ id, box });
	}
	for (const first of candidates) {
		for (const second of candidates) {
			if (first.id === second.id) continue;
			const xGap = Math.abs(first.box.x - second.box.x);
			const yGap = Math.abs((first.box.y + first.box.height / 2) - (second.box.y + second.box.height / 2));
			if (xGap > 60 && yGap < 180) return { a: first.id, b: second.id };
		}
	}
	return candidates.length >= 2 ? { a: candidates[0].id, b: candidates[1].id } : null;
}

async function dragToX(aId, bId, targetX) {
	const box = await outline(bId).boundingBox();
	if (!box) throw new Error(`no bounding box for node ${bId}`);
	const startX = box.x + box.width / 2;
	const startY = box.y + box.height / 2;
	const endX = targetX + box.width / 2;
	let maxGuides = 0;
	await page.mouse.move(startX, startY);
	await page.mouse.down();
	for (let step = 1; step <= 10; step += 1) {
		await page.mouse.move(startX + ((endX - startX) * step) / 10, startY, { steps: 1 });
		await page.waitForTimeout(35);
		maxGuides = Math.max(maxGuides, await page.locator('.editor-guide-line').count());
	}
	const beforeRelease = maxGuides;
	await page.mouse.up();
	await page.waitForTimeout(120);
	return beforeRelease;
}

async function focusTrap(name, group, commandId, testId) {
	await openMenu(group, commandId);
	const dialog = page.getByTestId(testId);
	await dialog.waitFor({ state: 'visible', timeout: 10000 });
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
	const focusedOnOpen = await dialog.evaluate((element) => element.contains(document.activeElement));
	let stayedInside = true;
	for (let index = 0; index < 5; index += 1) {
		await page.keyboard.press('Tab');
		if (!(await dialog.evaluate((element) => element.contains(document.activeElement)))) stayedInside = false;
	}
	await page.keyboard.press('Escape');
	await dialog.waitFor({ state: 'hidden', timeout: 10000 });
	const activeInsideAfterClose = await page.evaluate((id) => {
		const element = document.querySelector(`[data-testid="${id}"]`);
		return Boolean(element && element.contains(document.activeElement));
	}, testId);
	check(name, focusedOnOpen && stayedInside && !activeInsideAfterClose,
		`focusOnOpen=${focusedOnOpen}, tabStayed=${stayedInside}, activeInsideAfterClose=${activeInsideAfterClose}`);
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript(() => {
		// Seed once only: later flows must be able to prove reload persistence.
		if (!localStorage.getItem('user_settings')) {
			localStorage.setItem('user_settings', JSON.stringify({
				autoSave: false,
				snapToGrid: false,
				gridVisible: true,
				smartGuides: true,
				statusBarVisible: true
			}));
		}
	});
	page = await context.newPage();
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	page.on('dialog', (dialog) => dialog.accept());

	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await ready();

	await flow('p11j.file.rename', async () => {
		await openMenu('berkas', 'file.rename');
		const title = page.getByTestId('editor-header-title');
		await title.waitFor({ state: 'visible', timeout: 5000 });
		const state = await title.evaluate((element) => ({
			tag: element.tagName,
			focused: document.activeElement === element
		}));
		const newTitle = `P11j ${Date.now()}`;
		await title.fill(newTitle);
		await title.press('Enter');
		await page.waitForFunction(
			(value) => document.querySelector('[data-testid="editor-header-title"]')?.textContent?.trim() === value,
			newTitle,
			{ timeout: 5000 }
		);
		const storedTitle = await page.evaluate((key) => localStorage.getItem(key), `diagram-${documentId()}-title`);
		check('p11j.file.rename', state.tag === 'INPUT' && state.focused,
			`input=${state.tag}, focused=${state.focused}, header=${newTitle}, localStorage=${storedTitle ?? 'n/a (non-local document)'}`);
	});

	await flow('p11j.file.duplicateDocument', async () => {
		const beforeIds = await nodeIds();
		const beforeUrl = page.url();
		await openMenu('berkas', 'file.duplicateDocument');
		await page.waitForURL(
			(url) => url.toString() !== beforeUrl && /\/editor\/local-/.test(url.pathname),
			{ timeout: 20000 }
		);
		await ready();
		const afterIds = await nodeIds();
		const newId = documentId();
		const storedTitle = await page.evaluate((key) => localStorage.getItem(key), `diagram-${newId}-title`);
		const headerTitle = await page.getByTestId('editor-header-title').innerText();
		const title = storedTitle || headerTitle;
		check('p11j.file.duplicateDocument', /\(salinan\)$/.test(title) && afterIds.length === beforeIds.length,
			`url=${new URL(page.url()).pathname}, nodes ${beforeIds.length} -> ${afterIds.length}, title=${title}`);
	});

	await flow('p11j.edit.selectNodes', async () => {
		const ids = await nodeIds();
		const edgeIds = await page.locator('[data-gradiol-edge-id]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-gradiol-edge-id')));
		if (!ids.length || !edgeIds.length) throw new Error('demo needs at least one node and one edge for a mixed selection');
		await outline(ids[0]).click();
		const point = await edgeMidpoint(edgeIds[0]);
		await page.mouse.click(point.x, point.y, { modifiers: ['Shift'] });
		await page.waitForTimeout(100);
		const mixedNodes = await page.locator('.editor-node-selection').count();
		const mixedEndpoints = await page.locator('.editor-edge-endpoint').count();
		await openMenu('sunting', 'edit.selectNodes');
		await page.waitForTimeout(120);
		const allNodes = await page.locator('[data-gradiol-node-id]').evaluateAll((elements) => elements.every((element) => Boolean(element.querySelector('.editor-node-selection'))));
		const endpoints = await page.locator('.editor-edge-endpoint').count();
		check('p11j.edit.selectNodes', allNodes && endpoints === 0,
			`mixed selection had ${mixedNodes} node outline(s)/${mixedEndpoints} edge endpoint(s); after command allNodes=${allNodes}, endpoints=${endpoints}`);
	});

	await flow('p11j.edit.selectEdges', async () => {
		const edgeCount = await page.locator('[data-gradiol-edge-id]').count();
		if (!edgeCount) {
			check('p11j.edit.selectEdges', 'skip', 'demo document has no edges; no edge was fabricated for this check');
			return;
		}
		await openMenu('sunting', 'edit.clearSelection');
		await page.waitForTimeout(80);
		await openMenu('sunting', 'edit.selectEdges');
		await page.waitForTimeout(120);
		const selectedEdges = await page.locator('[data-gradiol-edge-id]').evaluateAll((elements) => elements.filter((element) => Boolean(element.querySelector('.editor-edge-endpoint'))).length);
		const nodeSelection = await page.locator('.editor-node-selection').count();
		check('p11j.edit.selectEdges', selectedEdges === edgeCount && nodeSelection === 0,
			`selected edges ${selectedEdges}/${edgeCount}, node outlines=${nodeSelection}`);
	});

	await flow('p11j.edit.clearSelection', async () => {
		await openMenu('sunting', 'edit.selectAll');
		await page.waitForTimeout(100);
		const before = (await page.locator('[data-testid="editor-status-selection"]').textContent() || '').trim();
		await openMenu('sunting', 'edit.clearSelection');
		await page.waitForTimeout(120);
		const after = (await page.locator('[data-testid="editor-status-selection"]').textContent() || '').trim();
		const nodeSelection = await page.locator('.editor-node-selection').count();
		const endpoints = await page.locator('.editor-edge-endpoint').count();
		check('p11j.edit.clearSelection', nodeSelection === 0 && endpoints === 0 && /^0 dipilih$/.test(after),
			`status ${before} -> ${after}, node outlines=${nodeSelection}, edge endpoints=${endpoints}`);
	});

	await flow('p11j.edit.editTooltip', async () => {
		const ids = await nodeIds();
		if (!ids.length) throw new Error('no node available for tooltip focus');
		await outline(ids[0]).click();
		await ensureFormatPanel();
		await openMenu('sunting', 'edit.editTooltip');
		const tab = page.getByTestId('editor-node-tab-object');
		await tab.waitFor({ state: 'visible', timeout: 5000 });
		const tooltip = page.getByLabel('Tooltip', { exact: true });
		await tooltip.waitFor({ state: 'visible', timeout: 5000 });
		const focused = await tooltip.evaluate((element) => document.activeElement === element);
		const value = `p11j-tooltip-${Date.now()}`;
		await tooltip.fill(value);
		await tooltip.press('Tab');
		const retained = await tooltip.inputValue();
		const doc = await storedDocument();
		const persisted = Boolean(doc.nodes?.some((node) => node.data?.tooltip === value));
		check('p11j.edit.editTooltip', (await tab.getAttribute('aria-selected')) === 'true' && focused && retained === value,
			`objectTab=${await tab.getAttribute('aria-selected')}, focused=${focused}, value=${retained}, stored=${persisted}`);
	});

	await flow('p11j.edit.editProperties', async () => {
		const ids = await nodeIds();
		if (!ids.length) throw new Error('no node available for property focus');
		await outline(ids[0]).click();
		await ensureFormatPanel();
		// "Properti kustom" starts collapsed; the menu command is the action
		// that opens the object tab and expands that section. Run it first so
		// a row can be added, then run it again to prove it focuses the row.
		await openMenu('sunting', 'edit.editProperties');
		const firstKey = page.getByLabel('Kunci properti 1', { exact: true });
		if ((await firstKey.count()) === 0) {
			await page.getByRole('button', { name: 'Tambah properti kustom' }).click();
		}
		await openMenu('sunting', 'edit.editProperties');
		await firstKey.waitFor({ state: 'visible', timeout: 5000 });
		const focused = await firstKey.evaluate((element) => document.activeElement === element);
		await firstKey.fill('p11j-key');
		const firstValue = page.getByLabel('Nilai properti 1', { exact: true });
		await firstValue.fill('p11j-value');
		const tabActive = (await page.getByTestId('editor-node-tab-object').getAttribute('aria-selected')) === 'true';
		const stored = await storedDocument();
		const persisted = (stored.nodes || []).some((node) => node.data?.customProps?.some((item) => item.key === 'p11j-key' && item.value === 'p11j-value'));
		check('p11j.edit.editProperties', tabActive && focused && persisted && (await firstKey.inputValue()) === 'p11j-key' && (await firstValue.inputValue()) === 'p11j-value',
			`objectTab=${tabActive}, focused=${focused}, persisted=${persisted}, key=${await firstKey.inputValue()}, value=${await firstValue.inputValue()}`);
	});

	await flow('p11j.view.smartGuides', async () => {
		await openMenu('lihat', 'view.smartGuides');
		const disabled = (await pref('smartGuides')) === false;
		const pair = await guidePair();
		if (!pair) throw new Error('fewer than two nodes; cannot exercise alignment guides');
		const guidesWhileOff = await dragToX(pair.a, pair.b, (await outline(pair.a).boundingBox()).x);
		await openMenu('lihat', 'view.smartGuides');
		const enabled = (await pref('smartGuides')) === true;
		const currentBox = await outline(pair.b).boundingBox();
		if (!currentBox) throw new Error('dragged node lost its bounding box');
		const guidesWhileOn = await dragToX(pair.a, pair.b, currentBox.x + 2);
		check('p11j.view.smartGuides', disabled && guidesWhileOff === 0 && enabled && guidesWhileOn > 0,
			`off=${disabled}/guides=${guidesWhileOff}, on=${enabled}/guides=${guidesWhileOn}`);
	});

	await flow('p11j.view.statusBar', async () => {
		const initial = await page.locator('[data-testid="editor-status-bar"]').isVisible();
		await openMenu('lihat', 'view.statusBar');
		await page.waitForTimeout(100);
		const hidden = (await page.locator('[data-testid="editor-status-bar"]').count()) === 0 && (await pref('statusBarVisible')) === false;
		await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
		await ready();
		const hiddenAfterReload = (await page.locator('[data-testid="editor-status-bar"]').count()) === 0 && (await pref('statusBarVisible')) === false;
		await openMenu('lihat', 'view.statusBar');
		await page.waitForTimeout(100);
		const restored = await page.locator('[data-testid="editor-status-bar"]').isVisible() && (await pref('statusBarVisible')) === true;
		check('p11j.view.statusBar', initial && hidden && hiddenAfterReload && restored,
			`initial=${initial}, hidden=${hidden}, afterReload=${hiddenAfterReload}, restored=${restored}`);
	});

	await flow('p11j.arrange.rotate90Left', async () => {
		const ids = await nodeIds();
		if (!ids.length) throw new Error('no node available for rotation');
		const id = ids[0];
		await outline(id).click();
		const before = await rotationOf(id);
		await openMenu('susun', 'arrange.rotate90Left');
		await page.waitForTimeout(150);
		const after = await rotationOf(id);
		const delta = (((after - before) % 360) + 360) % 360;
		check('p11j.arrange.rotate90Left', Number.isFinite(before) && Number.isFinite(after) && delta === 270,
			`rotation ${before} -> ${after}, delta=${delta}`);
	});

	await flow('p11j.arrange.rotate90Right', async () => {
		const ids = await nodeIds();
		if (!ids.length) throw new Error('no node available for rotation');
		const id = ids[0];
		await outline(id).click();
		const before = await rotationOf(id);
		await openMenu('susun', 'arrange.rotate90Right');
		await page.waitForTimeout(150);
		const after = await rotationOf(id);
		const delta = (((after - before) % 360) + 360) % 360;
		await page.keyboard.press('Control+z');
		await page.waitForTimeout(200);
		const undone = await rotationOf(id);
		check('p11j.arrange.rotate90Right', Number.isFinite(before) && Number.isFinite(after) && delta === 90 && Math.abs(undone - before) < 0.5,
			`rotation ${before} -> ${after}, delta=${delta}, afterUndo=${undone}`);
	});

	await flow('p11j.extra.templates', async () => {
		// Demo flowchart and orgchart both have seven nodes, so add one real
		// shape first to make the node-count change observable and honest.
		const panel = page.locator('[data-testid="editor-shape-panel"]');
		if (!(await panel.isVisible())) await page.locator('button[title="Panel Bentuk"]').first().click();
		const category = page.getByTestId('editor-shape-category-general');
		if ((await category.getAttribute('aria-expanded')) !== 'true') await category.click();
		const before = (await nodeIds()).length;
		await page.locator('[data-testid="editor-shape-category-general"] + .editor-shape-grid .editor-shape-button').first().click();
		await page.waitForFunction((count) => document.querySelectorAll('[data-gradiol-node-id]').length === count + 1, before, { timeout: 10000 });
		const seeded = (await nodeIds()).length;
		await openMenu('ekstra', 'extra.templates');
		const gallery = page.getByTestId('editor-template-gallery');
		await gallery.waitFor({ state: 'visible', timeout: 10000 });
		await page.getByTestId('editor-template-orgchart').click();
		await page.waitForFunction((count) => document.querySelectorAll('[data-gradiol-node-id]').length !== count, seeded, { timeout: 10000 });
		const applied = (await nodeIds()).length;
		const toast = (await page.getByText('Template diterapkan').count()) > 0;
		await page.keyboard.press('Control+z');
		await page.waitForFunction((count) => document.querySelectorAll('[data-gradiol-node-id]').length === count, seeded, { timeout: 10000 });
		const restored = (await nodeIds()).length;
		check('p11j.extra.templates', applied !== seeded && toast && restored === seeded,
			`nodes ${before} -> ${seeded} (setup shape) -> ${applied} (orgchart) -> ${restored} (undo), toast=${toast}`);
	});

	await flow('p11j.help.quickGuide', async () => {
		await openMenu('bantuan', 'help.quickGuide');
		const dialog = page.getByTestId('editor-quick-guide');
		await dialog.waitFor({ state: 'visible', timeout: 10000 });
		const role = await dialog.getAttribute('role');
		const steps = await dialog.locator('ol li').count();
		const text = (await dialog.innerText()).replace(/\s+/g, ' ');
		check('p11j.help.quickGuide', role === 'dialog' && steps === 5 && /Ctrl\s*\+\s*S/.test(text) && /Ctrl\s*\+\s*Z/.test(text),
			`role=${role}, steps=${steps}, shortcuts=${/Ctrl\s*\+\s*S/.test(text) && /Ctrl\s*\+\s*Z/.test(text)}`);
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'hidden', timeout: 10000 });
	});

	await flow('p11j.help.about', async () => {
		await openMenu('bantuan', 'help.about');
		const dialog = page.getByTestId('editor-about');
		await dialog.waitFor({ state: 'visible', timeout: 10000 });
		const role = await dialog.getAttribute('role');
		const version = (await page.getByTestId('editor-about-version').innerText()).trim();
		check('p11j.help.about', role === 'dialog' && /Versi frontend \d+\.\d+\.\d+\./.test(version),
			`role=${role}, version=${version}`);
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'hidden', timeout: 10000 });
	});

	await flow('p11j.dialog.settings', async () => {
		await focusTrap('p11j.dialog.settings.focus', 'ekstra', 'extra.settings', 'editor-settings-modal');
		await openMenu('ekstra', 'extra.settings');
		const dialog = page.getByTestId('editor-settings-modal');
		await dialog.waitFor({ state: 'visible', timeout: 10000 });
		check('p11j.dialog.settings.attrs',
			(await dialog.getAttribute('role')) === 'dialog' && (await dialog.getAttribute('aria-modal')) === 'true',
			`role=${await dialog.getAttribute('role')}, aria-modal=${await dialog.getAttribute('aria-modal')}`);
		const toggles = [
			['editor-settings-autosave', 'autoSave'],
			['editor-settings-grid', 'gridVisible'],
			['editor-settings-snap', 'snapToGrid']
		];
		for (const [testId, key] of toggles) {
			const input = dialog.getByTestId(testId).locator('input');
			const initial = await input.isChecked();
			await input.click();
			await page.waitForFunction(
				({ name, expected }) => JSON.parse(localStorage.getItem('user_settings') || '{}')[name] === expected,
				{ name: key, expected: !initial },
				{ timeout: 5000 }
			);
			const changed = (await pref(key)) === !initial;
			check(`p11j.dialog.settings.${key}`, changed, `${key} ${initial} -> ${await pref(key)}`);
		}
		const expected = await readPrefs();
		await page.keyboard.press('Escape');
		await dialog.waitFor({ state: 'hidden', timeout: 10000 });
		await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
		await ready();
		await openMenu('ekstra', 'extra.settings');
		const reopened = page.getByTestId('editor-settings-modal');
		await reopened.waitFor({ state: 'visible', timeout: 10000 });
		const persisted = {
			autoSave: await reopened.getByTestId('editor-settings-autosave').locator('input').isChecked(),
			gridVisible: await reopened.getByTestId('editor-settings-grid').locator('input').isChecked(),
			snapToGrid: await reopened.getByTestId('editor-settings-snap').locator('input').isChecked()
		};
		const matches = Object.entries(persisted).every(([key, value]) => value === Boolean(expected[key]));
		check('p11j.dialog.settings.persist', matches,
			`stored=${JSON.stringify({ autoSave: expected.autoSave, gridVisible: expected.gridVisible, snapToGrid: expected.snapToGrid })}, reopened=${JSON.stringify(persisted)}`);
		await page.keyboard.press('Escape');
	});

	await flow('p11j.dialog.quickGuide.focus', async () => {
		await focusTrap('p11j.dialog.quickGuide.focus', 'bantuan', 'help.quickGuide', 'editor-quick-guide');
	});

	await flow('p11j.dialog.about.focus', async () => {
		await focusTrap('p11j.dialog.about.focus', 'bantuan', 'help.about', 'editor-about');
	});

	check('p11j.console.no-page-error', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p11j.console.no-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
} catch (error) {
	check('p11j.run', 'fail', String(error?.message || error).slice(0, 400));
} finally {
	if (browser) await browser.close().catch(() => {});
}

const result = summary();
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11j menu/dialog browser test: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
