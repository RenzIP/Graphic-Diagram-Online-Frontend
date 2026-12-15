// P11: row-by-row inventory guards. New file only; earlier suites are untouched.
import { readFileSync } from 'node:fs';
import { COMMANDS, KEYBOARD_SHORTCUTS, getCommand } from '../lib/editor/commands.js';
import { DEFAULT_PREFERENCES } from '../lib/stores/preferences.js';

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

const root = new URL('../', import.meta.url);
const source = (path) => readFileSync(new URL(path, root), 'utf8');
const toolbar = source('components/editor/Toolbar.js');
const page = source('app/(app)/editor/[id]/page.js');
const sidebar = source('components/editor/Sidebar.js');
const property = source('components/editor/PropertyPanel.js');
const shortsheet = source('components/editor/ShortcutSheet.js');
const layers = source('components/editor/LayersPanel.js');
const ascii = source('components/editor/AsciiImportModal.js');
const duplicateSource = source('lib/editor/duplicateDocument.js');

console.log('P11 command registry covers every docs/CONTROLS.md matrix row');
const required = [
	'file.rename',
	'file.duplicateDocument',
	'edit.selectNodes',
	'edit.selectEdges',
	'edit.clearSelection',
	'edit.editTooltip',
	'edit.editProperties',
	'view.smartGuides',
	'view.statusBar',
	'arrange.rotate90Left',
	'arrange.rotate90Right',
	'extra.templates',
	'help.quickGuide',
	'help.about',
	'extra.settings'
];
for (const id of required) {
	const command = getCommand(id);
	assert(Boolean(command), `${id} is registered`);
	assert(Boolean(command?.ariaLabel?.trim()), `${id} has an accessible name`);
}

console.log('P11 new commands dispatch to real actions');
for (const [id, action] of [
	['file.rename', 'renameDocument'],
	['file.duplicateDocument', 'duplicateDocument'],
	['edit.selectNodes', 'selectNodes'],
	['edit.selectEdges', 'selectEdges'],
	['edit.clearSelection', 'clearSelection'],
	['edit.editTooltip', 'editTooltip'],
	['edit.editProperties', 'editProperties'],
	['view.smartGuides', 'toggleSmartGuides'],
	['view.statusBar', 'toggleStatusBar'],
	['extra.templates', 'openTemplates'],
	['extra.settings', 'openSettings'],
	['help.quickGuide', 'openQuickGuide'],
	['help.about', 'openAbout']
]) {
	let called = null;
	const result = getCommand(id).run({ actions: { [action]: (...args) => { called = args; return true; } } });
	assert(result === true && Array.isArray(called), `${id} calls ${action}`);
}

console.log('P11 90-degree rotations reuse the existing visual update path');
for (const [id, expected] of [['arrange.rotate90Left', -90], ['arrange.rotate90Right', 90]]) {
	let delta = null;
	const result = getCommand(id).run({
		state: { hasSelection: true },
		actions: { rotate: (value) => { delta = value; return true; } }
	});
	assert(result === true && delta === expected, `${id} rotates ${expected} degrees`);
}

console.log('P11 shortcut inventory has a target for every documented row');
for (const id of [
	'palette', 'help', 'dsl', 'find', 'duplicate', 'nudge', 'nudge10', 'editText',
	'cycle', 'cancel', 'undo', 'redo', 'save', 'selectAll', 'cut', 'copy', 'paste',
	'zoomReset', 'delete', 'shapeSearch', 'spacePan', 'wheel', 'middlePan'
]) {
	assert(KEYBOARD_SHORTCUTS.some((item) => item.id === id), `keyboard inventory includes ${id}`);
}
assert(shortsheet.includes('editor-shortcut-${item.id.replace'), 'shortcut rows expose per-id testids');

console.log('P11 view toggles are chrome-only preferences');
assert(DEFAULT_PREFERENCES.smartGuides === true, 'smart guides default on');
assert(DEFAULT_PREFERENCES.statusBarVisible === true, 'status bar defaults on');
assert(!JSON.stringify(DEFAULT_PREFERENCES).includes('document'), 'preferences never describe document fields');
assert(page.includes('preferencesStore.subscribe'), 'status bar follows the preference after mount');
assert(!page.includes('useStore(preferencesStore)'), 'first render stays deterministic for hydration');

console.log('P11 duplicate document reuses the existing save payload');
assert(duplicateSource.includes('buildDocumentSavePayload'), 'duplicate uses the canonical payload');
assert(duplicateSource.includes('documentsApi.create'), 'API documents are copied through the existing endpoint');
assert(duplicateSource.includes('current?.project_id'), 'duplicate keeps project membership');
assert(duplicateSource.includes('isValidDiagramType'), 'duplicate validates the CREATE enum');
assert(!duplicateSource.includes('/documents/new'), 'no new endpoint is invented');

console.log('P11 inventory selectors are present without removing legacy ones');
const selectors = [
	[toolbar, 'editor-header-back'],
	[toolbar, 'editor-header-title'],
	[toolbar, 'editor-header-type-chip'],
	[toolbar, 'editor-save-button'],
	[toolbar, 'editor-export-button'],
	[toolbar, 'editor-toolbar-insert'],
	[toolbar, 'editor-toolbar-undo'],
	[toolbar, 'editor-toolbar-redo'],
	[toolbar, 'editor-toolbar-delete'],
	[toolbar, 'editor-toolbar-select-all'],
	[page, 'onDuplicateDocument'],
	[page, 'statusBarVisible'],
	[sidebar, 'editor-shape-panel'],
	[property, 'editor-format-panel'],
	[property, 'editor-node-tab-${tab}'],
	[layers, 'editor-layers-panel'],
	[ascii, 'editor-ascii-input'],
	[ascii, 'editor-ascii-import']
];
for (const [text, needle] of selectors) {
	assert(text.includes(needle), `selector/source contains ${needle}`);
}
assert(COMMANDS.every((command) => typeof command.run === 'function'), 'registry entries remain runnable');

console.log(`=== ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exitCode = 1;
