// P7 real-browser proof: Mermaid and draw.io import use the shared DSL pipeline,
// and the UI states exactly what is supported and what is skipped.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

const openImport = async () => {
	await page.getByText('Berkas', { exact: true }).first().click();
	await page.getByText('Impor Mermaid / .drawio', { exact: true }).first().click();
	await page.locator('[data-testid="editor-foreign-text"]').waitFor({ state: 'visible', timeout: 10000 });
};
const labelsOnCanvas = () => page.evaluate(() =>
	[...document.querySelectorAll('[data-gradiol-node-id] foreignObject div')].map((node) => node.textContent.trim()).filter(Boolean)
);
const dslText = () => page.locator('.editor-dsl-code').inputValue();

const MERMAID = [
	'flowchart TD',
	'%% baris komentar diabaikan',
	'A[Mulai] --> B{Keputusan}',
	'B -- ya --> C[Selesai]',
	'C -.-> A',
	'subgraph Diabaikan',
	'X[Node tersembunyi]',
	'end'
].join('\n');

const DRAWIO = [
	'<mxGraphModel><root>',
	'<mxCell id="1" value="Mulai" vertex="1" style="ellipse;"/>',
	'<mxCell id="2" value="Keputusan?" vertex="1" style="rhombus;"/>',
	'<mxCell id="3" value="Selesai" vertex="1"/>',
	'<mxCell id="e1" edge="1" source="1" target="2" value="lanjut"/>',
	'<mxCell id="e2" edge="1" source="2" target="3" value="ya"/>',
	'</root></mxGraphModel>'
].join('');

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);

	await openImport();
	const coverage = await page.locator('[data-testid="editor-foreign-coverage"]').textContent();
	check('p7.import.coverage-stated', coverage.includes('Mermaid') && coverage.includes('draw.io') && /Tidak didukung/.test(coverage), coverage.replace(/\s+/g, ' ').slice(0, 120));

	await page.locator('[data-testid="editor-foreign-text"]').fill(MERMAID);
	await page.locator('[data-testid="editor-foreign-apply"]').click();
	await page.waitForTimeout(300);
	const mermaidLabels = await labelsOnCanvas();
	check('p7.import.mermaid-nodes', ['Mulai', 'Keputusan', 'Selesai'].every((label) => mermaidLabels.includes(label)), mermaidLabels.join(' | '));
	check('p7.import.unsupported-skipped', !mermaidLabels.includes('Node tersembunyi'), 'subgraph line skipped honestly');

	await page.keyboard.press('Control+Shift+D');
	await page.locator('.editor-dsl-panel').waitFor({ state: 'visible', timeout: 15000 });
	await page.waitForTimeout(600);
	const mermaidDsl = await dslText();
	check('p7.import.mermaid-dsl-sync', mermaidDsl.includes('"Mulai" -> "Keputusan"') && mermaidDsl.includes(': ya'), mermaidDsl.replace(/\s+/g, ' ').slice(0, 120));

	await openImport();
	await page.locator('[data-testid="editor-foreign-kind"]').selectOption('drawio');
	await page.locator('[data-testid="editor-foreign-text"]').fill(DRAWIO);
	await page.locator('[data-testid="editor-foreign-apply"]').click();
	await page.waitForTimeout(300);
	const drawioLabels = await labelsOnCanvas();
	check('p7.import.drawio-nodes', ['Mulai', 'Keputusan?', 'Selesai'].every((label) => drawioLabels.includes(label)), drawioLabels.join(' | '));
	await page.waitForTimeout(600);
	const drawioDsl = await dslText();
	check('p7.import.drawio-edges', drawioDsl.includes('"Mulai" -> "Keputusan?" : lanjut') && drawioDsl.includes('"Keputusan?" -> "Selesai" : ya'), drawioDsl.replace(/\s+/g, ' ').slice(0, 140));

	await openImport();
	await page.locator('[data-testid="editor-foreign-text"]').fill('sequenceDiagram\nA->>B: halo');
	await page.locator('[data-testid="editor-foreign-apply"]').click();
	await page.waitForTimeout(200);
	check('p7.import.unsupported-rejected', await page.locator('[data-testid="editor-foreign-error"]').isVisible(), 'unsupported syntax reports an error instead of faking nodes');
	await page.getByRole('button', { name: 'Batal' }).click();

	check('p7.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p7-import-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P7 import browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
