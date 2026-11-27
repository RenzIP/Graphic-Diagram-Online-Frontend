// Shared implementations for editor commands. Every call goes through the same
// document store (history + collaboration broadcast) as the original UI.

import { documentStore } from '../stores/document.js';
import { historyStore } from '../stores/history.js';
import { selectionStore } from '../stores/selection.js';
import { alignNodes, distributeNodes } from '../utils/layout.js';
import { autoLayout } from '../utils/autoLayout.js';
import { getNodeGroupId, getNodeVisual } from '../utils/nodeStyle.js';

function selectedNodes() {
	const state = documentStore.get();
	const ids = new Set(selectionStore.get().nodes);
	return state.nodes.filter((node) => ids.has(node.id));
}

function selectedEdges() {
	const state = documentStore.get();
	const ids = new Set(selectionStore.get().edges);
	return state.edges.filter((edge) => ids.has(edge.id));
}

export function undo() {
	const state = historyStore.undo(documentStore.get());
	if (state) documentStore.syncDocument(state);
	return Boolean(state);
}

export function redo() {
	const state = historyStore.redo(documentStore.get());
	if (state) documentStore.syncDocument(state);
	return Boolean(state);
}

/** Delete nodes and edges as one undo step instead of one step per object. */
export function deleteSelection() {
	const selection = selectionStore.get();
	if (selection.nodes.length === 0 && selection.edges.length === 0) return false;
	documentStore.beginBatch();
	try {
		selection.nodes.forEach((id) => documentStore.removeNode(id));
		selection.edges.forEach((id) => documentStore.removeEdge(id));
	} finally {
		documentStore.endBatch();
	}
	selectionStore.clear();
	return true;
}

/** Pure helper: copy nodes with fresh ids and a small offset. */
export function buildDuplicates(nodes, offset = 20, idFactory = () => crypto.randomUUID()) {
	return (nodes ?? []).map((node) => ({
		...node,
		id: idFactory(),
		position: { x: (node.position?.x ?? 0) + offset, y: (node.position?.y ?? 0) + offset }
	}));
}

export function duplicateSelection() {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	const copies = buildDuplicates(nodes);
	documentStore.beginBatch();
	try {
		copies.forEach((node) => documentStore.addNode(node));
	} finally {
		documentStore.endBatch();
	}
	selectionStore.selectNodes(copies.map((node) => node.id));
	return true;
}

function updatePositions(positions) {
	const updates = positions.map((node) => ({ id: node.id, data: { position: node.position } }));
	if (updates.length === 0) return false;
	documentStore.updateNodes(updates);
	return true;
}

export function alignSelected(type) {
	return updatePositions(alignNodes(selectedNodes(), type));
}

export function distributeSelected(type) {
	return updatePositions(distributeNodes(selectedNodes(), type));
}

export function moveSelected(direction) {
	const node = selectedNodes()[0];
	if (!node) return false;
	documentStore.moveNodeOrder(node.id, direction);
	return true;
}

export function stepSelected(direction) {
	const node = selectedNodes()[0];
	if (!node) return false;
	documentStore.stepNodeOrder(node.id, direction);
	return true;
}

export function applyAutoLayout(type) {
	const current = documentStore.get();
	if (current.nodes.length < 2) return false;
	const arranged = autoLayout(current.nodes, current.edges, type);
	return updatePositions(arranged);
}

export function setEdgeType(type) {
	const edges = selectedEdges();
	if (edges.length === 0) return false;
	documentStore.updateEdges(edges.map((edge) => ({ id: edge.id, data: { type } })));
	return true;
}

/** Pure helper: one update bag per node for visual flags. */
export function buildVisualUpdates(nodes, visual) {
	return nodes.map((node) => ({
		id: node.id,
		data: { visual: { ...getNodeVisual(node), ...visual } }
	}));
}

function applyVisual(visual) {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	documentStore.updateNodes(buildVisualUpdates(nodes, visual));
	return true;
}

export function rotateSelected(delta = 15) {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	const updates = nodes.map((node) => {
		const visual = getNodeVisual(node);
		const rotation = Number.isFinite(visual.rotation) ? visual.rotation : 0;
		return { id: node.id, data: { visual: { ...visual, rotation: ((rotation + delta) % 360 + 360) % 360 } } };
	});
	documentStore.updateNodes(updates);
	return true;
}

export function flipSelected(axis) {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	const shared = nodes.every((node) => getNodeVisual(node)[axis] === true);
	return applyVisual({ [axis]: !shared });
}

export function hideSelected(hidden = true) {
	return applyVisual({ hidden });
}

export function lockSelected(locked = true) {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	documentStore.updateNodes(nodes.map((node) => ({ id: node.id, data: { locked } })));
	return true;
}

export function groupSelected() {
	const nodes = selectedNodes();
	if (nodes.length < 2) return false;
	const shared = getNodeGroupId(nodes[0]);
	if (shared && nodes.every((node) => getNodeGroupId(node) === shared)) return false;
	const groupId = crypto.randomUUID();
	documentStore.updateNodes(nodes.map((node) => ({ id: node.id, data: { groupId } })));
	return true;
}

export function ungroupSelected() {
	const nodes = selectedNodes().filter((node) => getNodeGroupId(node));
	if (nodes.length === 0) return false;
	documentStore.clearNodeDataFields(nodes.map((node) => node.id), ['groupId']);
	return true;
}
