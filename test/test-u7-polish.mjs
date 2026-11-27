import {
	COMMANDS,
	getCommand,
	KEYBOARD_SHORTCUTS,
	commandsForGroup,
	searchCommands
} from '../lib/editor/commands.js';
import {
	arrowStep,
	FOCUSABLE_BUTTON_SELECTOR,
	nextArrowIndex
} from '../lib/editor/keyboardNav.js';
import {
	DEFAULT_UI_PREFERENCES,
	getUIPreference,
	readUIPreferences,
	UI_PREFERENCES_KEY,
	writeUIPreferences
} from '../lib/editor/uiPreferences.js';
import { deriveDiagramShapes } from '../lib/editor/shapeLibrary.js';
import { buildPresetUpdates, STYLE_PRESETS } from '../lib/editor/stylePresets.js';
import { documentStore, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';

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

console.log('U7 palette and cheat sheet read the one command registry');
{
	const ctx = { state: { hasSelection: true, canUndo: true }, actions: {} };
	const all = searchCommands('', ctx);
	assert(getCommand('extra.commandPalette')?.shortcut === 'Ctrl+K', 'palette command advertises Ctrl+K');
	assert(getCommand('help.shortcuts')?.shortcut === '?', 'Bantuan advertises the question-mark shortcut');
	assert(all.some((command) => command.id === 'extra.commandPalette'), 'palette itself comes from the registry');
	assert(all.some((command) => command.id === 'help.shortcuts'), 'cheat-sheet command comes from the registry');
	assert(searchCommands('dsl', ctx).some((command) => command.id === 'extra.editDsl'), 'search finds commands by label');
	assert(searchCommands('Ctrl+K', ctx).some((command) => command.id === 'extra.commandPalette'), 'search finds commands by shortcut');
	assert(searchCommands('Bantuan', ctx).some((command) => command.id === 'help.shortcuts'), 'search finds commands by group');

	const disabledCtx = { state: { hasSelection: false, canUndo: false }, actions: {} };
	assert(searchCommands('Urungkan', disabledCtx).length === 0, 'disabled commands are hidden from the palette');
	assert(commandsForGroup('bantuan', ctx).length === 1, 'Bantuan is no longer an empty menu group');
	assert(KEYBOARD_SHORTCUTS.some((item) => item.shortcut === 'Ctrl+K'), 'canvas shortcuts include the palette key');
	assert(KEYBOARD_SHORTCUTS.some((item) => item.shortcut === '?'), 'canvas shortcuts include the cheat-sheet key');
	const shortcuts = COMMANDS.map((command) => command.shortcut).filter(Boolean);
	assert(new Set(shortcuts).size === shortcuts.length, 'registry shortcuts remain unique');
}

console.log('U7 local preferences serialize without touching the document');
{
	const data = new Map();
	globalThis.localStorage = {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key)
	};
	writeUIPreferences({
		shapePanel: false,
		dslHeight: 320,
		inspectorSections: { isi: false, garis: true },
		recentShapes: ['process']
	});
	const raw = JSON.parse(data.get(UI_PREFERENCES_KEY));
	assert(raw.shapePanel === false && raw.dslHeight === 320, 'chrome values are written to local storage');
	assert(raw.inspectorSections.isi === false && raw.recentShapes[0] === 'process', 'nested and array values survive serialization');
	assert(!('nodes' in raw) && !('edges' in raw) && !('view' in raw), 'no document fields enter preferences');
	assert(readUIPreferences().shapePanel === false, 'preferences are read back with their defaults merged');

	data.set(UI_PREFERENCES_KEY, '{not json');
	assert(JSON.stringify(readUIPreferences()) === JSON.stringify(DEFAULT_UI_PREFERENCES), 'malformed local data falls back to defaults');
	delete globalThis.localStorage;
	assert(getUIPreference('shapePanel') === DEFAULT_UI_PREFERENCES.shapePanel, 'no storage still returns defaults');
}

console.log('U7 "Dalam diagram ini" stays derived from the live document');
{
	const nodes = [
		{ id: 'n1', type: 'process', label: 'A' },
		{ id: 'n2', type: 'decision', label: 'B' },
		{ id: 'n3', type: 'process', label: 'C' }
	];
	documentStore.set({ nodes, edges: [] });
	const shapes = deriveDiagramShapes(documentStore.get().nodes, (type) => `label:${type}`);
	assert(shapes.length === 2, 'one derived entry per distinct shape type');
	assert(shapes[0].count === 2 && shapes[1].count === 1, 'counts follow the live document');
	assert(documentStore.get().nodes[0].label === 'A', 'derivation does not mutate nodes');
	const content = toDocumentContent(documentStore.get());
	assert(!('diagramShapes' in content), 'derived shapes are never saved into the document');
}

console.log('U7 applying a style preset is one undoable batch');
{
	const nodes = [
		{ id: 'n1', type: 'process', label: 'A', position: { x: 0, y: 0 }, style: { fill: '#000000', shadow: true }, data: { notes: 'jaga' } },
		{ id: 'n2', type: 'process', label: 'B', position: { x: 200, y: 0 }, style: { fill: '#111111', shadow: true }, data: { notes: 'juga' } }
	];
	documentStore.set({ nodes, edges: [] });
	historyStore.clear();
	const before = historyStore.get().past.length;
	documentStore.updateNodes(buildPresetUpdates(documentStore.get().nodes, STYLE_PRESETS[0]));
	assert(historyStore.get().past.length === before + 1, 'two nodes share a single history entry');
	const styled = documentStore.get().nodes;
	assert(styled.every((node) => node.style.fill === STYLE_PRESETS[0].style.fill), 'preset fill reaches every selected node');
	assert(styled.every((node) => node.style.shadow === true), 'unrelated style fields are preserved');
	assert(styled.every((node) => typeof node.data.notes === 'string'), 'node data is preserved');
	const restored = historyStore.undo(documentStore.get());
	assert(restored.nodes[0].style.fill === '#000000' && restored.nodes[1].style.fill === '#111111', 'one undo restores both nodes');
}

console.log('U7 arrow navigation wraps inside a focus region');
{
	assert(arrowStep('ArrowRight') === 1 && arrowStep('ArrowLeft') === -1, 'horizontal arrows choose a direction');
	assert(arrowStep('ArrowDown') === 1 && arrowStep('ArrowUp') === -1, 'vertical arrows choose a direction');
	assert(arrowStep('Tab') === 0, 'other keys are left to the browser');
	assert(nextArrowIndex(3, 2, 1) === 0, 'focus wraps from the last button to the first');
	assert(nextArrowIndex(3, 0, -1) === 2, 'focus wraps backwards from the first button');
	assert(nextArrowIndex(0, 0, 1) === null, 'an empty region has no next button');
	assert(FOCUSABLE_BUTTON_SELECTOR.includes('aria-disabled'), 'disabled buttons are skipped');
}

historyStore.clear();
documentStore.clear();

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
