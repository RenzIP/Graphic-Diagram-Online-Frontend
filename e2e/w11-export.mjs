// W11 real-browser export regression. Every raster/SVG/PDF case checks CONTENT.
// This file is intentionally red against the pre-fix export pipeline.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadE2EEnv, launchBrowser } from './env.mjs';

const config = loadE2EEnv(new URL('../.env.e2e.backend', import.meta.url));
const origin = new URL(config.baseUrl).origin;
const debugDir = new URL('./export-debug/', import.meta.url);
mkdirSync(debugDir, { recursive: true });

const checks = [];
const check = (id, pass, detail) => checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 500) });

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

function flowNodes(count = 17) {
	const nodes = [];
	for (let i = 0; i < count; i += 1) {
		nodes.push({
			id: `flow-${i}`,
			type: i % 4 === 0 ? 'decision' : 'process',
			position: { x: 60 + (i % 5) * 190, y: 60 + Math.floor(i / 5) * 130 },
			label: `Langkah ${i + 1}`,
			width: 140,
			height: 70
		});
	}
	return nodes;
}
function flowEdges(count = 11) {
	const edges = [];
	for (let i = 0; i < count; i += 1) {
		edges.push({ id: `edge-${i}`, source: `flow-${i}`, target: `flow-${i + 1}`, label: `Sambung ${i + 1}` });
	}
	return edges;
}

function fixtureDocuments() {
	const flow = { nodes: flowNodes(), edges: flowEdges() };
	const special = {
		nodes: [
			{ id: 'rot', type: 'process', position: { x: 0, y: 0 }, label: 'Diputar', width: 150, height: 80, data: { visual: { rotation: 35, flipH: true } } },
			{ id: 'grp-a', type: 'process', position: { x: 240, y: 0 }, label: 'Grup A', width: 130, height: 70, data: { groupId: 'g1' } },
			{ id: 'grp-b', type: 'diamond', position: { x: 240, y: 120 }, label: 'Grup B', width: 130, height: 70, data: { groupId: 'g1' } },
			{ id: 'hidden', type: 'process', position: { x: 500, y: 0 }, label: 'Tersembunyi', width: 120, height: 60, data: { visual: { hidden: true } } },
			{ id: 'grad', type: 'ellipse', position: { x: 500, y: 140 }, label: 'Gradien', width: 140, height: 80, style: { gradient: true, shadow: true, opacity: 0.8 } },
			{ id: 'page2', type: 'process', position: { x: 0, y: 260 }, label: 'Halaman dua', width: 140, height: 70, data: { pageId: 'page-2' } }
		],
		edges: [
			{ id: 'dash', source: 'rot', target: 'grp-a', label: 'Putus', style: { dashed: true }, markerEnd: 'arrow' },
			{ id: 'way', source: 'grp-b', target: 'grad', label: 'Waypoint', waypoints: [{ x: 420, y: 260 }] }
		],
		pages: [
			{ id: 'page-1', name: 'Halaman-1' },
			{ id: 'page-2', name: 'Halaman-2' }
		]
	};
	const largeNodes = [];
	const largeEdges = [];
	for (let i = 0; i < 320; i += 1) {
		largeNodes.push({
			id: `big-${i}`,
			type: 'process',
			position: { x: (i % 20) * 150, y: Math.floor(i / 20) * 90 },
			label: `Node ${i}`,
			width: 120,
			height: 60
		});
		if (i > 0) largeEdges.push({ id: `big-edge-${i}`, source: `big-${i - 1}`, target: `big-${i}` });
	}
	return [
		{ key: 'flow17', title: 'Diagram alur W11', content: flow },
		{ key: 'special', title: 'Rotasi grup halaman W11', content: special },
		{ key: 'large', title: 'Besar W11', content: { nodes: largeNodes, edges: largeEdges } },
		{ key: 'empty', title: 'Kosong W11', content: { nodes: [], edges: [] } }
	];
}

async function rasterStats(page, filePath) {
	return page.evaluate(async (base64) => {
		const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
		const bitmap = await createImageBitmap(new Blob([bytes]));
		const canvas = document.createElement('canvas');
		canvas.width = bitmap.width;
		canvas.height = bitmap.height;
		const ctx = canvas.getContext('2d');
		ctx.drawImage(bitmap, 0, 0);
		const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
		const at = (i) => `${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`;
		const corner = at(0);
		let different = 0;
		let minX = canvas.width; let minY = canvas.height; let maxX = -1; let maxY = -1;
		const colors = new Set();
		for (let y = 0; y < canvas.height; y += 1) {
			for (let x = 0; x < canvas.width; x += 1) {
				const i = (y * canvas.width + x) * 4;
				const color = at(i);
				colors.add(color);
				if (color !== corner) {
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
			corner,
			differentRatio: different / (canvas.width * canvas.height),
			bbox: maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
			uniqueColors: colors.size
		};
	}, readFileSync(filePath).toString('base64'));
}

async function analyzeSvg(page, filePath) {
	const source = readFileSync(filePath, 'utf8');
	const defIds = new Set([...source.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
	const refs = [...source.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
	const viewBox = source.match(/viewBox="([^"]+)"/)?.[1] || null;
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
			const corner = `${data[0]},${data[1]},${data[2]},${data[3]}`;
			let different = 0;
			for (let i = 0; i < data.length; i += 4) {
				if (`${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}` !== corner) different += 1;
			}
			return { width: canvas.width, height: canvas.height, differentRatio: different / (canvas.width * canvas.height) };
		} finally { URL.revokeObjectURL(url); }
	}, source).catch((error) => ({ error: String(error.message || error) }));
	return {
		bytes: source.length,
		viewBox,
		hasVar: source.includes('var('),
		hasNaN: /NaN|undefined/.test(source),
		missingRefs: [...new Set(refs.filter((id) => !defIds.has(id)))],
		nodeGroups: (source.match(/data-gradiol-node-id=/g) || []).length,
		edgeGroups: (source.match(/data-gradiol-edge-id=/g) || []).length,
		textElements: (source.match(/<text\b/g) || []).length,
		raster
	};
}

async function analyzePdf(filePath) {
	const raw = readFileSync(filePath);
	const latin = raw.toString('latin1');
	const objectStart = latin.indexOf('/Subtype /Image');
	let raster = { error: 'embedded image not found' };
	if (objectStart >= 0) {
		const dict = latin.slice(Math.max(0, objectStart - 300), objectStart + 300);
		const width = Number(dict.match(/\/Width\s+(\d+)/)?.[1]);
		const height = Number(dict.match(/\/Height\s+(\d+)/)?.[1]);
		const colorSpace = dict.match(/\/ColorSpace\s+\/(\w+)/)?.[1] || 'DeviceRGB';
		const bits = Number(dict.match(/\/BitsPerComponent\s+(\d+)/)?.[1] || 8);
		const channels = colorSpace === 'DeviceGray' ? 1 : colorSpace === 'DeviceCMYK' ? 4 : 3;
		const streamKeyword = latin.indexOf('stream', objectStart);
		let streamStart = streamKeyword + 'stream'.length;
		// PDF allows one EOL after `stream`; the next byte can be real image
		// data, so skipping every leading newline silently drops a pixel row.
		if (latin[streamStart] === '\r' && latin[streamStart + 1] === '\n') streamStart += 2;
		else if (latin[streamStart] === '\r' || latin[streamStart] === '\n') streamStart += 1;
		let streamEnd = latin.indexOf('endstream', streamStart);
		if (latin[streamEnd - 1] === '\n') streamEnd -= 1;
		if (latin[streamEnd - 1] === '\r') streamEnd -= 1;
		const image = raw.subarray(streamStart, streamEnd);
		const stride = width * channels;
		if (Number.isFinite(width) && Number.isFinite(height) && bits === 8 && image.length >= stride * height) {
			const at = (x, y) => Array.from({ length: channels }, (_, c) => image[y * stride + x * channels + c]).join(',');
			const corner = at(0, 0);
			let different = 0;
			let minX = width; let minY = height; let maxX = -1; let maxY = -1;
			const colors = new Set();
			for (let y = 0; y < height; y += 1) {
				for (let x = 0; x < width; x += 1) {
					const color = at(x, y);
					colors.add(color);
					if (color !== corner) {
						different += 1;
						if (x < minX) minX = x;
						if (y < minY) minY = y;
						if (x > maxX) maxX = x;
						if (y > maxY) maxY = y;
					}
				}
			}
			raster = {
				width,
				height,
				encoding: colorSpace,
				corner,
				differentRatio: different / (width * height),
				bbox: maxX < 0 ? null : { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
				uniqueColors: colors.size
			};
		} else {
			raster = { error: `unsupported image stream ${width}x${height} ${colorSpace}/${bits} ${image.length}B` };
		}
	}
	return {
		bytes: raw.length,
		pages: (latin.match(/\/Type\s*\/Page\b/g) || []).length,
		images: (latin.match(/\/Subtype\s*\/Image/g) || []).length,
		raster
	};
}

const session = await api('/auth/login', { method: 'POST', body: { identifier: config.email, password: config.password } });
if (!session.token) throw new Error('dev login failed');
const workspacesPayload = await api('/workspaces?per_page=50', { token: session.token });
const workspaces = Array.isArray(workspacesPayload) ? workspacesPayload : (workspacesPayload?.data ?? []);
const workspaceId = workspaces[0]?.id;
if (!workspaceId) throw new Error('no development workspace for fixtures');

const created = [];
for (const fixture of fixtureDocuments()) {
	const doc = await api('/documents', {
		method: 'POST',
		token: session.token,
		body: { workspace_id: workspaceId, title: fixture.title, diagram_type: 'flowchart' }
	});
	const id = doc?.id ?? doc?.data?.id;
	if (!id) throw new Error(`fixture ${fixture.key} has no id`);
	created.push({ ...fixture, id });
	await api(`/documents/${id}`, { method: 'PUT', token: session.token, body: { content: fixture.content, view: {} } });
}

const { browser } = await launchBrowser();
const evidence = [];
const baseCases = {
	themeDark: { name: 'theme-dark-2x-40', scale: 2, background: 'theme', theme: 'dark', margin: 40 },
	whiteLight: { name: 'white-light-1x-0', scale: 1, background: 'white', theme: 'light', margin: 0 },
	transparentDark: { name: 'transparent-dark-3x-16', scale: 3, background: 'transparent', theme: 'dark', margin: 16 },
	scale4: { name: 'theme-dark-4x-16', scale: 4, background: 'theme', theme: 'dark', margin: 16 }
};
const findFixture = (key) => created.find((fixture) => fixture.key === key);
const scenarios = [
	{ fixture: findFixture('flow17'), item: { ...baseCases.themeDark, formats: ['png', 'jpg', 'webp', 'svg', 'pdf', 'json', 'dsl'] } },
	{ fixture: findFixture('special'), item: { ...baseCases.whiteLight, formats: ['png', 'jpg', 'webp', 'svg', 'pdf'] } },
	{ fixture: findFixture('large'), item: { ...baseCases.transparentDark, formats: ['png', 'svg'] } },
	{ fixture: findFixture('empty'), item: { ...baseCases.themeDark, formats: ['png', 'jpg', 'svg', 'pdf', 'json', 'dsl'] } },
	{ fixture: { key: 'seed', id: config.documentId, content: null }, item: { ...baseCases.scale4, formats: ['png', 'jpg', 'svg'] } }
];
const pageErrors = [];

try {
	for (const { fixture, item } of scenarios) {
			const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
			await context.addCookies([{ name: 'auth_token', value: session.token, url: origin, sameSite: 'Lax' }]);
			await context.addInitScript(({ token, theme }) => {
				localStorage.setItem('auth_token', token);
				localStorage.setItem('user_settings', JSON.stringify({ schemaVersion: 1, theme, autoSave: false }));
			}, { token: session.token, theme: item.theme });
			const page = await context.newPage();
			page.on('pageerror', (error) => pageErrors.push(`${fixture.key}/${item.name}: ${error.message || error}`));
			page.on('console', (message) => {
				if (message.type() === 'error') pageErrors.push(`${fixture.key}/${item.name}: ${message.text()}`);
			});
			const label = `${fixture.key}-${item.name}`;
			try {
				await page.goto(`${origin}/editor/${fixture.id}`, { waitUntil: 'networkidle', timeout: 60000 });
				await page.waitForTimeout(500);
				const domNodes = await page.locator('[data-gradiol-node-id]').count();
				const domEdges = await page.locator('[data-gradiol-edge-id]').count();
				// The export mirrors the active page and visible nodes, i.e. what the
				// canvas actually renders. Counts come from the live DOM by design.
				const model = { nodes: domNodes, edges: domEdges };
				const row = { label, fixture: fixture.key, case: item.name, model, formats: {} };
				if (fixture.key === 'empty') {
					// A failed export intentionally keeps the dialog open. Open it
					// once and click every format card from the same dialog.
					await page.getByTitle('Ekspor Diagram').first().click();
					await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
				}
				for (const format of item.formats) {
					try {
						if (fixture.key === 'empty') {
							let downloaded = false;
							page.once('download', () => { downloaded = true; });
							await page.locator(`[data-testid="editor-export-format-${format}"]`).click();
							await page.waitForTimeout(600);
							row.formats[format] = {
								errorShown: await page.locator('[data-testid="editor-export-error"]').isVisible().catch(() => false),
								downloaded
							};
							continue;
						}
						await page.getByTitle('Ekspor Diagram').first().click();
						await page.locator('[data-testid="editor-export-formats"]').waitFor({ state: 'visible', timeout: 10000 });
						await page.locator('[data-testid="editor-export-scale"]').selectOption(String(item.scale));
						await page.locator('[data-testid="editor-export-background"]').selectOption(item.background);
						await page.locator('[data-testid="editor-export-margin"]').fill(String(item.margin));
						const expectedName = await page.locator('.editor-export-hasil-piksel').textContent().catch(() => null);
						const [download] = await Promise.all([
							page.waitForEvent('download', { timeout: 20000 }),
							page.locator(`[data-testid="editor-export-format-${format}"]`).click()
						]);
						const target = fileURLToPath(new URL(`${label}.${format}`, debugDir));
						await download.saveAs(target);
						let stats = { bytes: readFileSync(target).length };
						if (['png', 'jpg', 'webp'].includes(format)) stats.raster = await rasterStats(page, target);
						if (format === 'svg') stats = { ...stats, ...(await analyzeSvg(page, target)) };
						if (format === 'pdf') stats = { ...stats, ...(await analyzePdf(target)) };
						if (format === 'json') {
							const json = JSON.parse(readFileSync(target, 'utf8'));
							stats.nodes = json.nodes?.length ?? 0;
							stats.edges = json.edges?.length ?? 0;
						}
						if (format === 'dsl') stats.text = readFileSync(target, 'utf8').trim();
						row.formats[format] = { ...stats, expectedName };
					} catch (error) {
						row.formats[format] = { error: String(error.message || error).split('\n')[0].slice(0, 200) };
						if (await page.locator('[data-testid="editor-export-formats"]').isVisible().catch(() => false)) {
							await page.getByRole('button', { name: 'Tutup' }).click().catch(() => {});
						}
					}
				}
				evidence.push(row);
				for (const [format, stats] of Object.entries(row.formats)) {
					if (stats.error) {
						check(`w11.${label}.${format}`, false, stats.error);
						continue;
					}
					if (fixture.key === 'empty') {
						check(`w11.${label}.${format}`, stats.errorShown && !stats.downloaded, JSON.stringify(stats));
						continue;
					}
					if (['png', 'jpg', 'webp'].includes(format)) {
						check(`w11.${label}.${format}`, stats.raster?.differentRatio > 0.005, JSON.stringify(stats.raster));
					} else if (format === 'svg') {
						const ok = !stats.hasVar && !stats.hasNaN && stats.missingRefs?.length === 0
							&& stats.nodeGroups === model.nodes && stats.edgeGroups === model.edges
							&& stats.raster?.differentRatio > 0.005;
						check(`w11.${label}.${format}`, ok, JSON.stringify(stats));
					} else if (format === 'pdf') {
						check(`w11.${label}.${format}`, stats.pages === 1 && stats.raster?.differentRatio > 0.005, JSON.stringify(stats.raster || stats));
					} else if (format === 'json') {
						check(`w11.${label}.${format}`, stats.nodes === model.nodes && stats.edges === model.edges, `${stats.nodes}/${stats.edges}`);
					} else if (format === 'dsl') {
						check(`w11.${label}.${format}`, stats.text.length > 20 && !/NaN|undefined/.test(stats.text), `${stats.text.length} chars`);
					}
				}
			} catch (error) {
				check(`w11.${label}.open`, false, String(error.message || error).split('\n')[0]);
			} finally {
				await context.close();
			}
	}
	check('w11.no-page-errors', pageErrors.length === 0, pageErrors.slice(0, 5).join(' | ') || 'none');
} finally {
	writeFileSync(new URL('w11-export-evidence.json', import.meta.url), `${JSON.stringify(evidence, null, 2)}\n`);
	await browser.close();
	for (const fixture of created) {
		await api(`/documents/${fixture.id}`, { method: 'DELETE', token: session.token }).catch(() => {});
	}
}

const summary = {
	total: checks.length,
	passed: checks.filter((item) => item.status === 'pass').length,
	failed: checks.filter((item) => item.status === 'fail').length,
	checks
};
writeFileSync(new URL('w11-export-results.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`W11 export browser test: ${summary.passed} pass, ${summary.failed} fail`);
if (process.env.E2E_STRICT === '1' && summary.failed > 0) process.exitCode = 1;
