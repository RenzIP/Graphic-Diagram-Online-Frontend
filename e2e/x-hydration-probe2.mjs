// Probe sementara 3: cetak pesan hidrasi lengkap (dev) untuk landing kedua.
import { launchBrowser } from './env.mjs';

const base = process.env.PROBE_BASE || 'http://localhost:3003';
const { browser } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
	localStorage.removeItem('auth_token');
	localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
});
const page = await context.newPage();
let first = true;
page.on('pageerror', (error) => {
	if (first) return;
	console.log('=== PAGEERROR ===');
	console.log(String(error?.stack || error));
});
page.on('console', (message) => {
	if (message.type() !== 'error') return;
	const text = message.text();
	if (text.includes('script tag')) {
		console.log('=== CONSOLE (script tag) ===');
		console.log(text);
	}
});
await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(1500);
first = false;
await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(2500);
await browser.close();
