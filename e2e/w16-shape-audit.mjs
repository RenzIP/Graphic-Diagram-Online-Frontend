// W16 audit bentuk: seluruh type terdaftar dirender pada ukuran default-nya
// lewat path produksi yang sama (getShapePath + glyph), diukur dengan
// getBBox() di browser sungguhan, lalu ditangkap per kategori.
// Artefak PNG/HTML/JSON tersimpan di e2e/screens/<SHAPE_AUDIT_DIR>/ dan
// git-ignored. Set SHAPE_AUDIT_DIR=shape-audit-before untuk run "sebelum".
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_SHAPE_REGISTRIES } from '../lib/utils/constants.js';
import { getShapeGlyphPath } from '../lib/utils/shapeRegistry.js';
import { getShapePath } from '../lib/utils/shapes.js';
import { getDefaultNodeSize } from '../lib/utils/nodes.js';
import { registeredShapeTypes } from '../lib/utils/shapeCatalog.js';
import { SHAPE_CATEGORY_NAMES } from '../lib/editor/shapeLibrary.js';
import { launchBrowser } from './env.mjs';

const checks = [];
const check = (id, pass, detail = '') => checks.push({ id, status: pass ? 'pass' : 'fail', detail: String(detail).slice(0, 500) });

const dirName = process.env.SHAPE_AUDIT_DIR || 'shape-audit';
const outDir = fileURLToPath(new URL(`./screens/${dirName}/`, import.meta.url));
mkdirSync(outDir, { recursive: true });

// 'blank' dan 'all' hanya alias agregat; audit memakai sebelas pustaka asli.
const CATEGORY_KEYS = Object.keys(ALL_SHAPE_REGISTRIES).filter((key) => Array.isArray(ALL_SHAPE_REGISTRIES[key]) && key !== 'blank' && key !== 'all');
const groups = CATEGORY_KEYS.map((key) => ({
	key,
	name: SHAPE_CATEGORY_NAMES[key] ?? key,
	shapes: ALL_SHAPE_REGISTRIES[key].map((shape) => {
		const { width, height } = getDefaultNodeSize(shape.type);
		return {
			type: shape.type,
			width,
			height,
			path: getShapePath(shape.type, width, height),
			glyph: getShapeGlyphPath(shape.type, width, height) || ''
		};
	})
}));
const total = groups.reduce((sum, group) => sum + group.shapes.length, 0);

const escapeAttr = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Audit bentuk GradiOl</title>
<style>
	body { margin: 0; padding: 24px; background: #ffffff; color: #111827; font: 13px/1.4 system-ui, sans-serif; }
	section { margin-bottom: 32px; }
	h2 { font-size: 15px; margin: 0 0 12px; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; }
	.card { border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px; background: #fafafa; }
	.stage { display: flex; align-items: center; justify-content: center; min-height: 120px; background: #ffffff; border: 1px dashed #e5e7eb; border-radius: 4px; }
	.cap { margin-top: 8px; font-size: 12px; color: #374151; word-break: break-all; }
	.cap b { font-weight: 600; }
	.cap span { color: #6b7280; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
${groups
	.map(
		(group) => `<section id="cat-${group.key}">
<h2>${escapeAttr(group.name)} — ${group.shapes.length} bentuk</h2>
<div class="grid">
${group.shapes
	.map(
		(shape) => `<div class="card" data-card="${escapeAttr(shape.type)}">
<div class="stage">
<svg width="${Math.round(shape.width * scale(shape))}" height="${Math.round(shape.height * scale(shape))}" viewBox="0 0 ${shape.width} ${shape.height}" role="img" aria-label="${escapeAttr(shape.type)}">
<path data-shape="${escapeAttr(shape.type)}" data-w="${shape.width}" data-h="${shape.height}" d="${escapeAttr(shape.path)}" fill="#e8eefc" stroke="#1f2937" stroke-width="1.4" stroke-linejoin="round"/>
${shape.glyph ? `<path d="${escapeAttr(shape.glyph)}" fill="none" stroke="#b45309" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
</svg>
</div>
<div class="cap"><b>${escapeAttr(shape.type)}</b> <span>${shape.width}×${shape.height}</span></div>
</div>`
	)
	.join('\n')}
</div>
</section>`
	)
	.join('\n')}
</body>
</html>`;

function scale(shape) {
	return Math.min(2.4, Math.max(1.2, 160 / Math.max(shape.width, shape.height)));
}

const htmlPath = `${outDir}index.html`;
writeFileSync(htmlPath, html, 'utf8');

const { browser } = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(String(error).slice(0, 200)));
await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'load', timeout: 60000 });

const measured = await page.$$eval('[data-shape]', (nodes) =>
	nodes.map((node) => {
		const box = node.getBBox();
		return {
			type: node.getAttribute('data-shape'),
			w: Number(node.getAttribute('data-w')),
			h: Number(node.getAttribute('data-h')),
			x: box.x,
			y: box.y,
			width: box.width,
			height: box.height
		};
	})
);

check('w16.jumlah', measured.length === total, `${measured.length}/${total} path terukur`);
const uniqueCovered = new Set(measured.map((box) => box.type));
check('w16.cakupan', uniqueCovered.size === registeredShapeTypes().length, `${uniqueCovered.size}/${registeredShapeTypes().length} type terdaftar tercakup`);
const TOLERANCE = 0.5;
const overflowing = measured.filter(
	(box) => box.x < -TOLERANCE || box.y < -TOLERANCE || box.x + box.width > box.w + TOLERANCE || box.y + box.height > box.h + TOLERANCE
);
check('w16.bbox', overflowing.length === 0, overflowing.length ? JSON.stringify(overflowing.slice(0, 8)) : `${measured.length} bbox muat di ukuran default (toleransi ${TOLERANCE}px)`);
const empty = measured.filter((box) => !(box.width > 0) || !(box.height > 0));
check('w16.kosong', empty.length === 0, empty.length ? JSON.stringify(empty.slice(0, 8)) : 'tidak ada path kosong');
check('w16.tanpa-error', pageErrors.length === 0, pageErrors.join(' | ') || 'tanpa page error');

const shots = [];
for (const group of groups) {
	const file = `${outDir}${group.key}.png`;
	await page.locator(`#cat-${group.key}`).screenshot({ path: file });
	shots.push(`${dirName}/${group.key}.png`);
}
check('w16.tangkapan', shots.length === groups.length, `${shots.length} tangkapan layar tersimpan di e2e/screens/${dirName}/`);

await browser.close();

const failed = checks.filter((item) => item.status === 'fail');
for (const item of checks) console.log(item.status === 'pass' ? `ok - ${item.id}: ${item.detail}` : `FAIL ${item.id}: ${item.detail}`);
writeFileSync(new URL('./w16-shape-audit-results.json', import.meta.url), JSON.stringify({ dir: dirName, checks, overflowing, shots }, null, '\t'), 'utf8');
console.log(`W16 shape audit: ${checks.length - failed.length} pass, ${failed.length} fail`);
if (failed.length > 0) process.exitCode = 1;
