import { documentStore, fromApiDocument } from '../lib/stores/document.js';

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

const node = { id: 'n1', type: 'process', position: { x: 0, y: 0 }, label: 'Node' };
const edge = { id: 'e1', source: 'n1', target: 'n1', type: 'default' };

console.log('Duplicate ids are deduplicated on load');
{
	const loaded = fromApiDocument(
		{ nodes: [node, { ...node, label: 'Duplicate' }], edges: [edge, { ...edge, label: 'Duplicate' }] },
		{}
	);
	assert(loaded.nodes.length === 1, 'duplicate node id keeps one node');
	assert(loaded.nodes[0].label === 'Node', 'first loaded node wins');
	assert(loaded.edges.length === 1, 'duplicate edge id keeps one edge');
	assert(loaded.edges[0].label === undefined, 'first loaded edge wins');
}

console.log('Remote add is idempotent');
{
	documentStore.clear();
	documentStore.addNodeRemote(node);
	documentStore.addNodeRemote({ ...node, label: 'Duplicate' });
	assert(documentStore.get().nodes.length === 1, 'echoed node_added does not append twice');
	assert(documentStore.get().nodes[0].label === 'Node', 'existing node is not overwritten');

	documentStore.addEdgeRemote(edge);
	documentStore.addEdgeRemote({ ...edge, label: 'Duplicate' });
	assert(documentStore.get().edges.length === 1, 'echoed edge_added does not append twice');
	assert(documentStore.get().edges[0].label === undefined, 'existing edge is not overwritten');
	documentStore.clear();
}

console.log('Whole-document replace is deduplicated');
{
	documentStore.replaceRemote({
		nodes: [node, { ...node, label: 'Duplicate' }],
		edges: [edge, { ...edge, label: 'Duplicate' }]
	});
	assert(documentStore.get().nodes.length === 1, 'replaceRemote keeps one node per id');
	assert(documentStore.get().edges.length === 1, 'replaceRemote keeps one edge per id');
	documentStore.clear();
}

console.log('Raw set (local draft/template) is deduplicated');
{
	documentStore.set({
		nodes: [node, { ...node, label: 'Duplicate' }],
		edges: [edge, { ...edge, label: 'Duplicate' }]
	});
	assert(documentStore.get().nodes.length === 1, 'set keeps one node per id');
	assert(documentStore.get().edges.length === 1, 'set keeps one edge per id');
	documentStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
