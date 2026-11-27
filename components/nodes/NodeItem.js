'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';
import { wsClient } from '../../lib/ws/client.js';
import { selectionStore as mySelectionStore } from '../../lib/stores/selection.js';
import { getNearestHandle } from '../../lib/utils/geometry.js';
import { getNodeTransform, resolveNodeTransform } from '../../lib/utils/nodeStyle.js';
import { getNodeBounds, computeSnapGuides } from '../../lib/utils/bounds.js';
import { snapDrag, snapSize } from '../../lib/utils/snap.js';
import { createFrameScheduler } from '../../lib/utils/raf.js';
import {
	ARROW_DIRECTIONS,
	arrowHandle,
	buildAdjacentNode,
	buildAdjacentEdge,
	pointerAngle,
	rotationFromDrag
} from '../../lib/utils/affordance.js';
import { buildVisualUpdates } from '../../lib/editor/styleUpdates.js';

export default function NodeItem({ node, children, isSelected }) {
	const canvas = useStore(canvasStore);
	const collab = useStore(collaborationStore);
	const selection = useStore(mySelectionStore);
	const preferences = useStore(preferencesStore);
	const snapEnabled = preferences.snapToGrid === true;
	const gridSize = Number(preferences.gridSize) > 0 ? Number(preferences.gridSize) : 20;

	const lockUserId = collab.locks[node.id];
	
	// A better check for isLockedByOther: we need to know OUR user ID. But we don't have it explicitly stored easily accessible.
	// Actually, the server rejects our lock if someone else has it. The UI can just check if lockUserId exists. 
	// If we locked it, we would have received a `node_locked` event with `by: our_id`.
	// For simplicity, let's just assume if it's locked and we aren't dragging it, it's locked by someone else.
	const [drag, setDrag] = useState(null);
	const [resize, setResize] = useState(null);
	const [rotate, setRotate] = useState(null);
	const [isEditing, setIsEditing] = useState(false);
	const arrowGesture = useRef(null);
	const nodeRef = useRef(node);
	// F7: drag/resize/rotate moves are coalesced to one document update per
	// frame; the history batch still records a single gesture.
	const scheduler = useMemo(() => createFrameScheduler(), []);

	const isLocked = lockUserId && !drag && !resize && !rotate && !isEditing;
	const lockerUser = isLocked ? collab.users.find(u => u.id === lockUserId) : null;

	const createAdjacent = useCallback((direction) => {
		const id = nodeRef.current.id;
		const source = documentStore.get().nodes.find((candidate) => candidate.id === id) ?? nodeRef.current;
		const newNode = buildAdjacentNode(source, direction);
		const edge = buildAdjacentEdge(source, newNode, direction);
		documentStore.beginBatch();
		try {
			documentStore.addNode(newNode);
			documentStore.addEdge(edge);
		} finally {
			documentStore.endBatch();
		}
		mySelectionStore.selectNodes([newNode.id]);
	}, []);

	useEffect(() => {
		nodeRef.current = node;
	}, [node]);

	useEffect(() => {
		function publishGuides(lines = []) {
			window.dispatchEvent(new CustomEvent('gradiol:guides', { detail: { lines } }));
		}
		function applyMove(event) {
			const gesture = arrowGesture.current;
			if (gesture && !gesture.moved && Math.hypot(event.clientX - gesture.start.x, event.clientY - gesture.start.y) > 4) {
				gesture.moved = true;
			}
			if (rotate) {
				const rect = rotate.svg?.getBoundingClientRect?.();
				const pointer = {
					x: (event.clientX - (rect?.left ?? 0) - canvas.x) / canvas.k,
					y: (event.clientY - (rect?.top ?? 0) - canvas.y) / canvas.k
				};
				const rotation = rotationFromDrag(rotate.center, pointer, rotate.startAngle, rotate.startRotation);
				if (rotation === rotate.startRotation && !rotate.moved) return;
				rotate.moved = true;
				documentStore.updateNodes(buildVisualUpdates([nodeRef.current], { rotation }));
				return;
			}
			if (resize) {
				const dx = (event.clientX - resize.start.x) / canvas.k;
				const dy = (event.clientY - resize.start.y) / canvas.k;
				let newX = resize.nodePos.x;
				let newY = resize.nodePos.y;
				let newWidth = resize.size.width;
				let newHeight = resize.size.height;
				if (resize.handle.includes('e')) newWidth = Math.max(50, resize.size.width + dx);
				if (resize.handle.includes('w')) {
					newWidth = Math.max(50, resize.size.width - dx);
					newX = resize.nodePos.x + (resize.size.width - newWidth);
				}
				if (resize.handle.includes('s')) newHeight = Math.max(30, resize.size.height + dy);
				if (resize.handle.includes('n')) {
					newHeight = Math.max(30, resize.size.height - dy);
					newY = resize.nodePos.y + (resize.size.height - newHeight);
				}
				if (snapEnabled) {
					newX = Math.round(newX / gridSize) * gridSize;
					newY = Math.round(newY / gridSize) * gridSize;
					const sized = snapSize(newWidth, newHeight, gridSize, true);
					newWidth = sized.width;
					newHeight = sized.height;
				}
				const unchanged = newX === resize.nodePos.x && newY === resize.nodePos.y
					&& newWidth === resize.size.width && newHeight === resize.size.height;
				if (unchanged && !resize.moved) return;
				resize.moved = true;
				documentStore.updateNode(nodeRef.current.id, { position: { x: newX, y: newY }, width: newWidth, height: newHeight });
				return;
			}
			if (!drag) return;
			const dx = (event.clientX - drag.start.x) / canvas.k;
			const dy = (event.clientY - drag.start.y) / canvas.k;
			const primary = snapDrag(drag.nodePos, dx, dy, gridSize, snapEnabled);
			let applyDx = primary.dx;
			let applyDy = primary.dy;
			const moving = getNodeBounds({ position: { x: primary.x, y: primary.y }, width: nodeRef.current.width, height: nodeRef.current.height });
			const others = documentStore.get().nodes
				.filter((item) => !drag.ids.includes(item.id))
				.map((item) => getNodeBounds(item));
			const guide = computeSnapGuides(moving, others, 6);
			applyDx += guide.dx;
			applyDy += guide.dy;
			publishGuides(guide.lines);
			if (applyDx === 0 && applyDy === 0 && !drag.moved) return;
			drag.moved = true;
			const updates = drag.origins.map((origin) => ({
				id: origin.id,
				data: { position: { x: origin.position.x + applyDx, y: origin.position.y + applyDy } }
			}));
			documentStore.updateNodes(updates);
		}
		function onMove(event) {
			const point = { clientX: event.clientX, clientY: event.clientY };
			scheduler.schedule('node-gesture', () => applyMove(point));
		}
		function onUp() {
			// Finalise the coalesced frame before closing the history batch.
			scheduler.flush();
			const gesture = arrowGesture.current;
			if (gesture) {
				arrowGesture.current = null;
				if (!gesture.moved) {
					createAdjacent(gesture.direction);
					canvasStore.endConnection();
				}
			}
			if (drag || resize || rotate) {
				if ((drag && drag.moved) || (resize && resize.moved) || (rotate && rotate.moved)) documentStore.endBatch();
				else documentStore.cancelBatch();
				(drag?.ids ?? [nodeRef.current.id]).forEach((id) => wsClient.send({ type: 'unlock_node', node_id: id }));
				publishGuides([]);
			}
			setDrag(null);
			setResize(null);
			setRotate(null);
		}
		function onCancel() {
			scheduler.cancel();
			arrowGesture.current = null;
			canvasStore.endConnection();
			if (drag || resize || rotate) {
				if (drag?.moved) {
					documentStore.updateNodes(drag.origins.map((origin) => ({ id: origin.id, data: { position: origin.position } })));
				}
				if (resize?.moved) {
					documentStore.updateNode(nodeRef.current.id, { position: resize.nodePos, width: resize.size.width, height: resize.size.height });
				}
				if (rotate?.moved) {
					documentStore.updateNodes(buildVisualUpdates([nodeRef.current], { rotation: rotate.startRotation }));
				}
				documentStore.cancelBatch();
				(drag?.ids ?? [nodeRef.current.id]).forEach((id) => wsClient.send({ type: 'unlock_node', node_id: id }));
			}
			setIsEditing(false);
			setDrag(null);
			setResize(null);
			setRotate(null);
			publishGuides([]);
		}
		function onEditText() {
			if (isSelected) setIsEditing(true);
		}
		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
		window.addEventListener('gradiol:cancel-interaction', onCancel);
		window.addEventListener('gradiol:edit-text', onEditText);
		return () => {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
			window.removeEventListener('gradiol:cancel-interaction', onCancel);
			window.removeEventListener('gradiol:edit-text', onEditText);
			scheduler.cancel();
		};
	}, [canvas.x, canvas.y, canvas.k, drag, resize, rotate, createAdjacent, isSelected, snapEnabled, gridSize, scheduler]);

	function handleMouseDown(event) {
		event.stopPropagation();
		if (isLocked) return; // Prevent local interaction if locked by other
		const additive = event.shiftKey || event.ctrlKey || event.metaKey;
		if (additive) mySelectionStore.selectNode(node.id, true);
		else if (!isSelected) mySelectionStore.selectNode(node.id, false);

		if (event.button !== 0 || additive || node.locked) return;
		const ids = isSelected && selection.nodes.length > 0 ? selection.nodes : [node.id];
		const state = documentStore.get();
		const draggable = ids.filter((id) => {
			const item = state.nodes.find((candidate) => candidate.id === id);
			return item && item.locked !== true;
		});
		if (draggable.length === 0) return;
		documentStore.beginBatch();
		setDrag({
			start: { x: event.clientX, y: event.clientY },
			nodePos: { ...node.position },
			ids: draggable,
			origins: draggable.map((id) => {
				const item = state.nodes.find((candidate) => candidate.id === id);
				return { id, position: { ...(item?.position ?? { x: 0, y: 0 }) } };
			}),
			moved: false
		});
		draggable.forEach((id) => wsClient.send({ type: 'lock_node', node_id: id }));
	}

	function handleArrowMouseDown(event, direction) {
		event.stopPropagation();
		event.preventDefault();
		if (isLocked || node.locked) return;
		const local = arrowHandle(node, direction);
		const handlePoint = { x: node.position.x + local.x, y: node.position.y + local.y };
		arrowGesture.current = { direction, start: { x: event.clientX, y: event.clientY }, moved: false };
		canvasStore.startConnection(node.id, local.handle, handlePoint);
	}

	function handleRotateMouseDown(event) {
		event.stopPropagation();
		event.preventDefault();
		if (isLocked || node.locked) return;
		const svg = event.currentTarget.ownerSVGElement;
		const rect = svg?.getBoundingClientRect?.();
		const pointer = {
			x: (event.clientX - (rect?.left ?? 0) - canvas.x) / canvas.k,
			y: (event.clientY - (rect?.top ?? 0) - canvas.y) / canvas.k
		};
		const center = { x: node.position.x + (node.width || 120) / 2, y: node.position.y + (node.height || 60) / 2 };
		documentStore.beginBatch();
		setRotate({
			svg,
			center,
			startAngle: pointerAngle(center, pointer),
			startRotation: resolveNodeTransform(node).rotation,
			moved: false
		});
		wsClient.send({ type: 'lock_node', node_id: node.id });
	}

	function handleConnectorMouseDown(event, handle) {
		event.stopPropagation();
		event.preventDefault();
		const w = node.width || 120;
		const h = node.height || 60;
		// Use node-local geometry (stable under zoom/pan) instead of DOM rect math
		const handlePoint = {
			top: { x: node.position.x + w / 2, y: node.position.y },
			right: { x: node.position.x + w, y: node.position.y + h / 2 },
			bottom: { x: node.position.x + w / 2, y: node.position.y + h },
			left: { x: node.position.x, y: node.position.y + h / 2 }
		}[handle] || { x: node.position.x + w / 2, y: node.position.y + h / 2 };
		canvasStore.startConnection(node.id, handle, handlePoint);
	}

	function getNearestHandleFromEvent(event) {
		const svg = event.currentTarget.ownerSVGElement;
		if (!svg) return 'bottom';
		const rect = svg.getBoundingClientRect();
		const svgX = (event.clientX - rect.left - canvas.x) / canvas.k;
		const svgY = (event.clientY - rect.top - canvas.y) / canvas.k;
		return getNearestHandle(node, { x: svgX, y: svgY });
	}

	const selectedOrTarget = isSelected || canvas.connecting?.candidateNodeId === node.id;
	// Rotation/flip are visual-only: handles, connectors and the text editor stay
	// axis-aligned so drag, resize and edge creation keep working unchanged.
	const shapeTransform = getNodeTransform(node, node.width || 120, node.height || 60);

	return (
		<g
			transform={`translate(${node.position.x} ${node.position.y})`}
			data-gradiol-node-id={node.id}
			onMouseDown={handleMouseDown}
			onDoubleClick={(e) => { e.stopPropagation(); if (!isLocked) setIsEditing(true); }}
			onMouseEnter={() => {
				if (canvas.connecting && canvas.connecting.sourceNodeId !== node.id) canvasStore.updateConnection(canvas.connecting.mousePos, node.id);
			}}
			onMouseLeave={() => {
				if (canvas.connecting?.candidateNodeId === node.id) canvasStore.updateConnection(canvas.connecting.mousePos, undefined);
			}}
			onMouseUp={(e) => {
				if (canvas.connecting && canvas.connecting.sourceNodeId !== node.id) {
					e.stopPropagation();
					const targetHandle = getNearestHandleFromEvent(e);
					const sourceHandle = canvas.connecting.sourceHandle || 'bottom';
					if (canvas.connecting.modifyingEdgeId) {
						const patch = canvas.connecting.isReversed
							? { source: node.id, sourceHandle: targetHandle }
							: { target: node.id, targetHandle };
						documentStore.updateEdge(canvas.connecting.modifyingEdgeId, patch);
					} else {
						documentStore.addEdge({
							id: crypto.randomUUID(),
							source: canvas.connecting.sourceNodeId,
							target: node.id,
							sourceHandle,
							targetHandle,
							// Default bezier looks cleaner between diagram shapes
							type: 'default',
							markerEnd: 'arrow'
						});
					}
					canvasStore.endConnection();
				}
			}}
			className={`group outline-none ${isLocked ? 'cursor-not-allowed' : 'cursor-move'}`}
			role="group"
			aria-label="Node"
		>
			{isLocked && lockerUser ? (
				<g className="pointer-events-none" data-gradiol-ui="true">
					<rect x={-4} y={-4} width={(node.width || 120) + 8} height={(node.height || 60) + 8} rx="8" className="fill-transparent stroke-2" style={{ stroke: lockerUser.color }} />
					<rect x={-4} y={-24} width={(lockerUser.name || lockerUser.id).length * 6 + 16} height="20" rx="4" fill={lockerUser.color} />
					<text x={2} y={-10} fontSize="10" fill="white" fontWeight="bold">{(lockerUser.name || lockerUser.id)}</text>
				</g>
			) : selectedOrTarget ? (
				<>
					<rect x={-4} y={-4} width={(node.width || 120) + 8} height={(node.height || 60) + 8} rx="8" className="editor-node-selection fill-transparent stroke-[var(--accent)] transition-all duration-150" data-gradiol-ui="true" />
					{isSelected ? ['nw', 'ne', 'sw', 'se'].map((handle) => {
						const x = handle.includes('w') ? -8 : node.width || 120;
						const y = handle.includes('n') ? -8 : node.height || 60;
						return <rect key={handle} x={x} y={y} width={7} height={7} className={`editor-node-handle pointer-events-auto cursor-${handle}-resize fill-[var(--canvas)] stroke-[var(--accent)]`} data-gradiol-ui="true" onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); documentStore.beginBatch(); setResize({ handle, start: { x: e.clientX, y: e.clientY }, nodePos: { ...node.position }, size: { width: node.width || 120, height: node.height || 60 }, moved: false }); wsClient.send({ type: 'lock_node', node_id: node.id }); }} />;
					}) : null}
				</>
			) : null}
			{!isLocked && node.locked !== true ? (
				<g className="editor-quick-arrows" data-gradiol-ui="true">
					{ARROW_DIRECTIONS.map((direction) => {
						const point = arrowHandle(node, direction);
						const arrowPath = direction === 'top'
							? `M${point.x - 4} ${point.y + 5} L${point.x} ${point.y - 4} L${point.x + 4} ${point.y + 5} Z`
							: direction === 'bottom'
								? `M${point.x - 4} ${point.y - 5} L${point.x} ${point.y + 4} L${point.x + 4} ${point.y - 5} Z`
								: direction === 'left'
									? `M${point.x + 5} ${point.y - 4} L${point.x - 4} ${point.y} L${point.x + 5} ${point.y + 4} Z`
									: `M${point.x - 5} ${point.y - 4} L${point.x + 4} ${point.y} L${point.x - 5} ${point.y + 4} Z`;
						return (
							<g
								key={direction}
								className="editor-quick-arrow"
								onMouseDown={(event) => handleArrowMouseDown(event, direction)}
								role="button"
								tabIndex={0}
								aria-label={`Buat bentuk di sisi ${direction}`}
							>
								<circle cx={point.x} cy={point.y} r={9} className="editor-quick-arrow-hit" />
								<path d={arrowPath} className="editor-quick-arrow-tip" />
							</g>
						);
					})}
				</g>
			) : null}
			{isSelected && !isLocked && node.locked !== true ? (
				<g
					className="editor-rotate-handle"
					data-gradiol-ui="true"
					onMouseDown={handleRotateMouseDown}
					role="button"
					tabIndex={0}
					aria-label="Putar bentuk"
				>
					<line x1={(node.width || 120) / 2} y1={-4} x2={(node.width || 120) / 2} y2={-22} className="editor-rotate-stem" />
					<circle cx={(node.width || 120) / 2} cy={-27} r={7} className="editor-rotate-knob" />
					<circle cx={(node.width || 120) / 2} cy={-27} r={2.5} className="editor-rotate-mark" />
				</g>
			) : null}
			{shapeTransform ? <g transform={shapeTransform}>{children}</g> : children}
			{isEditing ? (
				<foreignObject x={0} y={0} width={node.width || 120} height={node.height || 60} data-gradiol-ui="true">
					<textarea autoFocus value={node.label || ''} onChange={(e) => {
						const data = { label: e.target.value };
						documentStore.updateNode(node.id, data);
					}} onBlur={() => setIsEditing(false)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); setIsEditing(false); } }} className="h-full w-full resize-none rounded border border-[var(--accent)] bg-[var(--surface-elevated)] p-2 text-center text-sm text-[var(--text)] focus:outline-none" />
				</foreignObject>
			) : null}
			{!isLocked && (
				<foreignObject x={-6} y={-6} width={(node.width || 120) + 12} height={(node.height || 60) + 12} className="pointer-events-none overflow-visible" data-gradiol-ui="true">
					<div className={`relative h-full w-full opacity-0 transition-opacity group-hover:opacity-100 ${isSelected ? 'opacity-100' : ''}`}>
						{[
							['top', '-top-1 left-1/2 -translate-x-1/2'],
							['right', 'top-1/2 -right-1 -translate-y-1/2'],
							['bottom', '-bottom-1 left-1/2 -translate-x-1/2'],
							['left', 'top-1/2 -left-1 -translate-y-1/2']
						].map(([handle, pos]) => (
							<div key={handle} className={`editor-connection-dot pointer-events-auto absolute h-[7px] w-[7px] cursor-crosshair rounded-full border border-[var(--accent)] bg-[var(--canvas)] transition-transform hover:scale-125 ${pos}`} onMouseDown={(e) => handleConnectorMouseDown(e, handle)} role="button" tabIndex={0} aria-label={`Connect ${handle}`} />
						))}
					</div>
				</foreignObject>
			)}
		</g>
	);
}
