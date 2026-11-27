// T0 runtime probe: menu clicks, top controls, inspector color text, label overlaps.
import { chromium } from 'playwright-core';

const URL = process.env.GRADIOL_E2E_URL || 'http://localhost:3000/editor/demo';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(1200);

const menus = [];
for (const label of ['Berkas', 'Sunting', 'Lihat', 'Susun', 'Ekstra', 'Bantuan']) {
	await page.locator('.editor-menu-trigger', { hasText: label }).first().click();
	await page.waitForTimeout(100);
	menus.push(await page.evaluate((menuLabel) => {
		const expanded = [...document.querySelectorAll('.editor-menu-trigger')]
			.find((b) => (b.textContent || '').trim() === menuLabel)?.getAttribute('aria-expanded');
		const dropdowns = [...document.querySelectorAll('.editor-menu-dropdown')].map((d) => {
			const r = d.getBoundingClientRect();
			const s = getComputedStyle(d);
			return {
				rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
				zIndex: s.zIndex,
				position: s.position,
				pointerEvents: s.pointerEvents,
				items: [...d.querySelectorAll('button')].map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
			};
		});
		return { menuLabel, expanded, dropdowns };
	}, label));
}

const rest = await page.evaluate(() => {
	const visibleText = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
	const rect = (el) => {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
	};
	const topButtons = [...document.querySelectorAll('button')]
		.map((b) => ({ label: visibleText(b) || b.getAttribute('aria-label') || b.title || '', cls: b.className, rect: rect(b) }))
		.filter((b) => b.rect && b.rect.y < 70 && b.label);

	const varTexts = [];
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const node = walker.currentNode;
		if ((node.nodeValue || '').includes('var(--canvas)')) {
			varTexts.push({ text: node.nodeValue.trim(), parentTag: node.parentElement?.tagName, parentCls: node.parentElement?.className, parentHtml: node.parentElement?.outerHTML?.slice(0, 400) });
		}
	}

	const labels = [...document.querySelectorAll('svg text')]
		.map((t) => ({ text: visibleText(t), rect: rect(t) }))
		.filter((t) => t.text);
	const overlaps = [];
	for (let i = 0; i < labels.length; i += 1) {
		for (let j = i + 1; j < labels.length; j += 1) {
			const a = labels[i].rect;
			const b = labels[j].rect;
			if (a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
				overlaps.push([labels[i].text, labels[j].text]);
			}
		}
	}

	return {
		topButtons,
		varTexts,
		labelCount: labels.length,
		labels: labels.slice(0, 40),
		overlaps,
		localStorageKeys: Object.keys(localStorage)
	};
});

console.log(JSON.stringify({ menus, rest }, null, 2));
await browser.close();
