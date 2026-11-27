// T0 diagnosis harness. Browser-only: never imported by the app bundle.
// Uses the already-installed Microsoft Edge; playwright-core does not download browsers.
import { chromium } from 'playwright-core';

const URL = process.env.GRADIOL_E2E_URL || 'http://localhost:3000/editor/demo';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleMessages = [];
const pageErrors = [];
page.on('console', (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
page.on('pageerror', (error) => pageErrors.push(String(error)));

await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(1500);

const report = await page.evaluate(() => {
	const rect = (element) => {
		if (!element) return null;
		const r = element.getBoundingClientRect();
		return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
	};
	const style = (element, properties) => {
		if (!element) return null;
		const computed = getComputedStyle(element);
		return Object.fromEntries(properties.map((property) => [property, computed[property]]));
	};
	const text = (element) => (element?.textContent || '').replace(/\s+/g, ' ').trim();

	const menuBar = document.querySelector('.editor-menu-bar');
	const triggers = [...document.querySelectorAll('.editor-menu-trigger')].map((button) => ({
		label: text(button),
		rect: rect(button),
		style: style(button, ['pointerEvents', 'zIndex', 'userSelect', 'display', 'visibility']),
		expanded: button.getAttribute('aria-expanded'),
		disabled: button.getAttribute('aria-disabled')
	}));

	const sidebar = document.querySelector('aside[aria-label="Panel Bentuk"]');
	const categories = [...document.querySelectorAll('.editor-category')].map((category) => {
		const button = category.querySelector('.editor-category-button');
		const label = text(button);
		const grid = category.querySelector('.editor-shape-grid');
		return {
			label,
			expanded: button?.getAttribute('aria-expanded'),
			countLabel: text(category.querySelector('.editor-category-count')),
			renderedButtons: grid ? grid.querySelectorAll('.editor-shape-button').length : 0,
			gridRect: rect(grid),
			gridStyle: style(grid, ['display', 'height', 'maxHeight', 'overflow', 'visibility', 'opacity']),
			firstButtonRect: rect(grid?.querySelector('.editor-shape-button'))
		};
	}).filter((item) => item.label);

	const headerButtons = [...document.querySelectorAll('header button, .editor-header button, .editor-toolbar button')].map((button) => {
		const label = text(button) || button.getAttribute('aria-label') || button.getAttribute('title') || '';
		return { label: label.slice(0, 48), rect: rect(button) };
	});

	const colorInputs = [...document.querySelectorAll('input[type="color"]')].map((input) => ({
		value: input.value,
		label: input.getAttribute('aria-label') || input.closest('label')?.textContent?.replace(/\s+/g, ' ').trim() || '',
		rect: rect(input)
	}));

	const edgeLabels = [...document.querySelectorAll('svg text')]
		.map((node) => ({ text: text(node), rect: rect(node) }))
		.filter((item) => item.text === 'Email' || item.text === 'Google atau GitHub');

	const portal = document.querySelector('nextjs-portal');
	const issueText = portal?.shadowRoot ? text(portal.shadowRoot.querySelector('div') || portal.shadowRoot) : null;

	return {
		url: location.href,
		title: document.title,
		menuBarRect: rect(menuBar),
		menuBarStyle: style(menuBar, ['pointerEvents', 'zIndex', 'position', 'userSelect']),
		triggers,
		categories,
		headerButtons,
		colorInputs,
		edgeLabels,
		nextIssueText: issueText ? issueText.slice(0, 2000) : null
	};
});

console.log(JSON.stringify({ report, consoleMessages, pageErrors }, null, 2));
await browser.close();
