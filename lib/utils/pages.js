// B6: optional multi-page structure. Pages live in the already-opaque view
// object; page membership is an extra key in each node's `data`/`properties`.
// Documents without `view.pages` keep the old one-page behaviour byte-for-byte:
// no `pages` key and no injected `pageId` is ever written for them.

export const DEFAULT_PAGE_ID = 'page-1';
export const DEFAULT_PAGE_NAME = 'Halaman-1';

export function normalizePages(value) {
	if (!Array.isArray(value)) return [];
	const seen = new Set();
	const pages = [];
	for (const entry of value) {
		if (!entry || typeof entry !== 'object') continue;
		const id = typeof entry.id === 'string' ? entry.id.trim() : '';
		if (!id || seen.has(id)) continue;
		const name = typeof entry.name === 'string' && entry.name.trim()
			? entry.name.trim()
			: `Halaman ${pages.length + 1}`;
		seen.add(id);
		pages.push({ id, name });
	}
	return pages;
}

export function getPages(state) {
	return normalizePages(state?.pages);
}

export function hasPages(state) {
	return getPages(state).length > 0;
}

export function resolveActivePageId(pages, activeId) {
	const list = normalizePages(pages);
	if (list.length === 0) return DEFAULT_PAGE_ID;
	return list.some((page) => page.id === activeId) ? activeId : list[0].id;
}

/** A node without a recognised pageId belongs to the first page. */
export function pageIdForNode(node, pages = []) {
	const list = normalizePages(pages);
	const id = node?.data?.pageId;
	if (list.some((page) => page.id === id)) return id;
	return list[0]?.id ?? DEFAULT_PAGE_ID;
}

/** Add a pageId only where pages exist; never mutate legacy nodes. */
export function assignMissingPageIds(nodes, pages, fallbackPageId) {
	const list = normalizePages(pages);
	if (list.length === 0) return nodes ?? [];
	const fallback = resolveActivePageId(list, fallbackPageId);
	return (nodes ?? []).map((node) => {
		const existing = node?.data?.pageId;
		// Keep a valid stored membership; new or stale nodes go to the
		// requested fallback (normally the page the user is editing).
		const id = list.some((page) => page.id === existing) ? existing : fallback;
		if (existing === id) return node;
		return { ...node, data: { ...(node?.data ?? {}), pageId: id } };
	});
}

/**
 * A page-scoped view of the canvas. With no pages this returns the original
 * state object, so every legacy renderer keeps the exact previous arrays.
 */
export function getPageScopedState(state, activePageId) {
	const pages = getPages(state);
	if (pages.length === 0) return state;
	const pageId = resolveActivePageId(pages, activePageId);
	const nodes = (state?.nodes ?? []).filter((node) => pageIdForNode(node, pages) === pageId);
	const visibleIds = new Set(nodes.map((node) => node.id));
	const edges = (state?.edges ?? []).filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target));
	return { ...state, nodes, edges };
}

export function createPageId(pages = []) {
	const used = new Set(normalizePages(pages).map((page) => page.id));
	let id = `page-${Date.now().toString(36)}`;
	let suffix = 1;
	while (used.has(id)) {
		id = `page-${Date.now().toString(36)}-${suffix}`;
		suffix += 1;
	}
	return id;
}

export function nextPageName(pages = []) {
	return `Halaman-${normalizePages(pages).length + 1}`;
}
