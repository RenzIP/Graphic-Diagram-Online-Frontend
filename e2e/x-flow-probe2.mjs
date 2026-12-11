// Probe sementara 2: isolasi penyebab hidrasi #418 pada landing.
//   A. dua kali goto landing berturut-turut tanpa interaksi
//   B. goto landing, klik kartu saja (tanpa submit), lalu goto landing
//   C. goto landing, alur editor penuh, lalu goto landing
import { launchBrowser } from './env.mjs';

const base = process.env.PROBE_BASE || 'http://localhost:3003';
const { browser } = await launchBrowser();

async function run(label, sequence) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await context.addInitScript(() => {
		localStorage.removeItem('auth_token');
		localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
	});
	const page = await context.newPage();
	const seen = [];
	page.on('console', (message) => {
		if (message.type() !== 'error') return;
		seen.push(`[console.error] ${message.text().slice(0, 300)}`);
	});
	page.on('pageerror', (error) => seen.push(`[pageerror] ${String(error).slice(0, 200)}`));
	try {
		await sequence(page, seen);
	} catch (error) {
		seen.push(`[sequence] ${String(error).slice(0, 200)}`);
	}
	console.log(`=== ${label}: ${seen.length} error ===`);
	for (const item of seen) console.log('   ', item);
	await context.close();
}

const gotoLanding = (page) => page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });

await run('A. landing dua kali', async (page) => {
	await gotoLanding(page);
	await page.waitForTimeout(1500);
	await gotoLanding(page);
	await page.waitForTimeout(1500);
});

await run('B. landing + klik kartu + landing', async (page) => {
	await gotoLanding(page);
	await page.getByTestId('template-flowchart').click();
	await page.waitForURL((url) => url.searchParams.get('template') === 'flowchart', { timeout: 30000 });
	await page.waitForTimeout(1000);
	await gotoLanding(page);
	await page.waitForTimeout(1500);
});

await run('C. landing + editor penuh + landing', async (page) => {
	await gotoLanding(page);
	await page.getByTestId('template-flowchart').click();
	await page.waitForURL((url) => url.searchParams.get('template') === 'flowchart', { timeout: 30000 });
	await page.locator('[role="dialog"][aria-modal="true"]').waitFor({ state: 'visible', timeout: 20000 });
	await page.getByTestId('diagram-create-submit').click();
	await page.waitForURL(/\/editor\/[^/]+/, { timeout: 30000 });
	await page.getByTestId('editor-canvas').waitFor({ state: 'visible', timeout: 30000 });
	await page.waitForTimeout(1500);
	await gotoLanding(page);
	await page.waitForTimeout(1500);
});

await browser.close();
