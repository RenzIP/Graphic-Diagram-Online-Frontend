import {
	contextMenuIds,
	getCommand,
	commandsForGroup,
	runCommand,
	searchCommands
} from '../lib/editor/commands.js';
import {
	DEFAULT_UI_PREFERENCES,
	getUIPreference,
	normalizeLayoutType,
	readUIPreferences,
	UI_PREFERENCES_KEY,
	writeUIPreferences
} from '../lib/editor/uiPreferences.js';
import { applyAutoLayout } from '../lib/editor/editorActions.js';
import { AUTO_LAYOUT_TYPES } from '../lib/utils/autoLayout.js';
import { createTemplateState, TEMPLATE_GALLERY } from '../lib/utils/templateGallery.js';
import { parseDSL } from '../lib/dsl/parser.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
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

const node = (id, x, y) => ({
	id,
	type: 'process',
	label: id,
	position: { x, y },
	width: 120,
	height: 60,
	data: { visual: { rotation: 15 }, notes: `${id}-note` }
});

console.log('F5 layout choice is browser-local chrome');
{
	const data = new Map();
	globalThis.localStorage = {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		removeItem: (key) => data.delete(key)
	};
	assert(DEFAULT_UI_PREFERENCES.layoutType === 'hierarchical-tb', 'default layout matches the dispatcher fallback');
	assert(normalizeLayoutType('tidy') === 'tidy', 'a valid stored layout is kept');
	assert(normalizeLayoutType('stale') === DEFAULT_UI_PREFERENCES.layoutType, 'an unknown layout falls back');
	assert(normalizeLayoutType(null, 'tree') === 'tree', 'a caller fallback is honoured');

	writeUIPreferences({ layoutType: 'hierarchical-lr' });
	assert(getUIPreference('layoutType') === 'hierarchical-lr', 'selection survives a local round-trip');
	const raw = JSON.parse(data.get(UI_PREFERENCES_KEY));
	assert(!('nodes' in raw) && !('edges' in raw) && !('view' in raw), 'no document fields enter chrome storage');
	assert(readUIPreferences().dslHeight === DEFAULT_UI_PREFERENCES.dslHeight, 'other preferences keep their defaults');

	data.set(UI_PREFERENCES_KEY, '{not json');
	assert(normalizeLayoutType(getUIPreference('layoutType')) === 'hierarchical-tb', 'malformed storage falls back safely');
	delete globalThis.localStorage;
}

console.log('F5 menu, palette and context menu share the gated command');
{
	const calls = [];
	const ctx = {
		state: { nodeCount: 2 },
		actions: new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return true; } })
	};
	const command = getCommand('arrange.autoLayout');
	assert(command?.label === 'Tata letak otomatis', 'the shared command keeps its label');
	assert(contextMenuIds('canvas').includes('arrange.autoLayout'), 'canvas context menu uses the same command id');
	assert(searchCommands('tata letak', ctx).some((item) => item.id === 'arrange.autoLayout'), 'palette finds it by label');
	assert(runCommand('arrange.autoLayout', ctx) === true, 'the command runs through the injected action');
	assert(calls.length === 1 && calls[0][0] === 'autoLayout' && calls[0].length === 1, 'the toolbar closure supplies the chosen layout type');
	assert(runCommand('file.templates', ctx) === true && calls[1][0] === 'openTemplates', 'template command uses the same registry path');
	assert(AUTO_LAYOUT_TYPES.every((option) => normalizeLayoutType(option.value) === option.value), 'every advertised option is accepted');

	const empty = { ...ctx, state: { nodeCount: 0 } };
	const single = { ...ctx, state: { nodeCount: 1 } };
	assert(!command.enabled(empty) && !command.enabled(single), 'auto layout is hidden when it cannot do anything');
	assert(searchCommands('tata letak', empty).length === 0, 'palette does not advertise a no-op');
	assert(!commandsForGroup('susun', single).some((item) => item.id === 'arrange.autoLayout'), 'menu hides it too');
	assert(command.enabled({ state: {} }), 'older callers without nodeCount keep working');
}

console.log('F5 applies through the existing store path with one undo');
{
	const original = [node('a', 0, 0), node('b', 900, 900), node('c', -400, 300)];
	const edges = [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }];
	documentStore.clear();
	documentStore.set({
		nodes: original.map((item) => ({ ...item, data: { ...item.data } })),
		edges: edges.map((edge) => ({ ...edge }))
	});
	historyStore.clear();
	const before = historyStore.get().past.length;
	assert(applyAutoLayout('hierarchical-lr') === true, 'registry action applies the layout');
	assert(historyStore.get().past.length === before + 1, 'all positions share one history entry');
	const arranged = documentStore.get().nodes;
	assert(arranged[0].position.x < arranged[1].position.x && arranged[1].position.x < arranged[2].position.x, 'chosen direction is honoured');
	assert(arranged.every((item) => item.data.notes === `${item.id}-note` && item.data.visual.rotation === 15), 'data and visual rotation survive');
	assert(arranged.every((item) => item.width === 120 && item.height === 60 && item.type === 'process'), 'stored geometry and type survive');
	const restored = historyStore.undo(documentStore.get());
	assert(restored.nodes[0].position.x === 0 && restored.nodes[1].position.x === 900, 'one undo restores every position');

	const content = toDocumentContent(documentStore.get());
	assert(!('layoutType' in content) && content.nodes.every((item) => !('layoutType' in item)), 'no new document or node field is written');
	assert(fromApiDocument(content, {}).nodes.length === 3, 'save/load round-trip still works');
	const serialized = serializeToText(documentStore.get(), 'flowchart', 'F5');
	assert(parseDSL(serialized).nodes.length === 3, 'layout changes keep the DSL in sync');

	const template = createTemplateState(TEMPLATE_GALLERY[0].id);
	assert(template !== null && template.nodes.length > 0, 'gallery template can be applied');
	documentStore.replaceDocument(template);
	assert(historyStore.get().canUndo === true, 'template replacement is one undoable step');
	assert(!('layoutType' in toDocumentContent(documentStore.get())), 'templates do not add chrome fields');
	documentStore.clear();
	historyStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
