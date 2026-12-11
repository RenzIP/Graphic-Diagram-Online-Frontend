import { getEdgeJumpMarks } from './edgeJumps.js';
import { getEdgeLabelSize } from './edgeLabelSize.js';
import { getAlignedAxes, getEdgeBundleIndex, getEdgeBundleIndexes, getEdgeGeometry } from './geometry.js';
import { getCachedEdgeLabelLayout } from './labelLayout.js';
import { getVisibleNodes } from './containers.js';

/**
 * One source of truth for the label position used by both the renderer and the
 * drag handle. Previously the handle recomputed the raw geometry point, so it
 * drifted away from a label that had been shifted by the collision pass.
 */
export function getEdgeLabelLayout(document) {
	const visibleNodes = getVisibleNodes(document);
	const nodeMap = new Map(visibleNodes.map((node) => [node.id, node]));
	const bundles = getEdgeBundleIndexes(document?.edges ?? []);
	// One canonical axis per vertical/horizontal chain keeps consecutive edges
	// on the same line instead of giving each edge its own midpoint.
	const axes = getAlignedAxes(visibleNodes, document?.edges ?? []);
	const prepared = [];
	const entries = [];
	for (const edge of document?.edges ?? []) {
		const sourceNode = nodeMap.get(edge.source);
		const targetNode = nodeMap.get(edge.target);
		if (!sourceNode || !targetNode) continue;
		const bundle = bundles.get(edge.id) ?? getEdgeBundleIndex(document.edges, edge);
		const geometry = getEdgeGeometry(sourceNode, targetNode, edge, bundle, visibleNodes, { axes });
		prepared.push({ edge, sourceNode, targetNode, bundle, geometry });
		if (edge.label) {
			const point = geometry.labelPoint ?? geometry.midPoint;
			const size = getEdgeLabelSize(edge.label, edge.style);
			entries.push({ id: edge.id, x: point.x, y: point.y, width: size.width, height: size.height });
		}
	}
	const obstacles = visibleNodes.map((node) => ({
		left: node.position.x,
		top: node.position.y,
		right: node.position.x + (node.width || 120),
		bottom: node.position.y + (node.height || 60)
	}));
	const labelPositions = getCachedEdgeLabelLayout(entries, obstacles);
	return { prepared, labelPositions, jumpMarks: getEdgeJumpMarks(prepared) };
}
