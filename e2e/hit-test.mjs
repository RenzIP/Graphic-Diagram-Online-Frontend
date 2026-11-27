// T0 runtime probe: is the menu dropdown actually hittable/clipped?
import { chromium } from 'playwright-core';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:3000/editor/demo', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(1000);
await page.locator('.editor-menu-trigger', { hasText: 'Berkas' }).first().click();
await page.waitForTimeout(100);

const data = await page.evaluate(() => {
	const bar = document.querySelector('.editor-menu-bar');
	const dropdown = document.querySelector('.editor-menu-dropdown');
	const item = dropdown?.querySelector('.editor-menu-item');
	const style = bar ? getComputedStyle(bar) : null;
	const rect = (el) => {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
	};
	const hitAt = (x, y) => {
		const el = document.elementFromPoint(x, y);
		return { tag: el?.tagName, cls: el?.className, text: (el?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50) };
	};
	const ir = rect(item);
	const barRect = rect(bar);
	return {
		barOverflow: { x: style?.overflowX, y: style?.overflowY, clip: style?.clipPath },
		barRect,
		dropdownRect: rect(dropdown),
		itemRect: ir,
		hitAtItemCenter: ir ? hitAt(ir.x + ir.w / 2, ir.y + ir.h / 2) : null,
		hitAtDropdownBottom: (() => { const d = rect(dropdown); return d ? hitAt(d.x + 10, d.y + d.h - 10) : null; })(),
		hitAtBar: barRect ? hitAt(barRect.x + 5, barRect.y + barRect.h / 2) : null,
		zoomInput: [...document.querySelectorAll('input')].map((i) => ({ type: i.type, value: i.value, aria: i.getAttribute('aria-label'), cls: i.className, rect: rect(i) })).filter((i) => (i.value || '').includes('%') || (i.aria || '').toLowerCase().includes('zoom')),
		presenceTexts: [...document.querySelectorAll('header *, [class*="presence"] *, [class*="connection"] *')]
			.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
			.filter((t) => t && t.length < 40 && (t.includes('daring') || t.includes('Tersimpan') || t.includes('tersimpan') || /^\d+ daring$/.test(t)))
			.slice(0, 20)
	};
});
console.log(JSON.stringify(data, null, 2));
await browser.close();
