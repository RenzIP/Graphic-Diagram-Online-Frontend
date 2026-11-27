'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { documentStore } from '../../lib/stores/document.js';
import { getEdgeBundleIndex, getEdgeGeometry } from '../../lib/utils/geometry.js';
import { getCachedEdgeLabelLayout } from '../../lib/utils/labelLayout.js';
import BaseEdge from './BaseEdge';

export default function EdgeRenderer() {
	const document = useStore(documentStore);

	const layout = useMemo(() => {
		const nodeMap = new Map(document.nodes.map((node) => [node.id, node]));
		const prepared = [];
		for (const edge of document.edges) {
			const sourceNode = nodeMap.get(edge.source);
			const targetNode = nodeMap.get(edge.target);
			if (!sourceNode || !targetNode) continue;
			const bundle = getEdgeBundleIndex(document.edges, edge);
			const geometry = getEdgeGeometry(sourceNode, targetNode, edge, bundle, document.nodes);
			prepared.push({ edge, sourceNode, targetNode, bundle, geometry });
		}

		const entries = prepared
			.filter(({ edge, geometry }) => !!edge.label)
			.map(({ edge, geometry }) => {
				const point = geometry.labelPoint ?? geometry.midPoint;
				return {
					id: edge.id,
					x: point.x,
					y: point.y,
					width: Math.max(32, edge.label.length * 6.5 + 12),
					height: 20
				};
			});
		const obstacles = document.nodes.map((node) => ({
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
