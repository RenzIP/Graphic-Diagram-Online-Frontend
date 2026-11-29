// P6 real-browser proof: expanded template gallery, previews, themes and undo.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const gallery = () => page.locator('[data-testid="editor-template-gallery"]');
const openGallery = async () => {
	await page.getByTitle('Galeri Template').click();
	await gallery().waitFor({ state: 'visible', timeout: 10000 });
};
const storedTheme = () => page.evaluate(() => JSON.parse(localStorage.getItem('user_settings') || '{}').diagramTheme ?? 'quiet');

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	const originalIds = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	check('p6.demo.has-nodes', originalIds.length >= 3, `${originalIds.length} nodes`);

	await openGallery();
	const ids = await gallery().locator('button[data-testid^="editor-template-"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid')));
	const required = ['flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap'];
	const missing = required.map((id) => `editor-template-${id}`).filter((testId) => !ids.includes(testId));
	check('p6.gallery.eight-requested-templates', missing.length === 0 && ids.length >= 9, `${ids.length} cards, missing=${missing.join(',') || 'none'}`);
	const previews = await gallery().locator('svg.editor-template-preview').count();
	check('p6.gallery.previews-render', previews === ids.length, `${previews}/${ids.length} previews`);

	const themes = page.locator('[data-testid="editor-template-themes"] button');
	const themeIds = await themes.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid')));
	check('p6.gallery.four-themes', themeIds.join(',') === 'editor-template-theme-quiet,editor-template-theme-blueprint,editor-template-theme-mono,editor-template-theme-pastel', themeIds.join(','));
	check('p6.gallery.quiet-active', await page.locator('[data-testid="editor-template-theme-quiet"]').getAttribute('aria-pressed') === 'true', `stored=${await storedTheme()}`);

	await page.locator('[data-testid="editor-template-theme-blueprint"]').click();
	await page.waitForTimeout(160);
	check('p6.gallery.theme-applies', await page.locator('[data-testid="editor-template-theme-blueprint"]').getAttribute('aria-pressed') === 'true' && await storedTheme() === 'blueprint', `stored=${await storedTheme()}`);

	await page.locator('[data-testid="editor-template-bpmn"]').click();
	await page.waitForTimeout(260);
	const appliedIds = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	check('p6.gallery.template-applies', appliedIds.length === 6 && appliedIds.every((id) => !originalIds.includes(id)), `${originalIds.length} -> ${appliedIds.length} nodes`);
	const labels = await page.evaluate(() => [...document.querySelectorAll('[data-gradiol-node-id] foreignObject div')].map((node) => node.textContent.trim()));
	check('p6.gallery.bpmn-content', labels.includes('Ajukan cuti') && labels.includes('Cuti disetujui'), labels.filter(Boolean).join(' | '));

	await page.keyboard.press('Control+z');
	await page.waitForTimeout(220);
	const restoredIds = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	check('p6.gallery.one-undo', restoredIds.length === originalIds.length && restoredIds.every((id) => originalIds.includes(id)), `${restoredIds.length} nodes after undo`);

	await openGallery();
	await page.locator('[data-testid="editor-template-theme-quiet"]').click();
	await page.waitForTimeout(140);
	check('p6.gallery.theme-restored', await storedTheme() === 'quiet', `stored=${await storedTheme()}`);

	check('p6.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p6-templates-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P6 templates browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
