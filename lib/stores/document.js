import { documentsApi } from '../api/documents.js';
import { historyStore } from './history.js';
import { createStore } from './base.js';
import { isValidCssColor } from '../utils/nodeStyle.js';
import { stepNodeOrder } from '../utils/nodeArrange.js';
import { shiftFollowEndWaypoints } from '../utils/edgeVisuals.js';
import { formatIfMatch } from '../utils/concurrency.js';
import { isValidDiagramType } from '../utils/constants.js';
import {
	DEFAULT_PAGE_ID,
	DEFAULT_PAGE_NAME,
	assignMissingPageIds,
	createPageId,
	getPages,
	nextPageName,
	normalizePages,
	pageIdForNode,
	resolveActivePageId
} from '../utils/pages.js';
import { pageStore } from './page.js';

// Duplicate ids produce duplicate React keys and ambiguous updates. Keep the
// first occurrence while preserving malformed entries that have no id.
function uniqueById(items) {
	const seen = new Set();
	return (items ?? []).filter((item, index) => {
		const key = item?.id ?? `__missing_id_${index}__`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

// B6 helpers. All are additive: a state without pages is returned untouched.
function withPages(snapshot, pages) {
	const normalized = normalizePages(pages);
	if (normalized.length === 0) delete snapshot.pages;
	else snapshot.pages = normalized;
	return snapshot;
}

function currentPageId(state) {
	const pages = getPages(state);
	return resolveActivePageId(pages, pageStore.get());
}

function stampNodes(nodes, pages, fallbackPageId) {
	return assignMissingPageIds(uniqueById(nodes), normalizePages(pages), fallbackPageId);
}

export function toDocumentContent(state) {
	return {
		nodes: state.nodes.map((n) => ({
			id: n.id,
			type: n.type,
			label: n.label,
			properties: {
				...(n.data ?? {}),
				...(n.width != null ? { width: n.width } : {}),
				...(n.height != null ? { height: n.height } : {}),
				...(n.locked != null ? { locked: n.locked } : {})
			}
		})),
		edges: state.edges.map((e) => ({
			id: e.id,
			source: e.source,
			target: e.target,
			label: e.label,
			type: e.type
		}))
	};
}

export function toDocumentView(state) {
	const positions = {};
	const styles = {};
	const routing = {};
	for (const node of state.nodes) {
		positions[node.id] = { x: node.position.x, y: node.position.y };
		// Legacy node.color holds a palette key, not a CSS colour. Copying it
		// into view.styles.color corrupts the label colour after an API reload.
		const legacyColor = typeof node.color === 'string' && isValidCssColor(node.color) ? { color: node.color } : {};
		if (node.style || Object.keys(legacyColor).length > 0) styles[node.id] = { ...(node.style ?? {}), ...legacyColor };
	}
	for (const edge of state.edges) {
		const edgeRouting = {};
		if (edge.waypoints) edgeRouting.waypoints = edge.waypoints;
		if (edge.animated != null) edgeRouting.animated = edge.animated;
		if (edge.style) edgeRouting.style = edge.style;
		if (edge.markerStart) edgeRouting.markerStart = edge.markerStart;
		if (edge.markerEnd) edgeRouting.markerEnd = edge.markerEnd;
		if (edge.sourceHandle) edgeRouting.sourceHandle = edge.sourceHandle;
		if (edge.targetHandle) edgeRouting.targetHandle = edge.targetHandle;
		if (edge.cornerRadius != null) edgeRouting.cornerRadius = edge.cornerRadius;
		if (edge.curvature != null) edgeRouting.curvature = edge.curvature;
		if (edge.labelOffset != null) edgeRouting.labelOffset = edge.labelOffset;
		if (edge.sketch != null) edgeRouting.sketch = edge.sketch;
		if (edge.shadow != null) edgeRouting.shadow = edge.shadow;
		if (edge.followEnd != null) edgeRouting.followEnd = edge.followEnd;
		if (edge.labelAuto != null) edgeRouting.labelAuto = edge.labelAuto;
		if (edge.link != null) edgeRouting.link = edge.link;
		if (edge.locked != null) edgeRouting.locked = edge.locked;
		if (Object.keys(edgeRouting).length > 0) routing[edge.id] = edgeRouting;
	}
	const pages = getPages(state);
	return { positions, styles, routing, ...(pages.length ? { pages } : {}) };
}

// B4: diagram_type is top-level document metadata, not part of content/view.
// It is only sent when the caller knows a valid value, so older callers and
// local drafts keep the exact previous payload.
export function buildDocumentSavePayload(currentState, title, diagramType) {
	return {
		content: toDocumentContent(currentState),
		view: toDocumentView(currentState),
		...(title ? { title } : {}),
		...(isValidDiagramType(diagramType) ? { diagram_type: diagramType } : {})
	};
}

export function fromApiDocument(content, view = {}) {
	const apiNodes = uniqueById(content?.nodes);
	const apiEdges = uniqueById(content?.edges);
	const pages = normalizePages(view?.pages);
	return {
		...(pages.length ? { pages } : {}),
		nodes: apiNodes.map((cn) => {
			const pos = view.positions?.[cn.id] ?? { x: 0, y: 0 };
			const props = cn.properties ?? {};
			const nodeStyle = view.styles?.[cn.id];
			return {
				id: cn.id,
				type: cn.type,
				position: { x: pos.x, y: pos.y },
				label: cn.label,
				...(props.width != null ? { width: props.width } : {}),
				...(props.height != null ? { height: props.height } : {}),
				...(props.locked != null ? { locked: props.locked } : {}),
				...(nodeStyle ? { style: nodeStyle } : {}),
				data: Object.fromEntries(Object.entries(props).filter(([k]) => !['width', 'height', 'locked'].includes(k)))
			};
		}),
		edges: apiEdges.map((ce) => {
			const edgeRouting = view.routing?.[ce.id] ?? {};
			return {
				id: ce.id,
				source: ce.source,
				target: ce.target,
				label: ce.label,
				type: ce.type,
				...(edgeRouting.waypoints ? { waypoints: edgeRouting.waypoints } : {}),
				...(edgeRouting.animated != null ? { animated: edgeRouting.animated } : {}),
				...(edgeRouting.style ? { style: edgeRouting.style } : {}),
				...(edgeRouting.markerStart ? { markerStart: edgeRouting.markerStart } : {}),
				...(edgeRouting.markerEnd ? { markerEnd: edgeRouting.markerEnd } : {}),
				...(edgeRouting.sourceHandle ? { sourceHandle: edgeRouting.sourceHandle } : {}),
				...(edgeRouting.targetHandle ? { targetHandle: edgeRouting.targetHandle } : {}),
				...(edgeRouting.cornerRadius != null ? { cornerRadius: edgeRouting.cornerRadius } : {}),
				...(edgeRouting.curvature != null ? { curvature: edgeRouting.curvature } : {}),
				...(edgeRouting.labelOffset != null ? { labelOffset: edgeRouting.labelOffset } : {}),
				...(edgeRouting.sketch != null ? { sketch: edgeRouting.sketch } : {}),
				...(edgeRouting.shadow != null ? { shadow: edgeRouting.shadow } : {}),
				...(edgeRouting.followEnd != null ? { followEnd: edgeRouting.followEnd } : {}),
				...(edgeRouting.labelAuto != null ? { labelAuto: edgeRouting.labelAuto } : {}),
				...(edgeRouting.link != null ? { link: edgeRouting.link } : {}),
				...(edgeRouting.locked != null ? { locked: edgeRouting.locked } : {})
			};
		})
	};
}

const initialState = {
	nodes: [
		{ id: '1', type: 'start-end', position: { x: 100, y: 100 }, width: 120, height: 56, label: 'Mulai' },
		{ id: '2', type: 'process', position: { x: 100, y: 200 }, width: 140, height: 60, label: 'Periksa Proses' },
		{ id: '3', type: 'decision', position: { x: 100, y: 320 }, width: 120, height: 100, label: 'Valid?' },
		{ id: '4', type: 'start-end', position: { x: 100, y: 500 }, width: 120, height: 56, label: 'Selesai' }
	],
	edges: [
		{ id: 'e1', source: '1', target: '2', type: 'default', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' },
		{ id: 'e2', source: '2', target: '3', type: 'default', sourceHandle: 'bottom', targetHandle: 'top', markerEnd: 'arrow' }
	]
};

const state = createStore(initialState);
const saveHistory = (currentState) => historyStore.push(currentState);

// The existing documents.version column is the document's ETag. Keep it next
// to the canvas state so every save can send If-Match without a React ref.
let _revision = null;

// Inbound socket edits and API resyncs must not be mistaken for local edits.
// Subscribers receive { remote: true } for those updates and can skip autosave.
let applyingRemote = false;
function applyRemote(fn) {
	applyingRemote = true;
	try {
		return fn();
	} finally {
		applyingRemote = false;
	}
}

// Lazily resolve the WS client to avoid a static import cycle
// (ws/client.js imports this store). Cached after first load.
let _wsClient = null;
import('../ws/client.js')
	.then((m) => {
		_wsClient = m.wsClient;
	})
	.catch(() => {});

// Broadcast a local mutation to collaborators. No-op when disconnected.
// Only the *local* mutators call this; the *Remote twins stay silent so
// applying an inbound event never echoes back to the sender.
function broadcast(msg) {
	if (_wsClient) _wsClient.send(msg);
}

// Kept pure so the restore contract can be tested without a socket. Older
// listeners only read nodes/edges; adding view is additive.
export function buildReplaceDocumentMessage(next, view) {
	const snapshot = withPages(
		{ nodes: uniqueById(next?.nodes), edges: uniqueById(next?.edges) },
		next?.pages ?? view?.pages
	);
	return {
		type: 'replace_document',
		state: view ? { ...snapshot, view } : snapshot
	};
}

// B5: same intent as replace_document but targeted at layer order only.
// Kept pure so the wire shape can be tested without a socket.
export function buildMoveNodeOrderMessage(nodes) {
	return { type: 'move_node_order', node_ids: (nodes ?? []).map((node) => node.id) };
}

const baseSubscribe = state.subscribe;

const store = {
	...state,
	// Additive metadata: existing subscribers that ignore the second argument
	// keep working exactly as before.
	subscribe(listener) {
		return baseSubscribe((next) => listener(next, { remote: applyingRemote }));
	},
	getRevision() {
		return _revision;
	},
	setRevision(version) {
		_revision = version === null || version === undefined || version === '' ? null : Number(version);
		if (!Number.isFinite(_revision)) _revision = null;
		return _revision;
	},
	// Raw writes (local drafts, templates) bypass the mutators below, so they
	// must also drop duplicate ids before React uses them as list keys.
	set(next) {
		state.set(withPages({ ...next, nodes: uniqueById(next?.nodes), edges: uniqueById(next?.edges) }, next?.pages));
	},
	async load(id, options = {}) {
		try {
			const doc = await documentsApi.get(id);
			if (!doc) return false;
			applyRemote(() => state.set(fromApiDocument(doc.content, doc.view)));
			this.setRevision(doc.version);
			historyStore.clear();
			return doc;
		} catch (e) {
			console.error('[documentStore] load error:', e);
			this.setRevision(null);
			// The editor needs a hard failure to show its retry overlay. Other
			// callers (conflict reload) keep the historical false-on-error
			// behaviour and show their own toast instead.
			if (options.rethrow) throw e;
			return false;
		}
	},
	// B5 reconnect resync. A plain load() is still used for the initial GET and
	// legacy callers. When local edits were replayed on reconnect they may not
	// be persisted yet, so keep the canvas and its revision instead of silently
	// replacing them with the server snapshot.
	async resync(id, { preserveLocal = false } = {}) {
		try {
			const doc = await documentsApi.get(id);
			if (!doc) return false;
			if (preserveLocal) return doc;
			applyRemote(() => state.set(fromApiDocument(doc.content, doc.view)));
			this.setRevision(doc.version);
			historyStore.clear();
			return doc;
		} catch (e) {
			console.error('[documentStore] resync error:', e);
			return false;
		}
	},
	async save(id, title, expectedVersion = _revision, diagramType) {
		const payload = buildDocumentSavePayload(state.get(), title, diagramType);
		const ifMatch = formatIfMatch(expectedVersion);
		const response = await documentsApi.update(
			id,
			payload,
			ifMatch ? { headers: { 'If-Match': ifMatch } } : undefined
		);
		if (response?.version !== undefined) this.setRevision(response.version);
		return response;
	},
	clear() {
		state.set({ nodes: [], edges: [] });
		historyStore.clear();
	},
	// Replace the whole document (import, version restore) and broadcast it
	// so collaborators converge. Pushes history so the local user can undo.
	replaceDocument(next, view, version) {
		const pages = normalizePages(next?.pages ?? view?.pages);
		const nodes = stampNodes(next?.nodes, pages, currentPageId({ pages }));
		const replacement = { nodes, edges: uniqueById(next?.edges), ...(pages.length ? { pages } : {}) };
		const message = buildReplaceDocumentMessage(replacement, view);
		state.update((s) => {
			saveHistory(s);
			return withPages({ ...s, ...replacement }, pages);
		});
		if (version !== undefined) this.setRevision(version);
		broadcast(message);
	},
	// Apply an inbound whole-document replace from a collaborator (no echo).
	replaceRemote(next) {
		if (!next) return;
		const pages = normalizePages(next.pages ?? next.view?.pages);
		const nodes = stampNodes(next.nodes, pages, pages[0]?.id ?? DEFAULT_PAGE_ID);
		state.set(withPages({ nodes, edges: uniqueById(next.edges) }, pages));
	},
	// Replace the whole document and broadcast it WITHOUT touching history.
	// For undo/redo, which already manage the history stacks themselves —
	// pushing history here would corrupt the redo stack.
	syncDocument(next) {
		if (!next) return;
		const pages = normalizePages(next.pages);
		const nodes = stampNodes(next.nodes, pages, resolveActivePageId(pages, pageStore.get()));
		const snapshot = withPages({ nodes, edges: uniqueById(next.edges) }, pages);
		state.set(snapshot);
		broadcast({ type: 'replace_document', state: snapshot });
	},

	// --- B6 page actions -------------------------------------------------
	// Page metadata uses the existing replace_document wire message, so the
	// backend and older clients need no changes. Switching tabs is local UI
	// state and deliberately does not call any of these mutators.
	addPage(name) {
		const before = state.get();
		const pages = getPages(before);
		const requested = typeof name === 'string' ? name.trim() : '';
		if (pages.length === 0) {
			const first = { id: DEFAULT_PAGE_ID, name: DEFAULT_PAGE_NAME };
			const page = { id: createPageId([first]), name: requested || nextPageName([first]) };
			const nextPages = [first, page];
			const nodes = stampNodes(before.nodes, nextPages, DEFAULT_PAGE_ID);
			state.update((s) => {
				saveHistory(s);
				return withPages({ ...s, nodes }, nextPages);
			});
			pageStore.setActive(page.id);
			broadcast(buildReplaceDocumentMessage({ nodes, edges: before.edges, pages: nextPages }));
			return page;
		}
		const page = { id: createPageId(pages), name: requested || nextPageName(pages) };
		const nextPages = [...pages, page];
		state.update((s) => {
			saveHistory(s);
			return withPages({ ...s }, nextPages);
		});
		pageStore.setActive(page.id);
		broadcast(buildReplaceDocumentMessage({ nodes: before.nodes, edges: before.edges, pages: nextPages }));
		return page;
	},
	renamePage(id, name) {
		const trimmed = typeof name === 'string' ? name.trim() : '';
		if (!trimmed) return false;
		const before = state.get();
		const pages = getPages(before);
		if (pages.length === 0) {
			const first = { id: DEFAULT_PAGE_ID, name: trimmed };
			const nodes = stampNodes(before.nodes, [first], DEFAULT_PAGE_ID);
			state.update((s) => {
				saveHistory(s);
				return withPages({ ...s, nodes }, [first]);
			});
			pageStore.setActive(first.id);
			broadcast(buildReplaceDocumentMessage({ nodes, edges: before.edges, pages: [first] }));
			return true;
		}
		const targetId = pages.some((page) => page.id === id) ? id : resolveActivePageId(pages, pageStore.get());
		const nextPages = pages.map((page) => (page.id === targetId ? { ...page, name: trimmed } : page));
		state.update((s) => {
			saveHistory(s);
			return withPages({ ...s }, nextPages);
		});
		broadcast(buildReplaceDocumentMessage({ nodes: before.nodes, edges: before.edges, pages: nextPages }));
		return true;
	},
	deletePage(id) {
		const before = state.get();
		const pages = getPages(before);
		const index = pages.findIndex((page) => page.id === id);
		if (pages.length <= 1 || index === -1) return false;
		const nextPages = pages.filter((page) => page.id !== id);
		const fallback = nextPages[Math.max(0, index - 1)];
		const removedIds = new Set(before.nodes.filter((node) => pageIdForNode(node, pages) === id).map((node) => node.id));
		const nodes = before.nodes.filter((node) => !removedIds.has(node.id));
		const edges = before.edges.filter((edge) => !removedIds.has(edge.source) && !removedIds.has(edge.target));
		state.update((s) => {
			saveHistory(s);
			return withPages({ ...s, nodes, edges }, nextPages);
		});
		pageStore.setActive(fallback.id);
		broadcast(buildReplaceDocumentMessage({ nodes, edges, pages: nextPages }));
		return true;
	},
	movePage(id, direction) {
		const before = state.get();
		const pages = getPages(before);
		const index = pages.findIndex((page) => page.id === id);
		const delta = direction === 'up' || direction === 'left' ? -1 : 1;
		const target = index + delta;
		if (index === -1 || target < 0 || target >= pages.length) return false;
		const nextPages = [...pages];
		[nextPages[index], nextPages[target]] = [nextPages[target], nextPages[index]];
		state.update((s) => {
			saveHistory(s);
			return withPages({ ...s }, nextPages);
		});
		pageStore.setActive(id);
		broadcast(buildReplaceDocumentMessage({ nodes: before.nodes, edges: before.edges, pages: nextPages }));
		return true;
	},
	// Group many local updates into one history entry (drag, resize, label drag).
	beginBatch() {
		historyStore.beginBatch(state.get());
	},
	endBatch() {
		historyStore.endBatch();
	},
	cancelBatch() {
		historyStore.cancelBatch();
	},
	addNode(node) {
		if (node?.id != null && state.get().nodes.some((n) => n.id === node.id)) return;
		const stamped = stampNodes([node], getPages(state.get()), currentPageId(state.get()))[0];
		state.update((s) => {
			saveHistory(s);
			return { ...s, nodes: [...s.nodes, stamped] };
		});
		broadcast({ type: 'add_node', node: stamped });
	},
	addNodeRemote(node) {
		if (node?.id != null && state.get().nodes.some((n) => n.id === node.id)) return;
		const stamped = stampNodes([node], getPages(state.get()), currentPageId(state.get()))[0];
		state.update((s) => ({ ...s, nodes: [...s.nodes, stamped] }));
	},
	updateNode(id, data) {
		const before = state.get();
		const previous = before.nodes.find((n) => n.id === id);
		const moves = new Map();
		if (previous?.position && data?.position) {
			moves.set(id, {
				dx: (data.position.x ?? previous.position.x) - previous.position.x,
				dy: (data.position.y ?? previous.position.y) - previous.position.y
			});
		}
		const shiftedEdges = shiftFollowEndWaypoints(before.edges, moves);
		const shiftedById = new Map(shiftedEdges.map((edge) => [edge.id, edge.waypoints]));
		state.update((s) => {
			saveHistory(s);
			return {
				...s,
				nodes: s.nodes.map((n) => (n.id === id ? { ...n, ...data } : n)),
				edges: s.edges.map((e) => (shiftedById.has(e.id) ? { ...e, waypoints: shiftedById.get(e.id) } : e))
			};
		});
		broadcast({ type: 'update_node', node_id: id, changes: data });
		shiftedEdges.forEach(({ id: edgeId, waypoints }) => broadcast({ type: 'update_edge', edge_id: edgeId, changes: { waypoints } }));
	},
	// Apply a multi-object change as ONE history snapshot. Collaborators still
	// receive the existing update_node messages, one per changed object.
	updateNodes(updates) {
		if (!Array.isArray(updates) || updates.length === 0) return;
		const byId = new Map(updates.map((update) => [update.id, update.data]));
		const before = state.get();
		// "Ikuti Ujung": edge waypoints move with the node they belong to. The
		// shift joins the same history snapshot as the node move.
		const moves = new Map();
		for (const [id, data] of byId) {
			if (!data?.position) continue;
			const previous = before.nodes.find((node) => node.id === id);
			if (!previous?.position) continue;
			moves.set(id, {
				dx: (data.position.x ?? previous.position.x) - previous.position.x,
				dy: (data.position.y ?? previous.position.y) - previous.position.y
			});
		}
		const shiftedEdges = shiftFollowEndWaypoints(before.edges, moves);
		const shiftedById = new Map(shiftedEdges.map((edge) => [edge.id, edge.waypoints]));
		state.update((s) => {
			saveHistory(s);
			return {
				...s,
				nodes: s.nodes.map((n) => (byId.has(n.id) ? { ...n, ...byId.get(n.id) } : n)),
				edges: s.edges.map((e) => (shiftedById.has(e.id) ? { ...e, waypoints: shiftedById.get(e.id) } : e))
			};
		});
		updates.forEach(({ id, data }) => broadcast({ type: 'update_node', node_id: id, changes: data }));
		shiftedEdges.forEach(({ id: edgeId, waypoints }) => broadcast({ type: 'update_edge', edge_id: edgeId, changes: { waypoints } }));
	},
	updateNodeRemote(id, data) {
		state.update((s) => ({
			...s,
			nodes: s.nodes.map((node) => {
				if (node.id !== id) return node;
				const next = { ...node, ...data };
				if (data.data) {
					const remoteData = { ...(node.data ?? {}) };
					for (const [key, value] of Object.entries(data.data)) {
						if (value === null) delete remoteData[key];
						else remoteData[key] = value;
					}
					next.data = remoteData;
				}
				return next;
			})
		}));
	},
	removeNode(id) {
		state.update((s) => {
			saveHistory(s);
			return { ...s, nodes: s.nodes.filter((n) => n.id !== id), edges: s.edges.filter((e) => e.source !== id && e.target !== id) };
		});
		broadcast({ type: 'delete_node', node_id: id });
	},
	removeNodeRemote(id) {
		state.update((s) => ({ ...s, nodes: s.nodes.filter((n) => n.id !== id), edges: s.edges.filter((e) => e.source !== id && e.target !== id) }));
	},
	// U2: front/back from menus must reach collaborators too. Reuse the same
	// whole-document message as stepNodeOrder; local ordering is unchanged.
	moveNodeOrder(id, direction) {
		const before = state.get();
		const index = before.nodes.findIndex((n) => n.id === id);
		if (index === -1) return;
		const node = before.nodes[index];
		const nodes = [...before.nodes];
		nodes.splice(index, 1);
		if (direction === 'front') nodes.push(node);
		else nodes.unshift(node);
		state.update((s) => {
			saveHistory(s);
			return { ...s, nodes };
		});
		// B5: send the targeted order first, then keep the legacy whole-document
		// message so peers on an older backend still converge. B6: carry page
		// metadata in that replace too, otherwise a collaborator would drop it.
		broadcast(buildMoveNodeOrderMessage(nodes));
		broadcast(buildReplaceDocumentMessage({ nodes, edges: before.edges, pages: getPages(before) }));
	},
	moveNodeOrderRemote(id, direction) {
		state.update((s) => {
			const index = s.nodes.findIndex((n) => n.id === id);
			if (index === -1) return s;
			const node = s.nodes[index];
			const nodes = [...s.nodes];
			nodes.splice(index, 1);
			if (direction === 'front') nodes.push(node);
			else nodes.unshift(node);
			return { ...s, nodes };
		});
	},
	// B5: apply an explicit full order from a collaborator. Unknown ids are
	// kept at the end in their previous relative order, never dropped.
	reorderNodesRemote(ids) {
		if (!Array.isArray(ids) || ids.length === 0) return;
		state.update((s) => {
			const byId = new Map(s.nodes.map((node) => [node.id, node]));
			const reordered = [];
			for (const id of ids) {
				if (byId.has(id)) {
					reordered.push(byId.get(id));
					byId.delete(id);
				}
			}
			for (const node of s.nodes) if (byId.has(node.id)) reordered.push(node);
			if (reordered.length !== s.nodes.length) return s;
			if (reordered.every((node, index) => node === s.nodes[index])) return s;
			return { ...s, nodes: reordered };
		});
	},
	// F4b one-step ordering. Uses the existing whole-document message so no
	// backend change or new wire type is needed. Front/back stays untouched.
	stepNodeOrder(id, direction) {
		const before = state.get();
		const nodes = stepNodeOrder(before.nodes, id, direction);
		if (nodes === before.nodes) return;
		state.update((s) => {
			saveHistory(s);
			return { ...s, nodes };
		});
		broadcast(buildMoveNodeOrderMessage(nodes));
		broadcast({ type: 'replace_document', state: { nodes, edges: before.edges } });
	},
	// F3: edges share the same paint-order slot as nodes. Front/back and
	// one-step moves use the existing whole-document message, so no new wire
	// type or backend change is required.
	moveEdgeOrder(id, direction) {
		const before = state.get();
		const index = before.edges.findIndex((edge) => edge.id === id);
		if (index === -1) return false;
		const edge = before.edges[index];
		const edges = [...before.edges];
		edges.splice(index, 1);
		if (direction === 'front') edges.push(edge);
		else edges.unshift(edge);
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges };
		});
		broadcast(buildReplaceDocumentMessage({ nodes: before.nodes, edges, pages: getPages(before) }));
		return true;
	},
	stepEdgeOrder(id, direction) {
		const before = state.get();
		const edges = stepNodeOrder(before.edges, id, direction);
		if (edges === before.edges) return false;
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges };
		});
		broadcast(buildReplaceDocumentMessage({ nodes: before.nodes, edges, pages: getPages(before) }));
		return true;
	},
	// Remove keys from node.data without leaving null placeholders behind.
	clearNodeDataFields(idOrIds, fields) {
		const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
		const idSet = new Set(ids);
		state.update((s) => {
			saveHistory(s);
			return {
				...s,
				nodes: s.nodes.map((node) => {
					if (!idSet.has(node.id)) return node;
					const data = { ...(node.data ?? {}) };
					for (const field of fields) delete data[field];
					return { ...node, data };
				})
			};
		});
		for (const id of ids) broadcast({ type: 'update_node', node_id: id, changes: { data: Object.fromEntries(fields.map((field) => [field, null])) } });
	},
	addEdge(edge) {
		if (edge?.id != null && state.get().edges.some((e) => e.id === edge.id)) return;
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges: [...s.edges, edge] };
		});
		broadcast({ type: 'add_edge', edge });
	},
	addEdgeRemote(edge) {
		if (edge?.id != null && state.get().edges.some((e) => e.id === edge.id)) return;
		state.update((s) => ({ ...s, edges: [...s.edges, edge] }));
	},
	updateEdge(id, data) {
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges: s.edges.map((e) => (e.id === id ? { ...e, ...data } : e)) };
		});
		broadcast({ type: 'update_edge', edge_id: id, changes: data });
	},
	// Remove fields instead of storing null/undefined. Used by "Reset rute".
	// Reuses the existing update_edge message; a null value means delete on peers.
	clearEdgeFields(idOrIds, fields) {
		const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
		const idSet = new Set(ids);
		state.update((s) => {
			saveHistory(s);
			return {
				...s,
				edges: s.edges.map((e) => {
					if (!idSet.has(e.id)) return e;
					const next = { ...e };
					for (const field of fields) delete next[field];
					return next;
				})
			};
		});
		for (const id of ids) broadcast({ type: 'update_edge', edge_id: id, changes: Object.fromEntries(fields.map((field) => [field, null])) });
	},
	// Mirrors updateNodes for edge multi-selection (one undo step).
	updateEdges(updates) {
		if (!Array.isArray(updates) || updates.length === 0) return;
		const byId = new Map(updates.map((update) => [update.id, update.data]));
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges: s.edges.map((e) => (byId.has(e.id) ? { ...e, ...byId.get(e.id) } : e)) };
		});
		updates.forEach(({ id, data }) => broadcast({ type: 'update_edge', edge_id: id, changes: data }));
	},
	updateEdgeRemote(id, data) {
		state.update((s) => ({
			...s,
			edges: s.edges.map((e) => {
				if (e.id !== id) return e;
				const next = { ...e, ...data };
				for (const [key, value] of Object.entries(data)) if (value === null) delete next[key];
				return next;
			})
		}));
	},
	removeEdge(id) {
		state.update((s) => {
			saveHistory(s);
			return { ...s, edges: s.edges.filter((e) => e.id !== id) };
		});
		broadcast({ type: 'delete_edge', edge_id: id });
	},
	removeEdgeRemote(id) {
		state.update((s) => ({ ...s, edges: s.edges.filter((e) => e.id !== id) }));
	}
};

// Every inbound mutator is marked before it touches state. This is the single
// place that keeps a peer's edit from scheduling an autosave echo locally.
for (const key of Object.keys(store)) {
	if (key.endsWith('Remote') && typeof store[key] === 'function') {
		const apply = store[key];
		store[key] = (...args) => applyRemote(() => apply(...args));
	}
}

export const documentStore = store;

