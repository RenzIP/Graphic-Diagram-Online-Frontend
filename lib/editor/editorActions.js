// Shared implementations for editor commands. Every call goes through the same
// document store (history + collaboration broadcast) as the original UI.

import { documentStore } from '../stores/document.js';
import { historyStore } from '../stores/history.js';
import { selectionStore } from '../stores/selection.js';
import { pageStore } from '../stores/page.js';
import { getPageScopedState } from '../utils/pages.js';
import { alignNodes, distributeNodes } from '../utils/layout.js';
import { createNodeFromShape } from '../utils/nodes.js';
import { autoLayout } from '../utils/autoLayout.js';
import { applyNodeStyleClipboard, buildNodeStyleClipboard, getNodeGroupId, getNodeVisual } from '../utils/nodeStyle.js';
import { buildDuplicates, buildEdgeDuplicates, buildStyleUpdates, buildVisualUpdates } from './styleUpdates.js';
import { applyDefaultNodeStyle } from './stylePresets.js';
import { getUIPreference } from './uiPreferences.js';
import { getPreferences } from '../stores/preferences.js';
import { buildClipboard, buildPasteObjects, readClipboard, writeClipboard } from '../utils/clipboard.js';
import { applyEdgeStyleClipboard, buildEdgeStyleClipboard, getAnimatedEdgePatch, isEdgeStyleClipboard } from '../utils/edgeVisuals.js';
import { snapValue } from '../utils/snap.js';

export { buildDuplicates, buildEdgeDuplicates, buildStyleUpdates, buildVisualUpdates } from './styleUpdates.js';

export const STYLE_CLIPBOARD_KEY = 'gradiol-style-clipboard';

function selectedNodes() {
	const state = getPageScopedState(documentStore.get(), pageStore.get());
	const ids = new Set(selectionStore.get().nodes);
	return state.nodes.filter((node) => ids.has(node.id));
}

function selectedEdges() {
	const state = getPageScopedState(documentStore.get(), pageStore.get());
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
	const state = getPageScopedState(documentStore.get(), pageStore.get());
	const lockedEdgeIds = new Set(state.edges.filter((edge) => edge.locked === true).map((edge) => edge.id));
	const deletableEdges = selection.edges.filter((id) => !lockedEdgeIds.has(id));
	if (selection.nodes.length === 0 && deletableEdges.length === 0) return false;
	documentStore.beginBatch();
	try {
		selection.nodes.forEach((id) => documentStore.removeNode(id));
		deletableEdges.forEach((id) => documentStore.removeEdge(id));
	} finally {
		documentStore.endBatch();
	}
	selectionStore.clear();
	return true;
}

export function duplicateSelection() {
	const nodes = selectedNodes();
	if (nodes.length === 0) {
		// Edge-only selection: same endpoints, fresh id, waypoints follow.
		const edges = selectedEdges().filter((edge) => edge.locked !== true);
		if (edges.length === 0) return false;
		const copies = buildEdgeDuplicates(edges);
		documentStore.beginBatch();
		try {
			copies.forEach((edge) => documentStore.addEdge(edge));
		} finally {
			documentStore.endBatch();
		}
		selectionStore.selectMany([], copies.map((edge) => edge.id));
		return true;
	}
	const copies = buildDuplicates(nodes);
	const copiedIds = new Set(nodes.map((node) => node.id));
	const idMap = new Map(nodes.map((node, index) => [node.id, copies[index].id]));
	const edgeCopies = selectedEdges()
		.filter((edge) => copiedIds.has(edge.source) && copiedIds.has(edge.target))
		.map((edge) => ({
			...structuredCloneSafe(edge),
			id: globalThis.crypto?.randomUUID?.() ?? `edge-${Date.now()}-${Math.random().toString(36).slice(2)}`,
			source: idMap.get(edge.source),
			target: idMap.get(edge.target)
		}));
	documentStore.beginBatch();
	try {
		copies.forEach((node) => documentStore.addNode(node));
		edgeCopies.forEach((edge) => documentStore.addEdge(edge));
	} finally {
		documentStore.endBatch();
	}
	selectionStore.selectMany(copies.map((node) => node.id), edgeCopies.map((edge) => edge.id));
	return true;
}

function structuredCloneSafe(value) {
	return JSON.parse(JSON.stringify(value));
}

export function copySelection() {
	const nodes = selectedNodes();
	const edges = selectedEdges();
	if (nodes.length === 0 && edges.length === 0) return false;
	return writeClipboard(buildClipboard(nodes, edges));
}

export function cutSelection() {
	if (!copySelection()) return false;
	return deleteSelection();
}

export function pasteClipboard() {
	const payload = readClipboard();
	if (!payload) return false;
	const pasted = buildPasteObjects(payload);
	if (pasted.nodes.length === 0 && pasted.edges.length === 0) return false;
	documentStore.beginBatch();
	try {
		pasted.nodes.forEach((node) => documentStore.addNode(node));
		pasted.edges.forEach((edge) => documentStore.addEdge(edge));
	} finally {
		documentStore.endBatch();
	}
	selectionStore.selectMany(pasted.nodes.map((node) => node.id), pasted.edges.map((edge) => edge.id));
	return true;
}

export function hasStyleClipboard() {
	try {
		const raw = globalThis.localStorage?.getItem(STYLE_CLIPBOARD_KEY);
		if (!raw) return false;
		const payload = JSON.parse(raw);
		if (Array.isArray(payload)) return payload.length > 0;
		return Boolean(payload);
	} catch {
		return false;
	}
}

export function copyStyleSelection() {
	const nodes = selectedNodes();
	try {
		if (nodes.length > 0) {
			globalThis.localStorage?.setItem(STYLE_CLIPBOARD_KEY, JSON.stringify(nodes.map(buildNodeStyleClipboard)));
			return true;
		}
		const edges = selectedEdges();
		if (edges.length === 0) return false;
		globalThis.localStorage?.setItem(STYLE_CLIPBOARD_KEY, JSON.stringify(buildEdgeStyleClipboard(edges[0])));
		return true;
	} catch {
		return false;
	}
}

export function pasteStyleSelection() {
	const nodes = selectedNodes();
	let payload;
	try {
		const raw = globalThis.localStorage?.getItem(STYLE_CLIPBOARD_KEY);
		payload = raw ? JSON.parse(raw) : null;
	} catch {
		return false;
	}
	if (isEdgeStyleClipboard(payload)) {
		const edges = selectedEdges();
		if (edges.length === 0) return false;
		const updates = edges
			.map((edge) => applyEdgeStyleClipboard(edge, payload))
			.filter(Boolean)
			.map((edge) => ({
				id: edge.id,
				data: {
					...payload.top,
					style: edge.style
				}
			}));
		if (updates.length === 0) return false;
		documentStore.updateEdges(updates);
		return true;
	}
	if (nodes.length === 0) return false;
	const entry = Array.isArray(payload) ? payload[0] : payload;
	if (!entry) return false;
	documentStore.updateNodes(nodes.map((node) => {
		const applied = applyNodeStyleClipboard(node, entry);
		return { id: node.id, data: { style: applied.style, data: applied.data } };
	}));
	return true;
}

export function selectAllObjects() {
	const state = getPageScopedState(documentStore.get(), pageStore.get());
	if (state.nodes.length === 0 && state.edges.length === 0) return false;
	selectionStore.selectMany(state.nodes.map((node) => node.id), state.edges.map((edge) => edge.id));
	return true;
}

export function selectSameType() {
	const state = getPageScopedState(documentStore.get(), pageStore.get());
	const selection = selectionStore.get();
	if (selection.nodes.length > 0) {
		const type = state.nodes.find((node) => node.id === selection.nodes[0])?.type;
		if (!type) return false;
		const ids = state.nodes.filter((node) => node.type === type).map((node) => node.id);
		selectionStore.selectMany(ids, []);
		return ids.length > 0;
	}
	if (selection.edges.length > 0) {
		const type = state.edges.find((edge) => edge.id === selection.edges[0])?.type;
		if (!type) return false;
		const ids = state.edges.filter((edge) => edge.type === type).map((edge) => edge.id);
		selectionStore.selectMany([], ids);
		return ids.length > 0;
	}
	return false;
}

export function nudgeSelection(dx, dy) {
	const nodes = selectedNodes().filter((node) => node.locked !== true);
	if (nodes.length === 0 || (dx === 0 && dy === 0)) return false;
	const preferences = getPreferences();
	const snapEnabled = preferences.snapToGrid === true;
	const gridSize = Number(preferences.gridSize) > 0 ? Number(preferences.gridSize) : 20;
	const snappedStep = (value, step) => {
		const next = snapValue(value + step, gridSize, snapEnabled);
		// A 1px nudge from an on-grid position must never be a no-op.
		return next === value && step !== 0 ? value + Math.sign(step) * gridSize : next;
	};
	documentStore.updateNodes(nodes.map((node) => ({
		id: node.id,
		data: {
			position: {
				x: snappedStep(node.position?.x ?? 0, dx),
				y: snappedStep(node.position?.y ?? 0, dy)
			}
		}
	})));
	return true;
}

export function cycleSelection(direction = 1) {
	const state = documentStore.get();
	const ids = [...state.nodes.map((node) => node.id), ...state.edges.map((edge) => edge.id)];
	if (ids.length === 0) return null;
	const current = selectionStore.get();
	const active = current.nodes[0] ?? current.edges[0];
	const index = ids.indexOf(active);
	const next = index === -1 ? (direction > 0 ? 0 : ids.length - 1) : (index + direction + ids.length) % ids.length;
	const id = ids[next];
	if (state.nodes.some((node) => node.id === id)) selectionStore.selectNode(id);
	else selectionStore.selectEdge(id);
	return id;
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
	if (node) {
		documentStore.moveNodeOrder(node.id, direction);
		return true;
	}
	const edge = selectedEdges()[0];
	if (edge) return documentStore.moveEdgeOrder(edge.id, direction);
	return false;
}

export function stepSelected(direction) {
	const node = selectedNodes()[0];
	if (node) {
		documentStore.stepNodeOrder(node.id, direction);
		return true;
	}
	const edge = selectedEdges()[0];
	if (edge) return documentStore.stepEdgeOrder(edge.id, direction);
	return false;
}

export function applyAutoLayout(type) {
	const current = documentStore.get();
	if (current.nodes.length < 2) return false;
	// A real multi-selection scopes the layout; a single/no selection keeps the
	// original whole-document behaviour. Edges leaving the selection are ignored.
	const chosen = selectedNodes();
	const targets = chosen.length > 1 ? chosen : current.nodes;
	const ids = new Set(targets.map((node) => node.id));
	const internalEdges = current.edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
	const arranged = autoLayout(targets, internalEdges, type);
	return updatePositions(arranged);
}

export function setEdgeType(type) {
	const edges = selectedEdges();
	if (edges.length === 0) return false;
	documentStore.updateEdges(edges.map((edge) => ({ id: edge.id, data: { type } })));
	return true;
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
		return buildVisualUpdates([node], { rotation: ((rotation + delta) % 360 + 360) % 360 })[0];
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
	const edges = selectedEdges();
	if (nodes.length === 0 && edges.length === 0) return false;
	if (nodes.length > 0) {
		documentStore.updateNodes(nodes.map((node) => ({ id: node.id, data: { locked } })));
	}
	if (edges.length > 0) {
		documentStore.updateEdges(edges.map((edge) => ({ id: edge.id, data: { locked } })));
	}
	return true;
}

function updateEdgeField(field, value) {
	const edges = selectedEdges();
	if (edges.length === 0) return false;
	documentStore.updateEdges(edges.map((edge) => ({ id: edge.id, data: { [field]: value } })));
	return true;
}

/** Toggle a boolean visual flag on the selected edges (Sketsa/Bayangan/…). */
export function toggleEdgeFlag(field, value) {
	if (!['sketch', 'shadow', 'followEnd', 'labelAuto'].includes(field)) return false;
	return updateEdgeField(field, value);
}

/** Reuse the F3 animation patch so the dash fallback stays identical. */
export function setEdgeAnimation(animated) {
	const edges = selectedEdges();
	if (edges.length === 0) return false;
	const patch = getAnimatedEdgePatch(animated);
	const updates = edges.map((edge) => {
		const next = { id: edge.id, data: { ...patch.top } };
		if (animated && patch.style) next.data.style = { ...(edge.style ?? {}), ...patch.style };
		return next;
	});
	documentStore.updateEdges(updates);
	return true;
}

export function groupSelected() {
	const nodes = selectedNodes();
	if (nodes.length < 2) return false;
	const shared = getNodeGroupId(nodes[0]);
	if (shared && nodes.every((node) => getNodeGroupId(node) === shared)) return false;
	const groupId = crypto.randomUUID();
	documentStore.updateNodes(nodes.map((node) => ({
		id: node.id,
		data: { data: { ...(node.data ?? {}), groupId } }
	})));
	return true;
}

export function ungroupSelected() {
	const nodes = selectedNodes().filter((node) => getNodeGroupId(node));
	if (nodes.length === 0) return false;
	documentStore.clearNodeDataFields(nodes.map((node) => node.id), ['groupId']);
	return true;
}

export function applyNodeStyle(style) {
	const nodes = selectedNodes();
	if (nodes.length === 0) return false;
	documentStore.updateNodes(buildStyleUpdates(nodes, style));
	return true;
}

export function applyEdgeStyle(style) {
	const edges = selectedEdges();
	if (edges.length === 0) return false;
	documentStore.updateEdges(buildStyleUpdates(edges, style));
	return true;
}

export function toggleNodeShadow(enabled) {
	const nodes = selectedNodes().filter((node) => Boolean(node.style?.shadow) !== enabled);
	if (nodes.length === 0) return false;
	documentStore.updateNodes(buildStyleUpdates(nodes, { shadow: enabled }));
	return true;
}

export function insertShape(type, label) {
	const count = documentStore.get().nodes.length;
	const node = applyDefaultNodeStyle(createNodeFromShape(type, label, { x: 240 + (count % 5) * 24, y: 160 + (count % 5) * 24 }), getUIPreference('defaultNodeStyle', null));
	documentStore.addNode(node);
	selectionStore.selectNodes([node.id]);
	return node.id;
}

