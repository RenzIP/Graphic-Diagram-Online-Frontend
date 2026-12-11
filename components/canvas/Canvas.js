'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore, clearLastPointer, setLastPointer } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { selectionStore } from '../../lib/stores/selection.js';
import { pageStore } from '../../lib/stores/page.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { presenceVisibility } from '../../lib/web/settingsEffects.js';
import { getPageScopedState } from '../../lib/utils/pages.js';
import { getAlignedAxes, getBorderPoint, getConnectorAlignmentTolerance, getEdgePreviewPath, getEffectiveEdgeCornerRadius, getHandlePoint, getNearestHandle, getNodeCenter } from '../../lib/utils/geometry.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';
import { createNodeFromShape, getDefaultNodeSize } from '../../lib/utils/nodes.js';
import { DEFAULT_EDGE_TYPE, MAX_ZOOM, MIN_ZOOM } from '../../lib/utils/constants.js';
import { getDiagramThemeDefaults } from '../../lib/utils/nodeStyle.js';
import { applyDefaultNodeStyle } from '../../lib/editor/stylePresets.js';
import { getUIPreference } from '../../lib/editor/uiPreferences.js';
import { nodesInRectangle, edgesInRectangle } from '../../lib/utils/bounds.js';
import { snapPoint } from '../../lib/utils/snap.js';
import { createFrameScheduler } from '../../lib/utils/raf.js';
import ShapeNode from '../nodes/ShapeNode.js';
import Grid from './Grid';

// The connection preview follows the style the finished edge will actually
// have: the new W7 default, or the existing type when re-attaching an end.
function getConnectionPreviewPath(start, end, sourceHandle, targetHandle, edge, axisX = null, axisY = null, tolerance = undefined) {
	// The dashed preview runs through the same straightening and chain axis as
	// the finished edge, so it never jogs and lines up with the edges above it.
	const type = edge?.type || DEFAULT_EDGE_TYPE;
	return getEdgePreviewPath(start, end, sourceHandle, targetHandle, {
		type,
		radius: getEffectiveEdgeCornerRadius(edge, type),
		fullRadius: type === 'orthogonal-rounded',
		axisX,
		axisY,
		tolerance
	});
}

export default function Canvas({ children, onSvgRef }) {
	const svgRef = useRef(null);
	const canvas = useStore(canvasStore);
	const document = useStore(documentStore);
	// Canonical per-chain axes so the drag preview lines up with the edges that
	// are already drawn in the same vertical/horizontal chain.
	const edgeAxes = useMemo(() => getAlignedAxes(document.nodes, document.edges), [document.nodes, document.edges]);
	const preferences = useStore(preferencesStore);
	const { canvasBackground, diagramTheme } = preferences;
	const [preferencesReady, setPreferencesReady] = useState(false);
	const [isPanning, setIsPanning] = useState(false);
	const [spacePressed, setSpacePressed] = useState(false);
	const [guides, setGuides] = useState([]);
	const [selectionBox, setSelectionBox] = useState({ start: { x: 0, y: 0 }, current: { x: 0, y: 0 }, active: false, additive: false });
	const [dragPreview, setDragPreview] = useState(null);
	const [dragItem, setDragItem] = useState(null);

	// F7: one scheduler coalesces pointer and wheel bursts into one task per
	// frame. Refs keep the window listeners stable while React re-renders.
	const scheduler = useMemo(() => createFrameScheduler(), []);
	const pointerRef = useRef({ x: 0, y: 0 });
	const panningRef = useRef(false);
	const selectionBoxRef = useRef(selectionBox);

	const screenToSvg = useCallback((clientX, clientY) => {
		const rect = svgRef.current?.getBoundingClientRect();
		const transform = canvasStore.get();
		return {
			x: (clientX - (rect?.left ?? 0) - transform.x) / transform.k,
			y: (clientY - (rect?.top ?? 0) - transform.y) / transform.k
		};
	}, []);

	useEffect(() => {
		onSvgRef?.(svgRef.current);
	}, [onSvgRef]);

	// P10: React attaches wheel listeners as passive, so calling
	// preventDefault() there logs a console error and lets Ctrl+wheel reach
	// the browser. A native non-passive listener keeps zoom/pan inside the
	// canvas without adding an application-level field or a new dependency.
	useEffect(() => {
		const svg = svgRef.current;
		if (!svg) return undefined;
		function onWheel(event) {
			event.preventDefault();
			const { clientX, clientY, deltaX, deltaY, ctrlKey } = event;
			scheduler.schedule('wheel', () => {
				if (!ctrlKey) {
					canvasStore.pan(-deltaX, -deltaY);
					return;
				}
				const rect = svgRef.current?.getBoundingClientRect();
				if (!rect) return;
				const center = { x: clientX - rect.left, y: clientY - rect.top };
				const zoomFactor = deltaY > 0 ? 0.9 : 1.1;
				canvasStore.update((t) => {
					const newK = Math.min(Math.max(t.k * zoomFactor, MIN_ZOOM), MAX_ZOOM);
					return { x: center.x - (center.x - t.x) * (newK / t.k), y: center.y - (center.y - t.y) * (newK / t.k), k: newK };
				});
			});
		}
		svg.addEventListener('wheel', onWheel, { passive: false });
		return () => svg.removeEventListener('wheel', onWheel);
	}, [scheduler]);

	useEffect(() => {
		setPreferencesReady(true);
	}, []);

	useEffect(() => {
		if (!spacePressed) return undefined;
		function onCapture(event) {
			if (event.button !== 0 || !event.target?.closest?.('.editor-canvas-surface')) return;
			event.preventDefault();
			event.stopPropagation();
			panningRef.current = true;
			pointerRef.current = { x: event.clientX, y: event.clientY };
			setIsPanning(true);
		}
		globalThis.document.addEventListener('mousedown', onCapture, true);
		return () => globalThis.document.removeEventListener('mousedown', onCapture, true);
	}, [spacePressed]);

	useEffect(() => {
		function isTyping(target) {
			return target instanceof HTMLElement
				&& (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
		}
		function onKeyDown(event) {
			if (event.code !== 'Space' || isTyping(event.target)) return;
			event.preventDefault();
			setSpacePressed(true);
		}
		function onKeyUp(event) {
			if (event.code === 'Space') setSpacePressed(false);
		}
		function onBlur() {
			setSpacePressed(false);
			panningRef.current = false;
			scheduler.cancel();
			setIsPanning(false);
			// A1: losing window focus is a cancellation, not a completed gesture.
			canvasStore.endConnection();
			clearLastPointer();
			window.dispatchEvent(new CustomEvent('gradiol:cancel-interaction'));
		}
		function onGuides(event) {
			setGuides(Array.isArray(event.detail?.lines) ? event.detail.lines : []);
		}
		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('keyup', onKeyUp);
		window.addEventListener('blur', onBlur);
		window.addEventListener('gradiol:guides', onGuides);
		return () => {
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);
			window.removeEventListener('blur', onBlur);
			window.removeEventListener('gradiol:guides', onGuides);
		};
	}, [scheduler]);

	useEffect(() => {
		let lastCursorSent = 0;
		function onMove(event) {
			const { clientX, clientY } = event;
			// Throttle collaboration cursor updates (50ms).
			const now = Date.now();
			if (now - lastCursorSent > 50) {
				const { x, y } = screenToSvg(clientX, clientY);
				window.dispatchEvent(new CustomEvent('gradiol:cursor', { detail: { x, y } }));
				import('../../lib/ws/client.js').then(({ wsClient }) => {
					wsClient.send({ type: 'cursor_move', x, y });
				});
				lastCursorSent = now;
			}

			scheduler.schedule('pointer', () => {
				const box = selectionBoxRef.current;
				const point = screenToSvg(clientX, clientY);
				setLastPointer(point);
				if (box.active) {
					const { x, y } = point;
					const next = { ...box, current: { x, y } };
					selectionBoxRef.current = next;
					setSelectionBox(next);
					return;
				}
				if (panningRef.current) {
					const dx = clientX - pointerRef.current.x;
					const dy = clientY - pointerRef.current.y;
					pointerRef.current = { x: clientX, y: clientY };
					canvasStore.pan(dx, dy);
				}
				if (canvasStore.get().connecting) {
					canvasStore.updateConnection(screenToSvg(clientX, clientY));
				}
			});
		}
		function onUp(event) {
			// Apply any coalesced movement before reading gesture state.
			scheduler.flush();
			const box = selectionBoxRef.current;
			if (box.active) {
				const rect = {
					x: Math.min(box.start.x, box.current.x),
					y: Math.min(box.start.y, box.current.y),
					right: Math.max(box.start.x, box.current.x),
					bottom: Math.max(box.start.y, box.current.y)
				};
				const w = rect.right - rect.x;
				const h = rect.bottom - rect.y;
				const additive = box.additive || event.shiftKey || event.ctrlKey || event.metaKey;
				if (w < 2 && h < 2) {
					if (!additive) selectionStore.clear();
				} else {
					const currentDocument = getPageScopedState(documentStore.get(), pageStore.get());
					const nodeIds = nodesInRectangle(currentDocument.nodes, rect);
					const edgeIds = edgesInRectangle(currentDocument.edges, currentDocument.nodes, rect);
					if (additive) {
						const current = selectionStore.get();
						selectionStore.selectMany(
							[...new Set([...current.nodes, ...nodeIds])],
							[...new Set([...current.edges, ...edgeIds])]
						);
					} else {
						selectionStore.selectMany(nodeIds, edgeIds);
					}
				}
				const next = { ...box, active: false };
				selectionBoxRef.current = next;
				setSelectionBox(next);
			}
			panningRef.current = false;
			setIsPanning(false);
			if (canvasStore.get().connecting) canvasStore.endConnection();
		}
		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
		return () => {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
			scheduler.cancel();
		};
	}, [screenToSvg, scheduler]);

	// A1: every transient interaction (connection preview, drag, resize, rotate)
	// converges on one cancellation boundary. A pointerup on a node is left to
	// NodeItem's mouseup handler so a successful connection still commits.
	useEffect(() => {
		function cancelConnection() {
			if (!canvasStore.get().connecting) return false;
			canvasStore.endConnection();
			clearLastPointer();
			return true;
		}
		function cancelInteraction() {
			// A released pointer capture must not undo an unrelated node drag or
			// rotation. Only an active connection preview needs this broadcast;
			// the editor page broadcasts Escape separately for node gestures.
			if (cancelConnection()) window.dispatchEvent(new CustomEvent('gradiol:cancel-interaction'));
		}
		function onPointerUp(event) {
			const target = event.target;
			const onNode = target instanceof Element && target.closest?.('[data-gradiol-node-id]');
			if (!onNode && canvasStore.get().connecting) {
				canvasStore.endConnection();
				clearLastPointer();
			}
		}
		function onEscape(event) {
			if (event.key === 'Escape') cancelInteraction();
		}
		function onVisibilityChange() {
			cancelInteraction();
		}
		window.addEventListener('pointerup', onPointerUp);
		window.addEventListener('pointercancel', cancelInteraction);
		window.addEventListener('lostpointercapture', cancelInteraction, true);
		window.addEventListener('keydown', onEscape);
		globalThis.document.addEventListener('visibilitychange', onVisibilityChange);
		const unsubscribeSelection = selectionStore.subscribe(() => {
			if (canvasStore.get().connecting) {
				canvasStore.endConnection();
				clearLastPointer();
			}
		});
		return () => {
			window.removeEventListener('pointerup', onPointerUp);
			window.removeEventListener('pointercancel', cancelInteraction);
			window.removeEventListener('lostpointercapture', cancelInteraction, true);
			window.removeEventListener('keydown', onEscape);
			globalThis.document.removeEventListener('visibilitychange', onVisibilityChange);
			unsubscribeSelection();
			canvasStore.endConnection();
			clearLastPointer();
		};
	}, []);

	function parseDragData(event) {
		try {
			const data = event.dataTransfer.getData('application/gradiol-node');
			if (!data) return null;
			return JSON.parse(data);
		} catch {
			return null;
		}
	}

	function handleDragOver(event) {
		event.preventDefault();
		if (event.dataTransfer.types.includes('application/gradiol-node')) {
			const coords = screenToSvg(event.clientX, event.clientY);
			setDragPreview(coords);
			// Only parse item data when it changes to avoid extra work
			setDragItem((prev) => {
				if (prev) return prev;
				const data = parseDragData(event);
				return data || null;
			});
		}
	}

	function handleDragLeave() {
		setDragPreview(null);
		setDragItem(null);
	}

	function handleDrop(event) {
		event.preventDefault();
		setDragPreview(null);
		setDragItem(null);
		const data = parseDragData(event);
		if (!data) return;
		try {
			const { type, label, style, data: extraData, width, height } = data;
			const raw = screenToSvg(event.clientX, event.clientY);
			const coords = snapPoint(raw, Number(preferences.gridSize) > 0 ? Number(preferences.gridSize) : 20, preferences.snapToGrid === true);
			const node = createNodeFromShape(type, label, coords);
			// Scratchpad drops may carry a saved style/data snapshot. Ordinary
			// library shapes send only type/label and keep the old behaviour.
			if (style && typeof style === 'object') node.style = { ...style };
			if (extraData && typeof extraData === 'object') node.data = { ...extraData };
			if (Number.isFinite(width)) node.width = width;
			if (Number.isFinite(height)) node.height = height;
			documentStore.addNode(applyDefaultNodeStyle(node, getUIPreference('defaultNodeStyle', null)));
		} catch (err) {
			console.error('[Canvas] Failed to handle drop:', err);
		}
	}

	function handleMouseDown(event) {
		const target = event.target;
		if ((target.tagName === 'svg' || target.tagName === 'rect') && event.button === 0) {
			// P10: the SVG owns canvas focus so Tab cycles objects after a
			// canvas click, while Tab from the untouched page body still
			// reaches the menu/toolbar (see the editor page key handler).
			svgRef.current?.focus?.({ preventScroll: true });
			const { x, y } = screenToSvg(event.clientX, event.clientY);
			const additive = event.shiftKey || event.ctrlKey || event.metaKey;
			const next = { active: true, start: { x, y }, current: { x, y }, additive };
			selectionBoxRef.current = next;
			setSelectionBox(next);
			if (!additive) selectionStore.clear();
		} else if (event.button === 1) {
			panningRef.current = true;
			pointerRef.current = { x: event.clientX, y: event.clientY };
			setIsPanning(true);
			event.preventDefault();
		}
	}

	const conn = canvas.connecting;
	const startNode = conn ? document.nodes.find((n) => n.id === conn.sourceNodeId) : null;
	const candidateNode = conn?.candidateNodeId ? document.nodes.find((n) => n.id === conn.candidateNodeId) : null;
	const startPos =
		startNode && conn
			? conn.sourceHandle
				? getHandlePoint(startNode, conn.sourceHandle)
				: getBorderPoint(startNode, conn.mousePos || getNodeCenter(startNode))
			: null;
	const previewTargetHandle = candidateNode && conn?.mousePos ? getNearestHandle(candidateNode, conn.mousePos) : 'top';
	// Match the finished edge, which pins an explicit target handle to the exact
	// side midpoint. Using a diagonal border point here made the preview land in
	// a different spot than the edge, so the line jumped on release.
	const previewTarget = candidateNode
		? getHandlePoint(candidateNode, previewTargetHandle)
		: conn?.mousePos;
	const previewSourceHandle = conn?.sourceHandle || 'bottom';
	const previewEdge = conn?.modifyingEdgeId ? document.edges.find((edge) => edge.id === conn.modifyingEdgeId) : null;
	// Prefer the source node's chain axis (or the drop target's when the source
	// has none) so a vertical preview stays on the same X as the line above it.
	const previewAxisX = (startNode && edgeAxes.x.get(startNode.id)) ?? (candidateNode && edgeAxes.x.get(candidateNode.id)) ?? null;
	const previewAxisY = (startNode && edgeAxes.y.get(startNode.id)) ?? (candidateNode && edgeAxes.y.get(candidateNode.id)) ?? null;
	const previewTolerance = startNode && candidateNode ? getConnectorAlignmentTolerance(startNode, candidateNode) : undefined;
	const boxX = Math.min(selectionBox.start.x, selectionBox.current.x);
	const boxY = Math.min(selectionBox.start.y, selectionBox.current.y);
	const boxW = Math.abs(selectionBox.current.x - selectionBox.start.x);
	const boxH = Math.abs(selectionBox.current.y - selectionBox.start.y);

	const collab = useStore(collaborationStore);
	const presence = presenceVisibility(preferences);
	const themeDefaults = preferencesReady ? getDiagramThemeDefaults(diagramTheme) : {};
	const canvasStyle = preferencesReady
		? {
				...(canvasBackground ? { backgroundColor: canvasBackground, '--canvas': canvasBackground } : {}),
				...(themeDefaults.fill ? { '--node-default-fill': themeDefaults.fill } : {}),
				...(themeDefaults.stroke ? { '--node-default-stroke': themeDefaults.stroke } : {})
			}
		: undefined;

	return (
		<div className="editor-canvas-surface relative h-full w-full overflow-hidden bg-[var(--canvas)]" style={canvasStyle}>
			<svg ref={svgRef} className={`block h-full w-full touch-none ${spacePressed || isPanning ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`} role="application" aria-label="Diagram Canvas" data-testid="editor-canvas" tabIndex={0} onMouseDown={handleMouseDown} onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
				<Grid />
				<g transform={`translate(${canvas.x} ${canvas.y}) scale(${canvas.k})`}>
					{children}
					{conn && startPos && previewTarget ? (
						<path
							d={getConnectionPreviewPath(startPos, previewTarget, previewSourceHandle, previewTargetHandle, previewEdge, previewAxisX, previewAxisY, previewTolerance)}
							className="editor-connection-preview pointer-events-none stroke-[var(--accent)]"
							strokeDasharray="6 4"
							data-gradiol-ui="true"
							strokeLinecap="round"
							fill="none"
						/>
					) : null}
					{selectionBox.active ? <rect x={boxX} y={boxY} width={boxW} height={boxH} className="editor-selection-box pointer-events-none fill-[var(--surface-hover)] stroke-[var(--accent)]" data-gradiol-ui="true" /> : null}
					{preferences.smartGuides !== false ? guides.map((line, index) => (
						<line
							key={`${line.axis}-${index}`}
							x1={line.axis === 'x' ? line.at : line.from}
							x2={line.axis === 'x' ? line.at : line.to}
							y1={line.axis === 'y' ? line.at : line.from}
							y2={line.axis === 'y' ? line.at : line.to}
							className="editor-guide-line pointer-events-none stroke-[var(--accent)]"
							vectorEffect="non-scaling-stroke"
							data-gradiol-ui="true"
						/>
					)) : null}

					{/* Drop preview indicator */}
					{dragPreview ? (
						<g className="pointer-events-none" pointerEvents="none" style={{ opacity: 0.65 }} data-gradiol-ui="true">
							{dragItem ? (
								<g transform={`translate(${dragPreview.x - (dragItem.width || 120) / 2} ${dragPreview.y - (dragItem.height || 60) / 2})`}>
									<ShapeNode
										node={{
											id: 'drag-preview',
											type: dragItem.type,
											label: dragItem.label,
											width: dragItem.width || 120,
											height: dragItem.height || 60,
											position: { x: 0, y: 0 },
											style: { stroke: 'var(--accent)', strokeWidth: 1, fill: 'var(--surface-hover)' }
										}}
									/>
								</g>
							) : (
								<>
									<circle cx={dragPreview.x} cy={dragPreview.y} r={8} className="editor-drop-preview fill-[var(--surface-hover)] stroke-[var(--accent)]" strokeDasharray="4 2" />
									<circle cx={dragPreview.x} cy={dragPreview.y} r={2} className="fill-[var(--accent)]" />
								</>
							)}
						</g>
					) : null}

					{/* Remote Cursors — counter-scaled by 1/k so they keep a constant
					    on-screen size regardless of the current zoom level. */}
					{presence.cursors ? Object.entries(collab?.cursors || {}).map(([userId, pos]) => {
						const user = collab.users.find(u => u.id === userId);
						if (!user) return null;
						const showName = presence.names;
						const label = showName ? (user.name || user.id) : '';
						return (
							<g key={userId} transform={`translate(${pos.x} ${pos.y}) scale(${1 / canvas.k})`} className="pointer-events-none transition-transform duration-75 ease-out" data-gradiol-ui="true" data-testid={`editor-remote-cursor-${userId}`}>
								{/* Cursor SVG icon */}
								<path d="M0,0 L11,11 L4.8,11 L0,20 Z" fill={user.color} stroke="var(--surface-elevated)" strokeWidth="1.5" />
								{/* Name badge */}
								{showName ? (
									<>
										<rect x="12" y="12" rx="4" width={label.length * 7 + 10} height="20" fill={user.color} />
										<text x="17" y="25" fontSize="10" fill="var(--accent-ink)" fontWeight="bold">{label}</text>
									</>
								) : null}
							</g>
						);
					}) : null}
				</g>
			</svg>
		</div>
	);
}
