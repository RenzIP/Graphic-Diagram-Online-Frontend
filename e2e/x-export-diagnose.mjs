// E0 diagnostic harness (local only, not part of the gate).
// Exports real downloads from a real browser and measures CONTENT, not just status.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const debugDir = new URL('./export-debug/', import.meta.url);
mkdirSync(debugDir, { recursive: true });

async function api(path, { method = 'GET', body, token } = {}) {
	const response = await fetch(`${config.apiUrl}${path}`, {
		method,
		headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const text = await response.text();
	let payload = null;
	try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
	if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status}`);
	return payload;
}

const session = await api('/auth/login', { method: 'POST', body: { identifier: config.email, password: config.password } });
if (!session.token) throw new Error('no dev token');
const { browser } = await launchBrowser();
const results = [];

function watch(page, label) {
	page.on('pageerror', (error) => results.push({ label, kind: 'pageerror', detail: String(error.message || error) }));
	page.on('console', (message) => {
		if (message.type() === 'error') results.push({ label, kind: 'console', detail: message.text() });
	});
}

async function rasterStats(page, filePath) {
	return page.evaluate(async (base64) => {
		const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
		const blob = new Blob([bytes]);
		const bitmap = await createImageBitmap(blob);
		const canvas = document.createElement('canvas');
		canvas.width = bitmap.width;
		canvas.height = bitmap.height;
		const ctx = canvas.getContext('2d');
		ctx.drawImage(bitmap, 0, 0);
		const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const key = (i) => `${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`;
		const bg = key(0);
		let different = 0;
		let minX = canvas.width; let minY = canvas.height; let maxX = -1; let maxY = -1;
		const colors = new Set();
		for (let y = 0; y < canvas.height; y += 1) {
			for (let x = 0; x < canvas.width; x += 1) {
				const i = (y * canvas.width + x) * 4;
				const current = key(i);
				colors.add(current);
				if (current !== bg) {
					different += 1;
					if (x < minX) minX = x;
					if (y < minY) minY = y;
					if (x > maxX) maxX = x;
					if (y > maxY) maxY = y;
				}
			}
		}
		return {
			width: canvas.width,
			height: canvas.height,
			corner: bg,
			differentRatio: different / (canvas.width * canvas.height),
			bbox: maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
			uniqueColors: colors.size
		};
	}, readFileSync(filePath).toString('base64'));
}

async function svgStats(page, filePath) {
	const source = readFileSync(filePath, 'utf8');
	const defIds = new Set([...source.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
	const refs = [...source.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
	const dims = source.match(/<svg[^>]*?viewBox="([^"]+)"[^>]*?>/);
	const raster = await page.evaluate(async (svgText) => {
		const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
		try {
			const img = new Image();
			await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
			await img.decode();
			const canvas = document.createElement('canvas');
			canvas.width = Math.max(1, img.naturalWidth);
			canvas.height = Math.max(1, img.naturalHeight);
			const ctx = canvas.getContext('2d');
			ctx.drawImage(img, 0, 0);
			const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
			let opaque = 0;
			for (let i = 3; i < data.length; i += 4) if (data[i] > 0) opaque += 1;
			return { width: canvas.width, height: canvas.height, opaqueRatio: opaque / (canvas.width * canvas.height) };
		} finally { URL.revokeObjectURL(url); }
	}, source).catch((error) => ({ error: String(error.message || error) }));
	return {
		bytes: source.length,
		viewBox: dims?.[1] ?? null,
		hasVar: source.includes('var('),
		hasNaN: /NaN|undefined/.test(source),
		missingRefs: [...new Set(refs.filter((id) => !defIds.has(id)))],
		nodeGroups: (source.match(/data-gradiol-node-id=/g) || []).length,
		edgeGroups: (source.match(/data-gradiol-edge-id=/g) || []).length,
		textElements: (source.match(/<text\b/g) || []).length,
		raster
	};
}

async function runCase(docId, combo) {
	const label = `${docId.slice(0, 8)}-${combo.theme}-${combo.background}-${combo.scale}x-${combo.margin}`;
	const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
	await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
	await context.addInitScript(({ token, theme }) => {
		localStorage.setItem('auth_token', token);
		localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme, autoSave: false }));
	}, { token: session.token, theme: combo.theme });
	const page = await context.newPage();
	watch(page, label);
	try {
		await page.goto(`${origin}/editor/${docId}`, { waitUntil: 'networkidle', timeout: 60000 });
		await page.waitForTimeout(700);
		const domCounts = {
			nodes: await page.locator('[data-gradiol-node-id]').count(),
			edges: await page.locator('[data-gradiol-edge-id]').count()
		};
		await page.getByTitle('Ekspor Diagram').first().click();
		await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
		const defaults = await page.locator('[data-testid="editor-export-scale"]').inputValue()
			+ '/' + await page.locator('[data-testid="editor-export-background"]').inputValue()
			+ '/' + await page.locator('[data-testid="editor-export-margin"]').inputValue();
		await page.locator('[data-testid="editor-export-scale"]').selectOption(String(combo.scale));
		await page.locator('[data-testid="editor-export-background"]').selectOption(combo.background);
		await page.locator('[data-testid="editor-export-margin"]').fill(String(combo.margin));
		const row = { label, docId, combo, defaults, domCounts, formats: {} };
		for (const [index, format] of ['png', 'jpg', 'webp', 'svg', 'pdf', 'json', 'dsl'].entries()) {
			try {
				if (index > 0) {
					await page.getByTitle('Ekspor Diagram').first().click();
					await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
					await page.locator('[data-testid="editor-export-scale"]').selectOption(String(combo.scale));
					await page.locator('[data-testid="editor-export-background"]').selectOption(combo.background);
					await page.locator('[data-testid="editor-export-margin"]').fill(String(combo.margin));
				}
				const [download] = await Promise.all([
					page.waitForEvent('download', { timeout: 60000 }),
					page.locator(`[data-testid="editor-export-format-${format}"]`).click()
				]);
				const target = fileURLToPath(new URL(`${label}.${format}`, debugDir));
				await download.saveAs(target);
				const bytes = readFileSync(target).length;
				if (format === 'png' || format === 'jpg' || format === 'webp') {
					row.formats[format] = { bytes, stats: await rasterStats(page, target) };
				} else if (format === 'svg') {
					row.formats[format] = { bytes, stats: await svgStats(page, target) };
				} else if (format === 'pdf') {
					const raw = readFileSync(target);
					row.formats[format] = {
						bytes,
						pages: (raw.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length,
						images: (raw.toString('latin1').match(/\/Subtype\s*\/Image/g) || []).length
					};
				} else {
					row.formats[format] = { bytes };
				}
			} catch (error) {
				row.formats[format] = { error: String(error.message || error).slice(0, 300) };
				if (await page.locator('[data-testid="editor-export-formats"]').isVisible().catch(() => false)) {
					await page.getByRole('button', { name: 'Tutup' }).click().catch(() => {});
				}
			}
		}
		results.push(row);
		console.log(JSON.stringify(row));
	} finally {
		await context.close();
	}
}

const docId = process.argv[2] || config.documentId;
const combos = [
	{ scale: 2, background: 'transparent', theme: 'dark', margin: 40 },
	{ scale: 1, background: 'white', theme: 'light', margin: 0 },
	{ scale: 3, background: 'theme', theme: 'dark', margin: 16 }
];
for (const combo of combos) await runCase(docId, combo);
writeFileSync(new URL('x-export-diagnose.json', import.meta.url), `${JSON.stringify(results, null, 2)}\n`);
await browser.close();
