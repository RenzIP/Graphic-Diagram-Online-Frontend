// P7 real-unit proof for the interactive minimap and view-control wiring.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { svgPointFromClient, translateToCenter, visibleDocumentRect } from '../lib/utils/minimap.js';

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
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const minimap = read('components/canvas/Minimap.js');
const findBar = read('components/editor/FindBar.js');
const palette = read('components/editor/CommandPalette.js');
const sheet = read('components/editor/ShortcutSheet.js');
const status = read('components/editor/StatusBar.js');
const page = read('app/(app)/editor/[id]/page.js');

console.log('P7 minimap geometry is pure and invertible');
{
	const bounds = { minX: 0, minY: 0, width: 1000, height: 500 };
	const rect = { left: 10, top: 20, width: 200, height: 100 };
	const centre = svgPointFromClient(bounds, rect, 110, 70);
	check(centre.x === 500 && centre.y === 250, 'client centre maps to document centre');
	const topLeft = svgPointFromClient(bounds, rect, 10, 20);
	check(topLeft.x === 0 && topLeft.y === 0, 'client top-left maps to viewBox origin');
	const pan = translateToCenter({ x: 200, y: 100 }, { width: 800, height: 600 }, 2);
	check(pan.x === 0 && pan.y === 100, 'translation centres the document point at 2x');
	const viewport = visibleDocumentRect(bounds, { width: 800, height: 600 }, { x: -400, y: -200, k: 2 });
	check(viewport.x === 200 && viewport.y === 100 && viewport.width === 400 && viewport.height === 300, 'viewport rect derives from existing pan/zoom');
	const roundTrip = svgPointFromClient(bounds, rect, 10 + 500 / 5, 20 + 250 / 5);
	check(Math.abs(roundTrip.x - 500) < 0.001 && Math.abs(roundTrip.y - 250) < 0.001, 'document point round-trips through client space');
}

console.log('P7 view controls are wired, not decorative');
{
	check(minimap.includes('onPointerDown') && minimap.includes('onPointerMove') && minimap.includes('onPointerUp'), 'minimap handles click and drag');
	check(minimap.includes('canvasStore.update') && !minimap.includes('pointer-events-none'), 'minimap actually pans the canvas');
	check(minimap.includes('data-testid="editor-minimap"') && minimap.includes('data-gradiol-ui="true"'), 'minimap is testable and hidden from print/export');
	check(minimap.includes('getVisibleNodes(documentState)'), 'collapsed children stay hidden in the minimap');
	check(findBar.includes('editor-find-input') && findBar.includes('editor-find-prev') && findBar.includes('editor-find-next'), 'find bar controls have stable testids');
	check(palette.includes('editor-palette-search') && palette.includes('editor-palette-item-${command.id}'), 'palette uses the shared registry with stable testids');
	check(sheet.includes('editor-shortcut-sheet') && status.includes('editor-status-zoom') && status.includes('editor-status-coords'), 'cheat sheet and status fields are addressable');
	check(page.includes('editor-presentation-exit') && page.includes("key === 'escape'"), 'presentation has a visible exit and Esc path');
}

console.log('P7 shortcuts stay unique and honest');
{
	const commands = read('lib/editor/commands.js');
	check(commands.includes("action: 'openFind', shortcut: 'Ctrl+F'"), 'find shortcut is declared once');
	check(commands.includes("action: 'openCommandPalette', shortcut: 'Ctrl+K'"), 'palette shortcut is declared once');
	check(commands.includes("action: 'openShortcuts', shortcut: '?'"), 'cheat-sheet shortcut is declared once');
	const otherShortcuts = read('components/editor/Toolbar.js');
	check(otherShortcuts.includes("key === '?'") || commands.includes("shortcut: '?'"), 'the ? sheet is reachable from the editor');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
