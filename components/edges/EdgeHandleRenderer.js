'use client';

import { useMemo } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getEdgeLabelLayout } from '../../lib/utils/edgeLabelLayout.js';
import { getEdgeBundleIndex, getEdgeGeometry, getPolylineRatioAtPoint } from '../../lib/utils/geometry.js';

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

function getEdgeById(id) {
	return documentStore.get().edges.find((edge) => edge.id === id) ?? null;
}

function getNodeById(id) {
	return documentStore.get().nodes.find((node) => node.id === id) ?? null;
}

function roundPoint(point) {
	return { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 };
}

function startWaypointDrag(event, edgeId, index) {
	event.stopPropagation();
	event.preventDefault();
	const edge = getEdgeById(edgeId);
	if (!edge) return;
	documentStore.beginBatch();
	let moved = false;

	function handleMove(moveEvent) {
		const point = clientToDiagram(moveEvent.clientX, moveEvent.clientY);
		if (!point) return;
		moved = true;
		const current = getEdgeById(edgeId);
		if (!current) return;
		const waypoints = Array.isArray(current.waypoints) ? [...current.waypoints] : [];
		waypoints[index] = roundPoint(point);
		documentStore.updateEdge(edgeId, { waypoints });
	}

	function finish() {
		window.removeEventListener('mousemove', handleMove);
		window.removeEventListener('mouseup', finish);
		if (moved) documentStore.endBatch();
		else documentStore.cancelBatch();
	}

	window.addEventListener('mousemove', handleMove);
	window.addEventListener('mouseup', finish);
}

function startLabelDrag(event, edgeId) {
	event.stopPropagation();
	event.preventDefault();
	const edge = getEdgeById(edgeId);
	if (!edge) return;
	documentStore.beginBatch();
	let moved = false;

	function handleMove(moveEvent) {
		const point = clientToDiagram(moveEvent.clientX, moveEvent.clientY);
		if (!point) return;
		const current = getEdgeById(edgeId);
		const sourceNode = current && getNodeById(current.source);
		const targetNode = current && getNodeById(current.target);
		if (!current || !sourceNode || !targetNode) return;
		const bundle = getEdgeBundleIndex(documentStore.get().edges, current);
		const geometry = getEdgeGeometry(sourceNode, targetNode, current, bundle, documentStore.get().nodes);
		const ratio = getPolylineRatioAtPoint(geometry.points, point);
		moved = true;
		documentStore.updateEdge(edgeId, { labelOffset: Math.round(ratio * 1000) / 1000 });
	}

	function finish() {
		window.removeEventListener('mousemove', handleMove);
		window.removeEventListener('mouseup', finish);
		if (moved) documentStore.endBatch();
		else documentStore.cancelBatch();
	}

	window.addEventListener('mousemove', handleMove);
	window.addEventListener('mouseup', finish);
}

function addWaypoint(event, edgeId, point) {
	event.stopPropagation();
	event.preventDefault();
	const edge = getEdgeById(edgeId);
	if (!edge) return;
	const waypoints = Array.isArray(edge.waypoints) ? [...edge.waypoints] : [];
	waypoints.push(roundPoint(point));
	documentStore.beginBatch();
	documentStore.updateEdge(edgeId, { waypoints });
	documentStore.endBatch();
}

function resetRoute(event, edgeId) {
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
				const waypoints = Array.isArray(edge.waypoints) ? edge.waypoints : [];
				const routePoints = [geometry.source, ...waypoints, geometry.target];
				const labelPoint = layout.labelPositions[edgeId] ?? geometry.labelPoint ?? geometry.midPoint;

				return (
					<g key={`handles-${edgeId}`}>
						{waypoints.map((point, index) => (
							<circle
								key={`waypoint-${index}`}
								cx={point.x}
								cy={point.y}
								r={5 * scale}
								className="editor-edge-waypoint cursor-grab fill-[var(--canvas)] stroke-[var(--accent)]"
								strokeWidth={1.5 * scale}
								data-gradiol-ui="true"
								aria-label={`Geser waypoint ${index + 1}`}
								onMouseDown={(event) => startWaypointDrag(event, edgeId, index)}
							/>
						))}

						{routePoints.slice(0, -1).map((point, index) => {
							const next = routePoints[index + 1];
							const middle = { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 };
							return (
								<g
									key={`add-waypoint-${index}`}
									className="cursor-copy"
									data-gradiol-ui="true"
									aria-label={`Tambah waypoint pada segmen ${index + 1}`}
									onMouseDown={(event) => addWaypoint(event, edgeId, middle)}
								>
									<circle cx={middle.x} cy={middle.y} r={5 * scale} className="fill-[var(--canvas)] stroke-[var(--border-strong)]" strokeWidth={1 * scale} />
									<text x={middle.x} y={middle.y + 3 * scale} textAnchor="middle" fontSize={9 * scale} fill="var(--text-faint)">+</text>
								</g>
							);
						})}

						{edge.label ? (
							<g
								className="cursor-ew-resize"
								data-gradiol-ui="true"
								aria-label="Geser label edge sepanjang garis"
								onMouseDown={(event) => startLabelDrag(event, edgeId)}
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
								aria-label="Reset rute"
								onMouseDown={(event) => resetRoute(event, edgeId)}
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
