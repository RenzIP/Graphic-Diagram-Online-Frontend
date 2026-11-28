// P7 real-browser proof: direct PDF download, export options, clipboard image,
// and the unchanged print dialog path.
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({
	viewport: { width: 1440, height: 900 },
	acceptDownloads: true,
	permissions: ['clipboard-read', 'clipboard-write']
});
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const openExport = async () => {
	await page.getByTitle('Ekspor Diagram').first().click();
	await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
};
const downloadPdf = async (label) => {
	const [download] = await Promise.all([
		page.waitForEvent('download', { timeout: 45000 }),
		page.locator('[data-testid="editor-export-format-pdf"]').click()
	]);
	const path = await download.path();
	const head = path ? readFileSync(path).subarray(0, 5).toString('latin1') : '';
	check(label, download.suggestedFilename().endsWith('.pdf') && head === '%PDF-', `${download.suggestedFilename()} / ${head || 'no file'}`);
};

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);
	const nodeCount = await page.locator('[data-gradiol-node-id]').count();
	check('p7.export.demo-has-nodes', nodeCount >= 3, `${nodeCount} nodes`);
	await page.locator('[data-gradiol-node-id]').first().click();
	await page.waitForTimeout(120);

	await openExport();
	const formats = await page.locator('[data-testid^="editor-export-format-"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid')));
	check('p7.export.pdf-card', formats.includes('editor-export-format-pdf'), formats.join(','));
	check('p7.export.option-controls', await page.locator('[data-testid="editor-export-scale"]').count() === 1 && await page.locator('[data-testid="editor-export-background"]').count() === 1 && await page.locator('[data-testid="editor-export-margin"]').count() === 1, 'scale/background/margin present');

	await page.locator('[data-testid="editor-export-scale"]').selectOption('1');
	await page.locator('[data-testid="editor-export-background"]').selectOption('white');
	await page.locator('[data-testid="editor-export-margin"]').fill('12');
	check('p7.export.options-selected', await page.locator('[data-testid="editor-export-scale"]').inputValue() === '1' && await page.locator('[data-testid="editor-export-margin"]').inputValue() === '12', '1x / white / 12px');

	await downloadPdf('p7.export.pdf-direct-download');

	await openExport();
	const selectionToggle = page.locator('[data-testid="editor-export-selection-only"]');
	check('p7.export.selection-toggle-enabled', await selectionToggle.isEnabled(), 'selection is available after clicking a node');
	await selectionToggle.check();
	check('p7.export.selection-toggle-checked', await selectionToggle.isChecked(), 'selection-only enabled');
	await downloadPdf('p7.export.pdf-selection');

	await openExport();
	await page.locator('[data-testid="editor-export-copy-image"]').click();
	await page.waitForTimeout(600);
	const clipboardTypes = await page.evaluate(async () => {
		try {
			return (await navigator.clipboard.read()).flatMap((item) => item.types);
		} catch (error) {
			return [`error:${String(error)}`];
		}
	});
	check('p7.export.copy-image', clipboardTypes.includes('image/png'), clipboardTypes.join(','));
	await page.getByRole('button', { name: 'Tutup' }).click();
	await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'hidden', timeout: 5000 });

	// Stub the dialog rather than actually printing; the command must call it.
	await page.evaluate(() => {
		window.__printCalled = 0;
		window.print = () => { window.__printCalled += 1; };
	});
	await page.getByText('Berkas', { exact: true }).first().click();
	await page.getByText('Cetak / Simpan sebagai PDF', { exact: true }).first().click();
	await page.waitForTimeout(200);
	check('p7.export.print-still-dialog', await page.evaluate(() => window.__printCalled) === 1, 'print command invoked once');

	check('p7.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p7-export-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P7 export browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
