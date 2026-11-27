// Object clipboard for F1. The payload lives in localStorage so it can be
// pasted in another tab; it is never part of the diagram document or DSL.

export const CLIPBOARD_KEY = 'gradiol-object-clipboard';
const CLIPBOARD_VERSION = 1;

function clone(value) {
	return value == null ? value : JSON.parse(JSON.stringify(value));
}

export function buildClipboard(nodes, edges) {
	const list = Array.isArray(nodes) ? nodes : [];
	const ids = new Set(list.map((node) => node.id));
	const linked = (Array.isArray(edges) ? edges : []).filter((edge) => ids.has(edge.source) && ids.has(edge.target));
	return { version: CLIPBOARD_VERSION, nodes: clone(list), edges: clone(linked) };
}

export function isValidClipboard(payload) {
	return Boolean(payload)
		&& payload.version === CLIPBOARD_VERSION
		&& Array.isArray(payload.nodes)
		&& Array.isArray(payload.edges);
}

/** Build fresh-id copies. Edges are remapped to the copied node ids. */
export function buildPasteObjects(payload, offset = 20, idFactory = () => globalThis.crypto?.randomUUID?.()) {
	if (!isValidClipboard(payload)) return { nodes: [], edges: [] };
	const idMap = new Map();
	const nodes = payload.nodes.map((node) => {
		const id = idFactory();
		idMap.set(node.id, id);
		const copy = clone(node);
		copy.id = id;
		copy.position = {
			x: (node.position?.x ?? 0) + offset,
			y: (node.position?.y ?? 0) + offset
		};
		return copy;
	});
	const edges = payload.edges
		.filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
		.map((edge) => {
			const copy = clone(edge);
			copy.id = idFactory();
			copy.source = idMap.get(edge.source);
			copy.target = idMap.get(edge.target);
			return copy;
		});
	return { nodes, edges };
}

export function readClipboard() {
	try {
		const storage = typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
		if (!storage) return null;
		const raw = storage.getItem(CLIPBOARD_KEY);
		if (!raw) return null;
		const payload = JSON.parse(raw);
		return isValidClipboard(payload) ? payload : null;
	} catch {
		return null;
	}
}

export function writeClipboard(payload) {
	if (!isValidClipboard(payload)) return false;
	try {
		const storage = typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
		if (!storage) return false;
		storage.setItem(CLIPBOARD_KEY, JSON.stringify(payload));
		if (typeof Event !== 'undefined') globalThis.dispatchEvent?.(new Event('gradiol:clipboard-change'));
		return true;
	} catch {
		return false;
	}
}
