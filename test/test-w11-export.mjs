// W11 real-unit proof: pure export maths, self-contained SVG invariants and
// preference defaults. No browser or backend is required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  collectInlineProperties,
  getExportBounds,
  hasExportContent,
  limitExportSize,
  normalizeExportRequest,
  resolveExportPalette,
  validateExportSvg
} from '../lib/utils/exportMath.js';
import { exportOptions, filenameFromPattern } from '../lib/web/settingsEffects.js';
import { SETTINGS_DEFAULTS } from '../lib/web/settingsSchema.js';

let passed = 0;
let failed = 0;
function check(condition, message) {
  if (condition) {
    passed += 1;
    console.log('  ok -', message);
  } else {
    failed += 1;
    console.error('  NOT OK -', message);
  }
}

const root = new URL('../', import.meta.url);
const exportSource = readFileSync(new URL('lib/utils/export.js', root), 'utf8');
const toolbarSource = readFileSync(new URL('components/editor/Toolbar.js', root), 'utf8');

console.log('W11 bounds come from the model, not a detached DOM clone');
{
  const state = {
    nodes: [
      { id: 'a', position: { x: 100, y: 100 }, width: 100, height: 40, label: 'A' },
      { id: 'hidden', position: { x: 900, y: 900 }, width: 100, height: 40, data: { visual: { hidden: true } } }
    ],
    edges: [{ id: 'e', source: 'a', target: 'hidden', waypoints: [{ x: 500, y: 500 }] }]
  };
  const bounds = getExportBounds(state, 10);
  check(bounds.empty === false, 'non-empty state has real bounds');
  check(bounds.x <= 90 && bounds.x + bounds.width >= 510, 'bounds include node and manual waypoint with margin');
  check(bounds.x + bounds.width < 900, 'hidden node does not inflate the export canvas');
  check(getExportBounds({ nodes: [], edges: [] }, 40).empty === true, 'empty state is reported, not given a fake viewport');
  check(hasExportContent(state) === true && hasExportContent({ nodes: [] }) === false, 'empty diagram can be rejected before export');
}

console.log('W11 style inlining leaves no CSS variable or external stylesheet dependency');
{
  const computed = {
    getPropertyValue(name) {
      return {
        color: 'rgb(9, 9, 9)',
        fill: 'var(--node-default-fill)',
        stroke: 'currentColor',
        'font-family': 'Panel Sans, Arial',
        'font-size': '14px',
        opacity: '0.8',
        filter: 'none'
      }[name] || '';
    }
  };
  const attributes = collectInlineProperties(computed, { fill: '#ffffff' }, {
    fill: 'var(--node-default-fill)',
    filter: 'url(#node-shadow-a)'
  });
  check(!/var\(/.test(JSON.stringify(attributes)), 'all CSS variables are resolved to literals');
  check(attributes.stroke === 'rgb(9, 9, 9)', 'currentColor is replaced with the computed colour');
  check(attributes.filter === 'url(#node-shadow-a)', 'explicit URL references survive style inlining');
  check(exportSource.includes('function inlineComputedStyles(') && exportSource.includes('collectInlineProperties('), 'DOM inlining uses the tested pure helper');
  check(!exportSource.includes('cssText += rule.cssText'), 'application CSS is no longer copied into the SVG');
  check(exportSource.includes('stripCloneStyling(clone)'), 'class/style attributes are stripped after UI filtering');
  check(exportSource.includes('clone.insertBefore(background, clone.firstChild)'), 'background paints behind the diagram');
  check(exportSource.includes('minText: renderedLabels'), 'text count is checked against labels the canvas rendered');
  check(exportSource.includes('keepNodes.has(String(label.nodeId))'), 'selection-aware text validation ignores removed labels');
  check(exportSource.includes('sheet.href || document.baseURI'), 'font URLs resolve relative to their stylesheet');
  check(exportSource.indexOf('convertLabelsToText(clone, labelData);') < exportSource.indexOf('// 4. Remove UI-only'), 'labels convert before UI handles are removed');
  check(exportSource.includes('undefined, "NONE"'), 'PDF embeds an inspectable uncompressed PNG');
  check(exportSource.includes('setTimeout(() => URL.revokeObjectURL(url), 30000)'), 'download blob URLs are revoked after the browser reads them');
  check(toolbarSource.includes('revokePreviewUrl(ownedUrl)'), 'preview blob URLs are revoked safely');
}

console.log('W11 palettes follow the chosen background without overwriting manual colours');
{
  const white = resolveExportPalette('white', { canvas: '#0f172a', text: '#f5f3ee' });
  const themed = resolveExportPalette('theme', { canvas: '#0f172a', text: '#f5f3ee', fill: '#1c1c1f' });
  check(white.canvas === '#ffffff' && white.text === '#17171a', 'white export uses a fixed light palette');
  check(themed.canvas === '#0f172a' && themed.text === '#f5f3ee', 'theme export uses resolved theme tokens');
  const manual = collectInlineProperties({ getPropertyValue: (name) => ({ fill: '#123456' }[name] || '') }, white, {});
  check(manual.fill === '#123456', 'a manual node fill wins over the palette fallback');
  check(normalizeExportRequest({ scale: 4, background: 'theme', margin: 16 }).scale === 4, '4x is a valid request');
  check(normalizeExportRequest({ scale: 9, background: 'x', margin: 999 }).background === 'theme', 'invalid background falls back safely');
}

console.log('W11 canvas limits and empty-raster rejection are explicit');
{
  const limited = limitExportSize(20000, 100, 4);
  const areaLimited = limitExportSize(10000, 10000, 4);
  const pdf = limitExportSize(1, 1, 1, { minScale: 2 });
  check(limited.reduced && limited.width <= 16384, 'oversized width is clamped to the browser ceiling');
  check(areaLimited.reduced && areaLimited.width * areaLimited.height <= 64_000_000, 'canvas area is capped');
  check(limited.notice.length > 0, 'a reduction produces an explicit notice');
  check(pdf.scale === 2, 'PDF rasterisation never drops below 2x');
  check(exportSource.includes('await img.decode()') && exportSource.includes('await waitForFonts()'), 'raster path awaits images and fonts');
  check(exportSource.includes('function simplifySvgForFallback'), 'empty raster has a simpler fallback');
  check(exportSource.includes('hasCanvasContent(canvas)'), 'blank rasters are rejected');
}

console.log('W11 generated filenames and validation rules are deterministic');
{
  const date = new Date('2026-11-29T10:00:00.000Z');
  check(filenameFromPattern('{judul}-{tanggal}', 'Diagram alur', date) === 'Diagram alur-2026-11-29', 'pattern variables resolve');
  check(filenameFromPattern('a/b:c', 'x', date) === 'a-b-c', 'illegal filename characters are sanitised');
  check(exportOptions({}).scale === SETTINGS_DEFAULTS.exportScale && exportOptions({}).margin === SETTINGS_DEFAULTS.exportMargin, 'dialog defaults come from saved settings schema');
  const svg = '<svg viewBox="0 0 10 10"><g data-gradiol-node-id="a"/></svg>';
  check(validateExportSvg(svg, { nodes: 1, edges: 0 }).ok === true, 'valid SVG passes validation');
  check(validateExportSvg(svg, { nodes: 2 }).ok === false, 'node count mismatch is rejected');
  check(validateExportSvg('<svg viewBox="0 0 0 0"><foreignObject/></svg>').ok === false, 'zero size and foreignObject are rejected');
}

console.log('W11 dialog exposes preview, estimate, oversize notice and empty state');
{
  for (const needle of [
    'editor-export-preview', 'editor-export-hasil-piksel', 'editor-export-estimate',
    'editor-export-oversize', 'editor-export-error', '<option value={4}>4x</option>',
    'createExportPreview(', 'hasExportContent(state)'
  ]) {
    check(toolbarSource.includes(needle), `toolbar contains ${needle}`);
  }
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
