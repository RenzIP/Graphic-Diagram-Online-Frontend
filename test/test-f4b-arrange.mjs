import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import {
	getNodeGroupId,
	getNodeTransform,
	isNodeHidden,
	NODE_PRESERVED_DATA_KEYS,
	NODE_VISUAL_KEYS,
	normalizeNodeVisual,
	normalizeRotation,
	preserveNodeData,
	resolveNodeTransform
} from '../lib/utils/nodeStyle.js';
import { assignGroup, groupMemberIds, removeGroup, stepNodeOrder } from '../lib/utils/nodeArrange.js';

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

console.log('F4b rotation and transform helpers');
{
	assert(normalizeRotation(0) === 0, 'zero rotation is kept');
	assert(normalizeRotation(450) === 90, 'rotation wraps into 0..359');
	assert(normalizeRotation(-30) === 330, 'negative rotation wraps forward');
	assert(normalizeRotation('abc') === undefined, 'invalid rotation has no value');
	assert(resolveNodeTransform({}).rotation === 0, 'missing rotation is neutral');
	assert(resolveNodeTransform({}).flipH === false, 'missing flip is neutral');
	assert(getNodeTransform({}) === undefined, 'neutral transform emits no attribute');
	const node = { data: { visual: { rotation: 450, flipH: true, flipV: false } } };
	const transform = getNodeTransform(node, 120, 60);
	assert(transform.includes('rotate(90)'), 'stored rotation is normalized in the transform');
	assert(transform.includes('scale(-1 1)'), 'horizontal flip is applied to the shape');
	assert(!transform.includes('scale(1 -1)'), 'absent vertical flip stays neutral');
}

console.log('F4b hidden and group helpers');
{
	assert(isNodeHidden({}) === false, 'missing hidden flag is visible');
	assert(isNodeHidden({ data: { visual: { hidden: 'yes' } } }) === false, 'only boolean true hides');
	assert(isNodeHidden({ data: { visual: { hidden: true } } }) === true, 'explicit hidden flag hides');
	assert(getNodeGroupId({ data: { groupId: '' } }) === undefined, 'empty group id is ignored');
	assert(getNodeGroupId({ data: { groupId: 'g1' } }) === 'g1', 'stored group id is read');
	assert(NODE_VISUAL_KEYS.includes('rotation') && NODE_VISUAL_KEYS.includes('hidden'), 'new visual keys are registered');
	assert(NODE_PRESERVED_DATA_KEYS.includes('groupId'), 'group id survives DSL apply');
}

console.log('F4b visual normalization');
{
	const source = { rotation: -30, flipH: 1, hidden: 'yes', unknown: 1 };
	const result = normalizeNodeVisual(source);
	assert(result.rotation === 330, 'rotation is wrapped during normalization');
	assert(result.flipH === true && result.hidden === true, 'transform flags are coerced to booleans');
	assert(!('unknown' in result), 'unknown visual keys are discarded');
	assert(!('flipV' in result), 'absent flip is not written');
	assert(source.rotation === -30, 'normalization does not mutate input');
}

console.log('F4b pure order and group operations');
{
	const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
	const up = stepNodeOrder(nodes, 'b', 'up');
	assert(up.map((node) => node.id).join(',') === 'a,c,b', 'one step up swaps with the next node');
	assert(stepNodeOrder(nodes, 'b', 'down').map((node) => node.id).join(',') === 'b,a,c', 'one step down swaps with the previous node');
	assert(stepNodeOrder(nodes, 'a', 'down').map((node) => node.id).join(',') === 'a,b,c', 'boundary step keeps the order');
	assert(stepNodeOrder(nodes, 'missing', 'up') === nodes, 'unknown id leaves order unchanged');
	assert(nodes.map((node) => node.id).join(',') === 'a,b,c', 'ordering does not mutate input');

	const updates = assignGroup(nodes, 'g1');
	assert(updates.length === 3 && updates.every((update) => update.data.groupId === 'g1'), 'group assigns one shared id');
	assert(nodes.every((node) => node.data === undefined), 'assigning a group does not mutate nodes');
	const untagged = removeGroup([{ id: 'a', data: { groupId: 'g1', link: 'x' } }]);
	assert(!('groupId' in untagged[0].data), 'ungroup removes the field instead of writing null');
	assert(untagged[0].data.link === 'x', 'ungroup keeps unrelated data');
	const members = [{ id: 'a', data: { groupId: 'g1' } }, { id: 'b', data: { groupId: 'g2' } }, { id: 'c' }];
	assert(groupMemberIds(members, 'g1').join(',') === 'a', 'only matching members are selected');
}

console.log('F4b store undo and remote convergence');
{
	const node = (id) => ({ id, type: 'process', position: { x: 0, y: 0 }, label: id, data: { groupId: 'g1', visual: { rotation: 90 } } });
	documentStore.clear();
	documentStore.set({ nodes: [node('a'), node('b'), node('c')], edges: [] });
	documentStore.stepNodeOrder('b', 'up');
	assert(documentStore.get().nodes.map((n) => n.id).join(',') === 'a,c,b', 'store applies one ordering step');
	const previous = historyStore.undo(documentStore.get());
	assert(previous.nodes.map((n) => n.id).join(',') === 'a,b,c', 'one ordering step is one undo');

	documentStore.clear();
	documentStore.set({ nodes: [node('n1')], edges: [] });
	documentStore.clearNodeDataFields('n1', ['groupId']);
	assert(!('groupId' in documentStore.get().nodes[0].data), 'ungroup deletes the local field');
	assert(documentStore.get().nodes[0].data.visual.rotation === 90, 'ungroup keeps visual fields');

	documentStore.updateNodeRemote('n1', { data: { groupId: null, visual: { rotation: 45 } } });
	assert(!('groupId' in documentStore.get().nodes[0].data), 'remote null deletes the group field');
	assert(documentStore.get().nodes[0].data.visual.rotation === 45, 'remote visual update still merges');
	documentStore.clear();
}

console.log('F4b save/load and DSL round-trip');
{
	const stored = {
		id: 'n1',
		type: 'process',
		position: { x: 10, y: 20 },
		label: 'A',
		data: { visual: { rotation: 90, flipH: true, flipV: false, hidden: true }, groupId: 'g1' }
	};
	const content = toDocumentContent({ nodes: [stored], edges: [] });
	assert(content.nodes[0].properties.visual.rotation === 90, 'rotation is written to the existing properties bag');
	assert(content.nodes[0].properties.groupId === 'g1', 'group id is written to the existing properties bag');
	const restored = fromApiDocument(content, {});
	assert(restored.nodes[0].data.visual.flipH === true, 'flip survives reload');
	assert(restored.nodes[0].data.visual.hidden === true, 'hidden survives reload');
	assert(restored.nodes[0].data.groupId === 'g1', 'group id survives reload');
	assert(!('visual' in restored.nodes[0]) && !('groupId' in restored.nodes[0]), 'no new top-level node field appears');
	const preserved = preserveNodeData({ visual: { rotation: 90 }, groupId: 'g1' }, { attributes: [] });
	assert(preserved.visual.rotation === 90 && preserved.groupId === 'g1', 'DSL apply keeps transform and group');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
