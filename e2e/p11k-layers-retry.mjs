// P11k real-browser proof: layers panel actions on the demo diagram and the
// canvas retry overlay on a non-demo document. Browser-only, opt-in by running
// this script directly; it never imports into the app bundle.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const resultFile = new URL('p11k-layers-retry-results.json', import.meta.url);
const checks = [];
const check = (id, status, detail = '') => checks.push({
	id,
	status: status === true ? 'pass' : status === false ? 'fail' : status,
	detail: String(detail)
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

function emit() {
	const result = summary();
	writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
	console.log(`P11k layers/retry: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
	if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
}

const config = loadE2EEnv();
const demoUrl = /\/editor\//.test(config.baseUrl)
	? config.baseUrl
	: `${new URL(config.baseUrl).origin}/editor/demo`;
const origin = new URL(config.baseUrl).origin;
const retryUrl = `${origin}/editor/retry-e2e`;

const logs = [];
function isExpectedLoadFailure(text) {
	// The retry flow deliberately has no localStorage token (the cookie alone
	// passes middleware) so it never calls /api/auth/me across origins. The WS
	// client therefore reports that it cannot open a socket; that is a test
	// setup artefact, not an application error, and is tolerated here only.
	return /\[documentStore\] load error|\[Editor\] Failed to load diagram|Request failed.*500|status of 500|\b500\b|Failed to load resource|\bboom\b|retry-e2e|\[WS\] No auth token found/i.test(text);
}
function watch(page, label, { tolerateLoadFailure = false } = {}) {
	const log = { label, pageErrors: [], consoleErrors: [], toleratedErrors: [] };
	logs.push(log);
	page.on('pageerror', (error) => log.pageErrors.push(String(error)));
	page.on('console', (message) => {
		if (message.type() !== 'error') return;
		const text = message.text();
		if (tolerateLoadFailure && isExpectedLoadFailure(text)) log.toleratedErrors.push(text);
		else log.consoleErrors.push(text);
	});
	return log;
}

async function seedSettings(context) {
	await context.addInitScript(() => {
		localStorage.setItem('user_settings', JSON.stringify({
			autoSave: false,
			snapToGrid: false,
			gridVisible: true,
			smartGuides: true,
			statusBarVisible: true
		}));
	});
}

const nodeIds = (page) => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.map((node) => node.getAttribute('data-gradiol-node-id')));
async function nodeOrigin(page, id) {
	return page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((node) => {
		const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}
const samePosition = (a, b, tolerance = 1) => Boolean(a && b
	&& Number.isFinite(a.x) && Number.isFinite(a.y)
	&& Number.isFinite(b.x) && Number.isFinite(b.y)
	&& Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance);

async function waitForPositionChange(page, id, before, timeout = 6000) {
	try {
		await page.waitForFunction(({ id: nodeId, origin }) => {
			const node = document.querySelector(`[data-gradiol-node-id="${nodeId}"]`);
			const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
			if (!match) return false;
			return Math.abs(Number(match[1]) - origin.x) > 1 || Math.abs(Number(match[2]) - origin.y) > 1;
		}, { id, origin: before }, { timeout });
		return true;
	} catch {
		return false;
	}
}
async function waitForOrder(page, expected, timeout = 8000) {
	try {
		await page.waitForFunction((wanted) => {
			const actual = [...document.querySelectorAll('[data-gradiol-node-id]')]
				.map((node) => node.getAttribute('data-gradiol-node-id'));
			return JSON.stringify(actual) === JSON.stringify(wanted);
		}, expected, { timeout });
		return true;
	} catch {
		return false;
	}
}
function reordered(ids, id, action) {
	const result = [...ids];
	const index = result.indexOf(id);
	if (index === -1) return result;
	result.splice(index, 1);
	if (action === 'front') result.push(id);
	else if (action === 'back') result.unshift(id);
	else if (action === 'up') result.splice(Math.min(result.length, index + 1), 0, id);
	else result.splice(Math.max(0, index - 1), 0, id);
	return result;
}

async function dragOutline(page, id, dx, dy) {
	const outline = page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first();
	const box = await outline.boundingBox();
	if (!box) throw new Error(`outline missing for ${id}`);
	const startX = box.x + box.width / 2;
	const startY = box.y + box.height / 2;
	await page.mouse.move(startX, startY);
	await page.mouse.down();
	await page.mouse.move(startX + dx, startY + dy, { steps: 10 });
	await page.mouse.up();
	await page.waitForTimeout(180);
}

async function layersFlow(browser) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	try {
		await seedSettings(context);
		const page = await context.newPage();
		watch(page, 'layers');
		await page.goto(demoUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForSelector('[data-gradiol-node-id]', { timeout: 20000 });
		const initialIds = await nodeIds(page);
		if (initialIds.length < 2) throw new Error(`demo has ${initialIds.length} visible node(s); at least 2 are required`);

		await page.locator('button[title="Panel Lapisan"]').click();
		await page.waitForSelector('[data-testid="editor-layers-panel"]', { state: 'visible', timeout: 12000 });
		check('p11k.layers.open', true, 'toolbar button opened the layers panel');

		const rowCount = await page.locator('.editor-layer-row').count();
		const visibleCount = (await nodeIds(page)).length;
		check('p11k.layers.row-count', rowCount === visibleCount, `rows=${rowCount}, visible nodes=${visibleCount}`);

		// A middle node keeps both one-step order actions in range. The panel
		// reverses document order, so all order checks read the canvas DOM.
		const targetId = initialIds[Math.min(1, initialIds.length - 1)];
		const row = page.locator(`[data-testid="editor-layer-${targetId}"]`);
		const visibility = page.locator(`[data-testid="editor-layer-visibility-${targetId}"]`);
		const lock = page.locator(`[data-testid="editor-layer-lock-${targetId}"]`);

		await page.locator(`[data-testid="editor-layer-name-${targetId}"]`).click();
		let selected = false;
		try {
			await page.waitForFunction((id) => {
				const layer = document.querySelector(`[data-testid="editor-layer-${id}"]`);
				const node = document.querySelector(`[data-gradiol-node-id="${id}"]`);
				return Boolean(layer?.classList.contains('is-selected') && node?.querySelector('.editor-node-selection'));
			}, targetId, { timeout: 6000 });
			selected = true;
		} catch {
			selected = false;
		}
		check('p11k.layers.name-click', selected, `row is-selected and node selection outline for ${targetId}`);

		await visibility.click();
		let hidden = false;
		try {
			await page.waitForFunction((id) => {
				const layer = document.querySelector(`[data-testid="editor-layer-${id}"]`);
				return Boolean(layer?.classList.contains('is-hidden'))
					&& !document.querySelector(`[data-gradiol-node-id="${id}"]`);
			}, targetId, { timeout: 6000 });
			hidden = true;
		} catch {
			hidden = false;
		}
		const hiddenLabel = await visibility.getAttribute('aria-label');
		check('p11k.layers.visibility-hide', hidden && hiddenLabel === 'Tampilkan',
			`row hidden=${hidden}, aria-label=${hiddenLabel}`);

		await page.keyboard.press('Control+z');
		let unhidden = false;
		try {
			await page.waitForFunction((id) => {
				const layer = document.querySelector(`[data-testid="editor-layer-${id}"]`);
				return !layer?.classList.contains('is-hidden')
					&& Boolean(document.querySelector(`[data-gradiol-node-id="${id}"]`));
			}, targetId, { timeout: 6000 });
			unhidden = true;
		} catch {
			unhidden = false;
		}
		const shownLabel = await visibility.getAttribute('aria-label');
		check('p11k.layers.visibility-undo', unhidden && shownLabel === 'Sembunyikan',
			`row restored=${unhidden}, aria-label=${shownLabel}`);

		await lock.click();
		const lockedLabel = await lock.getAttribute('aria-label');
		check('p11k.layers.lock-label', lockedLabel === 'Buka kunci', `aria-label=${lockedLabel}`);

		const beforeLockedDrag = await nodeOrigin(page, targetId);
		await dragOutline(page, targetId, 70, 45);
		const afterLockedDrag = await nodeOrigin(page, targetId);
		check('p11k.layers.locked-drag', samePosition(beforeLockedDrag, afterLockedDrag),
			`${JSON.stringify(beforeLockedDrag)} -> ${JSON.stringify(afterLockedDrag)}`);

		await lock.click();
		const unlockedLabel = await lock.getAttribute('aria-label');
		const beforeFreeDrag = await nodeOrigin(page, targetId);
		await dragOutline(page, targetId, 70, 45);
		const moved = await waitForPositionChange(page, targetId, beforeFreeDrag);
		const afterFreeDrag = await nodeOrigin(page, targetId);
		check('p11k.layers.unlocked-drag', unlockedLabel === 'Kunci' && moved,
			`aria-label=${unlockedLabel}, ${JSON.stringify(beforeFreeDrag)} -> ${JSON.stringify(afterFreeDrag)}`);

		await page.keyboard.press('Control+z');
		let dragRestored = false;
		try {
			await page.waitForFunction(({ id, origin }) => {
				const node = document.querySelector(`[data-gradiol-node-id="${id}"]`);
				const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
				return Boolean(match && Math.abs(Number(match[1]) - origin.x) <= 1 && Math.abs(Number(match[2]) - origin.y) <= 1);
			}, { id: targetId, origin: beforeFreeDrag }, { timeout: 6000 });
			dragRestored = true;
		} catch {
			dragRestored = false;
		}
		check('p11k.layers.drag-undo', dragRestored, `restored=${JSON.stringify(await nodeOrigin(page, targetId))}`);

		for (const action of ['up', 'down', 'front', 'back']) {
			const before = await nodeIds(page);
			const expected = reordered(before, targetId, action);
			await page.locator(`[data-testid="editor-layer-${action}-${targetId}"]`).click();
			const changed = await waitForOrder(page, expected);
			const actual = await nodeIds(page);
			check(`p11k.layers.order.${action}`, changed && JSON.stringify(actual) === JSON.stringify(expected),
				`${before.join(',')} -> ${actual.join(',')}; expected ${expected.join(',')}`);
			await page.keyboard.press('Control+z');
			const reverted = await waitForOrder(page, before);
			check(`p11k.layers.order.${action}.undo`, reverted, `after undo: ${(await nodeIds(page)).join(',')}`);
		}

		check('p11k.layers.selection-persists', await row.count() === 1, `row for ${targetId} still present`);
		await page.locator('[aria-label="Tutup panel lapisan"]').click();
		await page.waitForSelector('[data-testid="editor-layers-panel"]', { state: 'detached', timeout: 8000 });
		check('p11k.layers.close', (await page.locator('[data-testid="editor-layers-panel"]').count()) === 0,
			'panel removed after close');
	} finally {
		await context.close().catch(() => {});
	}
}

const retryDoc = {
	id: 'retry-e2e',
	title: 'Retry doc',
	diagram_type: 'flowchart',
	version: 1,
	content: {
		nodes: [{ id: 'retry-node-1', type: 'process', label: 'Retry OK', properties: { width: 120, height: 60 } }],
		edges: []
	},
	view: { positions: { 'retry-node-1': { x: 100, y: 100 } }, styles: {}, routing: {} }
};

async function retryFlow(browser) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	try {
		await seedSettings(context);
		// The editor route is protected by middleware, which only decodes the
		// JWT payload from the cookie. A locally minted, unsigned token is
		// enough to reach the editor. It is deliberately NOT put in localStorage
		// so the auth store does not call /api/auth/me across origins; the
		// document request itself is intercepted below. No real credentials
		// or provider are involved.
		const testToken = [
			'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
			Buffer.from(JSON.stringify({ sub: '00000000-0000-0000-0000-0000000000ff' })).toString('base64url'),
			'p11k-local-test-signature'
		].join('.');
		await context.addCookies([{ name: 'auth_token', value: testToken, url: origin, sameSite: 'Lax' }]);
		const page = await context.newPage();
		watch(page, 'retry', { tolerateLoadFailure: true });
		let attempts = 0;
		let failMode = true;
		await page.route('**/documents/retry-e2e', (route) => {
			attempts += 1;
			if (failMode) return route.fulfill({ status: 500, contentType: 'text/plain', body: 'boom' });
			return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(retryDoc) });
		});

		await page.goto(retryUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
		await page.waitForSelector('[data-testid="editor-canvas-error"]', { state: 'visible', timeout: 20000 });
		const errorText = (await page.locator('[data-testid="editor-canvas-error"]').innerText()).replace(/\s+/g, ' ').trim();
		check('p11k.retry.error-overlay', /Diagram tidak dapat dimuat|Coba lagi/.test(errorText), errorText);
		const retryVisible = await page.locator('[data-testid="editor-canvas-retry"]').isVisible();
		check('p11k.retry.retry-button', retryVisible, `retry button visible=${retryVisible}`);
		check('p11k.retry.first-request', attempts >= 1, `GET attempts=${attempts}`);

		failMode = false;
		await page.locator('[data-testid="editor-canvas-retry"]').click();
		await page.waitForSelector('[data-testid="editor-canvas-error"]', { state: 'detached', timeout: 20000 });
		check('p11k.retry.second-request', attempts >= 2, `GET attempts=${attempts}`);
		check('p11k.retry.overlay-cleared', true, 'error overlay removed after retry');
		await page.waitForSelector('[data-gradiol-node-id="retry-node-1"]', { state: 'visible', timeout: 20000 });
		const label = (await page.locator('[data-gradiol-node-id="retry-node-1"]').textContent() || '').replace(/\s+/g, ' ').trim();
		check('p11k.retry.node-rendered', label.includes('Retry OK'), `node label=${label}`);
	} finally {
		await context.close().catch(() => {});
	}
}

let browser = null;
try {
	const launched = await launchBrowser();
	browser = launched.browser;
} catch (error) {
	check('p11k.browser', 'fail', String(error).slice(0, 500));
}
if (browser) {
	try {
		await layersFlow(browser);
	} catch (error) {
		check('p11k.layers.flow', 'fail', String(error).slice(0, 500));
	}
	try {
		await retryFlow(browser);
	} catch (error) {
		check('p11k.retry.flow', 'fail', String(error).slice(0, 500));
	}
	await browser.close().catch(() => {});
}

const pageErrors = logs.flatMap((log) => log.pageErrors);
const consoleErrors = logs.flatMap((log) => log.consoleErrors);
check('p11k.console.no-page-error', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
check('p11k.console.no-error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
emit();
