'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getEdgeLabelLayout } from '../../lib/utils/edgeLabelLayout.js';
import {
	getEdgeBundleIndex,
	getEdgeBundleOffset,
	getEdgeGeometry,
	getPolylineRatioAtPoint,
	getWaypointAddPoints,
	roundWaypointPoint
} from '../../lib/utils/geometry.js';

function clientToDiagram(clientX, clientY) {
	if (typeof document === 'undefined') return null;
	const svg = document.querySelector('svg[role="application"]');
	const group = svg?.querySelector('g[transform]');
	if (!svg || !group || typeof group.getScreenCTM !== 'function') return null;
	const matrix = group.getScreenCTM();
	if (!matrix) return null;
	const point = typeof svg.createSVGPoint === 'function'
		? svg.createSVGPoint()
		: { x: 0, y: 0, matrixTransform: () => ({ x: clientX, y: clientY }) };
	point.x = clientX;
	point.y = clientY;
	const local = point.matrixTransform(matrix.inverse());
	return { x: local.x, y: local.y };
}

function getEdgeContext(edgeId) {
	const currentDocument = documentStore.get();
	const edge = currentDocument.edges.find((item) => item.id === edgeId) ?? null;
	if (!edge) return null;
	const sourceNode = currentDocument.nodes.find((node) => node.id === edge.source) ?? null;
	const targetNode = currentDocument.nodes.find((node) => node.id === edge.target) ?? null;
	if (!sourceNode || !targetNode) return null;
	const bundle = getEdgeBundleIndex(currentDocument.edges, edge);
	const geometry = getEdgeGeometry(sourceNode, targetNode, edge, bundle, currentDocument.nodes);
	const offset = getEdgeBundleOffset(geometry.source, geometry.target, bundle);
	return { edge, bundle, geometry, offset };
}

function writeWaypoint(edgeId, index, point) {
	const current = documentStore.get().edges.find((item) => item.id === edgeId);
	if (!current) return;
	const waypoints = Array.isArray(current.waypoints) ? [...current.waypoints] : [];
	waypoints[index] = roundWaypointPoint(point);
	documentStore.updateEdge(edgeId, { waypoints });
}

function startWaypointDrag(event, edgeId, index) {
	if (event.button != null && event.button !== 0) return;
	const pointerId = event.pointerId;
	event.stopPropagation();
	event.preventDefault();
	const context = getEdgeContext(edgeId);
	if (!context) return;
	const target = event.currentTarget;
	target?.setPointerCapture?.(pointerId);
	const snapshot = Array.isArray(context.edge.waypoints) ? context.edge.waypoints.map((point) => ({ ...point })) : [];
	documentStore.beginBatch();
	let moved = false;
	let finished = false;

	function cleanup() {
		window.removeEventListener('pointermove', handleMove);
		window.removeEventListener('pointerup', handlePointerUp);
		window.removeEventListener('pointercancel', handlePointerCancel);
		window.removeEventListener('blur', cancel);
		window.removeEventListener('gradiol:cancel-interaction', cancel);
		try {
			if (pointerId != null && target?.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
		} catch {
			// Capture can already be gone when the pointer leaves the window.
		}
	}

	function handleMove(moveEvent) {
		if (pointerId != null && moveEvent.pointerId !== pointerId) return;
		if (moveEvent.buttons === 0) return;
		const point = clientToDiagram(moveEvent.clientX, moveEvent.clientY);
		if (!point) return;
		moved = true;
		writeWaypoint(edgeId, index, { x: point.x - context.offset.x, y: point.y - context.offset.y });
	}

	function handlePointerUp(upEvent) {
		if (pointerId != null && upEvent.pointerId !== pointerId) return;
		finish();
	}

	function handlePointerCancel(cancelEvent) {
		if (pointerId != null && cancelEvent.pointerId !== pointerId) return;
		cancel();
	}

	function finish() {
		if (finished) return;
		finished = true;
		cleanup();
		if (moved) documentStore.endBatch();
		else documentStore.cancelBatch();
	}

	function cancel() {
		if (finished) return;
		finished = true;
		cleanup();
		if (moved) documentStore.updateEdge(edgeId, { waypoints: snapshot });
		documentStore.cancelBatch();
	}

	window.addEventListener('pointermove', handleMove);
	window.addEventListener('pointerup', handlePointerUp);
	window.addEventListener('pointercancel', handlePointerCancel);
	window.addEventListener('blur', cancel);
	window.addEventListener('gradiol:cancel-interaction', cancel);
}

function nudgeWaypoint(event, edgeId, index, dx, dy) {
	event.stopPropagation();
	event.preventDefault();
	const context = getEdgeContext(edgeId);
	const point = context?.edge?.waypoints?.[index];
	if (!point) return;
	documentStore.beginBatch();
	writeWaypoint(edgeId, index, { x: point.x + dx, y: point.y + dy });
	documentStore.endBatch();
}

function deleteWaypoint(event, edgeId, index) {
	event.stopPropagation();
	event.preventDefault();
	const current = documentStore.get().edges.find((item) => item.id === edgeId);
	if (!current) return;
	const waypoints = (current.waypoints ?? []).filter((_, i) => i !== index);
	documentStore.updateEdges([{ id: edgeId, data: { waypoints } }]);
}

function startLabelDrag(event, edgeId) {
	if (event.button != null && event.button !== 0) return;
	const pointerId = event.pointerId;
	event.stopPropagation();
	event.preventDefault();
	const context = getEdgeContext(edgeId);
	if (!context) return;
	const target = event.currentTarget;
	target?.setPointerCapture?.(pointerId);
	const originalOffset = context.edge.labelOffset;
	documentStore.beginBatch();
	let moved = false;
	let finished = false;

	function cleanup() {
		window.removeEventListener('pointermove', handleMove);
		window.removeEventListener('pointerup', handlePointerUp);
		window.removeEventListener('pointercancel', handlePointerCancel);
		window.removeEventListener('blur', cancel);
		window.removeEventListener('gradiol:cancel-interaction', cancel);
		try {
			if (pointerId != null && target?.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
		} catch {
			// Capture can already be gone when the pointer leaves the window.
		}
	}

	function handleMove(moveEvent) {
		if (pointerId != null && moveEvent.pointerId !== pointerId) return;
		if (moveEvent.buttons === 0) return;
		const point = clientToDiagram(moveEvent.clientX, moveEvent.clientY);
		if (!point) return;
		const ratio = getPolylineRatioAtPoint(context.geometry.points, point);
		moved = true;
		documentStore.updateEdge(edgeId, { labelOffset: Math.round(ratio * 1000) / 1000 });
	}

	function handlePointerUp(upEvent) {
		if (pointerId != null && upEvent.pointerId !== pointerId) return;
		finish();
	}

	function handlePointerCancel(cancelEvent) {
		if (pointerId != null && cancelEvent.pointerId !== pointerId) return;
		cancel();
	}

	function finish() {
		if (finished) return;
		finished = true;
		cleanup();
		if (moved) documentStore.endBatch();
		else documentStore.cancelBatch();
	}

	function cancel() {
		if (finished) return;
		finished = true;
		cleanup();
		if (moved) {
			if (originalOffset == null) documentStore.clearEdgeFields(edgeId, ['labelOffset']);
			else documentStore.updateEdge(edgeId, { labelOffset: originalOffset });
		}
		documentStore.cancelBatch();
	}

	window.addEventListener('pointermove', handleMove);
	window.addEventListener('pointerup', handlePointerUp);
	window.addEventListener('pointercancel', handlePointerCancel);
	window.addEventListener('blur', cancel);
	window.addEventListener('gradiol:cancel-interaction', cancel);
}

function addWaypoint(event, edgeId, insertion) {
	if (event.button != null && event.button !== 0) return;
	event.stopPropagation();
	event.preventDefault();
	const current = documentStore.get().edges.find((item) => item.id === edgeId);
	if (!current) return;
	const waypoints = Array.isArray(current.waypoints) ? [...current.waypoints] : [];
	waypoints.splice(insertion.index, 0, insertion.point);
	documentStore.beginBatch();
	documentStore.updateEdge(edgeId, { waypoints });
	documentStore.endBatch();
}

function resetRoute(event, edgeId) {
	if (event.button != null && event.button !== 0) return;
	event.stopPropagation();
	event.preventDefault();
	documentStore.clearEdgeFields(edgeId, ['waypoints', 'waypoint']);
}

export default function EdgeHandleRenderer() {
	const canvas = useStore(canvasStore);
	const storedDocument = useStore(documentStore);
	const selection = useStore(selectionStore);
	const activePage = useStore(pageStore);
	const scale = 1 / (canvas.k || 1);
	const document = useMemo(() => getPageScopedState(storedDocument, activePage), [storedDocument, activePage]);
	const allEdges = document.edges;
	const allNodes = document.nodes;
	// Same collision pass as EdgeRenderer: the "Geser"/"Reset rute" handles sit
	// exactly where the visible label was placed, not at the raw geometry point.
	const layout = useMemo(() => getEdgeLabelLayout(document), [document]);

	return (
		<g data-gradiol-ui="true">
			{selection.edges.map((edgeId) => {
				const edge = allEdges.find((item) => item.id === edgeId);
				if (!edge) return null;
				const sourceNode = allNodes.find((node) => node.id === edge.source);
				const targetNode = allNodes.find((node) => node.id === edge.target);
				if (!sourceNode || !targetNode) return null;
				const bundle = getEdgeBundleIndex(allEdges, edge);
				const geometry = getEdgeGeometry(sourceNode, targetNode, edge, bundle, allNodes);
				const offset = getEdgeBundleOffset(geometry.source, geometry.target, bundle);
				const waypoints = Array.isArray(edge.waypoints) ? edge.waypoints : [];
				const addPoints = getWaypointAddPoints(geometry, waypoints, bundle, 1);
				const labelPoint = layout.labelPositions[edgeId] ?? geometry.labelPoint ?? geometry.midPoint;
				const visiblePoint = (point) => ({ x: point.x + offset.x, y: point.y + offset.y });

				return (
					<g key={`handles-${edgeId}`}>
						{addPoints.map((insertion, index) => {
							const at = visiblePoint(insertion.point);
							return (
								<g
									key={`add-waypoint-${index}`}
									className="editor-edge-waypoint-add cursor-copy"
									data-gradiol-ui="true"
									data-gradiol-interaction="true"
									data-testid={`editor-edge-waypoint-add-${index + 1}`}
									data-edge-id={edgeId}
									role="button"
									tabIndex={0}
									aria-label={`Sisipkan titik rute pada segmen ${index + 1}`}
									onPointerDown={(event) => addWaypoint(event, edgeId, insertion)}
									onKeyDown={(event) => {
										if (event.key === 'Enter' || event.key === ' ') addWaypoint(event, edgeId, insertion);
									}}
								>
									<circle cx={at.x} cy={at.y} r={11 * scale} fill="transparent" />
									<circle cx={at.x} cy={at.y} r={5 * scale} className="fill-[var(--canvas)] stroke-[var(--border-strong)]" strokeWidth={1 * scale} />
									<text x={at.x} y={at.y + 3 * scale} textAnchor="middle" fontSize={9 * scale} fill="var(--text-faint)">+</text>
								</g>
							);
						})}

						{waypoints.map((point, index) => {
							const at = visiblePoint(point);
							return (
								<g
									key={`waypoint-${index}`}
									className="editor-edge-waypoint-group"
									data-gradiol-ui="true"
									data-gradiol-interaction="true"
									data-testid={`editor-edge-waypoint-drag-${index + 1}`}
									data-edge-id={edgeId}
									role="button"
									tabIndex={0}
									aria-label={`Geser waypoint ${index + 1}`}
									onPointerDown={(event) => startWaypointDrag(event, edgeId, index)}
									onKeyDown={(event) => {
										if (event.key === 'Delete' || event.key === 'Backspace') deleteWaypoint(event, edgeId, index);
										else if (event.key === 'Enter' || event.key === ' ') {
											event.preventDefault();
											event.stopPropagation();
											selectionStore.selectEdge(edgeId);
										} else if (event.key === 'ArrowLeft') nudgeWaypoint(event, edgeId, index, event.shiftKey ? -10 : -1, 0);
										else if (event.key === 'ArrowRight') nudgeWaypoint(event, edgeId, index, event.shiftKey ? 10 : 1, 0);
										else if (event.key === 'ArrowUp') nudgeWaypoint(event, edgeId, index, 0, event.shiftKey ? -10 : -1);
										else if (event.key === 'ArrowDown') nudgeWaypoint(event, edgeId, index, 0, event.shiftKey ? 10 : 1);
									}}
								>
									<circle cx={at.x} cy={at.y} r={11 * scale} fill="transparent" />
									<circle
										cx={at.x}
										cy={at.y}
										r={5 * scale}
										className="editor-edge-waypoint cursor-grab fill-[var(--canvas)] stroke-[var(--accent)]"
										strokeWidth={1.5 * scale}
										data-gradiol-ui="true"
									/>
								</g>
							);
						})}

						{edge.label ? (
							<g
								className="cursor-ew-resize"
								data-gradiol-ui="true"
								data-gradiol-interaction="true"
								data-testid="editor-edge-label-drag"
								data-edge-id={edgeId}
								aria-label="Geser label edge sepanjang garis"
								onPointerDown={(event) => startLabelDrag(event, edgeId)}
							>
								<rect
									x={labelPoint.x - 26 * scale}
									y={labelPoint.y - 30 * scale}
									width={52 * scale}
									height={16 * scale}
									rx={3 * scale}
									className="fill-[var(--surface-elevated)] stroke-[var(--border-strong)]"
									strokeWidth={1 * scale}
								/>
								<text x={labelPoint.x} y={labelPoint.y - 19 * scale} textAnchor="middle" fontSize={9 * scale} fill="var(--text-faint)">Geser</text>
							</g>
						) : null}

						{waypoints.length > 0 ? (
							<g
								className="cursor-pointer"
								data-gradiol-ui="true"
								data-gradiol-interaction="true"
								data-testid="editor-edge-canvas-reset-route"
								data-edge-id={edgeId}
								role="button"
								tabIndex={0}
								aria-label="Reset rute"
								onPointerDown={(event) => resetRoute(event, edgeId)}
								onKeyDown={(event) => {
									if (event.key === 'Enter' || event.key === ' ') resetRoute(event, edgeId);
								}}
							>
								<rect
									x={labelPoint.x - 26 * scale}
									y={labelPoint.y + 12 * scale}
									width={52 * scale}
									height={16 * scale}
									rx={3 * scale}
									className="fill-[var(--surface-elevated)] stroke-[var(--accent)]"
									strokeWidth={1 * scale}
								/>
								<text x={labelPoint.x} y={labelPoint.y + 23 * scale} textAnchor="middle" fontSize={9 * scale} fill="var(--accent)">Reset rute</text>
							</g>
						) : null}
					</g>
				);
			})}
		</g>
	);
}
