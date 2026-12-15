// P11m: real-browser keyboard / Tab / focus / ARIA audit for docs/CONTROLS.md row
// 154 (shortcuts and canvas Tab) and the editor dialog rows. Browser-only
// module: never imported by the app bundle. No screen-reader or axe score is
// claimed; those limits are recorded as explicit skip checks below.
import { writeFileSync } from 'node:fs';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const checks = [];
const resultFile = new URL('p11m-focus-audit-results.json', import.meta.url);
const check = (id, status, detail = '') => checks.push({
	id,
	status: status === true ? 'pass' : status === false ? 'fail' : status,
	detail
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

const config = loadE2EEnv();
const demoUrl = process.env.E2E_DEMO_URL || config.baseUrl || 'http://localhost:3000/editor/demo';
const pageErrors = [];
const consoleErrors = [];
const hydrationSignals = [];
let page = null;
let browser = null;
let fatal = false;

const canvas = () => page.locator('[role="application"][aria-label="Diagram Canvas"]');
const nodes = () => page.locator('[data-gradiol-node-id]');

// A node is selected only when it renders the selection outline.
const selectedIds = () => page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id]')]
	.filter((node) => node.querySelector('.editor-node-selection'))
	.map((node) => node.getAttribute('data-gradiol-node-id')));

async function nodeOrigin(id) {
	return page.locator(`[data-gradiol-node-id="${id}"]`).evaluate((element) => {
		const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(element?.getAttribute('transform') || '');
		return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
	});
}

async function nodeOrigins() {
	return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-gradiol-node-id]')].map((node) => {
		const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)/.exec(node?.getAttribute('transform') || '');
		return [node.getAttribute('data-gradiol-node-id'), match ? `${match[1]},${match[2]}` : null];
	})));
}

async function canvasState() {
	return page.evaluate(() => {
		const svg = document.querySelector('[role="application"][aria-label="Diagram Canvas"]');
		const groups = [...(svg?.querySelectorAll('g[transform]') ?? [])];
		for (const group of groups) {
			const match = /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)\s*scale\(\s*([-\d.]+)\s*\)/.exec(group.getAttribute('transform') || '');
			if (match) return { x: Number(match[1]), y: Number(match[2]), k: Number(match[3]) };
		}
		return { x: null, y: null, k: null };
	});
}

async function activeInfo() {
	return page.evaluate(() => {
		const element = document.activeElement;
		return {
			tag: element?.tagName || '',
			testId: element?.getAttribute?.('data-testid') || '',
			className: typeof element?.className === 'string' ? element.className : '',
			inToolbar: Boolean(element?.closest?.('.editor-toolbar-shell')),
			inMenu: Boolean(element?.closest?.('.editor-menu-bar')),
			inDialog: Boolean(element?.closest?.('[role="dialog"]')),
			isBody: element === document.body
		};
	});
}

async function snapshot() {
	return {
		origins: await nodeOrigins(),
		count: await nodes().count(),
		zoom: (await canvasState()).k,
		selection: await selectedIds()
	};
}

function same(left, right) {
	return JSON.stringify(left) === JSON.stringify(right);
}

async function clickFirstNode() {
	const outline = nodes().first().locator('path.editor-node-outline, rect.editor-node-outline').first();
	const box = await outline.boundingBox();
	if (!box) throw new Error('first node outline has no bounding box');
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.waitForTimeout(120);
	return selectedIds();
}

async function focusEditable() {
	const titleInput = page.locator('input[data-testid="editor-header-title"]');
	if (await titleInput.count()) {
		await titleInput.focus();
		return 'header-title';
	}
	const titleButton = page.locator('button[data-testid="editor-header-title"]');
	if (await titleButton.count()) {
		await titleButton.click();
		if (await titleInput.count()) {
			await titleInput.focus();
			return 'header-title';
		}
	}
	const textField = page.getByLabel('Teks node', { exact: true }).first();
	if (await textField.count()) {
		await textField.focus();
		return 'inspector-teks-node';
	}
	return null;
}

async function openMenuGroup(group) {
	const trigger = page.locator(`[data-testid="editor-menu-trigger-${group}"]`);
	await trigger.focus();
	await page.keyboard.press('ArrowDown');
	await page.locator('.editor-menu-dropdown').waitFor({ state: 'visible', timeout: 5000 });
	await page.waitForTimeout(80);
}

async function section(id, run) {
	if (!page) {
		check(`p11m.${id}`, 'skip', 'belum teruji: halaman editor tidak termuat');
		return;
	}
	try {
		await run();
	} catch (error) {
		check(`p11m.${id}.section`, 'fail', `section error: ${String(error).slice(0, 400)}`);
	}
}

// Boot: demo document, autosave disabled, deterministic editor preferences.
try {
	const launched = await launchBrowser();
	browser = launched.browser;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript(() => {
		localStorage.setItem('user_settings', JSON.stringify({
			autoSave: false,
			snapToGrid: false,
			gridVisible: true,
			smartGuides: true,
			statusBarVisible: true
		}));
	});
	page = await context.newPage();
	page.on('pageerror', (error) => pageErrors.push(String(error)));
	page.on('console', (message) => {
		const text = message.text();
		if (message.type() === 'error') consoleErrors.push(text);
		if (/hydrat|did not match|server rendered html/i.test(text)) hydrationSignals.push(`console: ${text}`);
	});
	await page.goto(demoUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await canvas().waitFor({ state: 'visible', timeout: 20000 });
	await nodes().first().waitFor({ state: 'visible', timeout: 20000 });
	check('p11m.boot', true, `${demoUrl}; nodes=${await nodes().count()}; origin=${JSON.stringify(await nodeOrigin('1'))}; canvas=${JSON.stringify(await canvasState())}`);
} catch (error) {
	fatal = true;
	check('p11m.boot', 'fail', `boot error: ${String(error).slice(0, 500)}`);
}

// 1. Tab from document.body must reach browser chrome, not steal selection.
await section('body-tab', async () => {
	const before = await selectedIds();
	await page.evaluate(() => document.body.focus());
	const bodyFocused = await page.evaluate(() => document.activeElement === document.body);
	await page.keyboard.press('Tab');
	await page.waitForTimeout(80);
	const focused = await activeInfo();
	const chromeTag = ['BUTTON', 'A', 'INPUT'].includes(focused.tag);
	const namedChrome = Boolean(focused.testId) && /toolbar|menu|header|zoom|export|save/.test(focused.testId);
	const reachedChrome = chromeTag && (namedChrome || focused.inToolbar || focused.inMenu);
	check('p11m.body-tab.reaches-chrome', reachedChrome,
		`bodyFocused=${bodyFocused}; active=${focused.tag}/${focused.testId || focused.className.slice(0, 60)}; toolbar=${focused.inToolbar}; menu=${focused.inMenu}`);
	check('p11m.body-tab.selection', same(before, await selectedIds()), `before=[${before.join(',')}], after=[${(await selectedIds()).join(',')}]`);
});

// 2. Tab from a focused canvas node cycles objects; Shift+Tab goes back.
await section('canvas-tab', async () => {
	const initial = await clickFirstNode();
	check('p11m.canvas-tab.initial', initial.length === 1, `selection=[${initial.join(',')}]`);
	if (initial.length !== 1) throw new Error('clicking the first demo node did not select exactly one node');
	const focused = await activeInfo();
	check('p11m.canvas-tab.canvas-focus', focused.testId === 'editor-canvas', `active=${focused.tag}/${focused.testId}`);
	await page.keyboard.press('Tab');
	await page.waitForTimeout(100);
	const advanced = await selectedIds();
	check('p11m.canvas-tab.advance', advanced.length === 1 && advanced[0] !== initial[0],
		`from=[${initial.join(',')}], to=[${advanced.join(',')}]`);
	await page.keyboard.press('Shift+Tab');
	await page.waitForTimeout(100);
	const back = await selectedIds();
	check('p11m.canvas-tab.back', back.length === 1 && back[0] === initial[0],
		`after Shift+Tab=[${back.join(',')}], expected=[${initial.join(',')}]`);
});

// 3. Tab on toolbar chrome stays native and does not touch canvas selection.
await section('chrome-tab', async () => {
	const before = await selectedIds();
	const zoomIn = page.locator('[data-testid="editor-toolbar-zoom-in"]');
	await zoomIn.focus();
	const from = await activeInfo();
	await page.keyboard.press('Tab');
	await page.waitForTimeout(80);
	const to = await activeInfo();
	const after = await selectedIds();
	const moved = to.testId !== from.testId && (to.inToolbar || /toolbar|zoom/.test(to.testId));
	check('p11m.chrome-tab.native', moved && same(before, after),
		`from=${from.testId}, to=${to.testId}, selection before=[${before.join(',')}] after=[${after.join(',')}]`);
});

// 4. Canvas-only keys must be no-ops while an editable target owns focus.
await section('editable-guards', async () => {
	const baseline = await snapshot();
	const keys = ['ArrowRight', 'Backspace', 'F2', 'Enter', 'Tab', 'Control+0', '/'];
	const results = [];
	let targetUsed = '';
	for (const key of keys) {
		const target = await focusEditable();
		if (!target) {
			results.push(`${key}=no-editable-target`);
			continue;
		}
		targetUsed = target;
		await page.keyboard.press(key);
		await page.waitForTimeout(60);
		results.push(`${key}=${same(baseline, await snapshot()) ? 'noop' : 'CHANGED'}`);
	}
	check('p11m.editable.noop', results.every((result) => result.endsWith('=noop')),
		`target=${targetUsed || 'none'}; ${results.join(', ')}; baseline=${JSON.stringify(baseline)}`);

	// Honest current behavior: the global modifiers below are handled before
	// the editable-target return, so they are NOT no-ops inside inputs. Only
	// the two observable ones are exercised here; D/Z/Y/S are not asserted
	// as no-ops (and are not exercised by this audit).
	await focusEditable();
	await page.keyboard.press('Control+k');
	await page.waitForTimeout(150);
	const paletteOpened = (await page.locator('[data-testid="editor-palette-search"]').count()) > 0;
	if (paletteOpened) {
		await page.keyboard.press('Escape');
		await page.waitForTimeout(100);
	}
	await focusEditable();
	await page.keyboard.press('Control+f');
	await page.waitForTimeout(150);
	const findOpened = (await page.locator('[data-testid="editor-find-bar"]').count()) > 0;
	if (findOpened) {
		const closeFind = page.locator('[data-testid="editor-find-close"]');
		if (await closeFind.count()) await closeFind.click();
	}
	check('p11m.editable.global-modifiers', paletteOpened && findOpened,
		`Ctrl+K opened palette=${paletteOpened}; Ctrl+F opened find=${findOpened}; current behavior: Ctrl+D/Z/Y/S/K/F run before editable return, so D/Z/Y/S are not claimed as no-ops here`);
});

// 5. Escape has three distinct branches: canvas, editable target, dialog.
await section('escape', async () => {
	const canvasSelection = await clickFirstNode();
	check('p11m.escape.canvas.before', canvasSelection.length > 0, `selection=[${canvasSelection.join(',')}]`);
	await page.keyboard.press('Escape');
	await page.waitForTimeout(100);
	const cleared = await selectedIds();
	check('p11m.escape.canvas', cleared.length === 0, `selection after Escape=[${cleared.join(',')}]`);

	const selected = await clickFirstNode();
	const target = await focusEditable();
	if (!target) throw new Error('no editable target for editable-Escape branch');
	const editableFocus = await activeInfo();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(100);
	const preserved = await selectedIds();
	check('p11m.escape.editable', selected.length > 0 && same(selected, preserved),
		`target=${target}, active=${editableFocus.tag}/${editableFocus.testId}; selection before=[${selected.join(',')}] after=[${preserved.join(',')}]; current behavior: editable Escape returns before canvas clear`);

	await openMenuGroup('ekstra');
	await page.locator('[data-testid="editor-menu-item-extra.settings"]').click();
	const dialog = page.locator('[role="dialog"][aria-modal="true"]');
	await dialog.waitFor({ state: 'visible', timeout: 5000 });
	await page.waitForTimeout(150);
	const dialogCount = await dialog.count();
	const dialogFocus = await activeInfo();
	const selectionBeforeDialog = await selectedIds();
	await page.keyboard.press('Escape');
	await dialog.waitFor({ state: 'hidden', timeout: 5000 });
	await page.waitForTimeout(80);
	const afterClose = await activeInfo();
	const selectionAfterDialog = await selectedIds();
	check('p11m.escape.dialog', dialogCount === 1 && dialogFocus.inDialog && !afterClose.inDialog,
		`dialogs=${dialogCount}, focus inside at open=${dialogFocus.inDialog}, focus inside after close=${afterClose.inDialog}, active after=${afterClose.tag}/${afterClose.testId}; selection before=[${selectionBeforeDialog.join(',')}] after=[${selectionAfterDialog.join(',')}]`);
});

// 6. Menu bar really operates from the keyboard.
await section('menu-keyboard', async () => {
	const trigger = page.locator('[data-testid="editor-menu-trigger-berkas"]');
	await trigger.focus();
	await page.keyboard.press('ArrowDown');
	await page.locator('.editor-menu-dropdown').waitFor({ state: 'visible', timeout: 5000 });
	await page.waitForTimeout(80);
	const first = await activeInfo();
	check('p11m.menu.arrowdown-opens', first.inMenu && /editor-menu-item/.test(first.testId),
		`active=${first.tag}/${first.testId}, inMenu=${first.inMenu}`);

	await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(60);
	const second = await activeInfo();
	check('p11m.menu.arrowdown-moves', second.testId !== first.testId && /editor-menu-item/.test(second.testId),
		`from=${first.testId}, to=${second.testId}`);
	await page.keyboard.press('ArrowUp');
	await page.waitForTimeout(60);
	const up = await activeInfo();
	check('p11m.menu.arrowup-moves', up.testId === first.testId, `after ArrowUp=${up.testId}, expected=${first.testId}`);

	await page.keyboard.press('End');
	await page.waitForTimeout(60);
	const end = await activeInfo();
	await page.keyboard.press('Home');
	await page.waitForTimeout(60);
	const home = await activeInfo();
	check('p11m.menu.home-end', home.testId === first.testId && end.testId !== first.testId && /editor-menu-item/.test(end.testId),
		`home=${home.testId}, end=${end.testId}, first=${first.testId}`);

	await page.keyboard.press('Escape');
	await page.waitForTimeout(60);
	const closed = await page.locator('.editor-menu-dropdown').count();
	const returned = await activeInfo();
	check('p11m.menu.escape-returns', closed === 0 && returned.testId === 'editor-menu-trigger-berkas',
		`dropdowns=${closed}, active=${returned.tag}/${returned.testId}`);

	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(60);
	const right = await activeInfo();
	await page.keyboard.press('ArrowLeft');
	await page.waitForTimeout(60);
	const left = await activeInfo();
	check('p11m.menu.switch-groups', right.testId !== returned.testId && /editor-menu-trigger/.test(right.testId) && left.testId === returned.testId,
		`right=${right.testId}, left=${left.testId}, origin=${returned.testId}`);

	await page.keyboard.press('ArrowDown');
	await page.locator('.editor-menu-dropdown').waitFor({ state: 'visible', timeout: 5000 });
	await page.keyboard.press('Home');
	await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(60);
	const runItem = await activeInfo();
	await page.keyboard.press('Enter');
	await page.waitForTimeout(120);
	const enterClosed = (await page.locator('.editor-menu-dropdown').count()) === 0;
	const enterTitleInput = await page.locator('input[data-testid="editor-header-title"]').count();
	check('p11m.menu.enter-runs', enterClosed && enterTitleInput === 1,
		`item=${runItem.testId}, dropdownClosed=${enterClosed}, titleInput=${enterTitleInput}`);

	await trigger.focus();
	await page.keyboard.press('ArrowDown');
	await page.locator('.editor-menu-dropdown').waitFor({ state: 'visible', timeout: 5000 });
	await page.keyboard.press('Home');
	await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(60);
	await page.keyboard.press('Space');
	await page.waitForTimeout(120);
	const spaceClosed = (await page.locator('.editor-menu-dropdown').count()) === 0;
	const spaceTitleInput = await page.locator('input[data-testid="editor-header-title"]').count();
	check('p11m.menu.space-runs', spaceClosed && spaceTitleInput === 1,
		`dropdownClosed=${spaceClosed}, titleInput=${spaceTitleInput}; Enter/Space both run file.renameDocument`);
});

// 7. Accessible names on icon buttons, menu items and the three dialogs.
await section('aria-audit', async () => {
	const icons = await page.evaluate(() => {
		const buttons = [...document.querySelectorAll('.editor-toolbar-shell button')];
		const titled = buttons.filter((element) => (element.getAttribute('title') || '').trim());
		const iconLike = titled.filter((element) => !(element.textContent || '').trim());
		const mismatches = iconLike.filter((element) => {
			const title = (element.getAttribute('title') || '').trim();
			return (element.getAttribute('aria-label') || '').trim() !== title;
		}).map((element) => `${element.getAttribute('data-testid') || element.className}: title="${element.getAttribute('title')}", aria-label="${element.getAttribute('aria-label')}"`);
		return { total: buttons.length, titled: titled.length, iconLike: iconLike.length, mismatches };
	});
	check('p11m.a11y.icon-labels', icons.iconLike > 0 && icons.mismatches.length === 0,
		`buttons=${icons.total}, titled=${icons.titled}, icon-only titled=${icons.iconLike}, mismatches=${icons.mismatches.length}${icons.mismatches.length ? `: ${icons.mismatches.join(' | ')}` : ''}`);
	// Titled buttons that contain visible text take their name from content;
	// they are counted above but deliberately not treated as icon-only.

	const groups = ['berkas', 'sunting', 'lihat', 'susun', 'ekstra', 'bantuan'];
	let opened = 0;
	let menuItems = 0;
	let emptyLabels = 0;
	for (const group of groups) {
		try {
			await openMenuGroup(group);
		} catch (error) {
			throw new Error(`group ${group}: ${String(error)}`);
		}
		const labels = await page.evaluate(() => [...document.querySelectorAll('.editor-menu-item')]
			.map((item) => item.getAttribute('aria-label') || ''));
		opened += 1;
		menuItems += labels.length;
		emptyLabels += labels.filter((label) => !label.trim()).length;
		await page.keyboard.press('Escape');
		await page.waitForTimeout(40);
	}
	check('p11m.a11y.menu-items', opened === groups.length && menuItems > 0 && emptyLabels === 0,
		`groups opened=${opened}, menu items=${menuItems}, empty aria-label=${emptyLabels}`);

	const dialogCases = [
		{ group: 'ekstra', item: 'extra.settings', id: 'editor-settings-modal' },
		{ group: 'bantuan', item: 'help.quickGuide', id: 'editor-quick-guide' },
		{ group: 'bantuan', item: 'help.about', id: 'editor-about' }
	];
	const dialogReport = [];
	for (const entry of dialogCases) {
		await openMenuGroup(entry.group);
		await page.locator(`[data-testid="editor-menu-item-${entry.item}"]`).click();
		await page.locator(`[data-testid="${entry.id}"]`).waitFor({ state: 'visible', timeout: 5000 });
		const info = await page.evaluate((testId) => {
			const dialog = document.querySelector(`[data-testid="${testId}"]`);
			const labelId = dialog?.getAttribute('aria-labelledby') || '';
			return {
				role: dialog?.getAttribute('role') || '',
				modal: dialog?.getAttribute('aria-modal') || '',
				labelId,
				label: labelId ? (document.getElementById(labelId)?.textContent || '').trim() : ''
			};
		}, entry.id);
		dialogReport.push({ id: entry.id, ...info });
		await page.keyboard.press('Escape');
		await page.locator(`[data-testid="${entry.id}"]`).waitFor({ state: 'hidden', timeout: 5000 });
		await page.waitForTimeout(60);
	}
	const validDialogs = dialogReport.filter((entry) => entry.role === 'dialog' && entry.modal === 'true' && entry.label.length > 0).length;
	check('p11m.a11y.dialogs', validDialogs === dialogCases.length,
		`checked=${dialogReport.length}, valid=${validDialogs}, detail=${JSON.stringify(dialogReport)}; focus trap not exhaustively tested`);
});

// 8. Console / pageerror / hydration dev overlay must be clean.
await section('console', async () => {
	const overlay = await page.evaluate(() => {
		const portal = document.querySelector('nextjs-portal');
		return {
			portal: Boolean(portal),
			text: (portal?.shadowRoot?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 500),
			dialog: Boolean(document.querySelector('[data-nextjs-dialog], [data-nextjs-toast]'))
		};
	});
	if (overlay.dialog) hydrationSignals.push('nextjs error overlay dialog present');
	if (/hydrat|did not match|server rendered html/i.test(overlay.text)) hydrationSignals.push(`dev-overlay text: ${overlay.text.slice(0, 200)}`);
	check('p11m.console.pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p11m.console.error', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
	check('p11m.console.hydration', hydrationSignals.length === 0,
		hydrationSignals.join(' | ') || `none; portal=${overlay.portal}, overlayDialog=${overlay.dialog}`);
});

// Explicit honest limits: no claim of full accessibility certification.
check('p11m.limit.screen-reader', 'skip',
	'belum teruji: tidak ada pembaca layar (NVDA/JAWS/VoiceOver) yang dijalankan; bukti hanya berupa fokus DOM, atribut ARIA, dan keyboard browser.');
check('p11m.limit.physical-keyboard', 'skip',
	'belum teruji: papan ketik fisik/perangkat nyata tidak dipakai; semua event keyboard disintesiskan melalui Playwright di Edge headless.');
check('p11m.limit.axe-wcag', 'skip',
	'belum teruji: skor axe/WCAG tidak dihitung; tidak ada audit otomatis aksesibilitas penuh, hanya pemeriksaan nama, fokus, dan konsol.');

try {
	if (browser) await browser.close();
} catch (error) {
	check('p11m.cleanup', 'fail', `browser close error: ${String(error).slice(0, 200)}`);
}

const result = summary();
writeFileSync(resultFile, `${JSON.stringify(result, null, 2)}\n`);
console.log(`P11m focus/ARIA audit: ${result.passed} pass, ${result.failed} fail, ${result.skipped} skip`);
if (fatal) process.exitCode = 1;
if (process.env.E2E_STRICT === '1' && result.failed > 0) process.exitCode = 1;
