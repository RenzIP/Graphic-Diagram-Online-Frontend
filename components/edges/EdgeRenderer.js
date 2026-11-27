'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { getEdgeLabelSize } from '../../lib/utils/edgeLabelSize.js';
import { getEdgeBundleIndex, getEdgeBundleIndexes, getEdgeGeometry } from '../../lib/utils/geometry.js';
import { getCachedEdgeLabelLayout } from '../../lib/utils/labelLayout.js';
import { isNodeHidden } from '../../lib/utils/nodeStyle.js';
import BaseEdge from './BaseEdge';

export default function EdgeRenderer() {
	const document = useStore(documentStore);

	const layout = useMemo(() => {
		const visibleNodes = document.nodes.filter((node) => !isNodeHidden(node));
		const nodeMap = new Map(visibleNodes.map((node) => [node.id, node]));
		const bundles = getEdgeBundleIndexes(document.edges);
		const prepared = [];
		for (const edge of document.edges) {
			const sourceNode = nodeMap.get(edge.source);
			const targetNode = nodeMap.get(edge.target);
			if (!sourceNode || !targetNode) continue;
			const bundle = bundles.get(edge.id) ?? getEdgeBundleIndex(document.edges, edge);
			const geometry = getEdgeGeometry(sourceNode, targetNode, edge, bundle, visibleNodes);
			prepared.push({ edge, sourceNode, targetNode, bundle, geometry });
		}

		const entries = prepared
			.filter(({ edge, geometry }) => !!edge.label)
			.map(({ edge, geometry }) => {
				const point = geometry.labelPoint ?? geometry.midPoint;
				const size = getEdgeLabelSize(edge.label, edge.style);
				return { id: edge.id, x: point.x, y: point.y, width: size.width, height: size.height };
			});
		const obstacles = visibleNodes.map((node) => ({
			left: node.position.x,
			top: node.position.y,
			right: node.position.x + (node.width || 120),
			bottom: node.position.y + (node.height || 60)
		}));
		return { prepared, labelPositions: getCachedEdgeLabelLayout(entries, obstacles) };
	}, [document]);

	return (
		<>
			{layout.prepared.map(({ edge, sourceNode, targetNode, bundle, geometry }) => (
				<BaseEdge
					key={edge.id}
					edge={edge}
					sourceNode={sourceNode}
					targetNode={targetNode}
					bundle={bundle}
					allNodes={document.nodes}
					geometry={geometry}
					labelPosition={layout.labelPositions[edge.id] ?? null}
				/>
			))}
		</>
	);
}
