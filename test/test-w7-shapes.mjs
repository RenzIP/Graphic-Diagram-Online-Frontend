// W7c: the shape panel has one payload contract for library, diagram, tool and
// scratchpad drags, while the old P3/U3 source contracts remain untouched.
import { readFileSync } from 'node:fs';
import { buildScratchpadEntry, buildShapeDragPayload, normalizeScratchpad } from '../lib/editor/shapeLibrary.js';
import { getDefaultNodeSize } from '../lib/utils/nodes.js';

let passed = 0;
let failed = 0;
function assert(condition, message) {
	if (condition) {
		passed += 1;
		console.log('  ok -', message);
	} else {
		failed += 1;
		console.error('  NOT OK -', message);
	}
}

console.log('W7c one payload contract for every drag source');
{
	const shape = { type: 'lifeline', label: 'Lifeline' };
	const size = getDefaultNodeSize(shape.type);
	const plain = JSON.parse(buildShapeDragPayload(shape, size));
	assert(plain.type === 'lifeline' && plain.label === 'Lifeline' && plain.width === 60 && plain.height === 140, 'library payload keeps the tuned 60x140 lifeline box');
	assert(!('style' in plain) && !('data' in plain), 'ordinary library payload has no scratchpad-only fields');

	const saved = normalizeScratchpad([buildScratchpadEntry({
		id: 'node-1',
		type: 'lifeline',
		label: 'Lifeline',
		width: 84,
		height: 156,
		style: { fill: '#123456' },
		data: { note: 'dari kanvas' },
		position: { x: 10, y: 20 }
	})])[0];
	const savedSize = { width: saved.width ?? getDefaultNodeSize(saved.type).width, height: saved.height ?? getDefaultNodeSize(saved.type).height };
	const scratch = JSON.parse(buildShapeDragPayload(saved, savedSize));
	assert(scratch.width === 84 && scratch.height === 156, 'scratchpad payload keeps the captured size instead of resetting to the registry default');
	assert(scratch.style?.fill === '#123456' && scratch.data?.note === 'dari kanvas', 'scratchpad payload preserves the saved style/data snapshot');
	assert(!('id' in scratch) && !('position' in scratch), 'scratchpad payload still carries no node id or position');

	const fallback = normalizeScratchpad([{ type: 'process', label: 'Proses' }])[0];
	const fallbackPayload = JSON.parse(buildShapeDragPayload(fallback, getDefaultNodeSize(fallback.type)));
	assert(fallbackPayload.width === getDefaultNodeSize('process').width && fallbackPayload.height === getDefaultNodeSize('process').height, 'missing scratchpad dimensions fall back to getDefaultNodeSize');
}

console.log('W7c panel markup keeps legacy guards and adds consistent drag sources');
{
	const sidebar = readFileSync(new URL('../components/editor/Sidebar.js', import.meta.url), 'utf8');
	const scratchpad = readFileSync(new URL('../components/editor/ShapeScratchpad.js', import.meta.url), 'utf8');
	const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');

	assert(sidebar.includes('getViewportCenterPoint(getDefaultNodeSize(type), canvasStore.get(), viewport)'), 'P3 click path guard is unchanged');
	assert(sidebar.includes('return { left: 0, top: 0, width: rect.width, height: rect.height };'), 'P3 viewport-origin guard is unchanged');
	assert(sidebar.includes('buildShapeDragPayload(shape, size)'), 'P3 tuned-size payload guard is unchanged');
	assert(sidebar.includes('aria-label="Panel Bentuk"'), 'sidebar keeps its accessible name');
	assert(sidebar.includes('<h3 className="editor-section-label">Bentuk</h3>') && !sidebar.includes('>SHAPES<'), 'panel heading is no longer mixed English');

	assert(sidebar.includes('data-testid="editor-category-diagram"') && sidebar.includes('data-testid={`editor-shape-diagram-${shape.type}`}'), 'in-diagram shapes have a stable section and button test id');
	const tunedPayloadCalls = sidebar.split('buildShapeDragPayload(shape, size)').length - 1;
	assert(tunedPayloadCalls >= 2, 'library and in-diagram shapes share the same tuned payload helper');
	assert(sidebar.includes('title={`${shape.label} — ${size.width} × ${size.height} px (${shape.count} di dokumen)`}'), 'in-diagram shapes show their real size alongside the document count');
	assert(sidebar.includes('data-testid="editor-category-tools"') && sidebar.includes('data-testid="editor-shape-tools-text"'), 'tool shapes have a stable section and button test id');
	assert(sidebar.includes("buildShapeDragPayload({ type: 'text', label: 'Teks' }, getDefaultNodeSize('text'))"), 'tool shape uses the same payload helper');
	assert(scratchpad.includes("import { buildShapeDragPayload } from '../../lib/editor/shapeLibrary.js';") && scratchpad.includes('buildShapeDragPayload(item, dragSize)'), 'scratchpad no longer builds a bespoke JSON payload');
	assert(scratchpad.includes('data-testid="editor-category-scratchpad"') && scratchpad.includes('data-testid={`editor-shape-scratchpad-${item.type}-${index}`}'), 'scratchpad has stable section and button test ids');

	const scratchAt = sidebar.indexOf('<ShapeScratchpad');
	const diagramAt = sidebar.indexOf('data-testid="editor-category-diagram"');
	const toolsAt = sidebar.indexOf('data-testid="editor-category-tools"');
	const librariesAt = sidebar.indexOf('libraryKeys.map((catKey) =>');
	assert(scratchAt >= 0 && scratchAt < diagramAt && diagramAt < toolsAt && toolsAt < librariesAt, 'sections follow one order: scratchpad, diagram, tools, libraries');

	assert(/editor-category:first-child\s*\{[^}]*border-top:\s*1px solid var\(--border\)/.test(css), 'the first shape section gets a top divider');
	assert(/editor-shape-grid\s*\{[^}]*align-content:\s*start/.test(css), 'shape grids align their rows consistently');
	assert(/editor-shape-button\s*\{[^}]*min-width:\s*0;[^}]*min-height:\s*4rem/.test(css), 'shape buttons cannot widen the grid');
	assert(/editor-shape-label\s*\{[^}]*line-height:\s*1\.25/.test(css), 'shape labels share a stable line box');
}

console.log(`W7c shape panel: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exitCode = 1;
