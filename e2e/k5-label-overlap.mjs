// K5 real-browser test: the Flowmap-user label pair stays separated after DSL apply.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail });

const DSL = `@flowchart "K5 label fixture"

process "user"
process "Email"
process "Google"
process "next"

"user" -> "Email" : Email
"user" -> "Google" : Google atau GitHub
"Email" -> "next"
"Google" -> "next"`;

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error)));

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(700);
	await page.keyboard.press('Control+Shift+D');
	await page.locator('.editor-dsl-code').waitFor({ timeout: 15000 });
	await page.locator('.editor-dsl-code').fill(DSL);
	await page.locator('.editor-dsl-action.is-accent').click();
	await page.waitForTimeout(400);
	await page.keyboard.press('Control+Shift+D');
	await page.waitForTimeout(300);

	const labels = await page.evaluate(() => [...document.querySelectorAll('svg text')]
		.map((node) => {
			const box = node.getBoundingClientRect();
			return {
				text: (node.textContent || '').replace(/\s+/g, ' ').trim(),
				x: box.x, y: box.y, width: box.width, height: box.height
			};
		})
		.filter((item) => item.text === 'Email' || item.text === 'Google atau GitHub'));

	const email = labels.find((item) => item.text === 'Email');
	const google = labels.find((item) => item.text === 'Google atau GitHub');
	check('k5.fixture-has-both-labels', !!email && !!google, labels.map((item) => item.text).join(', ') || 'none');
	if (email && google) {
		const overlapX = Math.min(email.x + email.width, google.x + google.width) - Math.max(email.x, google.x);
		const overlapY = Math.min(email.y + email.height, google.y + google.height) - Math.max(email.y, google.y);
		const overlap = overlapX > 0 && overlapY > 0 ? overlapX * overlapY : 0;
		check('k5.labels-do-not-overlap', overlap === 0, `overlap=${Math.round(overlap)}px2, y=${Math.round(email.y)}/${Math.round(google.y)}`);
		check('k5.labels-separated-vertically', Math.abs(email.y - google.y) >= email.height, `dy=${Math.abs(email.y - google.y).toFixed(1)}px`);
	}
	check('k5.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');

	const summary = {
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		checks
	};
	writeFileSync(new URL('k5-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`K5 browser test: ${summary.passed} pass, ${summary.failed} fail`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
