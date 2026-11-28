// P9 real-browser proof: DSL diagnostics mark the bad line, the sync chip is
// accurate, Apply refuses lossy text, the dock resizes, and canonical text
// round-trips back into the editor.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));
page.on('console', (message) => {
	if (message.type() === 'error') consoleErrors.push(message.text());
});

const code = () => page.locator('[data-testid="editor-dsl-code"]');
const status = () => page.locator('.editor-sync-label');
const panel = () => page.locator('.editor-dsl-panel');
const nodeCount = () => page.locator('[data-gradiol-node-id]').count();

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);
	await page.keyboard.press('Control+Shift+D');
	await code().waitFor({ state: 'visible', timeout: 10000 });
	await page.waitForTimeout(600);

	const canonical = await code().inputValue();
	const originalNodes = await nodeCount();
	check('p9.dsl.opens-canonical-text', canonical.startsWith('@flowchart "') && originalNodes >= 3, `${canonical.split('\n')[0]}, nodes=${originalNodes}`);
	check('p9.dsl.starts-synced', (await status().textContent()).trim() === 'Sinkron', (await status().textContent()).trim());
	check('p9.dsl.no-error-markers', await page.locator('[data-testid^="editor-dsl-line-error-"]').count() === 0, 'no marker on canonical text');

	// An unknown statement used to be swallowed by the parser. It must now
	// mark its physical line, flip the chip, and stop Apply.
	const broken = `${canonical}\nbaris yang tidak dikenal`;
	const brokenLine = broken.split('\n').length;
	await code().fill(broken);
	await page.waitForTimeout(150);
	check('p9.dsl.marks-error-line', await page.locator(`[data-testid="editor-dsl-line-error-${brokenLine}"]`).count() === 1, `expected marker at line ${brokenLine}`);
	check('p9.dsl.error-banner-names-line', ((await page.locator('[data-testid="editor-dsl-diagnostics"]').textContent()) || '').includes(`baris ${brokenLine}`), (await page.locator('[data-testid="editor-dsl-diagnostics"]').textContent()).trim());
	check('p9.dsl.chip-reports-error', (await status().textContent()).trim() === 'Error' && await code().getAttribute('aria-invalid') === 'true', (await status().textContent()).trim());
	await page.getByTitle('Terapkan DSL ke kanvas').click();
	await page.waitForTimeout(180);
	check('p9.dsl.apply-refuses-bad-text', await nodeCount() === originalNodes, `nodes=${await nodeCount()}`);
	check('p9.dsl.apply-error-is-line-specific', ((await page.locator('[data-testid="editor-dsl-diagnostics"]').textContent()) || '').includes(`Baris ${brokenLine}`), (await page.locator('[data-testid="editor-dsl-diagnostics"]').textContent()).trim());

	// Restoring the canonical text clears diagnostics; a comment keeps the
	// author's text different while remaining semantically in sync.
	const commented = `${canonical}\n// catatan p9`;
	await code().fill(commented);
	await page.waitForTimeout(150);
	check('p9.dsl.markers-clear', await page.locator('[data-testid^="editor-dsl-line-error-"]').count() === 0 && await page.locator('[data-testid="editor-dsl-diagnostics"]').count() === 0, 'error marker and banner are gone');
	check('p9.dsl.synced-after-restore', (await status().textContent()).trim() === 'Sinkron', (await status().textContent()).trim());

	// Dock height is adjustable by keyboard and by mouse drag, and is stored
	// in browser preferences rather than in the document.
	const resize = page.locator('[data-testid="editor-dsl-resize"]');
	const beforeHeight = (await panel().boundingBox()).height;
	await resize.focus();
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('ArrowUp');
	await page.waitForTimeout(120);
	const afterKeys = (await panel().boundingBox()).height;
	check('p9.dsl.keyboard-resize', afterKeys > beforeHeight, `${Math.round(beforeHeight)} -> ${Math.round(afterKeys)}`);

	const grip = await resize.boundingBox();
	await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
	await page.mouse.down();
	await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 - 35, { steps: 5 });
	await page.mouse.up();
	await page.waitForTimeout(120);
	const afterDrag = (await panel().boundingBox()).height;
	check('p9.dsl.mouse-resize', afterDrag > afterKeys, `${Math.round(afterKeys)} -> ${Math.round(afterDrag)}`);
	const storedHeight = await page.evaluate(() => JSON.parse(localStorage.getItem('gradiol-editor-ui') || '{}')?.dslHeight);
	check('p9.dsl.height-is-local-preference', Number(storedHeight) >= 120 && Number(storedHeight) <= 500, `dslHeight=${storedHeight}`);

	// A duplicate label is a warning: the line is marked but the permissive
	// merge still runs and keeps both nodes with distinct ids.
	const firstLabel = canonical.split('\n').find((line) => /^(process|decision|start|end)\s+"/.test(line));
	const dupLabel = firstLabel.match(/"([^"]+)"/)?.[1] || 'A';
	const duplicateText = `${canonical}\nprocess "${dupLabel}"`;
	await code().fill(duplicateText);
	await page.waitForTimeout(150);
	check('p9.dsl.duplicate-label-warns', await page.locator('[data-testid^="editor-dsl-line-warning-"]').count() > 0, 'duplicate label has a warning marker');
	await page.getByTitle('Terapkan DSL ke kanvas').click();
	// Let the document-driven 400 ms re-serialize settle before reading the
	// canonical text; otherwise a pending timer can race the next assertion.
	await page.waitForTimeout(500);
	check('p9.dsl.duplicate-label-applies', await nodeCount() === originalNodes + 1, `nodes=${await nodeCount()} (expected ${originalNodes + 1})`);

	// After Apply the textarea shows exactly the text that was applied, so
	// "Sinkron" is truthful rather than a stale claim.
	const appliedText = await code().inputValue();
	check('p9.dsl.apply-shows-canonical-text', appliedText.startsWith('@flowchart "') && appliedText.includes(`"${dupLabel}"`), `${appliedText.split('\n').length} lines`);
	check('p9.dsl.apply-sets-synced', (await status().textContent()).trim() === 'Sinkron', (await status().textContent()).trim());
	await code().fill(`${appliedText}\nprocess "Node Tambahan"`);
	await page.waitForTimeout(150);
	check('p9.dsl.edit-after-apply-is-modified', (await status().textContent()).trim() === 'Diubah', (await status().textContent()).trim());

	check('p9.no-page-errors', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('p9.no-console-errors', consoleErrors.length === 0, consoleErrors.join(' | ') || 'none');
	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('p9-dsl-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`P9 DSL browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
