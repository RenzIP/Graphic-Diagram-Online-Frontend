// Pure validation for persisted edges. It never mutates or normalises the
// document: invalid edges are only skipped at render time and reported by the
// caller in development, so saved data stays byte-for-byte intact.

function nodeIds(nodes) {
	if (!Array.isArray(nodes)) return null;
	return new Set(nodes.map((node) => node?.id).filter((id) => id != null && id !== ''));
}

/**
 * An edge is drawable only when both endpoints are non-empty strings that
 * resolve to existing nodes. When no node list is supplied, existence is not
 * asserted; this keeps the helper useful for lightweight checks.
 */
export function isValidEdge(edge, nodes) {
	if (!edge || typeof edge !== 'object') return false;
	const source = edge.source;
	const target = edge.target;
	if (typeof source !== 'string' || source.length === 0) return false;
	if (typeof target !== 'string' || target.length === 0) return false;
	const ids = nodeIds(nodes);
	if (!ids) return true;
	return ids.has(source) && ids.has(target);
}

/** Returns invalid edges in their original order without changing any field. */
export function findInvalidEdges(edges, nodes) {
	return (Array.isArray(edges) ? edges : []).filter((edge) => !isValidEdge(edge, nodes));
}
