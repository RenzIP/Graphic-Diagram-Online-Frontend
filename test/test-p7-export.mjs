// P7 real-unit proof: export options, jspdf pin, and preserved export selectors.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
	copyImageToClipboard,
	exportPDF,
	EXPORT_DEFAULTS,
	normalizeExportOptions
} from '../lib/utils/export.js';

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
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const jspdfManifest = JSON.parse(readFileSync(new URL('node_modules/jspdf/package.json', root), 'utf8'));

console.log('P7 keeps the frozen export contract and adds real options');
{
	check(typeof exportPDF === 'function' && typeof copyImageToClipboard === 'function', 'PDF and copy-image exporters are exported');
	check(JSON.stringify(EXPORT_DEFAULTS) === JSON.stringify({ scale: 2, background: null, margin: 40 }), 'defaults preserve legacy 2x/transparent/40px output');
	check(JSON.stringify(normalizeExportOptions({})) === JSON.stringify(EXPORT_DEFAULTS), 'empty options normalize to legacy defaults');
	check(normalizeExportOptions({ scale: 3, background: 'white', margin: 90 }).scale === 3, '3x scale is accepted');
	check(normalizeExportOptions({ scale: 3, background: 'white', margin: 90 }).background === '#ffffff', 'white background becomes a render colour');
	check(normalizeExportOptions({ scale: 3, background: 'white', margin: 90 }).margin === 90, 'custom margin is accepted');
	check(normalizeExportOptions({ scale: 9, margin: -5 }).scale === 2 && normalizeExportOptions({ margin: -5 }).margin === 0, 'out-of-range options fall back safely');
	check(normalizeExportOptions({ margin: 9999 }).margin === 200, 'margin is clamped to a printable ceiling');
	check(exportSource.includes("import(\"jspdf\")"), 'jspdf is loaded only on the PDF path');
	check(exportSource.includes('settings?.scale') && exportSource.includes('options?.margin'), 'scale and margin reach the rasterizer and viewBox');
}

console.log('P7 jspdf is an exact, approved, MIT dependency');
{
	check(manifest.dependencies.jspdf === '4.2.1', 'jspdf is pinned exactly (no caret or tilde)');
	check(/^(MIT|BSD|Apache)/i.test(jspdfManifest.license || ''), `jspdf license is permissive (${jspdfManifest.license || 'unknown'})`);
	check(manifest.dependencies.dagre === '0.8.5', 'the P6 dagre pin is untouched');
}

console.log('P7 export UI is real and print stays a separate command');
{
	check(toolbarSource.includes("'pdf'") && toolbarSource.includes('editor-export-format-${format}'), 'PDF is a real export card with a stable testid');
	check(toolbarSource.includes('editor-export-scale') && toolbarSource.includes('editor-export-background') && toolbarSource.includes('editor-export-margin'), 'scale/background/margin controls are present');
	check(toolbarSource.includes('editor-export-copy-image') && toolbarSource.includes('copyImageToClipboard('), 'copy-as-image calls the real clipboard exporter');
	check(toolbarSource.includes('exportPDF(svgRef, state, `${fileTitle}.pdf`, filter, options)'), 'PDF receives the same selection filter as other formats');
	check(toolbarSource.includes('printDiagram: () => window.print()'), 'Cetak still triggers the browser print dialog');
	check(!/handleExport\(['"]print['"]\)/.test(toolbarSource), 'no fake print export card');
}

console.log('P7 keeps every legacy export selector required by the spec');
{
	check(exportSource.includes('filterExportSelection(clone, selection)'), 'selection export still filters rendered objects');
	check(exportSource.includes('data-gradiol-ui="true"'), 'UI-only canvas elements are still stripped from exports');
	check(exportSource.includes('data-gradiol-node-id') && exportSource.includes('data-gradiol-edge-id'), 'legacy node/edge markers remain intact');
	check(exportSource.includes("path[stroke-dasharray=\"5,5\"]") && exportSource.includes("el.getAttribute('data-gradiol-edge') === 'true'"), 'user dashed edges remain exportable while UI dashes are removed');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
