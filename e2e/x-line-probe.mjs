// A0 diagnosis: real-browser probe of the thin accent line that appears when a
// node is selected. Records DOM ownership, screen endpoints and canvas state.
// Read-only: it never edits the saved document.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './env.mjs';

const output = new URL('x-line-probe-results.json', import.meta.url);
const samples = [];
const { browser, config } = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(String(error)));

async function setZoom(value) {
	const field = page.getByTestId('editor-toolbar-zoom-input');
	await field.click();
	await field.fill(String(value));
	await field.press('Enter');
	await page.waitForTimeout(250);
}

async function probeSelection(zoom) {
	const ids = await page.locator('[data-gradiol-node-id]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-gradiol-node-id')));
	for (const id of ids.slice(0, 7)) {
		const box = await page.locator(`[data-gradiol-node-id="${id}"] path.editor-node-outline, [data-gradiol-node-id="${id}"] rect.editor-node-outline`).first().boundingBox();
		if (!box) continue;
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
		await page.waitForTimeout(120);
		const state = await page.evaluate((nodeId) => {
			const group = document.querySelector(`[data-gradiol-node-id="${nodeId}"]`);
			const svg = group?.ownerSVGElement;
			const uiElements = [...(svg?.querySelectorAll('[data-gradiol-ui="true"] line, [data-gradiol-ui="true"] path, [data-gradiol-ui="true"] circle') || [])];
			const nodeRect = group?.getBoundingClientRect();
			const outlined = group?.querySelector('.editor-node-outline')?.getBoundingClientRect();
			const describe = (element) => {
				const rect = element.getBoundingClientRect();
				let length = 0;
				if (typeof element.getTotalLength === 'function') {
					try { length = element.getTotalLength() * (rect.width / Math.max(1, element.getBoundingClientRect().width || 1)); } catch { length = 0; }
				}
				return {
					tag: element.tagName.toLowerCase(),
					className: element.getAttribute('class') || '',
					testId: element.getAttribute('data-testid') || '',
					ownerClass: element.parentElement?.getAttribute('class') || '',
					ownerTestId: element.parentElement?.getAttribute('data-testid') || '',
					box: { x: +rect.x.toFixed(1), y: +rect.y.toFixed(1), w: +rect.width.toFixed(1), h: +rect.height.toFixed(1) },
					length: +length.toFixed(1)
				};
			};
			const lines = uiElements.filter((element) => element.tagName.toLowerCase() === 'line' || (element.tagName.toLowerCase() === 'path' && (element.getAttribute('class') || '').includes('rotate')));
			const rotateGroup = group?.querySelector('.editor-rotate-handle');
			const rotateLine = rotateGroup?.querySelector('line');
			const rotationGeometry = rotateLine ? {
				x1: Number(rotateLine.getAttribute('x1')), y1: Number(rotateLine.getAttribute('y1')),
				x2: Number(rotateLine.getAttribute('x2')), y2: Number(rotateLine.getAttribute('y2'))
			} : null;
			return {
				nodeId,
				transform: group?.getAttribute('transform') || '',
				nodeBox: outlined ? { x: +outlined.x.toFixed(1), y: +outlined.y.toFixed(1), w: +outlined.width.toFixed(1), h: +outlined.height.toFixed(1) } : null,
				groupBox: nodeRect ? { x: +nodeRect.x.toFixed(1), y: +nodeRect.y.toFixed(1), w: +nodeRect.width.toFixed(1), h: +nodeRect.height.toFixed(1) } : null,
				uiLines: lines.map(describe),
				rotationGeometry,
				previewCount: svg?.querySelectorAll('.editor-connection-preview').length || 0,
				zoom: document.querySelector('[data-testid="editor-toolbar-zoom-input"]')?.value || ''
			};
		}, id);
		samples.push({ zoom, ...state });
	}
}

try {
	await page.goto(config.baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('[role="application"][aria-label="Diagram Canvas"]').waitFor({ state: 'visible', timeout: 15000 });
	await page.waitForTimeout(500);
	const stored = await page.evaluate(() => {
		try { return JSON.parse(localStorage.getItem('diagram-demo') || 'null'); } catch { return null; }
	});
	const documentReport = {
		nodes: stored?.nodes?.length ?? null,
		edges: stored?.edges?.length ?? null,
		invalidEdges: (stored?.edges || []).filter((edge) => !edge.source || !edge.target).map((edge) => ({ id: edge.id, source: edge.source, target: edge.target })),
		waypointEdges: (stored?.edges || []).filter((edge) => Array.isArray(edge.waypoints) && edge.waypoints.length).map((edge) => ({ id: edge.id, waypoints: edge.waypoints }))
	};
	for (const zoom of [66, 100, 150]) {
		await setZoom(zoom);
		await probeSelection(zoom);
	}
	writeFileSync(output, JSON.stringify({ documentReport, consoleErrors, samples }, null, '\t'));
	console.log(JSON.stringify({ documentReport, consoleErrors: consoleErrors.length, samples: samples.length }, null, 2));
} finally {
	await browser.close();
}
