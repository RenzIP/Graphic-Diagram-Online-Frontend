// Probe sementara: reproduksi p11l node-style-toolbar + delete-untuk-memastikan
// akar 5 kegagalan p11l (modal delete vs popover gaya).
import { launchBrowser } from './env.mjs';

const { browser, config } = await launchBrowser();
const origin = new URL('/', config.baseUrl).origin;
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });

await page.goto(`${origin}/editor/demo`, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(1000);

const nodeIds = () => page.locator('[data-gradiol-node-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-gradiol-node-id')));
const outline = (id) => page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first();
const docState = async () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null') || {}, 'diagram-demo');

// --- 1. delete membuka modal? ---
const ids = await nodeIds();
const target = ids[ids.length - 1];
await outline(target).click({ force: true });
await page.waitForTimeout(100);
await page.locator('[data-testid="editor-toolbar-delete"]').click();
await page.waitForTimeout(500);
const modalVisible = await page.locator('[role="dialog"], .editor-modal, [data-testid="editor-delete-confirm"]').first().isVisible().catch(() => false);
const confirmVisible = await page.locator('[data-testid="editor-delete-confirm"]').isVisible().catch(() => false);
console.log(`delete -> modal visible=${modalVisible}, confirm=${confirmVisible}, nodes=${(await nodeIds()).length}`);
// tutup modal
if (confirmVisible) await page.locator('[data-testid="editor-delete-confirm"]').click();
await page.waitForTimeout(400);
console.log(`after confirm: nodes=${(await nodeIds()).length}`);

// --- 2. popover warna isi ---
const id = (await nodeIds())[0];
await outline(id).click({ force: true });
await page.waitForTimeout(150);
const before = await outline(id).getAttribute('fill');
await page.locator('button[title="Warna isi & garis"]').click();
await page.waitForTimeout(300);
const popoverVisible = await page.locator('[role="group"][aria-label="Warna isi & garis"]').isVisible().catch(() => false);
console.log(`popover visible=${popoverVisible}, before fill=${before}`);
if (popoverVisible) {
	const sage = page.locator('[role="group"][aria-label="Warna isi & garis"]').getByRole('button', { name: 'Isi: Sage' });
	const sageCount = await sage.count();
	console.log(`sage buttons=${sageCount}`);
	if (sageCount) {
		await sage.first().click();
		await page.waitForTimeout(400);
		const after = await outline(id).getAttribute('fill');
		const state = await docState();
		const node = state.nodes?.find((n) => n.id === id);
		console.log(`after fill=${after}, stored style=${JSON.stringify(node?.style)}`);
	}
}
await browser.close();
