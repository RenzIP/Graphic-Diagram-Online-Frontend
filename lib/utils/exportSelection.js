// F6 selection export is derived from the live document. It never writes a
// new document field; the returned `state` is a shallow, export-only subset.

export function selectionExportState(state, selection) {
	const selectedNodes = new Set(selection?.nodes ?? []);
	const selectedEdges = new Set(selection?.edges ?? []);
	const nodes = (state?.nodes ?? []).filter((node) => selectedNodes.has(node.id));
	const kept = new Set(nodes.map((node) => node.id));
	const edges = (state?.edges ?? []).filter((edge) => selectedEdges.has(edge.id) && kept.has(edge.source) && kept.has(edge.target));
	return {
		state: { ...state, nodes, edges },
		selection: { nodes: [...kept], edges: edges.map((edge) => edge.id) }
	};
}
