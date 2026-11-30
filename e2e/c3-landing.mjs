// C3 real-browser proof: the landing template section has a benefit-led
// heading, working filter chips, an asymmetric keyboard-operable card grid,
// and no console errors or horizontal overflow.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 400) });
const { browser, config } = await launchBrowser();
const landingUrl = new URL('/', config.baseUrl).href;
const consoleErrors = [];
const pageErrors = [];

const expectedFilters = {
	semua: ['flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap'],
	alur: ['flowchart', 'sequence', 'bpmn'],
	data: ['erd'],
	jaringan: ['network'],
	organisasi: ['orgchart'],
	desain: ['wireframe', 'mindmap']
};

async function openLanding(width) {
	const context = await browser.newContext({ viewport: { width, height: 900 } });
	const page = await context.newPage();
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(`${width}:${message.text()}`); });
	page.on('pageerror', (error) => pageErrors.push(`${width}:${error}`));
	await page.goto(landingUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[data-testid="landing-templates"] > a').first().waitFor({ state: 'visible', timeout: 15000 });
	return { context, page };
}

async function cardIds(page) {
	return page.locator('[data-testid="landing-templates"] > a').evaluateAll((cards) => cards.map((card) => card.getAttribute('data-testid')?.replace('template-', '')));
}

try {
	const { context, page } = await openLanding(1440);
	try {
		const heading = await page.evaluate(() => {
			const element = document.querySelector('#template-judul');
			return { text: element?.textContent?.trim(), font: getComputedStyle(element).fontFamily };
		});
		check('c3.judul', heading.text === 'Mulai dari template', JSON.stringify(heading));
		check('c3.judul.serif', /serif|Georgia|Times/i.test(heading.font), heading.font);
		const subtitle = await page.locator('#template .web-section-description').innerText();
		check('c3.subjudul.manfaat', subtitle.includes('Pilih kerangka') && !/renderer|SVG|data template/i.test(subtitle), subtitle);

		const chips = await page.getByTestId('landing-template-filters').locator('button').evaluateAll((items) => items.map((item) => ({
			label: item.textContent.trim(), pressed: item.getAttribute('aria-pressed')
		})));
		check('c3.chip.enam', chips.length === 6 && chips.map((item) => item.label).join(',') === 'Semua,Alur,Data,Jaringan,Organisasi,Desain', JSON.stringify(chips));
		check('c3.chip.semua-aktif', chips[0].pressed === 'true' && chips.slice(1).every((item) => item.pressed === 'false'), JSON.stringify(chips));

		for (const [id, expected] of Object.entries(expectedFilters)) {
			await page.getByTestId(`template-filter-${id}`).click();
			const actual = await cardIds(page);
			check(`c3.filter.${id}`, actual.join(',') === expected.join(','), `${actual.join(',')} / ${expected.join(',')}`);
		}
		await page.getByTestId('template-filter-semua').click();
		check('c3.filter.kembali', (await cardIds(page)).length === 8, 'kembali ke delapan kartu');

		const geometry = await page.evaluate(() => {
			const channels = (value) => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
			const luminance = (value) => {
				const [r, g, b] = channels(value).map((raw) => {
					const c = raw / 255;
					return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const contrast = (first, second) => {
				const a = luminance(first);
				const b = luminance(second);
				return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
			};
			const cards = [...document.querySelectorAll('[data-testid="landing-templates"] > a')];
			const boxes = cards.map((card) => {
				const rect = card.getBoundingClientRect();
				const previewNode = card.querySelector('.web-template-preview');
				const preview = previewNode.getBoundingClientRect();
				const svg = card.querySelector('svg.diagram-thumbnail')?.getBoundingClientRect();
				const previewStyle = getComputedStyle(previewNode);
				const description = card.querySelector('.web-template-description');
				const title = card.querySelector('.web-card-title');
				const meta = card.querySelector('.web-template-meta');
				const metaStyle = getComputedStyle(meta);
				const probe = document.createElement('span');
				probe.style.color = 'var(--text-muted)';
				document.body.appendChild(probe);
				const muted = getComputedStyle(probe).color;
				probe.remove();
				return {
					id: card.getAttribute('data-testid'),
					featured: card.classList.contains('is-featured'),
					box: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
					minHeight: parseFloat(previewStyle.minHeight),
					flexGrow: parseFloat(previewStyle.flexGrow),
					svgFills: Boolean(svg) && svg.width >= preview.width - 2 && svg.height >= preview.height - 2,
					descriptionFits: description.scrollWidth <= description.clientWidth + 1 && description.scrollHeight <= description.clientHeight + 1,
					titleFont: parseFloat(getComputedStyle(title).fontSize),
					descriptionFont: parseFloat(getComputedStyle(description).fontSize),
					metaFont: parseFloat(metaStyle.fontSize),
					metaMuted: metaStyle.color === muted,
					metaContrast: +contrast(metaStyle.color, getComputedStyle(card).backgroundColor).toFixed(2),
					metaTabular: metaStyle.fontVariantNumeric.includes('tabular-nums'),
					hasIcon: Boolean(card.querySelector('.web-template-type-icon svg')),
					hasAction: Boolean(card.querySelector('.web-template-action'))
				};
			});
			const grid = document.querySelector('[data-testid="landing-templates"]');
			const columns = getComputedStyle(grid).gridTemplateColumns.split(/\s+/).map(Number);
			const icons = [...document.querySelectorAll('.web-template-type-icon svg')].map((item) => item.outerHTML);
			return {
				columns: columns.length,
				boxes,
				iconCount: new Set(icons).size,
				scrollMargin: getComputedStyle(document.querySelector('#template')).scrollMarginTop,
				scrollWidth: document.documentElement.scrollWidth,
				clientWidth: document.documentElement.clientWidth
			};
		});
		const featured = geometry.boxes.find((item) => item.featured);
		const normal = geometry.boxes.find((item) => !item.featured);
		check('c3.grid.empat-kolom', geometry.columns === 4, `columns=${geometry.columns}`);
		check('c3.grid.featured-2x2', Boolean(featured) && featured.box.w > normal.box.w * 1.8 && featured.box.h > normal.box.h * 1.4,
			`featured=${JSON.stringify(featured?.box)}, normal=${JSON.stringify(normal?.box)}`);
		check('c3.kartu.pratinjau-flex', geometry.boxes.every((item) => item.flexGrow === 1 && item.minHeight >= 120 && item.svgFills),
			JSON.stringify(geometry.boxes.map((item) => [item.flexGrow, item.minHeight, item.svgFills])));
		check('c3.kartu.tipografi', geometry.boxes.every((item) => item.titleFont === 15 && item.descriptionFont === 13 && item.metaFont === 12 && item.metaMuted && item.metaTabular && item.metaContrast >= 4.5),
			JSON.stringify(geometry.boxes.slice(0, 2).map((item) => ({ font: [item.titleFont, item.descriptionFont, item.metaFont], rasio: item.metaContrast }))));
		check('c3.kartu.ikon-unik', geometry.iconCount === 8, `${geometry.iconCount} ikon berbeda`);
		check('c3.jangkar.nav', geometry.scrollMargin === '80px', geometry.scrollMargin);
		check('c3.kartu.konten', geometry.boxes.every((item) => item.descriptionFits && item.hasIcon && item.hasAction), JSON.stringify(geometry.boxes.filter((item) => !item.descriptionFits || !item.hasIcon || !item.hasAction)));
		check('c3.tanpa-overflow.1440', geometry.scrollWidth <= geometry.clientWidth + 1, `${geometry.scrollWidth}/${geometry.clientWidth}`);

		const card = page.getByTestId('template-flowchart');
		await card.scrollIntoViewIfNeeded();
		const measure = (element) => {
			const rect = element.getBoundingClientRect();
			const copy = element.querySelector('.web-template-copy').getBoundingClientRect();
			return {
				border: getComputedStyle(element).borderTopColor,
				action: getComputedStyle(element.querySelector('.web-template-action')).opacity,
				transform: getComputedStyle(element.querySelector('.web-template-preview')).transform,
				box: [rect.x, rect.y, rect.width, rect.height],
				copy: [copy.x, copy.y, copy.width, copy.height]
			};
		};
		const before = await card.evaluate(measure);
		await card.hover();
		await page.waitForTimeout(260);
		const hovered = await card.evaluate(measure);
		const stable = (a, b) => a.every((value, index) => Math.abs(value - b[index]) < 0.5);
		check('c3.hover.border-aksen', hovered.border !== before.border, `${before.border} -> ${hovered.border}`);
		check('c3.hover.tombol-muncul', Number(hovered.action) === 1, `${before.action} -> ${hovered.action}`);
		check('c3.hover.pratinjau-naik', /matrix\(1, 0, 0, 1, 0, -[12]\.?(?:\d+)?\)/.test(hovered.transform), hovered.transform);
		check('c3.hover.tanpa-pergeseran', stable(before.box, hovered.box) && stable(before.copy, hovered.copy),
			`kartu ${JSON.stringify(before.box)} -> ${JSON.stringify(hovered.box)}, isi ${JSON.stringify(before.copy)} -> ${JSON.stringify(hovered.copy)}`);

		await card.focus();
		await page.waitForTimeout(260);
		const focused = await card.evaluate((element) => ({
			border: getComputedStyle(element).borderTopColor,
			action: getComputedStyle(element.querySelector('.web-template-action')).opacity
		}));
		check('c3.fokus.border-aksen', focused.border === hovered.border, `${focused.border} / ${hovered.border}`);
		check('c3.fokus.tombol-muncul', Number(focused.action) === 1, focused.action);
		await page.keyboard.press('Enter');
		await page.waitForURL((url) => url.searchParams.get('template') === 'flowchart', { timeout: 20000 });
		check('c3.keyboard.membuka-alur', /template=flowchart/.test(page.url()), page.url());
	} finally {
		await context.close();
	}

	for (const width of [768, 375]) {
		const { context, page } = await openLanding(width);
		try {
			const result = await page.evaluate(() => {
				const grid = document.querySelector('[data-testid="landing-templates"]');
				const columns = getComputedStyle(grid).gridTemplateColumns.split(/\s+/).map(Number);
				return {
					columns: columns.length,
					cards: grid.querySelectorAll(':scope > a').length,
					scrollWidth: document.documentElement.scrollWidth,
					clientWidth: document.documentElement.clientWidth
				};
			});
			check(`c3.responsive.${width}.kolom`, result.columns === (width === 768 ? 2 : 1), `columns=${result.columns}`);
			check(`c3.responsive.${width}.kartu`, result.cards === 8, `cards=${result.cards}`);
			check(`c3.responsive.${width}.overflow`, result.scrollWidth <= result.clientWidth + 1, `${result.scrollWidth}/${result.clientWidth}`);
		} finally {
			await context.close();
		}
	}
	for (const width of [1920, 1440, 1280, 1024, 768, 375]) {
		const { context, page } = await openLanding(width);
		try {
			const result = await page.evaluate(() => {
				const grid = document.querySelector('[data-testid="landing-templates"]');
				const style = getComputedStyle(grid);
				const columns = style.gridTemplateColumns.split(/\s+/).map(Number);
				const rows = style.gridTemplateRows.split(/\s+/).map(Number);
				const frame = grid.getBoundingClientRect();
				const gapX = parseFloat(style.columnGap) || 0;
				const gapY = parseFloat(style.rowGap) || 0;
				const cellW = (frame.width - (columns.length - 1) * gapX) / columns.length;
				const cellH = (frame.height - (rows.length - 1) * gapY) / rows.length;
				const covered = new Set();
				for (const card of grid.querySelectorAll(':scope > a')) {
					const rect = card.getBoundingClientRect();
					const left = Math.round((rect.left - frame.left) / (cellW + gapX));
					const top = Math.round((rect.top - frame.top) / (cellH + gapY));
					const right = Math.round((rect.right - frame.left + gapX) / (cellW + gapX));
					const bottom = Math.round((rect.bottom - frame.top + gapY) / (cellH + gapY));
					for (let row = top; row < bottom; row += 1) {
						for (let column = left; column < right; column += 1) covered.add(`${row}:${column}`);
					}
				}
				return {
					columns: columns.length,
					rows: rows.length,
					covered: covered.size,
					total: columns.length * rows.length,
					cell: [+cellW.toFixed(1), +cellH.toFixed(1)]
				};
			});
			check(`c3.kisi.${width}.penuh`, result.covered === result.total,
				`${result.covered}/${result.total} sel, ${result.columns}x${result.rows}, sel ${result.cell.join('x')}`);
		} finally {
			await context.close();
		}
	}
	check('c3.konsol.error', consoleErrors.length === 0 && pageErrors.length === 0, `${consoleErrors.length} error konsol, ${pageErrors.length} page error`);
} catch (error) {
	check('c3.penjalankan', false, String(error?.stack || error));
} finally {
	writeFileSync(new URL('c3-landing-results.json', import.meta.url), JSON.stringify({ checks, consoleErrors, pageErrors }, null, '\t'));
	await browser.close();
}

const failed = checks.filter((item) => item.status === 'fail');
console.log(`c3-landing: ${checks.length - failed.length} pass, ${failed.length} fail`);
for (const item of failed.slice(0, 24)) console.log(`FAIL ${item.id}: ${item.detail}`);
if (failed.length) process.exit(1);
