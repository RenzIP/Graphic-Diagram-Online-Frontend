// B real-browser proof: every sidebar category keeps equal-width tiles and
// non-overlapping clamped labels from 240 to 320px, and the Inspector shows
// the effective node colour without changing the stored document.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 400) });
const { browser, config } = await launchBrowser();
const consoleErrors = [];
const pageErrors = [];

async function measurePanel(width) {
	const context = await browser.newContext({ viewport: { width, height: 900 } });
	const panelPage = await context.newPage();
	panelPage.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(`${width}:${message.text()}`); });
	panelPage.on('pageerror', (error) => pageErrors.push(`${width}:${error}`));
	try {
		await panelPage.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await panelPage.locator('[data-testid="editor-shape-panel"]').waitFor({ state: 'attached', timeout: 15000 });
		const panel = panelPage.locator('[data-testid="editor-shape-panel"]');
		if (!(await panel.isVisible())) await panelPage.locator('[data-testid="editor-toolbar-shape-panel"]').click();
		await panel.waitFor({ state: 'visible', timeout: 15000 });
		const headers = panel.locator('[data-testid^="editor-shape-category-"]');
		const total = await headers.count();
		check(`w14.kategori.${width}.jumlah`, total === 11, `${total} kategori`);
		for (let index = 0; index < total; index += 1) {
			const header = headers.nth(index);
			if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
		}
		await panelPage.waitForTimeout(250);
		const result = await panelPage.evaluate(() => {
			const panelElement = document.querySelector('[data-testid="editor-shape-panel"]');
			const headers = [...panelElement.querySelectorAll('[data-testid^="editor-shape-category-"]')];
			return headers.map((header) => {
				const category = header.closest('.editor-category');
				const grid = category.querySelector('.editor-shape-grid');
				const columns = getComputedStyle(grid).gridTemplateColumns.split(/\s+/).map(parseFloat);
				const equalColumns = columns.length === 3 && Math.max(...columns) - Math.min(...columns) <= 1;
				const buttons = [...grid.querySelectorAll('.editor-shape-button')];
				const violations = [];
				const rows = new Map();
				for (const button of buttons) {
					const box = button.getBoundingClientRect();
					const label = button.querySelector('.editor-shape-label');
					const labelBox = label.getBoundingClientRect();
					const style = getComputedStyle(label);
					const name = (label.textContent || '').trim();
					if (!name || !(button.getAttribute('title') || '').includes(name)) violations.push(`judul:${name}`);
					const minHeight = parseFloat(getComputedStyle(button).minHeight) || 0;
					if (box.height < minHeight - 0.5) violations.push(`tinggi:${name}:${box.height.toFixed(1)}/${minHeight}`);
					if (labelBox.left < box.left - 0.5 || labelBox.right > box.right + 0.5 || labelBox.bottom > box.bottom + 0.5) violations.push(`keluar:${name}`);
					if (label.scrollWidth > label.clientWidth + 1 && style.textOverflow !== 'ellipsis') violations.push(`tanpa-elipsis:${name}`);
					const row = Math.round(box.top / 2) * 2;
					const rowButtons = rows.get(row) || [];
					rowButtons.push({ name, left: box.left, right: box.right });
					rows.set(row, rowButtons);
				}
				for (const [row, items] of rows) {
					items.sort((a, b) => a.left - b.left);
					for (let index = 1; index < items.length; index += 1) {
						if (items[index - 1].right > items[index].left + 0.5) violations.push(`irisan:${row}:${items[index - 1].name}/${items[index].name}`);
					}
				}
				return {
					name: (header.textContent || '').replace(/\s+/g, ' ').trim(),
					buttons: buttons.length,
					columns,
					equalColumns,
					violations: violations.slice(0, 6),
					violationCount: violations.length
				};
			});
		});
		for (const category of result) {
			check(`w14.${width}.${category.name}.grid`, category.equalColumns, `columns=${category.columns.join(',')}`);
			check(`w14.${width}.${category.name}.label`, category.buttons > 0 && category.violationCount === 0,
				`${category.buttons} tile, ${category.violationCount} cacat ${category.violations.join(' | ')}`);
		}
	} catch (error) {
		check(`w14.panel.${width}`, false, String(error?.stack || error));
	} finally {
		await context.close();
	}
}

async function measureHorizontalOverflow(width) {
	const context = await browser.newContext({ viewport: { width, height: 900 } });
	const page = await context.newPage();
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(`overflow:${width}:${message.text()}`); });
	page.on('pageerror', (error) => pageErrors.push(`overflow:${width}:${error}`));
	try {
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForTimeout(250);
		const sizes = await page.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
			bodyScrollWidth: document.body.scrollWidth
		}));
		check(`w14.overflow.${width}`, sizes.scrollWidth <= sizes.clientWidth + 1 && sizes.bodyScrollWidth <= sizes.clientWidth + 1,
			`html=${sizes.scrollWidth}/${sizes.clientWidth}, body=${sizes.bodyScrollWidth}`);
	} catch (error) {
		check(`w14.overflow.${width}`, false, String(error?.stack || error));
	} finally {
		await context.close();
	}
}

async function measureEffectiveColour() {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	const page = await context.newPage();
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(`warna:${message.text()}`); });
	page.on('pageerror', (error) => pageErrors.push(`warna:${error}`));
	try {
		await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForTimeout(400);
		const before = await page.locator('[data-gradiol-node-id]').count();
		await page.locator('[data-testid="editor-shape-general-process"]').first().click();
		await page.waitForTimeout(180);
		const ids = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
		const id = ids.find((item) => !['1', '2', '3', '4', '5', '6', '7'].includes(item)) || ids.at(-1);
		check('w14.warna.node-baru', ids.length === before + 1 && Boolean(id), `${before} -> ${ids.length}`);
		const outline = page.locator(`[data-gradiol-node-id="${id}"] .editor-node-outline`).first();
		const box = await outline.boundingBox();
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
		const panel = page.locator('[data-testid="editor-format-panel"]');
		if (!(await panel.isVisible())) await page.locator('button[title="Panel Format"]').first().click();
		await panel.waitFor({ state: 'visible', timeout: 15000 });
		// Hovering the node paints `--accent` over its outline. Move the pointer
		// to a neutral corner so the measured stroke is the real node stroke.
		await page.mouse.move(2, 2);
		await page.waitForTimeout(250);
		const read = async () => page.evaluate((nodeId) => {
			const group = document.querySelector(`[data-gradiol-node-id="${nodeId}"]`);
			const element = group?.querySelector('.editor-node-outline') || group?.querySelector('path, rect');
			const toHex = (value) => {
				const parts = value.match(/rgba?\(([^)]+)\)/)?.[1].split(/[,\s/]+/).filter(Boolean).map(Number);
				if (!parts || parts.length < 3) return value.toLowerCase();
				return `#${parts.slice(0, 3).map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
			};
			let stored = null;
			try { stored = JSON.parse(localStorage.getItem('diagram-demo') || 'null')?.nodes?.find((node) => node.id === nodeId); } catch { stored = null; }
			return {
				painted: toHex(getComputedStyle(element).fill),
				stroke: toHex(getComputedStyle(element).stroke),
				swatch: document.querySelector('input[aria-label="Pemilih warna Warna isi node"]')?.value || '',
				strokeSwatch: document.querySelector('input[aria-label="Pemilih warna Warna batas"]')?.value || '',
				effectiveBadge: [...document.querySelectorAll('.editor-color-effective')].map((item) => item.textContent.trim()),
				storedStyle: stored?.style || null
			};
		}, id);
		const after = await read();
		check('w14.warna.isi-efektif', /^#[\da-f]{6}$/.test(after.swatch) && after.swatch === after.painted,
			`painted=${after.painted}, swatch=${after.swatch}`);
		check('w14.warna.garis-efektif', /^#[\da-f]{6}$/.test(after.strokeSwatch) && after.strokeSwatch === after.stroke,
			`painted=${after.stroke}, swatch=${after.strokeSwatch}`);
		check('w14.warna.tidak-diubah', !Object.prototype.hasOwnProperty.call(after.storedStyle || {}, 'fill') && !Object.prototype.hasOwnProperty.call(after.storedStyle || {}, 'stroke'),
			`stored=${JSON.stringify(after.storedStyle)}`);
		check('w14.warna.label-efektif', after.effectiveBadge.includes('Efektif'), after.effectiveBadge.join(','));
	} catch (error) {
		check('w14.warna.penjalankan', false, String(error?.stack || error));
	} finally {
		await context.close();
	}
}

try {
	for (const width of [240, 280, 320]) await measurePanel(width);
	for (const width of [375, 768, 1024, 1440]) await measureHorizontalOverflow(width);
	await measureEffectiveColour();
	check('w14.konsol.error', consoleErrors.length === 0 && pageErrors.length === 0, `${consoleErrors.length} error konsol, ${pageErrors.length} page error`);
} catch (error) {
	check('w14.penjalankan', false, String(error?.stack || error));
} finally {
	writeFileSync(new URL('w14-tiles-results.json', import.meta.url), JSON.stringify({ checks, consoleErrors, pageErrors }, null, '\t'));
	await browser.close();
}

const failed = checks.filter((item) => item.status === 'fail');
console.log(`w14-tiles: ${checks.length - failed.length} pass, ${failed.length} fail`);
for (const item of failed.slice(0, 24)) console.log(`FAIL ${item.id}: ${item.detail}`);
if (failed.length) process.exit(1);
