// Pure derivations for the shape panel. No stores, no React, no document writes.
// Scratchpad/accordion/library state is browser-local UI data, never diagram data.

export const SHAPE_CATEGORY_ORDER = ['general', 'flowchart', 'arrows', 'uml', 'erd', 'bpmn', 'network', 'wireframe', 'org', 'mindmap', 'sticky'];
export const F2B_CATEGORY_ORDER = ['wireframe', 'org', 'mindmap', 'sticky'];

// Display names and searchable synonyms for the eleven shape libraries. Keys
// are stable; these strings are chrome-only and never persisted in a document.
export const SHAPE_CATEGORY_NAMES = {
	general: 'Dasar',
	flowchart: 'Flowchart',
	arrows: 'Konektor',
	uml: 'UML / Class / Sequence',
	erd: 'Entity Relation',
	bpmn: 'BPMN 2.0',
	network: 'Cloud / Jaringan',
	wireframe: 'Wireframe / Mockup',
	org: 'Organisasi',
	mindmap: 'Mind map',
	sticky: 'Catatan tempel'
};

export const SHAPE_CATEGORY_SEARCH_ALIASES = {
	general: ['dasar', 'basic', 'umum'],
	flowchart: ['diagram alur', 'flow'],
	arrows: ['konektor', 'connector', 'arrow', 'panah'],
	uml: ['class', 'sequence', 'sequence diagram', 'kelas'],
	erd: ['entity relationship', 'er diagram', 'relasi'],
	bpmn: ['bpmn 2.0'],
	network: ['cloud', 'jaringan', 'network', 'jaringan komputer'],
	wireframe: ['mockup', 'Wireframe / Mockup', 'tampilan'],
	org: ['organization', 'organisasi', 'org chart', 'struktur'],
	mindmap: ['mind map', 'mindmap', 'peta pikiran'],
	sticky: ['sticky note', 'catatan tempel', 'sticky']
};

/** True when the query names a category (display name, key, or synonym). */
export function matchesCategoryQuery(key, query, categoryNames = SHAPE_CATEGORY_NAMES, aliases = SHAPE_CATEGORY_SEARCH_ALIASES) {
	const needle = String(query ?? '').trim().toLowerCase();
	if (!needle || !key) return false;
	return [key, categoryNames[key], ...(aliases[key] ?? [])]
		.filter(Boolean)
		.some((value) => String(value).toLowerCase().includes(needle));
}

/**
 * Category keys whose name/synonyms match the query, or null when the query is
 * not a category query. A category query shows the whole library, not just the
 * shapes whose labels happen to contain the category name.
 */
export function resolveCategorySearch(query, categoryNames = SHAPE_CATEGORY_NAMES, aliases = SHAPE_CATEGORY_SEARCH_ALIASES) {
	const needle = String(query ?? '').trim();
	if (!needle) return null;
	const keys = SHAPE_CATEGORY_ORDER.filter((key) => matchesCategoryQuery(key, needle, categoryNames, aliases));
	return keys.length ? keys : null;
}

/** Categories visible for a query: shape matches plus any named library. */
export function visibleCategoriesForQuery(categoryKeys, shapesByCategory, query, matches, categoryNames = SHAPE_CATEGORY_NAMES, aliases = SHAPE_CATEGORY_SEARCH_ALIASES) {
	const byShape = filterShapeCategories(categoryKeys, shapesByCategory, query, matches);
	const byName = resolveCategorySearch(query, categoryNames, aliases) ?? [];
	return categoryKeys.filter((key) => byShape.includes(key) || byName.includes(key));
}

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

/** Search by type id, English/Indonesian label, display label, and synonyms. */
export function matchesShapeQuery(shape, query, aliasesByType = {}, labelFor = (item) => item.label, displayFor = (item) => labelFor(item)) {
	const needle = String(query ?? '').trim().toLowerCase();
	if (!needle || !shape?.type) return false;
	const aliases = aliasesByType[shape.type] ?? [];
	const haystack = [shape.type, labelFor(shape), displayFor(shape), ...aliases].filter(Boolean).join(' ').toLowerCase();
	return haystack.includes(needle);
}

/** Filter a flat shape list using the same cross-library query rules. */
export function filterShapesByQuery(shapes, query, aliasesByType, labelFor, displayFor) {
	const needle = String(query ?? '').trim();
	if (!needle) return Array.isArray(shapes) ? shapes : [];
	return (Array.isArray(shapes) ? shapes : []).filter((shape) => matchesShapeQuery(shape, needle, aliasesByType, labelFor, displayFor));
}

/** Select the shapes shown in one category. An empty query keeps every shape. */
export function selectCategoryShapes(shapesByCategory, key, query, aliasesByType, labelFor, displayFor) {
	return filterShapesByQuery(shapesByCategory?.[key] ?? [], query, aliasesByType, labelFor, displayFor);
}

/** Normalize a browser-local list of shape ids with no duplicate or unknown ids. */
export function normalizeShapeTypes(items, validTypes, limit = 12) {
	const valid = validTypes instanceof Set ? validTypes : new Set(Array.isArray(validTypes) ? validTypes : []);
	if (!Array.isArray(items)) return [];
	const seen = new Set();
	const next = [];
	for (const item of items) {
		if (typeof item !== 'string' || !valid.has(item) || seen.has(item)) continue;
		seen.add(item);
		next.push(item);
		if (next.length >= limit) break;
	}
	return next;
}

/** Most-recent-first history. The newest entry is always at index 0. */
export function pushRecentShape(items, type, validTypes, limit = 12) {
	if (typeof type !== 'string') return normalizeShapeTypes(items, validTypes, limit);
	const others = normalizeShapeTypes(items, validTypes, limit).filter((item) => item !== type);
	return normalizeShapeTypes([type, ...others], validTypes, limit);
}

/** Toggle a browser-local favorite without touching the diagram document. */
export function toggleFavoriteShape(items, type, validTypes, limit = 24) {
	const current = normalizeShapeTypes(items, validTypes, limit);
	if (typeof type !== 'string' || !new Set(validTypes instanceof Set ? validTypes : validTypes ?? []).has(type)) return current;
	return current.includes(type) ? current.filter((item) => item !== type) : normalizeShapeTypes([type, ...current], validTypes, limit);
}

/** Screen-to-SVG center of the visible canvas, independent of document size. */
export function getViewportCenterPoint(size, transform, viewport) {
	const width = Number.isFinite(size?.width) && size.width > 0 ? size.width : 120;
	const height = Number.isFinite(size?.height) && size.height > 0 ? size.height : 60;
	const k = Number.isFinite(transform?.k) && transform.k > 0 ? transform.k : 1;
	const x = Number.isFinite(transform?.x) ? transform.x : 0;
	const y = Number.isFinite(transform?.y) ? transform.y : 0;
	const box = viewport && Number.isFinite(viewport.width) && Number.isFinite(viewport.height) ? viewport : { left: 0, top: 0, width: 0, height: 0 };
	return {
		x: (box.left + box.width / 2 - x) / k,
		y: (box.top + box.height / 2 - y) / k
	};
}

/** Drag payload keeps the tuned size so the canvas preview uses the real box. */
export function buildShapeDragPayload(shape, size) {
	if (!shape?.type) return null;
	const width = Number.isFinite(size?.width) ? size.width : 120;
	const height = Number.isFinite(size?.height) ? size.height : 60;
	const payload = { type: shape.type, label: shape.label ?? shape.type, width, height };
	// Scratchpad entries may carry a saved style/data snapshot. Ordinary
	// library shapes have neither, so their payload is unchanged.
	if (shape.style && typeof shape.style === 'object' && !Array.isArray(shape.style)) payload.style = { ...shape.style };
	if (shape.data && typeof shape.data === 'object' && !Array.isArray(shape.data)) payload.data = shape.data;
	return JSON.stringify(payload);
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
