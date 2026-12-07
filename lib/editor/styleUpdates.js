// Pure update-bag builders shared by the toolbar/menu commands and tests.
// No stores or React here, so the shape of multi-object patches can be verified
// without booting the editor.

import { getNodeVisual } from '../utils/nodeStyle.js';

/** Copy nodes with fresh ids and a small offset. */
export function buildDuplicates(nodes, offset = 20, idFactory = () => crypto.randomUUID()) {
	return (nodes ?? []).map((node) => ({
		...node,
		id: idFactory(),
		position: { x: (node.position?.x ?? 0) + offset, y: (node.position?.y ?? 0) + offset }
	}));
}

/**
 * Duplicate edges only: endpoints stay the same, waypoints shift slightly so
 * the copy is visible instead of hiding exactly under the original.
 */
export function buildEdgeDuplicates(edges, offset = 12, idFactory = () => crypto.randomUUID()) {
	return (edges ?? []).map((edge) => ({
		...edge,
		id: idFactory(),
		...(Array.isArray(edge.waypoints)
			? { waypoints: edge.waypoints.map((point) => ({ x: (point?.x ?? 0) + offset, y: (point?.y ?? 0) + offset })) }
			: {})
	}));
}

/** Style lives at the top level of nodes and edges; never write node.data.style. */
export function buildStyleUpdates(objects, style) {
	return (objects ?? []).map((item) => ({
		id: item.id,
		data: { style: { ...(item.style ?? {}), ...style } }
	}));
}

/** Visual flags live in node.data.visual. Preserve the rest of the data bag. */
export function buildVisualUpdates(nodes, visual) {
	return (nodes ?? []).map((node) => {
		const nextVisual = { ...getNodeVisual(node), ...visual };
		return {
			id: node.id,
			data: {
				data: {
					...(node.data ?? {}),
					...(Object.keys(nextVisual).length ? { visual: nextVisual } : {})
				}
			}
		};
	});
}
