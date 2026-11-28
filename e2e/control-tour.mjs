// Real-browser control tour. Uses the installed Edge/Chrome via playwright-core.
// Run with E2E_STRICT=1 to fail the process when any check fails.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail) => {
	checks.push({ id, status: pass ? 'pass' : 'fail', detail });
};
const skip = (id, reason) => {
	checks.push({ id, status: 'skip', detail: reason });
};

const { browser, config } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => {
	if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => pageErrors.push(String(error)));

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	// The save-state label mounts with the hydrated header. Under a loaded
	// runner the fixed sleep can sample before it exists, so wait explicitly.
	await page.locator('.editor-save-state').waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
	await page.waitForTimeout(900);

	const snapshot = await page.evaluate(() => {
		const rect = (element) => {
			if (!element) return null;
			const box = element.getBoundingClientRect();
			return { x: box.x, y: box.y, width: box.width, height: box.height };
		};
		const menuBar = document.querySelector('.editor-menu-bar');
		const portal = document.querySelector('nextjs-portal');
		const issue = portal?.shadowRoot
			? [...portal.shadowRoot.querySelectorAll('*')]
				.filter((node) => !['STYLE', 'SCRIPT'].includes(node.tagName) && node.children.length === 0)
				.map((node) => textOfLocal(node))
				.find((value) => /\bissue(s)?\b/i.test(value)) || null
			: null;
		return {
			url: location.href,
			menuUserSelect: menuBar ? getComputedStyle(menuBar).userSelect : null,
			headerUserSelect: (() => {
				const chrome = document.querySelector('.editor-toolbar-shell');
				return chrome ? getComputedStyle(chrome).userSelect : null;
			})(),
			issue,
			titles: [...document.querySelectorAll('button')]
				.map((button) => button.getAttribute('title') || button.getAttribute('aria-label') || textOfLocal(button))
				.filter(Boolean),
			saveStatus: (() => {
				const node = document.querySelector('.editor-save-state');
				return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
			})(),
			colorVariables: [...document.querySelectorAll('input')]
				.map((input) => `${input.getAttribute('aria-label') || ''}:${input.value}`)
				.filter((value) => value.includes('var(--')),
			labels: [...document.querySelectorAll('svg text')]
				.map((node) => ({ text: textOfLocal(node), rect: rect(node) }))
				.filter((item) => item.text === 'Email' || item.text === 'Google atau GitHub')
		};

		function textOfLocal(element) {
			return (element?.textContent || '').replace(/\s+/g, ' ').trim();
		}
	});

	check('chrome.user-select', snapshot.menuUserSelect === 'none' && snapshot.headerUserSelect === 'none',
		`menu=${snapshot.menuUserSelect}, header=${snapshot.headerUserSelect}`);
	check('overlay.no-issue', !snapshot.issue, snapshot.issue || 'no Next.js issue');

	const categoryItems = page.locator('.editor-category:has(.editor-category-button)');
	const categoryCount = await categoryItems.count();
	check('sidebar.non-empty-library', categoryCount > 0, `categories=${categoryCount}`);
	for (let index = 0; index < categoryCount; index += 1) {
		const category = categoryItems.nth(index);
		const button = category.locator('.editor-category-button');
		const label = ((await button.textContent()) || '').replace(/\s+/g, ' ').trim().slice(0, 32) || `category-${index}`;
		if ((await button.getAttribute('aria-expanded')) !== 'true') {
			await button.click();
			await page.waitForTimeout(60);
		}
		const data = await category.evaluate((node) => {
			const countText = (node.querySelector('.editor-category-count')?.textContent || '').replace(/\s+/g, ' ').trim();
			return {
				count: Number((countText.match(/\d+/) || [0])[0]),
				items: node.querySelectorAll('.editor-shape-grid .editor-shape-button').length,
				expanded: node.querySelector('.editor-category-button')?.getAttribute('aria-expanded')
			};
		});
		check(`sidebar.category.${label}`, data.items > 0 && (data.count === 0 || data.items === data.count),
			`header=${data.count}, rendered=${data.items}, expanded=${data.expanded}`);
	}

	const expectedTitles = [
		['legacy.undo', /^Undo/], ['legacy.redo', /^Redo/], ['legacy.alignLeft', /^Rata kiri$/],
		['legacy.alignCenter', /^Rata tengah$/], ['legacy.alignRight', /^Rata kanan$/],
		['legacy.zoomOut', /^Zoom Out$/], ['legacy.zoomIn', /^Zoom In$/], ['legacy.zoomPercent', /^\d+%$|^Atur zoom/],
		['legacy.import', /^Import Diagram$/], ['legacy.formatPanel', /^Panel Format$/]
	];
	for (const [id, pattern] of expectedTitles) {
		check(id, snapshot.titles.some((title) => pattern.test(title)), snapshot.titles.filter((title) => pattern.test(title)).join(', ') || 'not found');
	}
	const presence = await page.locator('[aria-label*="daring"], [class*="presence"]').count();
	if (presence > 0) check('header.presence', true, `${presence} presence element(s)`);
	else skip('header.presence', 'no active collaboration in this document; showing avatars would be fake');
	check('header.save-status', /Belum disimpan|Tersimpan|Menyimpan/.test(snapshot.saveStatus), snapshot.saveStatus || 'no status text');

	check('inspector.no-raw-token', snapshot.colorVariables.length === 0, snapshot.colorVariables.join(', ') || 'no raw CSS token');

	const [email, google] = snapshot.labels;
	if (email && google) {
		const overlap = Math.max(0, Math.min(email.rect.x + email.rect.width, google.rect.x + google.rect.width) - Math.max(email.rect.x, google.rect.x))
			* Math.max(0, Math.min(email.rect.y + email.rect.height, google.rect.y + google.rect.height) - Math.max(email.rect.y, google.rect.y));
		check('labels.no-overlap', overlap === 0, `overlap=${Math.round(overlap)}px2`);
	} else {
		skip('labels.no-overlap', 'one or both labels are absent from the current document');
	}

	const triggerCount = await page.locator('.editor-menu-trigger').count();
	for (let index = 0; index < triggerCount; index += 1) {
		const trigger = page.locator('.editor-menu-trigger').nth(index);
		const label = ((await trigger.textContent()) || '').replace(/\s+/g, ' ').trim().slice(0, 32) || `menu-${index}`;
		let detail = '';
		let pass = false;
		try {
			await trigger.scrollIntoViewIfNeeded();
			await trigger.click();
			await page.waitForTimeout(120);
			const probe = await page.evaluate(() => {
				const dropdown = document.querySelector('.editor-menu-dropdown');
				const item = dropdown?.querySelector('.editor-menu-item');
				if (!dropdown || !item) return { open: false, role: dropdown?.getAttribute('role') || null };
				const box = item.getBoundingClientRect();
				const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
				return {
					open: true,
					role: dropdown.getAttribute('role'),
					items: dropdown.querySelectorAll('.editor-menu-item').length,
					hit: hit?.classList?.contains('editor-menu-item') || hit?.closest?.('.editor-menu-item') === item
				};
			});
			pass = probe.open && probe.hit && probe.items > 0 && probe.role === 'menu';
			detail = `open=${probe.open}, hit=${probe.hit}, items=${probe.items ?? 0}, role=${probe.role}`;
			await page.keyboard.press('Escape');
		} catch (error) {
			detail = String(error).slice(0, 200);
		}
		check(`menu.${label}`, pass, detail);
	}

	check('console.no-pageerror', pageErrors.length === 0, pageErrors.join(' | ') || 'none');
	check('console.no-error', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | ') || 'none');

	const summary = {
		url: snapshot.url,
		total: checks.length,
		passed: checks.filter((item) => item.status === 'pass').length,
		failed: checks.filter((item) => item.status === 'fail').length,
		skipped: checks.filter((item) => item.status === 'skip').length,
		checks,
		consoleErrors,
		pageErrors
	};
	writeFileSync(new URL('tour-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
	console.log(`Control tour: ${summary.passed} pass, ${summary.failed} fail, ${summary.skipped} skip`);
	console.log(`Details: e2e/tour-results.json (${snapshot.url})`);
	if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
} finally {
	await browser.close();
}
