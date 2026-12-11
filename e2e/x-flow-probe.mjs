// Probe sementara: meniru urutan navigasi c5 (landing -> dialog template ->
// editor -> landing lagi) untuk menangkap pesan hidrasi #418 lengkap dari
// server dev, termasuk stack komponen dan teks yang tidak cocok.
import { launchBrowser } from './env.mjs';

const base = process.env.PROBE_BASE || 'http://localhost:3003';
const { browser } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
	localStorage.removeItem('auth_token');
	localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
});
const page = await context.newPage();
const seen = [];
page.on('console', (message) => {
	const type = message.type();
	if (type !== 'error' && type !== 'warning') return;
	const text = message.text();
	const loc = message.location();
	seen.push(`[${type}] ${text}\n    @ ${loc.url}:${loc.lineNumber}`);
});
page.on('pageerror', (error) => seen.push(`[pageerror] ${error?.stack || error}`));

async function step(label, fn) {
	const before = seen.length;
	try {
		await fn();
	} catch (error) {
		console.log(`!! ${label} gagal: ${String(error).slice(0, 200)}`);
	}
	await page.waitForTimeout(800);
	const fresh = seen.slice(before);
	console.log(`--- ${label} (${fresh.length} pesan baru) ---`);
	for (const item of fresh) console.log(item.slice(0, 1400));
}

await step('landing pertama', async () => {
	await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });
	await page.locator('[data-testid="landing-templates"] > a').first().waitFor({ state: 'visible', timeout: 30000 });
});

await step('klik kartu flowchart (dialog template)', async () => {
	await page.getByTestId('template-flowchart').click();
	await page.waitForURL((url) => url.searchParams.get('template') === 'flowchart', { timeout: 30000 });
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 20000 });
});

await step('submit -> editor', async () => {
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[^/]+/, { timeout: 30000 });
	await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 30000 });
});

await step('kembali ke landing', async () => {
	await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });
	await page.waitForTimeout(1200);
});

await step('dashboard?template=usecase', async () => {
	await page.goto(`${base}/dashboard?template=usecase`, { waitUntil: 'networkidle', timeout: 120000 });
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 20000 });
});

console.log(`\ntotal pesan: ${seen.length}`);
await browser.close();
