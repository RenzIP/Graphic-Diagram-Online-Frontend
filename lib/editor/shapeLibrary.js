// Pure derivations for the shape panel. No stores, no React, no document writes.
// Scratchpad/accordion/library state is browser-local UI data, never diagram data.

export const SHAPE_CATEGORY_ORDER = ['general', 'flowchart', 'arrows', 'uml', 'erd', 'bpmn', 'network'];

/** Read-only list of shape types currently used by the document. */
export function deriveDiagramShapes(nodes, labelFor = (type) => type) {
	const counts = new Map();
	for (const node of Array.isArray(nodes) ? nodes : []) {
		if (!node?.type) continue;
		const entry = counts.get(node.type) ?? { type: node.type, label: labelFor(node.type), count: 0 };
		entry.count += 1;
		counts.set(node.type, entry);
	}
	return [...counts.values()];
}

/** Filter category keys by a case-insensitive shape-label query. */
export function filterShapeCategories(categoryKeys, shapesByCategory, query, matches) {
	const needle = String(query ?? '').trim().toLowerCase();
	if (!needle) return categoryKeys;
	return categoryKeys.filter((key) => (shapesByCategory[key] ?? []).some((shape) => matches(shape, needle)));
}

/** Accordion state: either many open sections or exactly one. */
export function toggleExpanded(expanded, key, singleOpen = false) {
	const current = expanded && typeof expanded === 'object' ? expanded : {};
	const next = singleOpen ? { [key]: !current[key] } : { ...current, [key]: !current[key] };
	return next;
}

/** null means "all categories", so no long default array is persisted. */
export function toggleLibrary(active, key, allKeys, visible) {
	const keys = Array.isArray(allKeys) ? allKeys : [];
	const enabled = new Set(Array.isArray(active) ? active : keys);
	if (visible) enabled.delete(key);
	else enabled.add(key);
	const next = keys.filter((item) => enabled.has(item));
	return next.length === keys.length ? null : next;
}

/** Snapshot a selected node into a local scratchpad entry (no id or position). */
export function buildScratchpadEntry(node) {
	if (!node || typeof node !== 'object') return null;
	const entry = { type: node.type, label: node.label };
	if (node.width != null) entry.width = node.width;
	if (node.height != null) entry.height = node.height;
	if (node.style && Object.keys(node.style).length) entry.style = { ...node.style };
	if (node.data && Object.keys(node.data).length) entry.data = JSON.parse(JSON.stringify(node.data));
	return entry;
}

/** Drop malformed entries from stored scratchpad data without throwing. */
export function normalizeScratchpad(items) {
	if (!Array.isArray(items)) return [];
	return items.filter((item) => item && typeof item === 'object' && typeof item.type === 'string' && item.type.length > 0).slice(0, 24).map((item) => ({
		type: item.type,
		label: item.label ?? item.type,
		...(item.width != null ? { width: item.width } : {}),
		...(item.height != null ? { height: item.height } : {}),
		...(item.style && typeof item.style === 'object' ? { style: { ...item.style } } : {}),
		...(item.data && typeof item.data === 'object' ? { data: { ...item.data } } : {})
	}));
}

/** Restore a scratchpad entry as a new node through the normal add path. */
export function restoreScratchpadNode(entry, position, idFactory = () => crypto.randomUUID()) {
	if (!entry || typeof entry.type !== 'string') return null;
	return {
		id: idFactory(),
		type: entry.type,
		label: entry.label ?? entry.type,
		...(entry.width != null ? { width: entry.width } : {}),
		...(entry.height != null ? { height: entry.height } : {}),
		position: { x: position?.x ?? 0, y: position?.y ?? 0 },
		...(entry.style ? { style: { ...entry.style } } : {}),
		...(entry.data ? { data: { ...entry.data } } : {})
	};
}
