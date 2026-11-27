// F6 find is pure: it only returns matching object ids. Selection is applied
// through the existing selectionStore, so no document field is added.

function text(value) {
	return String(value ?? '').toLowerCase();
}

/** Match node labels/notes and edge labels without touching the document. */
export function searchObjects(state, query) {
	const needle = text(query).trim();
	if (!needle) return [];
	const matches = [];
	for (const node of state?.nodes ?? []) {
		if (text(node.label).includes(needle) || text(node.data?.notes).includes(needle)) {
			matches.push({ id: node.id, kind: 'node' });
		}
	}
	for (const edge of state?.edges ?? []) {
		if (text(edge.label).includes(needle)) matches.push({ id: edge.id, kind: 'edge' });
	}
	return matches;
}
