import {
	ARRANGE_TOOLBAR_COMMANDS,
	commandsForGroup,
	getCommand
} from '../lib/editor/commands.js';
import {
	groupSelected,
	hideSelected,
	lockSelected,
	moveSelected,
	stepSelected,
	ungroupSelected
} from '../lib/editor/editorActions.js';
import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { selectionStore } from '../lib/stores/selection.js';
import { getNodeGroupId, isNodeHidden } from '../lib/utils/nodeStyle.js';
import { stepNodeOrder } from '../lib/utils/nodeArrange.js';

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

const node = (id) => ({
	id,
	type: 'process',
	position: { x: 0, y: 0 },
	label: id,
	data: { link: `${id}-link` }
});

console.log('F4b registry reconciliation');
{
	assert(ARRANGE_TOOLBAR_COMMANDS.length === 13, 'toolbar popover carries every F4b command');
	assert(ARRANGE_TOOLBAR_COMMANDS.every((id) => getCommand(id)?.group === 'susun'), 'toolbar ids are real Susun commands');
	const ctx = {
		state: { canStyleNodes: true, canAlign: true, canDistribute: true },
		actions: new Proxy({}, { get: (_, name) => (...args) => [name, ...args] })
	};
	assert(ARRANGE_TOOLBAR_COMMANDS.every((id) => getCommand(id).enabled(ctx)), 'toolbar commands enable for a node selection');
	const edgeOnly = { state: { hasSelection: true, canStyleNodes: false, canAlign: false, canDistribute: false }, actions: {} };
	const visible = commandsForGroup('susun', edgeOnly).map((command) => command.id);
	assert(!visible.includes('arrange.hide') && !visible.includes('arrange.rotate'), 'node-only commands stay hidden for an edge-only selection');
	assert(!visible.includes('arrange.front') && !visible.includes('arrange.stepUp'), 'ordering commands stay hidden for an edge-only selection');
	const legacy = { state: { hasSelection: true, canAlign: true, canDistribute: true }, actions: {} };
	assert(getCommand('arrange.hide').enabled(legacy), 'legacy hasSelection contexts still enable hide');
}

console.log('F4b boundary steps do not create empty undo entries');
{
	const nodes = [node('a'), node('b'), node('c')];
	assert(stepNodeOrder(nodes, 'a', 'down') === nodes, 'bottom boundary keeps the same array');
	assert(stepNodeOrder(nodes, 'c', 'up') === nodes, 'top boundary keeps the same array');
	assert(stepNodeOrder(nodes, 'b', 'up') !== nodes, 'a real step returns a new array');

	historyStore.clear();
	documentStore.clear();
	documentStore.set({ nodes, edges: [] });
	selectionStore.selectNodes(['a']);
	stepSelected('down');
	assert(historyStore.get().canUndo === false, 'a no-op step does not push history');
	assert(documentStore.get().nodes.map((item) => item.id).join(',') === 'a,b,c', 'a no-op step keeps the order');
}

console.log('F4b inspector actions use the document data shape');
{
	historyStore.clear();
	documentStore.clear();
	documentStore.set({ nodes: [node('a'), node('b'), node('c')], edges: [] });
	selectionStore.selectNodes(['a', 'b']);

	assert(groupSelected() === true, 'group applies to the selected nodes');
	const grouped = documentStore.get().nodes;
	assert(getNodeGroupId(grouped[0]) === getNodeGroupId(grouped[1]), 'grouped nodes share one id in node.data');
	assert(getNodeGroupId(grouped[2]) === undefined, 'unselected nodes are untouched');
	assert(grouped.every((item) => !('groupId' in item)), 'groupId is not a top-level field');
	assert(grouped[0].data.link === 'a-link', 'grouping preserves unrelated data');

	assert(hideSelected(true) === true, 'hide applies through the shared action');
	assert(documentStore.get().nodes.slice(0, 2).every(isNodeHidden), 'hidden nodes are marked in data.visual');
	assert(lockSelected(true) === true, 'lock applies through the shared action');
	assert(documentStore.get().nodes[0].locked === true, 'locked is kept at the existing top-level field');

	assert(ungroupSelected() === true, 'ungroup removes the shared id');
	assert(documentStore.get().nodes.slice(0, 2).every((item) => !('groupId' in (item.data ?? {}))), 'ungroup deletes the data key');
	assert(documentStore.get().nodes[0].data.link === 'a-link', 'ungroup keeps unrelated data');
	assert(documentStore.get().nodes[0].data.visual.hidden === true, 'ungroup keeps visual flags');

	const content = toDocumentContent(documentStore.get());
	assert(typeof content.nodes[0].properties.visual.hidden === 'boolean', 'hidden is saved in the existing properties bag');
	const restored = fromApiDocument(content, {});
	assert(isNodeHidden(restored.nodes[0]) === true, 'hidden survives save/load');
	assert(!('hidden' in restored.nodes[0]) && !('visual' in restored.nodes[0]), 'no new top-level node field appears');

	selectionStore.clear();
	documentStore.clear();
	historyStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
