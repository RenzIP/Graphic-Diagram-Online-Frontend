// P6 real-unit proof for opt-in containers/swimlanes and editable tables.
// Legacy nodes are never given the new optional fields.
import assert from 'node:assert/strict';
import { getCollapsedContainerHiddenIds, getContainerChildIds, getVisibleNodes, isContainerCollapsed, isContainerNode } from '../lib/utils/containers.js';
import { normalizeTableData, resizeTableData, setTableCell } from '../lib/utils/tableData.js';
import { serializeToText } from '../lib/dsl/serializer.js';
import { mergeDSL } from '../lib/dsl/merger.js';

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

const node = (id, type = 'process', data = {}) => ({ id, type, label: id, position: { x: 0, y: 0 }, width: 120, height: 60, data });

console.log('P6 containers are opt-in and nested collapse hides descendants');
{
	const legacy = node('legacy', 'container');
	check(isContainerNode(legacy) === false, 'legacy container shape keeps its old behaviour');
	const parent = node('parent', 'container', { container: true, collapsed: true });
	const child = node('child', 'process', { parentId: 'parent' });
	const grandchild = node('grandchild', 'process', { parentId: 'child' });
	const unrelated = node('unrelated');
	const document = { nodes: [legacy, parent, child, grandchild, unrelated], edges: [] };
	const hidden = getCollapsedContainerHiddenIds(document);
	check(hidden.has('child') && hidden.has('grandchild'), 'nested descendants are hidden together');
	check(!hidden.has('parent') && !hidden.has('legacy') && !hidden.has('unrelated'), 'the container itself and unrelated nodes stay visible');
	check(getContainerChildIds(document.nodes, 'parent').join(',') === 'child', 'direct children are reported for counts');
	const visible = getVisibleNodes(document).map((item) => item.id);
	check(visible.join(',') === 'legacy,parent,unrelated', 'canvas renderer sees only visible nodes');
	const expanded = { nodes: document.nodes.map((item) => item.id === 'parent' ? { ...item, data: { ...item.data, collapsed: false } } : item), edges: [] };
	check(getVisibleNodes(expanded).length === 5, 'expanding restores every descendant');
	const cyclic = {
		nodes: [
			node('a', 'container', { container: true, collapsed: true, parentId: 'b' }),
			node('b', 'container', { container: true, collapsed: true, parentId: 'a' })
		],
		edges: []
	};
	assert.doesNotThrow(() => getCollapsedContainerHiddenIds(cyclic), 'cycles do not hang traversal');
	check(isContainerCollapsed(cyclic.nodes[0]), 'collapsed flag is read from data');
}

console.log('P6 tables normalise, resize and edit without mutating input');
{
	const legacy = node('table', 'wireframe-table');
	const before = JSON.stringify(legacy);
	const fallback = normalizeTableData(legacy);
	check(fallback.rows === 2 && fallback.columns === 2 && fallback.cells.length === 2, 'legacy table renders a 2x2 fallback');
	check(JSON.stringify(legacy) === before, 'normalising never writes to the stored node');
	const withCells = { ...legacy, data: { table: { rows: 2, columns: 2, cells: [['A', 'B'], ['C', 'D']] } } };
	const resized = resizeTableData(withCells, 3, 3);
	check(resized.cells[0][0] === 'A' && resized.cells[1][1] === 'D' && resized.cells[2][2] === '', 'resize preserves overlapping cells and adds empty ones');
	const edited = setTableCell(withCells, 0, 1, 'Diubah');
	check(edited.cells[0][1] === 'Diubah' && withCells.data.table.cells[0][1] === 'B', 'editing copies data instead of mutating');
	check(resizeTableData(withCells, 99, 99).rows === 12 && resizeTableData(withCells, 99, 99).columns === 8, 'rows and columns are clamped');
	check(setTableCell(withCells, -1, 0, 'x').cells[0][0] === 'A', 'out-of-range cells are ignored');
}

console.log('P6 DSL apply preserves new optional data');
{
	const parent = node('Induk', 'container', { container: true, collapsed: false });
	const table = node('Tabel', 'wireframe-table', { table: { rows: 2, columns: 2, cells: [['A', 'B'], ['C', 'D']] } });
	const state = { nodes: [parent, table], edges: [] };
	const text = serializeToText(state, 'flowchart', 'P6');
	const merged = mergeDSL(text, state);
	const mergedContainer = merged.nodes.find((item) => item.label === 'Induk');
	const mergedTable = merged.nodes.find((item) => item.label === 'Tabel');
	check(mergedContainer?.data?.container === true, 'container flag survives apply DSL');
	check(mergedTable?.data?.table?.cells?.[1]?.[1] === 'D', 'table cells survive apply DSL');
	const content = JSON.parse(JSON.stringify(state));
	check(content.nodes[0].data.container === true && content.nodes[1].data.table.rows === 2, 'save payload keeps the optional fields');
}

console.log(`\n=== ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
