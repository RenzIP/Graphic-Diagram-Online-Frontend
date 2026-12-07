'use client';

import { memo, useEffect, useState } from 'react';
import { useGestureBatch } from '../../hooks/useGestureBatch.js';
import { getEdgeLabelSize } from '../../lib/utils/edgeLabelSize.js';
import { getEffectiveStrokeDasharray } from '../../lib/utils/edgeVisuals.js';
import { getEdgeGeometry, getWaypointInsertion } from '../../lib/utils/geometry.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { EDGE_MARKER_SHAPES, getEdgeMarkerDefinition } from '../../lib/utils/constants.js';
import { useStore } from '../../hooks/useStore.js';

/** Marker viewBox and reference point so the arrow tip lands exactly on the path end. */
const MARKER_VIEWBOX = '0 0 10 7';

function BaseEdge({ edge, sourceNode, targetNode, bundle = { index: 0, total: 1 }, allNodes = [], geometry: suppliedGeometry = null, labelPosition: suppliedLabelPosition = null, jumpMarks = [] }) {
	const selection = useStore(selectionStore);
	const { waypointMode } = useStore(preferencesStore);
	const [isEditing, setIsEditing] = useState(false);
	const [isEditingLink, setIsEditingLink] = useState(false);
	const [linkDraft, setLinkDraft] = useState(edge.link ?? '');
	const labelGesture = useGestureBatch();

	const geometry = suppliedGeometry ?? getEdgeGeometry(sourceNode, targetNode, edge, bundle, allNodes);
	const { path, midPoint, labelPoint, source, target } = geometry;
	const labelPosition = suppliedLabelPosition ?? labelPoint ?? midPoint;
	const isSelected = selection.edges.includes(edge.id);

	useEffect(() => {
		function onEditText() {
			if (isSelected && edge.locked !== true) setIsEditing(true);
		}
		function onCancel() {
			setIsEditing(false);
			setIsEditingLink(false);
		}
		function onEditLink() {
			if (!isSelected || edge.locked === true) return;
			setLinkDraft(edge.link ?? '');
			setIsEditingLink(true);
		}
		window.addEventListener('gradiol:edit-text', onEditText);
		window.addEventListener('gradiol:edit-link', onEditLink);
		window.addEventListener('gradiol:cancel-interaction', onCancel);
		return () => {
			window.removeEventListener('gradiol:edit-text', onEditText);
			window.removeEventListener('gradiol:edit-link', onEditLink);
			window.removeEventListener('gradiol:cancel-interaction', onCancel);
		};
	}, [isSelected, edge.link, edge.locked]);

	const strokeColor = isSelected ? 'var(--accent)' : edge.style?.stroke || 'var(--text-muted)';
	const strokeWidth = (edge.style?.strokeWidth || 2) + (isSelected ? 1 : 0);
	const strokeDasharray = getEffectiveStrokeDasharray(edge);
	const strokeOpacity = edge.style?.opacity ?? 1;
	const strokeLinecap = edge.style?.strokeLinecap || 'round';
	const strokeLinejoin = edge.style?.strokeLinejoin || 'round';

	const endMarkerType = edge.markerEnd === 'none' ? null : edge.markerEnd || 'arrow';
	const startMarkerType = edge.markerStart && edge.markerStart !== 'none' ? edge.markerStart : null;
	const markerEndId = endMarkerType ? `marker-end-${edge.id}` : null;
	const markerStartId = startMarkerType ? `marker-start-${edge.id}` : null;
	const markerEnd = markerEndId ? `url(#${markerEndId})` : undefined;
	const markerStart = markerStartId ? `url(#${markerStartId})` : undefined;
	// F3 edge effects. Sketch is a per-edge SVG displacement filter; shadow is
	// a CSS drop-shadow on the wrapper so both can coexist.
	const sketchFilterId = edge.sketch === true ? `edge-sketch-${edge.id}` : null;
	const sketchFilter = sketchFilterId ? `url(#${sketchFilterId})` : undefined;
	const shadowStyle = edge.shadow === true ? { filter: 'drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35))' } : undefined;

	const label = edge.label || '';
	const labelColor = edge.style?.labelColor || 'var(--text-muted)';
	const { fontSize: labelFontSize, width: labelWidth, height: labelHeight } = getEdgeLabelSize(label, edge.style);
	const markerSize = edge.style?.markerSize || 5;

	function handleClick(e) {
		e.stopPropagation();
		if (edge.locked === true) {
			selectionStore.selectEdge(edge.id, e.shiftKey || e.ctrlKey || e.metaKey);
			return;
		}
		if (waypointMode && !e.target?.closest?.('[data-gradiol-interaction="true"]')) {
			const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect?.();
			if (rect) {
				const transform = canvasStore.get();
				const point = {
					x: (e.clientX - rect.left - transform.x) / transform.k,
					y: (e.clientY - rect.top - transform.y) / transform.k
				};
				const insertion = getWaypointInsertion(geometry, point, edge.waypoints ?? [], bundle);
				const waypoints = [...(edge.waypoints ?? [])];
				waypoints.splice(insertion.index, 0, insertion.point);
				documentStore.updateEdges([{ id: edge.id, data: { waypoints } }]);
			}
		}
		selectionStore.selectEdge(edge.id, e.shiftKey || e.ctrlKey || e.metaKey);
	}

	function startReconnect(e, isSource) {
		if (edge.locked === true) return;
		e.stopPropagation();
		e.preventDefault();
		const handle = isSource ? edge.sourceHandle || 'bottom' : edge.targetHandle || 'top';
		const nodeId = isSource ? edge.source : edge.target;
		const pos = isSource ? source : target;
		// Drag from this end to re-attach to another node
		canvasStore.startConnection(nodeId, handle, { x: pos.x, y: pos.y }, edge.id, isSource);
	}

	return (
		<g
			className="group"
			data-gradiol-edge-id={edge.id}
			onClick={handleClick}
			onDoubleClick={(e) => {
				e.stopPropagation();
				if (edge.locked !== true) setIsEditing(true);
			}}
			role="button"
			tabIndex={0}
			aria-label={`Sambungan dari ${sourceNode?.label || edge.source} ke ${targetNode?.label || edge.target}${label ? `: ${label}` : ''}`}
			onKeyDown={(event) => {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					event.stopPropagation();
					selectionStore.selectEdge(edge.id, event.shiftKey || event.ctrlKey || event.metaKey);
				} else if (event.key === 'F2') {
					event.preventDefault();
					selectionStore.selectEdge(edge.id);
					if (edge.locked !== true) setIsEditing(true);
				}
			}}
		>
			{/* Hit area: UI-only and explicitly marked so export can filter it. */}
			<path d={path} stroke="transparent" strokeWidth="18" fill="none" className="cursor-pointer" data-gradiol-ui="true" />

			{/* Visible edge: keep user dash patterns in exports. */}
			<g style={shadowStyle}>
				<path
					d={path}
					stroke={strokeColor}
					strokeWidth={strokeWidth}
					strokeDasharray={strokeDasharray}
					strokeOpacity={strokeOpacity}
					strokeLinecap={strokeLinecap}
					strokeLinejoin={strokeLinejoin}
					fill="none"
					markerEnd={markerEnd}
					markerStart={markerStart}
					filter={sketchFilter}
					data-gradiol-edge="true"
					className={`editor-edge-line transition-colors ${edge.animated ? 'animate-[dash_1s_linear_infinite]' : ''}`}
				/>

				{/* Crossing bridges are part of the diagram, not editor UI. */}
				{jumpMarks.map((mark, index) => (
					<g key={`jump-${index}`} className="pointer-events-none" data-gradiol-edge="true">
						<path d={mark.path} stroke="var(--canvas)" strokeWidth={strokeWidth + 4} strokeLinecap="round" fill="none" />
						<path d={mark.path} stroke={strokeColor} strokeWidth={strokeWidth} strokeLinecap="round" strokeOpacity={strokeOpacity} fill="none" />
					</g>
				))}
			</g>

			{waypointMode && (edge.waypoints ?? []).length ? (
				<g data-gradiol-ui="true" className="pointer-events-none">
					{edge.waypoints.map((point, index) => (
						<circle key={index} cx={point.x} cy={point.y} r={3} fill="var(--surface-elevated)" stroke="var(--accent)" strokeWidth="1" />
					))}
				</g>
			) : null}

			{/* Selection endpoints for reconnect */}
			{isSelected ? (
				<>
					<circle
						cx={source.x}
						cy={source.y}
						r={3.5}
						className="editor-edge-endpoint fill-[var(--canvas)] stroke-[var(--accent)] cursor-crosshair"
						data-gradiol-ui="true"
						onMouseDown={(e) => startReconnect(e, true)}
					/>
					<circle
						cx={target.x}
						cy={target.y}
						r={3.5}
						className="editor-edge-endpoint fill-[var(--canvas)] stroke-[var(--accent)] cursor-crosshair"
						data-gradiol-ui="true"
						onMouseDown={(e) => startReconnect(e, false)}
					/>
				</>
			) : null}

			{isEditing ? (
				<foreignObject x={labelPosition.x - 48} y={labelPosition.y - 14} width="96" height="28" data-gradiol-ui="true">
					<input
						autoFocus
						value={label}
						onChange={(e) => { labelGesture.start(); documentStore.updateEdge(edge.id, { label: e.target.value }); }}
						onBlur={() => { labelGesture.end(); setIsEditing(false); }}
						onKeyDown={(e) => {
							if (e.key === 'Enter' || e.key === 'Escape') {
								e.preventDefault();
								labelGesture.end();
								setIsEditing(false);
							}
						}}
						className="editor-edge-label-input h-full w-full rounded border border-[var(--accent)] bg-[var(--surface-elevated)] text-center text-xs text-[var(--text)] focus:outline-none"
					/>
				</foreignObject>
			) : label ? (
				<>
					<rect
						x={labelPosition.x - labelWidth / 2}
						y={labelPosition.y - labelHeight / 2}
						width={labelWidth}
						height={labelHeight}
						rx="3"
						fill="var(--canvas)"
						stroke="var(--border-strong)"
						strokeWidth="1"
					/>
					<text
						x={labelPosition.x}
						y={labelPosition.y}
						dy={labelFontSize * 0.36}
						textAnchor="middle"
						fontSize={labelFontSize}
						fill={labelColor}
						className="pointer-events-none select-none"
					>
						{label}
					</text>
				</>
			) : null}

			{isEditingLink ? (
				<foreignObject x={labelPosition.x - 72} y={labelPosition.y + 10} width="144" height="30" data-gradiol-ui="true">
					<input
						autoFocus
						value={linkDraft}
						placeholder="https://…"
						data-testid="editor-edge-link-input"
						onChange={(e) => setLinkDraft(e.target.value)}
						onBlur={() => { if (linkDraft.trim()) documentStore.updateEdge(edge.id, { link: linkDraft.trim() }); else documentStore.clearEdgeFields(edge.id, ['link']); setIsEditingLink(false); }}
						onKeyDown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								if (linkDraft.trim()) documentStore.updateEdge(edge.id, { link: linkDraft.trim() });
								else documentStore.clearEdgeFields(edge.id, ['link']);
								setIsEditingLink(false);
							} else if (e.key === 'Escape') {
								e.preventDefault();
								setIsEditingLink(false);
							}
						}}
						className="h-full w-full rounded border border-[var(--accent)] bg-[var(--surface-elevated)] px-2 text-center text-xs text-[var(--text)] focus:outline-none"
					/>
				</foreignObject>
			) : null}

			{/* Per-edge markers so color matches stroke and IDs never collide */}
			<defs>
				{sketchFilterId ? (
					<filter id={sketchFilterId} x="-10%" y="-10%" width="120%" height="120%">
						<feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="3" result="noise" />
						<feDisplacementMap in="SourceGraphic" in2="noise" scale="2.5" xChannelSelector="R" yChannelSelector="G" />
					</filter>
				) : null}
				{endMarkerType ? (
					<marker
						id={markerEndId}
						viewBox={MARKER_VIEWBOX}
						markerWidth={markerSize}
						markerHeight={markerSize * 0.7}
						refX="10"
						refY="3.5"
						orient="auto"
						markerUnits="strokeWidth"
					>
						<path
							d={EDGE_MARKER_SHAPES[getEdgeMarkerDefinition(endMarkerType)?.shape] || EDGE_MARKER_SHAPES.classic}
							fill={getEdgeMarkerDefinition(endMarkerType)?.filled === false ? 'none' : strokeColor}
							stroke={strokeColor}
							strokeWidth={getEdgeMarkerDefinition(endMarkerType)?.filled === false ? 1.2 : 0}
						/>
					</marker>
				) : null}
				{startMarkerType ? (
					<marker
						id={markerStartId}
						viewBox={MARKER_VIEWBOX}
						markerWidth={markerSize}
						markerHeight={markerSize * 0.7}
						refX="0"
						refY="3.5"
						orient="auto-start-reverse"
						markerUnits="strokeWidth"
					>
						<path
							d={EDGE_MARKER_SHAPES[getEdgeMarkerDefinition(startMarkerType)?.shape] || EDGE_MARKER_SHAPES.classic}
							fill={getEdgeMarkerDefinition(startMarkerType)?.filled === false ? 'none' : strokeColor}
							stroke={strokeColor}
							strokeWidth={getEdgeMarkerDefinition(startMarkerType)?.filled === false ? 1.2 : 0}
						/>
					</marker>
				) : null}
			</defs>
		</g>
	);
}

// P10: EdgeRenderer hands each edge a memoised layout object. Skipping
// unchanged edges keeps wheel/drag frames small on dense diagrams.
export default memo(BaseEdge);
