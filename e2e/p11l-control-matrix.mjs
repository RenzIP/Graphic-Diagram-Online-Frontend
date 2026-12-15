// P11L real-browser proof for docs/CONTROLS.md rows 63-134: change -> visible effect ->
// save/refresh (document-backed) -> undo (where applicable), per control family.
// Demo is a browser-local document: mutations land in localStorage["diagram-demo"]
// on every change, while API-only save-state "Tersimpan" does not apply.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('p11l-control-matrix-results.json', import.meta.url);
const check = (id, status, detail = '') => checks.push({
	id,
	status: status === true ? 'pass' : status === false ? 'fail' : status,
	detail: String(detail).slice(0, 900)
});

function summary() {
	return {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		skipped: checks.filter((item) => item.status === 'skip').length,
		checks
	};
}

function emit(message) {
	writeFileSync(resultFile, `${JSON.stringify(summary(), null, 2)}\n`);
	console.log(message);
	if (process.env.E2E_STRICT === '1' && summary().failed > 0) process.exitCode = 1;
}

const config = loadE2EEnv();
const docId = config.documentId || 'demo';
const docKey = `diagram-${docId}`;
const pageErrors = [];
const consoleErrors = [];
let browser = null;
let context = null;
let page = null;

async function family(id, fn) {
	try {
		await fn();
	} catch (error) {
		check(`${id}.family`, 'fail', `family aborted: ${String(error)}`);
	}
}

const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-gradiol-node-id')));
const edgeIds = () => page.locator('[data-gradiol-edge-id]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-gradiol-edge-id')));
const outline = (id) => page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first();
const edgeLine = (id) => page.locator(`[data-gradiol-edge-id="${id}"] path.editor-edge-line`).first();
const near = (a, b, tolerance = 1) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
// Several responsive inspector copies can be mounted at once; only the
// visible panel holds the controls the user can actually operate.
const visiblePanel = () => page.locator('[data-testid="editor-format-panel"]:visible').first();
// Several responsive inspector copies may be visible at once after earlier
// families toggle panels. Target the copy that actually owns the control,
// rather than assuming the first visible panel is the active one.
const panelField = (label, exact = true) => page
	.locator('[data-testid="editor-format-panel"]:visible')
	.filter({ has: page.getByLabel(label, { exact }) })
	.first()
	.getByLabel(label, { exact });

async function readJSON(key, fallback = {}) {
	return page.evaluate((storageKey) => {
		try {
			return JSON.parse(localStorage.getItem(storageKey) || 'null') || {};
		} catch {
			return {};
		}
	}, key);
}

const docState = () => readJSON(docKey, {});
const prefs = () => readJSON('user_settings', {});
const uiPrefs = () => readJSON('gradiol-editor-ui', {});

async function waitCount(countFn, expected, timeout = 5000) {
	const started = Date.now();
	let actual = -1;
	while (Date.now() - started < timeout) {
		actual = await countFn();
		if (actual === expected) return actual;
		await page.waitForTimeout(80);
	}
	return actual;
}

async function origin(id) {
	return page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((element) => {
		const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

async function selectNode(id, additive = false) {
	const locator = outline(id);
	const box = await locator.boundingBox();
	if (!box) throw new Error(`node ${id} has no visible outline`);
	// Overlapping SVG outlines are common after duplicate/paste. A real click
	// still reaches the intended shape when forced past the hit-test overlay.
	if (additive) await locator.click({ modifiers: ['Shift'], force: true });
	else await locator.click({ force: true });
	await page.waitForTimeout(90);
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

async function selectEdge(id) {
	// Earlier families may move nodes over an edge midpoint. Click a point on
	// the real edge hit area (verified by elementFromPoint) and confirm the
	// Inspector switched to the edge before continuing.
	await page.keyboard.press('Escape');
	await page.mouse.move(2, 2);
	await page.waitForTimeout(80);
	const tried = [];
	for (const fraction of [0.5, 0.35, 0.65, 0.25, 0.75, 0.1, 0.9, 0.45, 0.55]) {
		const point = await page.evaluate(({ edgeId, at }) => {
			const path = document.querySelector(`[data-gradiol-edge-id="${edgeId}"] path.editor-edge-line`);
			if (!path || typeof path.getPointAtLength !== 'function') return null;
			const local = path.getPointAtLength(path.getTotalLength() * at);
			const client = local.matrixTransform(path.getScreenCTM());
			const hit = document.elementFromPoint(client.x, client.y);
			return {
				x: client.x,
				y: client.y,
				hitEdge: hit?.closest('[data-gradiol-edge-id]')?.getAttribute('data-gradiol-edge-id') === edgeId,
				hit: hit ? `${hit.tagName}.${hit.getAttribute('class') || ''}` : null,
				hitId: hit?.closest('[data-gradiol-node-id]')?.getAttribute('data-gradiol-node-id') || null,
				hitChain: hit ? [hit, hit.parentElement, hit.parentElement?.parentElement, hit.parentElement?.parentElement?.parentElement].map((item) => item && `${item.tagName}.${item.getAttribute('class') || ''}`) : []
			};
		}, { edgeId: id, at: fraction });
		tried.push(point && { fraction, x: Math.round(point.x), y: Math.round(point.y), hitEdge: point.hitEdge, hit: point.hit, hitId: point.hitId, hitChain: point.hitChain });
		if (!point?.hitEdge) continue;
		await page.mouse.click(point.x, point.y);
		await page.waitForTimeout(100);
		const panelText = await page.locator('[data-testid="editor-format-panel"]:visible').first().textContent();
		if ((panelText || '').includes('Edge')) return;
	}
	throw new Error(`edge ${id} has no unobstructed clickable point: ${JSON.stringify(tried)}`);
}

async function usableEdgeId() {
	const ids = await edgeIds();
	for (const id of ids) {
		try {
			await selectEdge(id);
			return id;
		} catch {
			// Short or overlaid edges cannot be clicked reliably; try the next.
		}
	}
	throw new Error('no edge can be selected by a real click');
}

async function clearSelection() {
	await page.keyboard.press('Escape');
	await page.locator('[data-testid="editor-canvas"]').click({ position: { x: 12, y: 12 } });
	await page.waitForTimeout(80);
}

async function saveAndReload() {
	await page.keyboard.press('Escape');
	const saveButton = page.locator('[data-testid="editor-save-button"]');
	if (await saveButton.count()) await saveButton.click();
	await page.waitForTimeout(150);
	await page.reload({ waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[data-testid="editor-canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.waitForTimeout(250);
}

async function openViewMenu() {
	await page.locator('[data-testid="editor-menu-trigger-lihat"]').click();
}

async function fireMenu(group, item) {
	await page.locator(`[data-testid="editor-menu-trigger-${group}"]`).click();
	await page.locator(`[data-testid="editor-menu-item-${item}"]`).click();
	await page.waitForTimeout(110);
}

async function clickViewItem(id) {
	await openViewMenu();
	await page.locator(`[data-testid="editor-menu-item-view.${id}"]`).click();
	await page.waitForTimeout(110);
}

async function setRange(locator, value) {
	await locator.evaluate((element, next) => {
		const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
		setter.call(element, String(next));
		element.dispatchEvent(new Event('input', { bubbles: true }));
		element.dispatchEvent(new Event('change', { bubbles: true }));
	}, value);
	await page.waitForTimeout(90);
}

async function zoomInfo() {
	return page.evaluate(() => {
		const group = document.querySelector('.editor-canvas-surface > svg > g[transform]');
		const transform = group?.getAttribute('transform') || '';
		const match = /scale\(\s*([-\d.]+)\s*\)/.exec(transform);
		return {
			k: match ? Number(match[1]) : NaN,
			transform,
			status: (document.querySelector('[data-testid="editor-status-zoom"]')?.textContent || '').trim()
		};
	});
}

try {
	const launched = await launchBrowser();
	browser = launched.browser;
	context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	// Seed once, not on every load: preference-persistence checks need reloads
	// to see what the app wrote, not the seed overwriting it again.
	await context.addInitScript(() => {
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
	await page.locator('[data-testid="editor-canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.locator('[data-gradiol-node-id]').first().waitFor({ state: 'visible', timeout: 15000 });
	await page.waitForTimeout(300);

	await family('p11l.header', async () => {
		const chip = page.locator('[data-testid="editor-header-type-chip"]');
		const chipText = (await chip.textContent() || '').trim();
		const chipTag = await chip.evaluate((element) => element.tagName);
		check('p11l.header.type-chip-readonly', chipTag === 'SPAN' && /flowchart|erd|usecase|sequence|mindmap|blank/i.test(chipText),
			`${chipTag} "${chipText}" (metadata mirror, not a control)`);

		const title = `P11L Matrix ${Date.now()}`;
		await page.locator('button[data-testid="editor-header-title"]').click();
		const titleInput = page.locator('input[data-testid="editor-header-title"]');
		await titleInput.fill(title);
		await titleInput.press('Enter');
		const shown = (await page.locator('button[data-testid="editor-header-title"]').textContent() || '').trim();
		const stored = await page.evaluate((key) => localStorage.getItem(key), `${docKey}-title`);
		check('p11l.header.rename-visible', shown === title && stored === title, `shown="${shown}", stored="${stored}"`);

		await saveAndReload();
		const afterReload = (await page.locator('button[data-testid="editor-header-title"]').textContent() || '').trim();
		check('p11l.header.save-refresh', afterReload === title, `title after reload="${afterReload}"`);
	});

	await family('p11l.insert', async () => {
		const before = await nodeIds();
		await page.locator('button[title="Sisip bentuk"]').click();
		await page.locator('[data-testid="editor-quick-shape-ellipse"]').click();
		const after = await nodeIds();
		const added = after.find((id) => !before.includes(id));
		check('p11l.insert.toolbar-quick-shape', Boolean(added) && after.length === before.length + 1,
			`nodes ${before.length} -> ${after.length}, added=${added || 'none'}`);

		const search = page.locator('[data-testid="editor-shape-search"]');
		const allShapes = await page.locator('[data-testid="editor-shape-panel"] .editor-shape-button').count();
		await search.fill('BPMN');
		const filtered = await page.locator('[data-testid="editor-shape-panel"] .editor-shape-button').count();
		check('p11l.sidebar.search-filter', filtered > 0 && filtered < allShapes, `shape buttons ${allShapes} -> ${filtered} for "BPMN"`);
		await search.fill('Persegi');
		const sidebarShape = page.locator('[data-testid="editor-shape-general-process"], [data-testid="editor-shape-process"]').first();
		const sidebarBefore = (await nodeIds()).length;
		if (await sidebarShape.count()) await sidebarShape.click();
		const sidebarAfter = await nodeIds();
		check('p11l.sidebar.shape-button', sidebarAfter.length === sidebarBefore + 1,
			`editor-shape-process click: nodes ${sidebarBefore} -> ${sidebarAfter.length}`);
		await search.fill('');

		const scratchIds = await nodeIds();
		await selectNode(scratchIds[scratchIds.length - 1]);
		await page.locator('.editor-scratchpad-capture').first().click();
		const scratchCount = await page.locator('.editor-scratchpad-item').count();
		const ui = await uiPrefs();
		check('p11l.sidebar.scratchpad-capture', scratchCount === 1 && Array.isArray(ui.scratchpad) && ui.scratchpad.length >= 1,
			`items=${scratchCount}, stored=${Array.isArray(ui.scratchpad) ? ui.scratchpad.length : 'n/a'}`);
		await page.locator('.editor-scratchpad-remove').first().click();
		const removed = await waitCount(() => page.locator('.editor-scratchpad-item').count(), 0);
		check('p11l.sidebar.scratchpad-remove', removed === 0, `items after remove=${removed}`);
	});

	await family('p11l.edit', async () => {
		const before = await nodeIds();
		const target = before[before.length - 1];
		await selectNode(target);
		await page.locator('[data-testid="editor-toolbar-duplicate"]').click();
		const duplicated = await nodeIds();
		const duplicateId = duplicated.find((id) => !before.includes(id));
		check('p11l.edit.duplicate', Boolean(duplicateId) && duplicated.length === before.length + 1,
			`nodes ${before.length} -> ${duplicated.length}, new=${duplicateId || 'none'}`);

		if (!duplicateId) throw new Error('duplicate produced no node; clipboard checks skipped');
		await selectNode(duplicateId);
		await page.locator('[data-testid="editor-toolbar-copy"]').click();
		const clipboard = await page.evaluate(() => localStorage.getItem('gradiol-object-clipboard'));
		const copyCount = (await nodeIds()).length;
		await page.locator('[data-testid="editor-toolbar-paste"]').click();
		const pasted = await nodeIds();
		const pastedId = pasted.find((id) => !duplicated.includes(id));
		check('p11l.edit.copy-paste', Boolean(clipboard) && Boolean(pastedId) && pasted.length === copyCount + 1,
			`clipboard=${Boolean(clipboard)}, nodes ${copyCount} -> ${pasted.length}`);

		if (!pastedId) throw new Error('paste produced no node; cut/delete checks skipped');
		await selectNode(duplicateId);
		const beforeCut = (await nodeIds()).length;
		await page.locator('[data-testid="editor-toolbar-cut"]').click();
		const afterCut = await waitCount(() => nodeIds().then((ids) => ids.length), beforeCut - 1);
		await page.locator('[data-testid="editor-toolbar-paste"]').click();
		const afterPaste = (await nodeIds()).length;
		const reinserted = (await nodeIds()).find((id) => !pasted.includes(id));
		check('p11l.edit.cut-paste', afterCut === beforeCut - 1 && afterPaste === beforeCut && Boolean(reinserted),
			`cut ${beforeCut} -> ${afterCut}, paste -> ${afterPaste}`);

		if (reinserted) {
			await selectNode(reinserted);
			await page.locator('[data-testid="editor-toolbar-delete"]').click();
			// E2: toolbar delete opens a confirmation modal (proved by w15);
			// confirm it before the node actually leaves the document.
			const confirm = page.locator('[data-testid="editor-delete-confirm"]');
			await confirm.waitFor({ state: 'visible', timeout: 5000 });
			await confirm.click();
			const afterDelete = await waitCount(() => nodeIds().then((ids) => ids.length), afterPaste - 1);
			await page.keyboard.press('Control+z');
			const afterUndo = await waitCount(() => nodeIds().then((ids) => ids.length), afterPaste);
			check('p11l.edit.delete-undo', afterDelete === afterPaste - 1 && afterUndo === afterPaste,
				`delete ${afterPaste} -> ${afterDelete}, Ctrl+z -> ${afterUndo}`);
		}

		await page.locator('[data-testid="editor-toolbar-select-all"]').click();
		const status = (await page.locator('[data-testid="editor-status-selection"]').textContent() || '').trim();
		const selected = Number(status.match(/\d+/)?.[0] || 0);
		check('p11l.edit.select-all', selected >= 2 && /dipilih/.test(status), `status="${status}"`);
		await clearSelection();
	});

	await family('p11l.node-style-toolbar', async () => {
		const id = (await nodeIds())[0];
		await selectNode(id);
		const beforeFill = await outline(id).getAttribute('fill');
		await page.locator('button[title="Warna isi & garis"]').click();
		const popover = page.locator('[role="group"][aria-label="Warna isi & garis"]');
		await popover.getByRole('button', { name: 'Isi: Sage' }).click();
		const afterFill = await outline(id).getAttribute('fill');
		await page.keyboard.press('Control+z');
		const undoneFill = await outline(id).getAttribute('fill');
		await page.keyboard.press('Control+Shift+z');
		const redoneFill = await outline(id).getAttribute('fill');
		check('p11l.toolbar.node-fill-undo', afterFill === 'var(--swatch-sage)' && undoneFill === beforeFill && redoneFill === afterFill,
			`fill ${beforeFill} -> ${afterFill} -> undo ${undoneFill} -> redo ${redoneFill}`);

		await page.locator('button[title="Warna isi & garis"]').click();
		await popover.getByRole('button', { name: 'Garis: Brick' }).click();
		const stroke = await outline(id).getAttribute('stroke');
		const storedStyle = (await docState()).nodes?.find((node) => node.id === id)?.style || {};
		check('p11l.toolbar.node-stroke', stroke === 'var(--swatch-brick)' && storedStyle.stroke === 'var(--swatch-brick)',
			`stroke=${stroke}, stored=${storedStyle.stroke}`);

		await page.locator('button[title="Warna isi & garis"]').click();
		const beforeFilter = await outline(id).getAttribute('filter');
		await popover.getByRole('button', { name: 'Bayangan' }).click();
		const afterFilter = await outline(id).getAttribute('filter');
		check('p11l.toolbar.shadow', Boolean(afterFilter) && afterFilter !== beforeFilter && /node-shadow-/.test(afterFilter),
			`filter ${beforeFilter || 'none'} -> ${afterFilter || 'none'}`);
	});

	await family('p11l.edge-style-toolbar', async () => {
		const id = await usableEdgeId();
		await selectEdge(id);
		const dBefore = await edgeLine(id).getAttribute('d');

		await page.locator('button[title="Gaya sambungan"]').click();
		const popover = page.locator('[role="group"][aria-label="Gaya sambungan"]');
		await popover.getByRole('button', { name: 'Garis: Sage' }).click();
		await clearSelection();
		const stroke = await edgeLine(id).getAttribute('stroke');
		const storedStyle = (await docState()).edges?.find((edge) => edge.id === id)?.style || {};
		check('p11l.toolbar.edge-stroke', stroke === 'var(--swatch-sage)' && storedStyle.stroke === 'var(--swatch-sage)',
			`stroke=${stroke}, stored=${storedStyle.stroke}`);

		await selectEdge(id);
		await page.locator('button[title="Gaya sambungan"]').click();
		await popover.getByLabel('Jenis sambungan').selectOption('orthogonal');
		const dAfter = await edgeLine(id).getAttribute('d');
		const storedType = (await docState()).edges?.find((edge) => edge.id === id)?.type;
		check('p11l.toolbar.edge-type', Boolean(dBefore && dAfter && dAfter !== dBefore) && storedType === 'orthogonal',
			`type=${storedType}, path changed=${dBefore !== dAfter}`);

		await selectEdge(id);
		const waypointsBefore = (await docState()).edges?.find((edge) => edge.id === id)?.waypoints?.length || 0;
		await page.locator('button[title="Gaya sambungan"]').click();
		const waypointButton = popover.getByRole('button', { name: 'Tambah waypoint' });
		if (await waypointButton.count()) await waypointButton.click();
		else await page.getByRole('button', { name: 'Tambah waypoint' }).last().click();
		const withWaypoint = (await docState()).edges?.find((edge) => edge.id === id)?.waypoints?.length || 0;
		if (!(await popover.isVisible())) await page.locator('button[title="Gaya sambungan"]').click();
		await popover.getByRole('button', { name: 'Reset rute' }).click();
		const afterReset = (await docState()).edges?.find((edge) => edge.id === id)?.waypoints?.length || 0;
		check('p11l.toolbar.edge-reset-route', withWaypoint === waypointsBefore + 1 && afterReset === 0,
			`waypoints ${waypointsBefore} -> ${withWaypoint} -> reset ${afterReset}`);
	});

	await family('p11l.arrange-toolbar', async () => {
		const ids = await nodeIds();
		if (ids.length < 3) throw new Error(`need at least three nodes for arrange, found ${ids.length}`);
		const first = ids[0];
		await selectNode(first);
		const initialIndex = (await nodeIds()).indexOf(first);
		await page.locator('[data-testid="editor-toolbar-front"]').click();
		const frontIndex = (await nodeIds()).indexOf(first);
		await selectNode(first);
		await page.locator('[data-testid="editor-toolbar-back"]').click();
		const backIndex = (await nodeIds()).indexOf(first);
		check('p11l.toolbar.front-back', frontIndex > initialIndex && backIndex < frontIndex,
			`z-index position ${initialIndex} -> front ${frontIndex} -> back ${backIndex}`);

		const candidates = await nodeIds();
		const positions = await Promise.all(candidates.map(origin));
		const sorted = candidates.map((id, index) => ({ id, x: positions[index]?.x ?? 0 })).sort((a, b) => a.x - b.x);
		const right = sorted[0].id;
		const left = [...sorted].reverse().find((item) => item.x - sorted[0].x > 20)?.id;
		if (!left) throw new Error('no two nodes with distinct x for alignment');
		await selectNode(left);
		await selectNode(right, true);
		const beforeAlign = await Promise.all([origin(left), origin(right)]);
		await page.locator('button[title="Rata kiri"]').click();
		const afterAlign = await Promise.all([origin(left), origin(right)]);
		const aligned = near(afterAlign[0]?.x, afterAlign[1]?.x) && afterAlign[0]?.x !== beforeAlign[0]?.x;
		await page.keyboard.press('Control+z');
		const undone = await Promise.all([origin(left), origin(right)]);
		const undoWorks = near(undone[0]?.x, beforeAlign[0]?.x) && near(undone[1]?.x, beforeAlign[1]?.x);
		check('p11l.toolbar.align-undo', aligned && undoWorks,
			`x ${beforeAlign.map((item) => item?.x).join('/')} -> ${afterAlign.map((item) => item?.x).join('/')} -> undo ${undone.map((item) => item?.x).join('/')}`);

		// Align left left both sample nodes on the same x; distribute needs a
		// real spread, so select the whole document instead of three stacked
		// nodes and verify the outermost positions move apart.
		await page.locator('[data-testid="editor-toolbar-select-all"]').click();
		const selectedAll = await page.locator('[data-testid="editor-status-selection"]').textContent();
		const spreadIds = await nodeIds();
		const xsBefore = (await Promise.all(spreadIds.map(origin))).map((item) => item?.x ?? 0);
		const storedX = async () => {
			const document = await docState();
			return spreadIds.map((id) => document.nodes?.find((node) => node.id === id)?.position?.x ?? 0);
		};
		const storedBefore = await storedX();
		await page.locator('button[title="Distribusi horizontal"]').click();
		const storedAfter = await storedX();
		const rangeBeforeStored = Math.max(...storedBefore) - Math.min(...storedBefore);
		const rangeAfterStored = Math.max(...storedAfter) - Math.min(...storedAfter);
		check('p11l.toolbar.distribute', Number((selectedAll || '').match(/\d+/)?.[0] || 0) >= 3
			&& rangeAfterStored >= rangeBeforeStored && storedAfter.some((value, index) => value !== storedBefore[index]),
			`selection="${(selectedAll || '').trim()}", DOM spread ${Math.max(...xsBefore) - Math.min(...xsBefore)} (canvas group transform is stable), stored spread ${rangeBeforeStored} -> ${rangeAfterStored}`);
		await clearSelection();
	});

	await family('p11l.zoom', async () => {
		const documentBefore = await docState();
		const before = await zoomInfo();
		await page.locator('[data-testid="editor-toolbar-zoom-out"]').click();
		const out = await zoomInfo();
		await page.locator('[data-testid="editor-toolbar-zoom-in"]').click();
		const back = await zoomInfo();
		check('p11l.toolbar.zoom-in-out', out.k < before.k && near(back.k, before.k) && out.status !== before.status,
			`${before.k}/${before.status} -> out ${out.k}/${out.status} -> in ${back.k}/${back.status}`);

		const input = page.locator('[data-testid="editor-toolbar-zoom-input"]');
		await input.fill('150');
		await input.press('Enter');
		const typed = await zoomInfo();
		await page.locator('[data-testid="editor-zoom-percent-reset"]').click();
		const reset = await zoomInfo();
		await page.locator('button[title="Preset zoom"]').click();
		await page.locator('[role="group"][aria-label="Preset zoom"]').getByRole('button', { name: '75%' }).click();
		const preset = await zoomInfo();
		check('p11l.toolbar.zoom-input-reset-preset', near(typed.k, 1.5) && near(reset.k, 1) && near(preset.k, 0.75),
			`input=${typed.k}, reset=${reset.k}, preset=${preset.k}, status=${preset.status}`);

		await page.locator('[data-testid="editor-toolbar-zoom-fit"]').click();
		const fit = await zoomInfo();
		const documentAfter = await docState();
		check('p11l.toolbar.zoom-fit-no-document-undo', fit.k !== preset.k && JSON.stringify(documentBefore) === JSON.stringify(documentAfter),
			`fit k=${fit.k}, status=${fit.status}, document bytes unchanged=${JSON.stringify(documentBefore) === JSON.stringify(documentAfter)}`);
	});

	await family('p11l.view', async () => {
		const themeBefore = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
		await page.locator('[data-testid="editor-toolbar-theme"]').click();
		const themeAfter = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
		const themeStored = (await prefs()).theme;
		await saveAndReload();
		const themeReloaded = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
		check('p11l.toolbar.theme-persists', themeAfter !== themeBefore && themeReloaded === themeAfter && Boolean(themeStored),
			`data-theme ${themeBefore || 'dark'} -> ${themeAfter || 'dark'} -> reload ${themeReloaded || 'dark'}, stored=${themeStored}`);

		await page.locator('[data-testid="editor-toolbar-shape-panel"]').click();
		await clickViewItem('minimap');
		await clickViewItem('toggleToolbar');
		const collapsedUi = await uiPrefs();
		const collapsedDom = {
			shape: await page.locator('[data-testid="editor-shape-panel"]').count(),
			minimap: await page.locator('[data-testid="editor-minimap"]').count(),
			tools: await page.locator('.editor-tool-row').count()
		};
		await saveAndReload();
		const afterReload = {
			shape: await page.locator('[data-testid="editor-shape-panel"]').count(),
			minimap: await page.locator('[data-testid="editor-minimap"]').count(),
			tools: await page.locator('.editor-tool-row').count()
		};
		const storedUi = await uiPrefs();
		check('p11l.toolbar.panel-minimap-collapse-persist',
			collapsedDom.shape === 0 && collapsedDom.minimap === 0 && collapsedDom.tools === 0
			&& collapsedUi.shapePanel === false && collapsedUi.minimap === false && collapsedUi.toolbarCollapsed === true
			&& afterReload.shape === 0 && afterReload.minimap === 0 && afterReload.tools === 0
			&& storedUi.shapePanel === false && storedUi.minimap === false && storedUi.toolbarCollapsed === true,
			`DOM ${JSON.stringify(collapsedDom)} -> reload ${JSON.stringify(afterReload)}, stored=${JSON.stringify({ shapePanel: storedUi.shapePanel, minimap: storedUi.minimap, toolbarCollapsed: storedUi.toolbarCollapsed })}`);
		await clickViewItem('toggleToolbar');
		await clickViewItem('minimap');
		await page.locator('[data-testid="editor-toolbar-shape-panel"]').click();

		await clickViewItem('statusBar');
		const statusOff = (await prefs()).statusBarVisible === false && await page.locator('[data-testid="editor-status-bar"]').count() === 0;
		await clickViewItem('statusBar');
		const statusOn = (await prefs()).statusBarVisible === true && await page.locator('[data-testid="editor-status-bar"]').count() === 1;
		await clickViewItem('smartGuides');
		const guidesOff = (await prefs()).smartGuides === false;
		await clickViewItem('smartGuides');
		const guidesOn = (await prefs()).smartGuides === true;
		check('p11l.toolbar.status-guides-preferences', statusOff && statusOn && guidesOff && guidesOn,
			`status off/on=${statusOff}/${statusOn}, guides off/on=${guidesOff}/${guidesOn} (user_settings)`);

		await page.getByTitle('Galeri Template').click();
		const gallery = page.locator('[data-testid="editor-template-gallery"]');
		await gallery.waitFor({ state: 'visible', timeout: 10000 });
		const cards = await gallery.locator('button[data-testid^="editor-template-"]').count();
		check('p11l.toolbar.template-gallery', cards >= 8, `${cards} template cards visible`);
		// Modal owns Escape; this also proves the dialog closes by keyboard
		// before the following families interact with the canvas again.
		await page.keyboard.press('Escape');
		await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 10000 });
	});

	await family('p11l.inspector-node-style', async () => {
		const id = (await nodeIds())[0];
		await selectNode(id);
		await page.locator('[data-testid="editor-node-tab-style"]').click();
		const thickness = page.getByLabel('Ketebalan', { exact: true }).first();
		await thickness.fill('5');
		await thickness.press('Tab');
		const strokeWidth = await outline(id).getAttribute('stroke-width');
		const nodeStyle = (await docState()).nodes?.find((node) => node.id === id)?.style || {};
		check('p11l.inspector.style-thickness', strokeWidth === '5' && nodeStyle.strokeWidth === 5,
			`outline stroke-width=${strokeWidth}, stored=${nodeStyle.strokeWidth}`);

		const hex = page.getByLabel('Hex Warna isi node');
		await hex.fill('#2468ac');
		await hex.press('Tab');
		const fill = await outline(id).getAttribute('fill');
		const storedFill = (await docState()).nodes?.find((node) => node.id === id)?.style?.fill;
		check('p11l.inspector.style-fill', fill === '#2468ac' && storedFill === '#2468ac', `fill=${fill}, stored=${storedFill}`);

		await setRange(page.getByLabel('Opasitas objek'), 0.5);
		const storedOpacity = (await docState()).nodes?.find((node) => node.id === id)?.style?.opacity;
		const rangeValue = await page.getByLabel('Opasitas objek').inputValue();
		check('p11l.inspector.style-opacity', near(storedOpacity, 0.5, 0.01) && near(Number(rangeValue), 0.5, 0.01),
			`slider=${rangeValue}, stored=${storedOpacity}`);
		await setRange(page.getByLabel('Opasitas objek'), 1);
	});

	await family('p11l.inspector-node-text', async () => {
		const id = (await nodeIds())[0];
		await selectNode(id);
		await page.locator('[data-testid="editor-node-tab-text"]').click();
		const label = page.getByLabel('Teks node', { exact: true });
		await label.fill('P11L Matrix Node');
		await label.press('Tab');
		const labelText = await page.locator(`[data-gradiol-node-id="${id}"]`).textContent();
		const storedLabel = (await docState()).nodes?.find((node) => node.id === id)?.label;
		check('p11l.inspector.text-label', (labelText || '').includes('P11L Matrix Node') && storedLabel === 'P11L Matrix Node',
			`rendered="${(labelText || '').trim().slice(0, 60)}", stored=${storedLabel}`);

		await panelField('Font').selectOption('monospace');
		const fontSize = page.getByLabel('Ukuran font', { exact: true });
		await fontSize.fill('22');
		await fontSize.press('Tab');
		const renderedStyle = await page.locator(`[data-gradiol-node-id="${id}"] foreignObject div`).first().evaluate((element) => ({
			family: element.style.fontFamily,
			size: element.style.fontSize
		}));
		const textStyle = (await docState()).nodes?.find((node) => node.id === id)?.style || {};
		check('p11l.inspector.text-font-size', /monospace/.test(renderedStyle.family) && renderedStyle.size === '22px'
			&& textStyle.fontFamily === 'monospace' && textStyle.fontSize === 22,
			`rendered=${JSON.stringify(renderedStyle)}, stored=${JSON.stringify({ family: textStyle.fontFamily, size: textStyle.fontSize })}`);

		await page.getByRole('button', { name: 'Tebal' }).click();
		await page.getByRole('button', { name: 'Miring' }).click();
		const emphasis = await page.locator(`[data-gradiol-node-id="${id}"] foreignObject div`).first().evaluate((element) => ({
			weight: element.style.fontWeight,
			style: element.style.fontStyle
		}));
		const storedEmphasis = (await docState()).nodes?.find((node) => node.id === id)?.style || {};
		check('p11l.inspector.text-bold-italic', emphasis.weight === 'bold' && emphasis.style === 'italic'
			&& storedEmphasis.fontWeight === 'bold' && storedEmphasis.fontStyle === 'italic',
			`rendered=${JSON.stringify(emphasis)}, stored=${JSON.stringify({ weight: storedEmphasis.fontWeight, style: storedEmphasis.fontStyle })}`);
	});

	await family('p11l.inspector-node-arrange', async () => {
		const ids = await nodeIds();
		const id = ids[0];
		await selectNode(id);
		await page.locator('[data-testid="editor-node-tab-arrange"]').click();
		const xField = page.getByLabel('Posisi X', { exact: true });
		const yField = page.getByLabel('Posisi Y', { exact: true });
		await xField.fill('430');
		await xField.press('Tab');
		await yField.fill('270');
		await yField.press('Tab');
		const moved = await origin(id);
		check('p11l.inspector.arrange-position', near(moved?.x, 430) && near(moved?.y, 270), `transform origin=${JSON.stringify(moved)}`);

		const width = page.getByLabel('Lebar', { exact: true });
		const height = page.getByLabel('Tinggi', { exact: true });
		await width.fill('180');
		await width.press('Tab');
		await height.fill('90');
		await height.press('Tab');
		const sized = (await docState()).nodes?.find((node) => node.id === id) || {};
		const outlineBox = await outline(id).boundingBox();
		check('p11l.inspector.arrange-size', sized.width === 180 && sized.height === 90 && Boolean(outlineBox && outlineBox.width > 0),
			`stored ${sized.width}x${sized.height}, outline box ${Math.round(outlineBox?.width || 0)}x${Math.round(outlineBox?.height || 0)}`);

		const rotation = page.getByLabel('Rotasi derajat');
		await rotation.fill('30');
		await rotation.press('Tab');
		const transforms = await page.locator(`[data-gradiol-node-id="${id}"] > g[transform]`).evaluateAll((elements) => elements.map((element) => element.getAttribute('transform')));
		const storedRotation = (await docState()).nodes?.find((node) => node.id === id)?.data?.visual?.rotation;
		check('p11l.inspector.arrange-rotation', storedRotation === 30 && transforms.some((value) => /rotate\(/.test(value || '')),
			`stored=${storedRotation}, transforms=${JSON.stringify(transforms)}`);

		await panelField('Kunci posisi').check();
		const storedLocked = (await docState()).nodes?.find((node) => node.id === id)?.locked === true;
		await panelField('Sembunyikan').check();
		const hiddenCount = await page.locator(`[data-gradiol-node-id="${id}"]`).count();
		await page.keyboard.press('Control+z');
		const restoredCount = await waitCount(() => page.locator(`[data-gradiol-node-id="${id}"]`).count(), 1);
		check('p11l.inspector.arrange-lock-hidden-undo', storedLocked && hiddenCount === 0 && restoredCount === 1,
			`stored locked=${storedLocked}, hidden DOM=${hiddenCount}, after undo=${restoredCount}`);
		if (await page.locator(`[data-gradiol-node-id="${id}"]`).count()) {
			await selectNode(id);
			await page.locator('[data-testid="editor-node-tab-arrange"]').click();
			await panelField('Kunci posisi').uncheck();
		}
	});

	await family('p11l.inspector-object', async () => {
		const id = (await nodeIds())[1] || (await nodeIds())[0];
		await selectNode(id);
		await page.locator('[data-testid="editor-node-tab-object"]').click();
		const link = panelField('Tautan');
		await link.fill('https://example.test/p11l');
		await link.press('Tab');
		const tooltip = panelField('Tooltip');
		await tooltip.fill('P11L tooltip');
		await tooltip.press('Tab');
		const notes = panelField('Catatan');
		await notes.fill('P11L catatan');
		await notes.press('Tab');
		const storedData = (await docState()).nodes?.find((node) => node.id === id)?.data || {};
		const fields = [await link.inputValue(), await tooltip.inputValue(), await notes.inputValue()];
		check('p11l.inspector.object-link-tooltip-notes', fields[0] === 'https://example.test/p11l' && fields[1] === 'P11L tooltip'
			&& fields[2] === 'P11L catatan' && storedData.link === fields[0] && storedData.tooltip === fields[1] && storedData.notes === fields[2],
			`fields=${JSON.stringify(fields)}`);

		// "Properti kustom" starts collapsed. The menu command is the real
		// user action that opens the object tab and expands that section.
		await fireMenu('sunting', 'edit.editProperties');
		if ((await page.getByLabel('Kunci properti 1', { exact: true }).count()) === 0) {
			await page.getByRole('button', { name: 'Tambah properti kustom' }).click();
		}
		const key = page.getByLabel('Kunci properti 1', { exact: true });
		const value = page.getByLabel('Nilai properti 1', { exact: true });
		await key.fill('matrix');
		await value.fill('p11l');
		await value.press('Tab');
		const customProps = (await docState()).nodes?.find((node) => node.id === id)?.data?.customProps || [];
		check('p11l.inspector.object-custom-props', (await key.inputValue()) === 'matrix' && (await value.inputValue()) === 'p11l'
			&& customProps.some((property) => property.key === 'matrix' && property.value === 'p11l'),
			`key=${await key.inputValue()}, value=${await value.inputValue()}, stored=${JSON.stringify(customProps)}`);

		await page.locator('[data-testid="editor-toolbar-select-all"]').click();
		const groupButton = page.getByLabel('Grupkan node yang dipilih');
		await groupButton.focus();
		const focused = await groupButton.evaluate((element) => document.activeElement === element);
		check('p11l.inspector.object-group-field-focus', focused && await groupButton.isEnabled(), `focused=${focused}, enabled=${await groupButton.isEnabled()}`);
		await clearSelection();
	});

	await family('p11l.inspector-edge', async () => {
		const id = await usableEdgeId();
		await selectEdge(id);
		const labelField = panelField('Teks');
		await labelField.fill('P11L edge label');
		await labelField.press('Tab');
		const groupText = await page.locator(`[data-gradiol-edge-id="${id}"]`).textContent();
		const storedLabel = (await docState()).edges?.find((edge) => edge.id === id)?.label;
		check('p11l.inspector.edge-label', (groupText || '').includes('P11L edge label') && storedLabel === 'P11L edge label',
			`rendered="${(groupText || '').trim().slice(0, 60)}", stored=${storedLabel}`);

		const strokeHex = page.getByLabel('Hex Warna garis edge');
		await strokeHex.fill('#ff0066');
		await strokeHex.press('Tab');
		await setRange(page.getByLabel('Opasitas garis'), 0.5);
		const edgeStyle = (await docState()).edges?.find((edge) => edge.id === id)?.style || {};
		await clearSelection();
		const renderedOpacity = await edgeLine(id).getAttribute('stroke-opacity');
		check('p11l.inspector.edge-stroke-opacity', edgeStyle.stroke === '#ff0066' && near(edgeStyle.opacity, 0.5, 0.01)
			&& Number(renderedOpacity) === 0.5,
			`stored=${JSON.stringify({ stroke: edgeStyle.stroke, opacity: edgeStyle.opacity })}, path opacity=${renderedOpacity}`);

		await selectEdge(id);
		const waypointsBefore = (await docState()).edges?.find((edge) => edge.id === id)?.waypoints?.length || 0;
		await page.getByRole('button', { name: 'Tambah waypoint' }).click();
		const waypointsAfter = (await docState()).edges?.find((edge) => edge.id === id)?.waypoints?.length || 0;
		await page.getByLabel('Jembatan persilangan').check();
		const jumpOn = (await docState()).edges?.find((edge) => edge.id === id)?.style?.jumpLine === true;
		await page.keyboard.press('Control+z');
		const jumpUndone = (await docState()).edges?.find((edge) => edge.id === id)?.style?.jumpLine !== true;
		check('p11l.inspector.edge-waypoint-jump-undo', waypointsAfter === waypointsBefore + 1 && jumpOn && jumpUndone,
			`waypoints ${waypointsBefore} -> ${waypointsAfter}, jump on=${jumpOn}, undo cleared=${jumpUndone}`);
	});

	await family('p11l.inspector-canvas', async () => {
		await clearSelection();
		const title = (await page.locator('.editor-property-panel[aria-label="Panel Format"] .editor-inspector-title').textContent() || '').trim();
		check('p11l.inspector.canvas-section-visible', title === 'Kanvas', `inspector title="${title}"`);

		await page.getByLabel('Tampilkan grid').uncheck();
		const gridOff = await page.locator('#canvas-grid').count();
		const gridPrefOff = (await prefs()).gridVisible === false;
		await page.getByLabel('Tampilkan grid').check();
		const gridOn = await page.locator('#canvas-grid').count();
		await page.getByLabel('Ukuran grid').fill('32');
		await page.getByLabel('Ukuran grid').press('Tab');
		const patternWidth = await page.locator('#canvas-grid').getAttribute('width');
		await page.getByLabel('Snap ke grid').check();
		const snapPref = (await prefs()).snapToGrid === true;
		await saveAndReload();
		const afterReload = await prefs();
		check('p11l.inspector.canvas-grid-snap-persist', gridOff === 0 && gridPrefOff && gridOn === 1 && patternWidth === '32'
			&& snapPref && afterReload.gridSize === 32 && afterReload.snapToGrid === true && afterReload.gridVisible !== false,
			`grid off/on=${gridOff}/${gridOn}, pattern=${patternWidth}, stored=${JSON.stringify({ gridSize: afterReload.gridSize, snapToGrid: afterReload.snapToGrid, gridVisible: afterReload.gridVisible })}`);

		await clearSelection();
		const background = page.getByLabel('Hex Warna latar kanvas');
		await background.fill('#101820');
		await background.press('Tab');
		const storedBackground = (await prefs()).canvasBackground;
		const surfaceBackground = await page.locator('.editor-canvas-surface').evaluate((element) => getComputedStyle(element).backgroundColor);
		check('p11l.inspector.canvas-background', storedBackground === '#101820' && /16, 24, 32/.test(surfaceBackground),
			`stored=${storedBackground}, computed=${surfaceBackground}`);

		await page.getByLabel('Tema diagram').selectOption('blueprint');
		const diagramTheme = (await prefs()).diagramTheme;
		await saveAndReload();
		const reloadedTheme = (await prefs()).diagramTheme;
		check('p11l.inspector.canvas-diagram-theme', diagramTheme === 'blueprint' && reloadedTheme === 'blueprint',
			`diagramTheme=${diagramTheme} -> reload ${reloadedTheme}`);
		await clearSelection();
		const resetBackground = page.getByTestId('editor-canvas-background-reset');
		if (await resetBackground.isEnabled()) await resetBackground.click();
		await page.getByLabel('Tema diagram').selectOption('quiet');
	});

	await family('p11l.readonly-status', async () => {
		await saveAndReload();
		const counts = await page.evaluate(() => {
			const groups = [...document.querySelectorAll('.editor-property-panel .editor-property-group')];
			const valueFor = (label) => {
				const group = groups.find((item) => item.textContent.includes(label));
				return (group?.querySelector('.editor-control-value')?.textContent || '').trim();
			};
			return { nodes: valueFor('Jumlah node'), edges: valueFor('Jumlah edge') };
		});
		// The panel is a document-level summary; the canvas only draws edges
		// whose endpoints are visible on the active page, so compare with the
		// stored document rather than with rendered SVG elements.
		const storedCounts = await docState();
		const docNodes = storedCounts.nodes?.length ?? 0;
		const docEdges = storedCounts.edges?.length ?? 0;
		const domNodes = (await nodeIds()).length;
		const domEdges = (await edgeIds()).length;
		check('p11l.readonly.canvas-counts', Number(counts.nodes) === domNodes && Number(counts.nodes) === docNodes
			&& Number(counts.edges) >= domEdges && Number(counts.edges) > 0,
			`panel ${JSON.stringify(counts)} vs stored ${docNodes}/${docEdges}, DOM ${domNodes}/${domEdges} (edges on other pages stay in the document count)`);

		const id = (await nodeIds())[0];
		await selectNode(id);
		const selection = (await page.locator('[data-testid="editor-status-selection"]').textContent() || '').trim();
		const beforeAdd = (await nodeIds()).length;
		await page.locator('button[title="Sisip bentuk"]').click();
		await page.locator('[data-testid="editor-quick-shape-process"]').click();
		const afterAdd = await waitCount(() => nodeIds().then((ids) => ids.length), beforeAdd + 1);
		await clearSelection();
		const updatedCounts = await page.evaluate(() => {
			const groups = [...document.querySelectorAll('.editor-property-panel .editor-property-group')];
			const group = groups.find((item) => item.textContent.includes('Jumlah node'));
			return (group?.querySelector('.editor-control-value')?.textContent || '').trim();
		});
		check('p11l.readonly.status-updates-after-add', /1 dipilih/.test(selection) && afterAdd === beforeAdd + 1 && Number(updatedCounts) === afterAdd,
			`status="${selection}", nodes ${beforeAdd} -> ${afterAdd}, panel=${updatedCounts}`);

		const beforeSave = await docState();
		const saveStateBefore = (await page.locator('.editor-save-state').count())
			? (await page.locator('.editor-save-state').textContent() || '').trim()
			: '';
		await saveAndReload();
		const saved = await docState();
		const saveStateAfter = (await page.locator('.editor-save-state').count())
			? (await page.locator('.editor-save-state').textContent() || '').trim()
			: '';
		check('p11l.persistence.local-save', 'skip',
			`demo/local document: Simpan clicked; save-state "${saveStateBefore}" -> "${saveStateAfter}" (no API "Tersimpan"), ${docKey} used for persistence`);

		const textPresent = (await page.locator('[data-gradiol-node-id]').allTextContents()).some((text) => (text || '').includes('P11L Matrix Node'));
		const edgeLabelPresent = (await page.locator('[data-gradiol-edge-id]').allTextContents()).some((text) => (text || '').includes('P11L edge label'));
		const persistedNodes = saved.nodes?.length || 0;
		const storedTitle = await page.evaluate((key) => localStorage.getItem(key), `${docKey}-title`);
		const persistedTitle = (await page.locator('button[data-testid="editor-header-title"]').textContent() || '').trim();
		const restedoredNode = saved.nodes?.find((node) => node.label === 'P11L Matrix Node');
		const persistedFill = restedoredNode?.style?.fill;
		check('p11l.persistence.refresh-document-backed',
			persistedNodes === (beforeSave.nodes?.length || 0) && persistedNodes === (await nodeIds()).length
			&& textPresent && edgeLabelPresent && persistedFill === '#2468ac'
			&& storedTitle === persistedTitle && storedTitle.startsWith('P11L Matrix'),
			`nodes=${persistedNodes}, label=${textPresent}, edge label=${edgeLabelPresent}, fill=${persistedFill}, title="${persistedTitle}"`);
	});

	check('p11l.console.no-page-error', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p11l.console.no-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
} catch (error) {
	check('p11l.run', 'fail', String(error).slice(0, 900));
} finally {
	if (context) await context.close().catch(() => {});
	if (browser) await browser.close().catch(() => {});
}

const result = summary();
emit(`P11L control matrix: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
