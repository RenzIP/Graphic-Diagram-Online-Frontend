'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { getEdgeGeometry } from '../../lib/utils/geometry.js';

export default function Minimap() {
	const canvas = useStore(canvasStore);
	const document = useStore(documentStore);

	const bounds = useMemo(() => {
		if (!document.nodes.length) return { minX: 0, minY: 0, width: 1000, height: 700 };
		let minX = Infinity;
		let minY = Infinity;
		let maxX = -Infinity;
		let maxY = -Infinity;
		for (const node of document.nodes) {
			const w = node.width || 120;
			const h = node.height || 60;
			minX = Math.min(minX, node.position.x);
			minY = Math.min(minY, node.position.y);
			maxX = Math.max(maxX, node.position.x + w);
			maxY = Math.max(maxY, node.position.y + h);
		}
		const pad = 80;
		return {
			minX: minX - pad,
			minY: minY - pad,
			width: Math.max(200, maxX - minX + pad * 2),
			height: Math.max(150, maxY - minY + pad * 2)
		};
	}, [document.nodes]);

	const nodeMap = useMemo(() => {
		const map = new Map();
		for (const n of document.nodes) map.set(n.id, n);
		return map;
	}, [document.nodes]);

	// Viewport outline is derived from the existing pan/zoom state; it is a
	// read-only presentation of data already used by the canvas.
	const viewportWidth = typeof window === 'undefined' ? 1200 : Math.max(360, window.innerWidth - 540);
	const viewportHeight = typeof window === 'undefined' ? 700 : Math.max(260, window.innerHeight - 160);
	const viewport = {
		x: -canvas.x / canvas.k,
		y: -canvas.y / canvas.k,
		width: viewportWidth / canvas.k,
		height: viewportHeight / canvas.k
	};

	return (
		<div className="editor-minimap pointer-events-none absolute bottom-14 left-4 h-24 w-36 overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
			<svg
				viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
				className="h-full w-full"
				preserveAspectRatio="xMidYMid meet"
			>
				{/* Edges first so nodes sit on top */}
				{document.edges.map((edge) => {
					const source = nodeMap.get(edge.source);
					const target = nodeMap.get(edge.target);
					if (!source || !target) return null;
					const { path } = getEdgeGeometry(source, target, edge);
					return <path key={edge.id} d={path} fill="none" stroke="var(--border-strong)" strokeWidth="2" opacity="0.7" />;
				})}
				{document.nodes.map((node) => (
					<rect
						key={node.id}
						x={node.position.x}
						y={node.position.y}
						width={node.width || 120}
						height={node.height || 60}
						rx="1"
						fill="var(--text-faint)"
					/>
				))}
				<rect
					x={viewport.x}
					y={viewport.y}
					width={viewport.width}
					height={viewport.height}
					rx="1"
					fill="none"
					stroke="var(--accent)"
					strokeWidth="1"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
		</div>
	);
}
