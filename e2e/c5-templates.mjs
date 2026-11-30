// C5 nyata-browser: bukti per template pada kartu landing (batas konten, label
// tak bertirisan, knock-out), filter chip, navigasi keyboard, dan struktur
// dokumen yang benar-benar dibuat dari tiap template. Alur tamu memakai
// dokumen lokal; tidak ada akun nyata atau data backend yang diubah.
import { writeFileSync } from 'node:fs';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';
import { LANDING_TEMPLATES } from '../lib/web/landingData.js';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 500) });
const consoleErrors = [];
const pageErrors = [];
const { browser, config } = await launchBrowser();
const landingUrl = new URL('/', config.baseUrl).href;
const expectedFilters = {
	semua: ['flowchart', 'orgchart', 'erd', 'network', 'sequence', 'bpmn', 'wireframe', 'mindmap'],
	alur: ['flowchart', 'sequence', 'bpmn'],
	data: ['erd'],
	jaringan: ['network'],
	organisasi: ['orgchart'],
	desain: ['wireframe', 'mindmap']
};

function watch(page, label) {
	page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(`${label}: ${message.text()}`); });
	page.on('pageerror', (error) => pageErrors.push(`${label}: ${error}`));
}

async function cardIds(page) {
	return page.locator('[data-testid="landing-templates"] > a').evaluateAll((cards) => cards.map((card) => card.getAttribute('data-testid')?.replace('template-', '')));
}

async function noOverflow(page, width, prefix) {
	await page.setViewportSize({ width, height: 900 });
	await page.waitForTimeout(120);
	const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
	check(`${prefix}.overflow-${width}`, size.scroll <= size.client + 1, `${size.scroll}/${size.client}`);
}

try {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const page = await context.newPage();
	watch(page, 'tamu');
	await page.goto(landingUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[data-testid="landing-templates"] > a').first().waitFor({ state: 'visible', timeout: 20000 });

	// --- Pratinjau delapan kartu: batas konten, label, dan knock-out. ---
	const previews = await page.evaluate(() => {
		const cards = [...document.querySelectorAll('[data-testid="landing-templates"] > a')];
		return cards.map((card) => {
			const key = card.getAttribute('data-testid')?.replace('template-', '');
			const svg = card.querySelector('svg.diagram-thumbnail');
			const frame = svg?.getBoundingClientRect();
			const rect = (node) => {
				const r = node.getBoundingClientRect();
				return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
			};
			const nodes = [...(svg?.querySelectorAll('g.dt-node') ?? [])].map(rect);
			const nodeLabels = [...(svg?.querySelectorAll('g.dt-node text.dt-node-label') ?? [])];
			const edgeLabels = [...(svg?.querySelectorAll('text.dt-edge-label') ?? [])];
			const labels = [...nodeLabels, ...edgeLabels].map(rect);
			const bounds = nodes.map((r) => ({
				left: (r.left - frame.left) / frame.width,
				right: (r.right - frame.left) / frame.width,
				top: (r.top - frame.top) / frame.height,
				bottom: (r.bottom - frame.top) / frame.height
			}));
			const overlaps = [];
			for (let i = 0; i < labels.length; i += 1) {
				for (let j = i + 1; j < labels.length; j += 1) {
					const a = labels[i];
					const b = labels[j];
					if (a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) overlaps.push([i, j]);
				}
			}
			const knockout = nodeLabels.every((label) => label.parentElement?.querySelector('rect.dt-node-label-knockout'))
				&& edgeLabels.every((label) => label.previousElementSibling?.classList.contains('dt-edge-label-knockout'));
			return {
				key,
				nodeCount: nodes.length,
				labelCount: labels.length,
				inside: bounds.every((r) => r.left >= 0.1 && r.right <= 0.9 && r.top >= 0.1 && r.bottom <= 0.9),
				bounds: bounds.map((r) => [r.left, r.top, r.right, r.bottom].map((value) => +value.toFixed(3))),
				overlaps,
				knockout,
				fontSizes: [...(svg?.querySelectorAll('text.dt-node-label, text.dt-edge-label') ?? [])].map((item) => Number(item.getAttribute('font-size')))
			};
		});
	});
	check('c5.pratinjau.delapan-kartu', previews.length === 8 && previews.every((item) => item.nodeCount > 0), `${previews.length} kartu`);
	for (const item of previews) {
		check(`c5.pratinjau.${item.key}.dalam-bingkai`, item.inside, JSON.stringify(item.bounds));
		check(`c5.pratinjau.${item.key}.label-tak-irisan`, item.overlaps.length === 0, `${item.labelCount} label, ${item.overlaps.length} irisan`);
		check(`c5.pratinjau.${item.key}.knock-out`, item.knockout, `${item.labelCount} label`);
		check(`c5.pratinjau.${item.key}.font-minimal`, item.fontSizes.every((size) => size >= 8), item.fontSizes.join(','));
	}

	// --- Chip filter dan navigasi keyboard. ---
	for (const [id, expected] of Object.entries(expectedFilters)) {
		await page.getByTestId(`template-filter-${id}`).click();
		const actual = await cardIds(page);
		check(`c5.chip.${id}`, actual.join(',') === expected.join(','), `${actual.join(',')} / ${expected.join(',')}`);
	}
	await page.getByTestId('template-filter-semua').click();
	await page.getByTestId('template-flowchart').focus();
	await page.keyboard.press('Tab');
	const nextFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') || '');
	check('c5.keyboard.tab-ke-kartu', nextFocus === 'template-orgchart', nextFocus);
	await page.getByTestId('template-mindmap').focus();
	await page.keyboard.press('Enter');
	await page.waitForURL((url) => url.searchParams.get('template') === 'mindmap', { timeout: 20000 });
	check('c5.keyboard.enter-membuka', /template=mindmap/.test(page.url()), page.url());

	// --- Klik delapan template di landing: dokumen lokal sesuai struktur. ---
	for (const item of LANDING_TEMPLATES) {
		const template = DIAGRAM_TEMPLATES[item.key];
		await page.goto(landingUrl, { waitUntil: 'networkidle', timeout: 60000 });
		await page.getByTestId(`template-${item.key}`).click();
		await page.waitForURL((url) => url.searchParams.get('template') === item.key, { timeout: 20000 });
		await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
		const active = await page.getByTestId(`dashboard-new-template-${item.key}`).getAttribute('class');
		check(`c5.klik.${item.key}.terpilih`, active.includes('is-active'), active);
		await page.getByTestId('diagram-create-submit').click();
		await page.waitForURL(/\/editor\/[^/]+/, { timeout: 30000 });
		await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 20000 });
		await page.waitForFunction((n) => document.querySelectorAll('[data-gradiol-node-id]').length === n, template.nodes.length, { timeout: 15000 }).catch(() => {});
		await page.waitForFunction((n) => document.querySelectorAll('[data-gradiol-edge-id]').length === n, template.edges.length, { timeout: 15000 }).catch(() => {});
		const nodes = await page.locator('[data-gradiol-node-id]').count();
		const edges = await page.locator('[data-gradiol-edge-id]').count();
		check(`c5.klik.${item.key}.struktur`, nodes === template.nodes.length && edges === template.edges.length,
			`${nodes}/${edges} vs ${template.nodes.length}/${template.edges.length}`);
	}

	// --- Template kesembilan tetap dapat dibuka lewat tautan lama. ---
	await page.goto(new URL('/dashboard?template=usecase', config.baseUrl).href, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[^/]+/, { timeout: 30000 });
	await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 20000 });
	await page.waitForFunction((n) => document.querySelectorAll('[data-gradiol-node-id]').length === n, DIAGRAM_TEMPLATES.usecase.nodes.length, { timeout: 15000 }).catch(() => {});
	const nineNodes = await page.locator('[data-gradiol-node-id]').count();
	const nineEdges = await page.locator('[data-gradiol-edge-id]').count();
	check('c5.klik.usecase.struktur', nineNodes === DIAGRAM_TEMPLATES.usecase.nodes.length && nineEdges === DIAGRAM_TEMPLATES.usecase.edges.length,
		`${nineNodes}/${nineEdges} vs ${DIAGRAM_TEMPLATES.usecase.nodes.length}/${DIAGRAM_TEMPLATES.usecase.edges.length}`);

	await page.goto(landingUrl, { waitUntil: 'networkidle', timeout: 60000 });
	for (const width of [1440, 1024, 768, 375]) await noOverflow(page, width, 'c5.landing');
	check('c5.konsol.error', consoleErrors.length === 0 && pageErrors.length === 0,
		`${consoleErrors.length} error konsol, ${pageErrors.length} page error`);
	await context.close();
} catch (error) {
	check('c5.penjalankan', false, String(error?.stack || error).slice(0, 500));
} finally {
	writeFileSync(new URL('c5-templates-results.json', import.meta.url), JSON.stringify({ checks, consoleErrors, pageErrors }, null, '\t'));
	await browser.close();
}

const failed = checks.filter((item) => item.status === 'fail');
console.log(`C5 templates: ${checks.length - failed.length} pass, ${failed.length} fail`);
for (const item of failed.slice(0, 24)) console.log(`FAIL ${item.id}: ${item.detail}`);
if (failed.length) process.exit(1);
