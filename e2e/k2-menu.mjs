// K2 real-browser test: menu dropdowns are hit-testable, keyboard/outside/hover work.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

async function probeMenu(index) {
	return page.evaluate((target) => {
		const trigger = document.querySelectorAll('.editor-menu-trigger')[target];
		const dropdown = document.querySelector('.editor-menu-dropdown');
		const item = dropdown?.querySelector('.editor-menu-item');
		if (!dropdown || !item) return { open: false, label: dropdown?.getAttribute('aria-label') || null };
		const box = item.getBoundingClientRect();
		const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
		return {
			open: true,
			label: dropdown.getAttribute('aria-label'),
			role: dropdown.getAttribute('role'),
			items: dropdown.querySelectorAll('.editor-menu-item').length,
			hit: hit?.closest?.('.editor-menu-item') === item,
			withinViewport: box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
		};
	}, index);
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const selection = await page.evaluate(() => ({
		shell: getComputedStyle(document.querySelector('.editor-toolbar-shell')).userSelect,
		menu: getComputedStyle(document.querySelector('.editor-menu-bar')).userSelect,
		input: getComputedStyle(document.querySelector('.editor-zoom-input')).userSelect
	}));
	check('k2.no-text-selection-on-chrome', selection.shell === 'none' && selection.menu === 'none', JSON.stringify(selection));
	check('k2.zoom-input-selectable', selection.input === 'text', `input=${selection.input}`);

	const triggers = page.locator('.editor-menu-trigger');
	const total = await triggers.count();
	check('k2.six-triggers', total === 6, `triggers=${total}`);
	for (let index = 0; index < total; index += 1) {
		const trigger = triggers.nth(index);
		const label = ((await trigger.textContent()) || '').trim();
		await trigger.click();
		await page.waitForTimeout(80);
		const data = await probeMenu(index);
		check(`k2.${label}.opens`, data.open && data.role === 'menu' && data.items > 0, JSON.stringify(data));
		check(`k2.${label}.hit`, Boolean(data.hit && data.withinViewport), JSON.stringify(data));
		await page.keyboard.press('Escape');
		await page.waitForTimeout(60);
		check(`k2.${label}.escape-closes`, await page.locator('.editor-menu-dropdown').count() === 0, 'closed');
	}

	await triggers.nth(0).click();
	await triggers.nth(1).hover();
	await page.waitForTimeout(80);
	const switched = await page.locator('.editor-menu-dropdown').getAttribute('aria-label');
	check('k2.hover-switches-group', switched === 'Sunting', `label=${switched}`);
	await page.locator('[role="application"]').click({ position: { x: 500, y: 400 } });
	let outsideClosed = false;
	for (let attempt = 0; attempt < 12; attempt += 1) {
		if (await page.locator('.editor-menu-dropdown').count() === 0) {
			outsideClosed = true;
			break;
		}
		await page.waitForTimeout(60);
	}
	check('k2.outside-click-closes', outsideClosed, 'closed');

	await triggers.nth(2).focus();
	await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(80);
	check('k2.keyboard-opens', await page.locator('.editor-menu-dropdown').count() === 1, 'open');
	await page.keyboard.press('ArrowDown');
	await page.waitForTimeout(80);
	const focusedItem = await page.evaluate(() => document.activeElement?.classList?.contains('editor-menu-item'));
	check('k2.keyboard-focuses-item', Boolean(focusedItem), `focused=${focusedItem}`);
	await page.keyboard.press('Escape');

	await page.setViewportSize({ width: 900, height: 700 });
	await page.waitForTimeout(150);
	await triggers.nth(0).click();
	await page.waitForTimeout(80);
	const narrow = await probeMenu(0);
	check('k2.narrow-viewport-hit', Boolean(narrow.open && narrow.hit && narrow.withinViewport), JSON.stringify(narrow));
	await page.keyboard.press('Escape');
	check('k2.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('k2-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K2 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
