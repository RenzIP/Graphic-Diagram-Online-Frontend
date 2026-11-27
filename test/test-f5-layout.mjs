import { documentStore, fromApiDocument, toDocumentContent } from '../lib/stores/document.js';
import { historyStore } from '../lib/stores/history.js';
import { autoLayout, AUTO_LAYOUT_TYPES } from '../lib/utils/autoLayout.js';
import { createTemplateState, TEMPLATE_GALLERY } from '../lib/utils/templateGallery.js';
import { DIAGRAM_TEMPLATES } from '../lib/utils/templates.js';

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

const node = (id, x, y, width = 120, height = 60) => ({
	id,
	type: 'process',
	position: { x, y },
	label: id,
	width,
	height,
	data: { visual: { rotation: 0 }, notes: `${id}-note` }
});

const chain = [node('a', 0, 0), node('b', 900, 900), node('c', -400, 300)];
const chainEdges = [{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }];
const ids = (nodes) => nodes.map((item) => item.id).join(',');

console.log('F5 auto layout is pure and preserves data');
{
	const before = JSON.stringify(chain);
	const result = autoLayout(chain, chainEdges, 'hierarchical-tb');
	assert(JSON.stringify(chain) === before, 'input nodes are not mutated');
	assert(JSON.stringify(chainEdges) === JSON.stringify([{ id: 'e1', source: 'a', target: 'b' }, { id: 'e2', source: 'b', target: 'c' }]), 'edges are not mutated');
	assert(ids(result) === 'a,b,c', 'node order and identity survive the layout');
	assert(result.every((item) => item.data.notes === `${item.id}-note`), 'non-position data survives the layout');
	assert(result.every((item) => item.width === 120 && item.height === 60 && item.type === 'process'), 'stored geometry and type survive the layout');
	assert(result.every((item) => Number.isFinite(item.position.x) && Number.isFinite(item.position.y)), 'every node receives a finite position');
}

console.log('F5 hierarchical and tree layouts');
{
	const tb = autoLayout(chain, chainEdges, 'hierarchical-tb');
	assert(tb[0].position.y < tb[1].position.y && tb[1].position.y < tb[2].position.y, 'top-to-bottom follows edge direction');
	const lr = autoLayout(chain, chainEdges, 'hierarchical-lr');
	assert(lr[0].position.x < lr[1].position.x && lr[1].position.x < lr[2].position.x, 'left-to-right follows edge direction');
	assert(autoLayout(chain, chainEdges, 'tb').every((item, i) => item.position.y === tb[i].position.y), 'tb alias matches the canonical type');
	assert(autoLayout(chain, chainEdges, 'lr').every((item, i) => item.position.x === lr[i].position.x), 'lr alias matches the canonical type');
	const tree = autoLayout(chain, chainEdges, 'tree');
	assert(tree[0].position.y <= tree[1].position.y && tree[1].position.y <= tree[2].position.y, 'tree respects depth');
	assert(new Set(tree.map((item) => item.position.y)).size === 3, 'each tree level has its own row');
}

console.log('F5 radial, circular and tidy layouts');
{
	const radial = autoLayout(chain, chainEdges, 'radial');
	assert(new Set(radial.map((item) => `${item.position.x},${item.position.y}`)).size === 3, 'radial assigns distinct coordinates');
	const circular = autoLayout(chain, chainEdges, 'circular');
	assert(new Set(circular.map((item) => `${item.position.x},${item.position.y}`)).size === 3, 'circular assigns distinct coordinates');
	const tidy = autoLayout(chain, chainEdges, 'tidy');
	const positions = tidy.map((item) => `${item.position.x},${item.position.y}`);
	assert(new Set(positions).size === 3, 'tidy assigns distinct coordinates');
	assert(tidy.every((item) => Number.isInteger(item.position.x) && Number.isInteger(item.position.y)), 'tidy snaps to integer coordinates');
	const cycle = [node('x', 0, 0), node('y', 0, 0)];
	const cyclicEdges = [{ id: 'c1', source: 'x', target: 'y' }, { id: 'c2', source: 'y', target: 'x' }];
	assert(autoLayout(cycle, cyclicEdges, 'hierarchical-tb').length === 2, 'cycles do not stall hierarchical layout');
	assert(autoLayout(cycle, cyclicEdges, 'tree').length === 2, 'cycles do not stall tree layout');
}

console.log('F5 dispatcher edge cases');
{
	assert(AUTO_LAYOUT_TYPES.length >= 6, 'gallery exposes every canonical layout type');
	assert(AUTO_LAYOUT_TYPES.every((option) => Array.isArray(autoLayout(chain, chainEdges, option.value))), 'each advertised type is handled');
	const fallback = autoLayout(chain, chainEdges, 'hierarchical-tb');
	assert(autoLayout(chain, chainEdges, 'unknown').every((item, i) => item.position.y === fallback[i].position.y), 'unknown type falls back to hierarchical top-to-bottom');
	const single = [node('only', 10, 20)];
	assert(autoLayout(single, [], 'tree') === single, 'single node is returned untouched');
	assert(autoLayout([], [], 'tree').length === 0, 'empty document stays empty');
}

console.log('F5 template gallery uses the static registry without mutating it');
{
	const registryBefore = JSON.stringify(DIAGRAM_TEMPLATES);
	assert(TEMPLATE_GALLERY.length === Object.keys(DIAGRAM_TEMPLATES).length, 'gallery lists every registered template');
	assert(TEMPLATE_GALLERY.every((item) => item.nodeCount === DIAGRAM_TEMPLATES[item.id].nodes.length), 'gallery reports node counts from the registry');
	assert(createTemplateState('flowchart') !== DIAGRAM_TEMPLATES.flowchart, 'applying a template returns a copy');
	const copy = createTemplateState('flowchart');
	copy.nodes[0].position.x = -999;
	assert(DIAGRAM_TEMPLATES.flowchart.nodes[0].position.x !== -999, 'editing a copy does not mutate the registry');
	assert(createTemplateState('missing') === null, 'unknown template id is rejected');
	assert(JSON.stringify(DIAGRAM_TEMPLATES) === registryBefore, 'registry stays byte-identical');
}

console.log('F5 store apply, undo and persistence');
{
	documentStore.clear();
	documentStore.set({ nodes: chain.map((item) => ({ ...item, data: { ...item.data } })), edges: chainEdges.map((edge) => ({ ...edge })) });
	const arranged = autoLayout(documentStore.get().nodes, documentStore.get().edges, 'hierarchical-lr');
	documentStore.updateNodes(arranged.map((item) => ({ id: item.id, data: { position: item.position } })));
	assert(documentStore.get().nodes[0].position.x < documentStore.get().nodes[1].position.x, 'store applies the layout through updateNodes');
	const previous = historyStore.undo(documentStore.get());
	assert(previous.nodes[0].position.x === chain[0].position.x, 'an auto layout step is one undo');

	const template = createTemplateState('flowchart');
	documentStore.replaceDocument(template);
	assert(documentStore.get().nodes.length === DIAGRAM_TEMPLATES.flowchart.nodes.length, 'template replaces the whole document');
	assert(historyStore.get().canUndo === true, 'template application can be undone');
	const content = toDocumentContent(documentStore.get());
	assert(content.nodes.every((item) => !('visual' in item) && !('rotation' in item)), 'save writes only the existing properties bag');
	const restored = fromApiDocument(content, {});
	assert(restored.nodes.length === content.nodes.length, 'template round-trips through save/load');
	assert(restored.nodes.every((item) => !('visual' in item)), 'reload adds no new top-level node field');
	documentStore.clear();
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
