// K4 real-browser test: canvas colour field shows resolved colours, never raw CSS tokens.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });
const hexPattern = /^#[0-9a-f]{6}$/i;

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const textInput = () => page.locator('[aria-label="Hex Warna latar kanvas"]');
const swatch = () => page.locator('[aria-label="Pemilih warna Warna latar kanvas"]');
const resetButton = () => page.locator('[data-testid="editor-canvas-background-reset"]');

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const initial = await textInput().inputValue();
	const initialSwatch = await swatch().inputValue();
	check('k4.no-raw-token', hexPattern.test(initial), `text=${initial}`);
	check('k4.swatch-is-hex', hexPattern.test(initialSwatch), `swatch=${initialSwatch}`);
	check('k4.reset-disabled-by-default', await resetButton().isDisabled(), 'stored value is empty');

	await textInput().fill('#123456');
	await textInput().press('Tab');
	await page.waitForTimeout(150);
	const custom = await textInput().inputValue();
	check('k4.custom-hex-persists', custom === '#123456', `text=${custom}`);
	check('k4.swatch-follows-custom', (await swatch().inputValue()) === '#123456', `swatch=${await swatch().inputValue()}`);
	check('k4.reset-enabled-after-custom', await resetButton().isEnabled(), 'reset clickable');

	await resetButton().click();
	await page.waitForTimeout(150);
	const restored = await textInput().inputValue();
	check('k4.reset-restores-theme-default', hexPattern.test(restored) && restored === initial, `${custom} -> ${restored}`);
	check('k4.reset-disabled-again', await resetButton().isDisabled(), 'stored value empty again');

	await page.locator('[data-testid="editor-toolbar-theme"]').click();
	await page.waitForTimeout(200);
	const themed = await textInput().inputValue();
	check('k4.resolves-after-theme-toggle', hexPattern.test(themed) && themed !== restored, `${restored} -> ${themed}`);
	await page.locator('[data-testid="editor-toolbar-theme"]').click();
	await page.waitForTimeout(150);
	check('k4.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('k4-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K4 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
