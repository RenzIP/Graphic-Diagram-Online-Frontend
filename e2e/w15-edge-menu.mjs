// F3 E3 real-browser proof: short-segment handle hit-area stays a fixed
// screen size, and every new edge context-menu item works end to end.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('w15-edge-menu-results.json', import.meta.url);
const check = (id, pass, detail = '') => checks.push({
	id,
	status: pass ? 'pass' : 'fail',
	detail: String(detail).slice(0, 900)
});

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
	try {
		localStorage.removeItem('gradiol-style-clipboard');
	} catch {
		// Storage can be unavailable before the first navigation.
	}
});
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => pageErrors.push(String(error)));

const docKey = `diagram-${config.documentId || 'demo'}`;
const docState = () => page.evaluate((key) => {
	try {
		return JSON.parse(localStorage.getItem(key) || 'null') || {};
	} catch {
		return {};
	}
}, docKey);
const edgeData = async (id) => (await docState()).edges?.find((edge) => edge.id === id) ?? null;
const edgeIds = () => page.locator('[data-gradiol-edge-id]').evaluateAll((edges) => edges.map((edge) => edge.getAttribute('data-gradiol-edge-id')));
const edgeLine = (id) => page.locator(`[data-gradiol-edge-id="${id}"] path.editor-edge-line`).first();

async function pointOnEdge(edgeId, ratio) {
	return edgeLine(edgeId).evaluate((element, at) => {
		const length = element.getTotalLength();
		const local = element.getPointAtLength(length * at);
		const matrix = element.getScreenCTM();
		const screen = new DOMPoint(local.x, local.y).matrixTransform(matrix);
		return { x: screen.x, y: screen.y };
	}, ratio);
}

async function clickEdge(edgeId, ratio = 0.5) {
	const point = await pointOnEdge(edgeId, ratio);
	await page.mouse.click(point.x, point.y);
	await page.waitForTimeout(150);
}

async function openEdgeMenu(edgeId) {
	// Clear the selection first: selected edges render waypoint handles on top
	// of the midpoint, and the right-click would land on the overlay instead of
	// the edge (opening the canvas menu).
	const surface = await page.locator('.editor-canvas-surface').boundingBox();
	if (surface) {
		await page.mouse.click(surface.x + 6, surface.y + 6);
		await page.waitForTimeout(80);
	}
	const point = await pointOnEdge(edgeId, 0.5);
	await page.mouse.click(point.x, point.y, { button: 'right' });
	await page.locator('[data-testid="editor-context-menu"]').waitFor({ state: 'visible', timeout: 10000 });
	await page.waitForTimeout(80);
}

async function choose(edgeId, commandId) {
	await openEdgeMenu(edgeId);
	const target = page.getByTestId(`editor-context-edge-${commandId}`);
	if (await target.count() === 0) {
		const kind = await page.locator('.editor-context-menu').getAttribute('data-testid');
		const text = (await page.locator('.editor-context-menu').innerText()).replace(/\s+/g, ' | ');
		throw new Error(`missing ${commandId} (menu=${kind}): ${text}`);
	}
	await target.click();
	await page.waitForTimeout(180);
}

async function closeMenu() {
	await page.keyboard.press('Escape');
	await page.waitForTimeout(80);
}

async function waitFor(checkFn, timeout = 10000) {
	const started = Date.now();
	while (Date.now() - started < timeout) {
		if (await checkFn()) return true;
		await page.waitForTimeout(120);
	}
	return false;
}

async function setZoomPercent(percent) {
	const input = page.getByTestId('editor-toolbar-zoom-input');
	await input.fill(String(percent));
	await input.press('Enter');
	await page.waitForTimeout(250);
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	check('w15.halaman.editor-muat', !(await page.locator('body').innerText()).includes('Application error'), 'demo editor terbuka');

	const initialEdges = await edgeIds();
	if (!initialEdges.length) throw new Error('the demo document has no edge');
	// e1 is the vertical edge between "Mulai" and "Terima pesanan": the segment
	// between the two node borders is only ~32 px, so it is the short-segment
	// regression guard from E1.
	const shortEdgeId = initialEdges.includes('e1') ? 'e1' : initialEdges[0];
	check('w15.short.edge-tersedia', Boolean(shortEdgeId), `${initialEdges.length} edge, target=${shortEdgeId}`);

	// Empty style clipboard: the paste entry must stay visible but disabled.
	await openEdgeMenu(shortEdgeId);
	const pasteStyle = page.getByTestId('editor-context-edge-edit.pasteStyle');
	check('w15.gaya.tempel-terlihat', await pasteStyle.count() === 1, 'item stays visible with an empty clipboard');
	check('w15.gaya.tempel-disabled', await pasteStyle.isDisabled(), 'item is disabled without a copied style');
	const disabledTitle = await pasteStyle.getAttribute('title');
	check('w15.gaya.tempel-tooltip', Boolean(disabledTitle && disabledTitle.length > 0), disabledTitle || 'no tooltip');
	await closeMenu();

	// Short segment: the waypoint hit circle must keep a ~24 px screen diameter.
	await clickEdge(shortEdgeId, 0.5);
	const addHandle = page.locator(`[data-testid="editor-edge-waypoint-add-1"][data-edge-id="${shortEdgeId}"]`).first();
	check('w15.short.tombol-tambah', await addHandle.count() === 1, 'short segment exposes an add handle');
	if (await addHandle.count() === 1) {
		await addHandle.click();
		if (!await waitFor(async () => ((await edgeData(shortEdgeId))?.waypoints?.length ?? 0) === 1)) {
			throw new Error('short-segment add handle did not store a waypoint');
		}
		const box100 = await page.locator(`[data-testid="editor-edge-waypoint-drag-1"][data-edge-id="${shortEdgeId}"]`).first().boundingBox();
		check('w15.short.hit-area-100', Boolean(box100 && box100.width >= 20 && box100.height >= 20), box100 ? `${Math.round(box100.width)}x${Math.round(box100.height)} px` : 'no box');
		await setZoomPercent(50);
		const box50 = await page.locator(`[data-testid="editor-edge-waypoint-drag-1"][data-edge-id="${shortEdgeId}"]`).first().boundingBox();
		check('w15.short.hit-area-50', Boolean(box50 && box50.width >= 20 && box50.height >= 20), box50 ? `${Math.round(box50.width)}x${Math.round(box50.height)} px` : 'no box');
		await setZoomPercent(100);
	}

	// Effects: sketch, shadow, animated, follow-end, manual label placement.
	await choose(shortEdgeId, 'edge.sketch');
	const sketchEdge = await edgeData(shortEdgeId);
	const sketchFilter = await edgeLine(shortEdgeId).getAttribute('filter');
	check('w15.efek.sketsa', sketchEdge?.sketch === true && Boolean(sketchFilter && sketchFilter.startsWith('url(')), `sketch=${sketchEdge?.sketch} filter=${sketchFilter}`);

	await choose(shortEdgeId, 'edge.shadow');
	const shadowEdge = await edgeData(shortEdgeId);
	const shadowFilter = await page.locator(`[data-gradiol-edge-id="${shortEdgeId}"] g`).first().evaluate((node) => node.getAttribute('style') || '');
	check('w15.efek.bayangan', shadowEdge?.shadow === true && shadowFilter.includes('drop-shadow'), `shadow=${shadowEdge?.shadow}`);

	await choose(shortEdgeId, 'edge.animated');
	const animatedEdge = await edgeData(shortEdgeId);
	const animatedClass = await edgeLine(shortEdgeId).getAttribute('class');
	check('w15.efek.garis-bergerak', animatedEdge?.animated === true && /animate-/.test(animatedClass || ''), `animated=${animatedEdge?.animated}`);

	await choose(shortEdgeId, 'edge.followEnd');
	check('w15.efek.ikuti-ujung', (await edgeData(shortEdgeId))?.followEnd === true, 'followEnd persisted');

	await choose(shortEdgeId, 'edge.labelAuto');
	check('w15.efek.label-manual', (await edgeData(shortEdgeId))?.labelAuto === false, 'labelAuto persisted as false');
	await choose(shortEdgeId, 'edge.labelAuto');
	check('w15.efek.label-otomatis-kembali', (await edgeData(shortEdgeId))?.labelAuto === true, 'labelAuto toggled back on');

	// z-order: front/back and one-step moves reorder the document edge array.
	const orderBefore = (await docState()).edges.map((edge) => edge.id);
	await choose(shortEdgeId, 'arrange.front');
	let order = (await docState()).edges.map((edge) => edge.id);
	check('w15.zorder.ke-depan', order[order.length - 1] === shortEdgeId, `before=${orderBefore.slice(0, 3).join(',')} after=${order.slice(-2).join(',')}`);
	await choose(shortEdgeId, 'arrange.back');
	order = (await docState()).edges.map((edge) => edge.id);
	check('w15.zorder.ke-belakang', order[0] === shortEdgeId, `first=${order[0]}`);
	await choose(shortEdgeId, 'arrange.stepUp');
	order = (await docState()).edges.map((edge) => edge.id);
	check('w15.zorder.maju-satu', order[1] === shortEdgeId, `first=${order.slice(0, 2).join(',')}`);
	await choose(shortEdgeId, 'arrange.stepDown');
	order = (await docState()).edges.map((edge) => edge.id);
	check('w15.zorder.mundur-satu', order[0] === shortEdgeId, `first=${order[0]}`);

	// Duplicate: a fresh edge with the same endpoints and shifted waypoints.
	const beforeDuplicate = (await docState()).edges.length;
	await choose(shortEdgeId, 'arrange.front');
	await choose(shortEdgeId, 'edit.duplicate');
	const afterDuplicate = await docState();
	const shortEdge = await edgeData(shortEdgeId);
	const duplicate = afterDuplicate.edges.find((edge) => edge.id !== shortEdgeId && edge.source === shortEdge?.source && edge.target === shortEdge?.target && edge.id !== 'e1' && !initialEdges.includes(edge.id));
	check('w15.duplikat', afterDuplicate.edges.length === beforeDuplicate + 1 && Boolean(duplicate), `${beforeDuplicate} -> ${afterDuplicate.edges.length}, dup=${duplicate?.id ?? 'none'}`);

	// Style clipboard: paint the short edge, copy its style, paste onto e2.
	await clickEdge(shortEdgeId, 0.5);
	await page.getByTitle('Gaya sambungan').click();
	await page.getByRole('button', { name: 'Garis: Brick' }).click();
	await page.waitForTimeout(150);
	await page.getByTitle('Gaya sambungan').click();
	await page.waitForTimeout(100);
	const styled = await edgeData(shortEdgeId);
	check('w15.gaya.warna-awal', Boolean(styled?.style?.stroke), `stroke=${styled?.style?.stroke}`);
	await choose(shortEdgeId, 'edit.copyStyle');
	const clipboard = await page.evaluate(() => {
		try {
			return JSON.parse(localStorage.getItem('gradiol-style-clipboard') || 'null');
		} catch {
			return null;
		}
	});
	check('w15.gaya.salin', clipboard?.kind === 'gradiol-edge-style', `kind=${clipboard?.kind}`);
	const pasteTarget = initialEdges.find((id) => id !== shortEdgeId && id !== duplicate?.id) ?? initialEdges[0];
	await choose(pasteTarget, 'edit.pasteStyle');
	const pasted = await edgeData(pasteTarget);
	const pastedMatches = styled?.style?.stroke
		? pasted?.style?.stroke === styled.style.stroke
		: Object.keys(clipboard?.style ?? {}).every((key) => pasted?.style?.[key] === clipboard.style[key]);
	check('w15.gaya.tempel', pastedMatches, `target=${pasteTarget} stroke=${pasted?.style?.stroke}`);

	// Edge link is stored additively on the edge, not in the DSL body.
	await choose(shortEdgeId, 'edit.editLink');
	const linkInput = page.getByTestId('editor-edge-link-input');
	check('w15.tautan.input-tampil', await linkInput.count() === 1, 'edit link input is visible');
	await linkInput.fill('https://example.com/edge');
	await linkInput.press('Enter');
	if (!await waitFor(async () => (await edgeData(shortEdgeId))?.link === 'https://example.com/edge')) {
		throw new Error('edge link was not stored');
	}
	check('w15.tautan.tersimpan', (await edgeData(shortEdgeId))?.link === 'https://example.com/edge', 'link persisted');

	// Lock: no handles remain, the unlock entry appears, delete is filtered.
	await choose(shortEdgeId, 'edge.lock');
	check('w15.kunci.aktif', (await edgeData(shortEdgeId))?.locked === true, 'edge locked');
	await clickEdge(shortEdgeId, 0.5);
	check('w15.kunci.tanpa-handle', await page.locator(`[data-testid^="editor-edge-waypoint-add-"][data-edge-id="${shortEdgeId}"]`).count() === 0, 'locked edge exposes no handles');
	await openEdgeMenu(shortEdgeId);
	const lockVisible = await page.getByTestId('editor-context-edge-edge.lock').count();
	const unlockReady = await page.getByTestId('editor-context-edge-edge.unlock').isEnabled().catch(() => false);
	check('w15.kunci.menu', lockVisible === 0 && unlockReady, `lock=${lockVisible} unlockEnabled=${unlockReady}`);
	await closeMenu();
	await choose(shortEdgeId, 'edge.unlock');
	check('w15.kunci.buka', (await edgeData(shortEdgeId))?.locked !== true, 'edge unlocked');

	// Menu stays inside the viewport even when opened in the bottom-right corner.
	const surface = await page.locator('.editor-canvas-surface').boundingBox();
	if (surface) {
		await page.mouse.click(surface.x + surface.width / 2, surface.y + surface.height - 60, { button: 'right' });
		await page.locator('[data-testid="editor-context-menu"]').waitFor({ state: 'visible', timeout: 5000 });
		const box = await page.locator('[data-testid="editor-context-menu"]').boundingBox();
		const inside = Boolean(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1440 && box.y + box.height <= 900);
		check('w15.menu.dalam-viewport', inside, box ? `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)}` : 'no box');
		await closeMenu();
	}

	// Delete from the context menu asks for confirmation in a Modal, not confirm().
	const edgesBeforeDelete = (await docState()).edges.length;
	await choose(shortEdgeId, 'edit.delete');
	const modal = page.locator('[data-testid="editor-delete-confirm"]');
	check('w15.hapus.modal', await modal.count() === 1, 'delete opens a confirmation modal');
	if (await modal.count() === 1) {
		await modal.click();
		if (!await waitFor(async () => (await docState()).edges.length === edgesBeforeDelete - 1)) {
			throw new Error('confirmed delete did not remove the edge');
		}
		check('w15.hapus.terkonfirmasi', (await docState()).edges.length === edgesBeforeDelete - 1, `${edgesBeforeDelete} -> ${(await docState()).edges.length}`);
	}

	// F3 regression: the five routing routes and the effective corner radius.
	await choose(initialEdges.find((id) => id !== shortEdgeId) ?? initialEdges[0], 'edge.routeOrthogonal');
	await page.waitForTimeout(120);
	const radius = await page.getByLabel('Radius sudut').inputValue().catch(() => null);
	check('w15.regresi.radius', radius === '0', `radius=${radius}`);

	check('w15.konsol.nol-error', consoleErrors.length === 0, consoleErrors.join(' | '));
	check('w15.halaman.nol-error', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
	check('w15.alur.nol-exception', false, String(error?.stack || error));
} finally {
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(resultFile, `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`W15 edge menu test: ${summary.passed} pass, ${summary.failed} fail`);
	summary.checks.filter((item) => item.status === 'fail').forEach((item) => console.error(`  FAIL ${item.id}: ${item.detail}`));
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
	await browser.close();
}
