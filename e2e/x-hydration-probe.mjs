import { launchBrowser } from './env.mjs';

const { browser } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
	localStorage.removeItem('auth_token');
	localStorage.setItem('user_settings', JSON.stringify({ theme: 'dark', schemaVersion: 1 }));
});
const page = await context.newPage();
page.on('console', (message) => {
	if (message.type() === 'error' || message.type() === 'warning') console.log(`[${message.type()}] ${message.text()}`);
});
page.on('pageerror', (error) => console.log(`[pageerror] ${error?.stack || error}`));
await page.goto('http://localhost:3002/', { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(2500);
console.log('done');
await browser.close();
