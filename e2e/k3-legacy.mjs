// K3 real-browser test: legacy header/toolbar controls are present and act on state.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const skip = (id, reason) => checks.push({ id, status: 'skip', detail: reason });

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const zoomValue = () => page.locator('[data-testid="editor-toolbar-zoom-input"]').inputValue().catch(async () => page.locator('.editor-zoom-input').inputValue());
const shapeButton = () => page.locator('[data-testid="editor-shape-general-process"]').first();

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const legacy = await page.evaluate(() => {
		const titles = [...document.querySelectorAll('button')].map((button) => button.getAttribute('title') || button.getAttribute('aria-label') || '').filter(Boolean);
		return {
			titles,
			saveState: document.querySelector('.editor-save-state')?.textContent.trim() || '',
			theme: document.documentElement.getAttribute('data-theme')
		};
	});
	for (const [id, label] of [
		['k3.undo', 'Urungkan (Ctrl+Z)'], ['k3.redo', 'Ulangi (Ctrl+Shift+Z)'],
		['k3.alignLeft', 'Rata kiri'], ['k3.alignCenter', 'Rata tengah'], ['k3.alignRight', 'Rata kanan'],
		['k3.zoomOut', 'Perkecil'], ['k3.zoomIn', 'Perbesar'], ['k3.import', 'Impor Diagram']
	]) {
		check(id, legacy.titles.includes(label), `expected=${label}`);
	}
	check('k3.save-status-real', /Belum disimpan|Tersimpan|Menyimpan/.test(legacy.saveState), `status=${legacy.saveState}`);

	await page.locator('.editor-zoom-input').fill('150');
	await page.locator('.editor-zoom-input').press('Enter');
	await page.waitForTimeout(120);
	check('k3.zoom-input-applies', (await zoomValue()) === '150', `zoom=${await zoomValue()}`);
	await page.locator('[data-testid="editor-zoom-percent-reset"]').click();
	await page.waitForTimeout(120);
	check('k3.zoom-percent-resets', (await zoomValue()) === '100', `zoom=${await zoomValue()}`);
	await page.locator('[data-testid="editor-toolbar-zoom-out"]').click();
	await page.waitForTimeout(100);
	check('k3.zoom-out-works', Number(await zoomValue()) < 100, `zoom=${await zoomValue()}`);
	await page.locator('[data-testid="editor-toolbar-zoom-in"]').click();
	await page.waitForTimeout(100);
	check('k3.zoom-in-works', Number(await zoomValue()) === 100, `zoom=${await zoomValue()}`);

	const themeBefore = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
	await page.locator('[data-testid="editor-toolbar-theme"]').click();
	await page.waitForTimeout(120);
	const themeAfter = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
	check('k3.theme-toggles', themeBefore !== themeAfter, `${themeBefore} -> ${themeAfter}`);
	await page.locator('[data-testid="editor-toolbar-theme"]').click();
	await page.waitForTimeout(120);

	const beforeUndo = await page.locator('.editor-icon-button[title^="Undo"]').isDisabled();
	await shapeButton().click();
	await shapeButton().click();
	await page.waitForTimeout(200);
	const afterUndo = await page.locator('.editor-icon-button[title^="Undo"]').isDisabled();
	check('k3.undo-enabled-after-edit', beforeUndo && !afterUndo, `${beforeUndo} -> ${afterUndo}`);
	await page.locator('.editor-icon-button[title^="Undo"]').click();
	await page.waitForTimeout(150);
	const afterRedo = await page.locator('.editor-icon-button[title^="Redo"]').isDisabled();
	check('k3.redo-enabled-after-undo', !afterRedo, `disabled=${afterRedo}`);
	await page.locator('.editor-icon-button[title^="Redo"]').click();
	await page.waitForTimeout(150);

	await page.keyboard.press('Control+a');
	await page.waitForTimeout(100);
	for (const title of ['Rata kiri', 'Rata tengah', 'Rata kanan', 'Bawa ke depan', 'Kirim ke belakang']) {
		const button = page.locator(`.editor-icon-button[title="${title}"]`).first();
		check(`k3.${title}.enabled`, await button.count() > 0 && await button.isEnabled(), `count=${await button.count()}`);
	}

	await page.locator('.editor-icon-button[title="Impor Diagram"]').click();
	await page.waitForTimeout(150);
	check('k3.import-opens-modal', await page.locator('input[type="file"]').count() > 0, 'file input');
	await page.keyboard.press('Escape');

	const presence = await page.locator('[aria-label*="daring"], [class*="presence"]').count();
	if (presence > 0) check('k3.presence-real', true, `${presence} element(s)`);
	else skip('k3.presence-real', 'no collaboration connection in demo; avatars must not be faked');
	check('k3.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		skipped: checks.filter((item) => item.status === 'skip').length,
		checks
	};
	writeFileSync(new URL('k3-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K3 browser test: ${summary.passed} pass, ${summary.failed} fail, ${summary.skipped} skip`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
