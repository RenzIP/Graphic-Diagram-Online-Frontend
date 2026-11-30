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
			const cards = [...document.querySelectorAll('[data-testid="landing-templates"] > a')];
			const boxes = cards.map((card) => {
				const rect = card.getBoundingClientRect();
				const preview = card.querySelector('.web-template-preview').getBoundingClientRect();
				const description = card.querySelector('.web-template-description');
				return {
					id: card.getAttribute('data-testid'),
					featured: card.classList.contains('is-featured'),
					box: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
					ratio: preview.width / preview.height,
					descriptionFits: description.scrollWidth <= description.clientWidth + 1,
					hasIcon: Boolean(card.querySelector('.web-template-type-icon svg')),
					hasAction: Boolean(card.querySelector('.web-template-action'))
				};
			});
			const columns = getComputedStyle(document.querySelector('[data-testid="landing-templates"]')).gridTemplateColumns.split(/\s+/).map(Number);
			return { columns: columns.length, boxes, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
		});
		const featured = geometry.boxes.find((item) => item.featured);
		const normal = geometry.boxes.find((item) => !item.featured);
		check('c3.grid.empat-kolom', geometry.columns === 4, `columns=${geometry.columns}`);
		check('c3.grid.featured-2x2', Boolean(featured) && featured.box.w > normal.box.w * 1.8 && featured.box.h > normal.box.h * 1.4,
			`featured=${JSON.stringify(featured?.box)}, normal=${JSON.stringify(normal?.box)}`);
		check('c3.kartu.pratinjau-16x10', geometry.boxes.every((item) => Math.abs(item.ratio - 1.6) < 0.05), geometry.boxes.map((item) => item.ratio.toFixed(2)).join(','));
		check('c3.kartu.konten', geometry.boxes.every((item) => item.descriptionFits && item.hasIcon && item.hasAction), JSON.stringify(geometry.boxes.filter((item) => !item.descriptionFits || !item.hasIcon || !item.hasAction)));
		check('c3.tanpa-overflow.1440', geometry.scrollWidth <= geometry.clientWidth + 1, `${geometry.scrollWidth}/${geometry.clientWidth}`);

		const card = page.getByTestId('template-flowchart');
		const before = await card.evaluate((element) => ({
			border: getComputedStyle(element).borderTopColor,
			action: getComputedStyle(element.querySelector('.web-template-action')).opacity,
			transform: getComputedStyle(element.querySelector('.web-template-preview')).transform
		}));
		await card.hover();
		await page.waitForTimeout(260);
		const hovered = await card.evaluate((element) => ({
			border: getComputedStyle(element).borderTopColor,
			action: getComputedStyle(element.querySelector('.web-template-action')).opacity,
			transform: getComputedStyle(element.querySelector('.web-template-preview')).transform
		}));
		check('c3.hover.border-aksen', hovered.border !== before.border, `${before.border} -> ${hovered.border}`);
		check('c3.hover.tombol-muncul', Number(hovered.action) === 1, `${before.action} -> ${hovered.action}`);
		check('c3.hover.pratinjau-naik', /matrix\(1, 0, 0, 1, 0, -[12]\.?(?:\d+)?\)/.test(hovered.transform), hovered.transform);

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
