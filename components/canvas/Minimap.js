'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getAlignedAxes, getEdgeGeometry } from '../../lib/utils/geometry.js';
import { getVisibleNodes } from '../../lib/utils/containers.js';
import { svgPointFromClient, translateToCenter, visibleDocumentRect } from '../../lib/utils/minimap.js';
import { createFrameScheduler } from '../../lib/utils/raf.js';

export default function Minimap() {
	const canvas = useStore(canvasStore);
	const storedDocument = useStore(documentStore);
	const activePage = useStore(pageStore);
	const documentState = useMemo(() => getPageScopedState(storedDocument, activePage), [storedDocument, activePage]);
	const visibleNodes = useMemo(() => getVisibleNodes(documentState), [documentState]);
	const axes = useMemo(() => getAlignedAxes(visibleNodes, documentState.edges ?? []), [visibleNodes, documentState.edges]);
	const svgRef = useRef(null);
	const dragRef = useRef(null);
	// P10: minimap drags emit one store update per frame, matching the canvas
	// and node gesture schedulers. Without this, 300-node panning flooded the
	// store with a write on every pointermove.
	const scheduler = useMemo(() => createFrameScheduler(), []);
	const pointerRef = useRef(null);
	useEffect(() => () => scheduler.cancel(), [scheduler]);

	// K6: SSR and the first client pass must render identical constants.
	const [viewportSize, setViewportSize] = useState({ width: 1200, height: 700 });
	useEffect(() => {
		// Keep the same viewport approximation as the original read-only minimap
		// so the K6 hydration contract (window-derived dimensions) still holds.
		const measure = () => setViewportSize({
			width: Math.max(360, window.innerWidth - 540),
			height: Math.max(260, window.innerHeight - 160)
		});
		measure();
		window.addEventListener('resize', measure);
		return () => window.removeEventListener('resize', measure);
	}, []);
	const viewportWidth = viewportSize.width;
	const viewportHeight = viewportSize.height;

	const bounds = useMemo(() => {
		if (!visibleNodes.length) return { minX: 0, minY: 0, width: 1000, height: 700 };
		let minX = Infinity;
		let minY = Infinity;
		let maxX = -Infinity;
		let maxY = -Infinity;
		for (const node of visibleNodes) {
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
	}, [visibleNodes]);

	const nodeMap = useMemo(() => {
		const map = new Map();
		for (const n of visibleNodes) map.set(n.id, n);
		return map;
	}, [visibleNodes]);

	const viewport = visibleDocumentRect(bounds, { width: viewportWidth, height: viewportHeight }, canvas);

	function centerOn(clientX, clientY) {
		const svgEl = svgRef.current;
		if (!svgEl) return;
		const point = svgPointFromClient(bounds, svgEl.getBoundingClientRect(), clientX, clientY);
		const next = translateToCenter(point, { width: viewportWidth, height: viewportHeight }, canvasStore.get().k);
		canvasStore.update((current) => ({ ...current, ...next }));
	}

	function scheduleCenter(clientX, clientY) {
		pointerRef.current = { x: clientX, y: clientY };
		scheduler.schedule('minimap', () => {
			const pointer = pointerRef.current;
			if (pointer) centerOn(pointer.x, pointer.y);
		});
	}

	function handlePointerDown(event) {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		event.currentTarget.setPointerCapture?.(event.pointerId);
		dragRef.current = event.pointerId;
		scheduleCenter(event.clientX, event.clientY);
	}

	function handlePointerMove(event) {
		if (dragRef.current !== event.pointerId) return;
		event.preventDefault();
		scheduleCenter(event.clientX, event.clientY);
	}

	function handlePointerUp(event) {
		if (dragRef.current !== event.pointerId) return;
		dragRef.current = null;
		// Land on the final pointer position before closing the gesture.
		scheduler.flush();
		event.currentTarget.releasePointerCapture?.(event.pointerId);
	}

	return (
		<div
			className="editor-minimap absolute bottom-14 left-4 h-24 w-36 cursor-pointer overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--surface)]"
			data-testid="editor-minimap"
			data-gradiol-ui="true"
			role="group"
			aria-label="Minimap kanvas: klik untuk memusatkan tampilan"
			title="Klik atau geser untuk memindahkan tampilan kanvas"
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
			onPointerCancel={handlePointerUp}
		>
			<svg
				ref={svgRef}
				viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
				className="h-full w-full"
				preserveAspectRatio="xMidYMid meet"
			>
				{/* Edges first so nodes sit on top */}
				{documentState.edges.map((edge) => {
					const source = nodeMap.get(edge.source);
					const target = nodeMap.get(edge.target);
					if (!source || !target) return null;
					const { path } = getEdgeGeometry(source, target, edge, { index: 0, total: 1 }, visibleNodes, { axes });
					return <path key={edge.id} d={path} fill="none" stroke="var(--border-strong)" strokeWidth="2" opacity="0.7" />;
				})}
				{visibleNodes.map((node) => (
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
