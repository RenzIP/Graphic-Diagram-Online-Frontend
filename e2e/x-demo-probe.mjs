// Probe sementara: membuktikan dari mana label demo berasal dan apakah
// badge "Memuat diagram…" hilang pada mode demo/local.
import { launchBrowser } from './env.mjs';

const base = process.env.PROBE_BASE || 'http://localhost:3002';
const { browser } = await launchBrowser();

async function inspect(name, { seed } = {}) {
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	if (seed) {
		await context.addInitScript((value) => {
			localStorage.setItem('diagram-demo', value);
		}, seed);
	}
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(String(error).slice(0, 160)));
	await page.goto(`${base}/editor/demo`, { waitUntil: 'networkidle', timeout: 60000 });
	await page.waitForTimeout(1500);
	const result = await page.evaluate(() => {
		const texts = [...document.querySelectorAll('svg text')].map((node) => node.textContent.trim()).filter(Boolean);
		const badge = [...document.querySelectorAll('[role="status"]')].map((node) => node.textContent.trim());
		const stored = localStorage.getItem('diagram-demo');
		return { texts, badge, storedLength: stored ? stored.length : 0, storedHead: stored ? stored.slice(0, 160) : null };
	});
	console.log(`--- ${name} ---`);
	console.log('teks kanvas :', JSON.stringify(result.texts));
	console.log('status      :', JSON.stringify(result.badge));
	console.log('localStorage:', result.storedLength, result.storedHead);
	console.log('pageerror   :', JSON.stringify(errors));
	await context.close();
}

await inspect('A. konteks bersih (tanpa localStorage)');
await inspect('B. localStorage berisi seed Inggris lama', {
	seed: JSON.stringify({
		nodes: [
			{ id: '1', type: 'start-end', position: { x: 100, y: 100 }, width: 120, height: 56, label: 'Start' },
			{ id: '2', type: 'process', position: { x: 100, y: 200 }, width: 140, height: 60, label: 'Process Check' },
			{ id: '3', type: 'decision', position: { x: 100, y: 320 }, width: 120, height: 100, label: 'Is Valid?' },
			{ id: '4', type: 'start-end', position: { x: 100, y: 500 }, width: 120, height: 56, label: 'End' }
		],
		edges: [
			{ id: 'e1', source: '1', target: '2', type: 'default', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' },
			{ id: 'e2', source: '2', target: '3', type: 'default', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }
		]
	})
});
await browser.close();
