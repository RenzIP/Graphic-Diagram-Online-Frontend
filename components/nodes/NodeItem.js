'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';
import { wsClient } from '../../lib/ws/client.js';
import { selectionStore as mySelectionStore } from '../../lib/stores/selection.js';
import { getCustomHandles, getHandlePoint, getNearestHandle } from '../../lib/utils/geometry.js';
import { getNodeGroupId, getNodeTransform, resolveNodeTransform } from '../../lib/utils/nodeStyle.js';
import { isContainerCollapsed, isContainerNode } from '../../lib/utils/containers.js';
import { getNodeBounds, computeSnapGuides } from '../../lib/utils/bounds.js';
import { snapDrag, snapSize } from '../../lib/utils/snap.js';
import { createFrameScheduler } from '../../lib/utils/raf.js';
import ShapeNode from './ShapeNode.js';
import {
	ARROW_DIRECTIONS,
	arrowHandle as visualArrowHandle,
	buildAdjacentNode as visualBuildAdjacentNode,
	buildAdjacentEdge as visualBuildAdjacentEdge,
	pointerAngle,
	rotationFromDrag,
	rotationHandleGeometry
} from '../../lib/utils/affordance.js';
import { buildVisualUpdates } from '../../lib/editor/styleUpdates.js';
import { getNewEdgeFields } from '../../lib/utils/constants.js';

/** Arrow tip follows the node's visual rotation instead of staying horizontal. */
function arrowTipPath(direction, point, rotation) {
	const base = direction === 'top'
		? [{ x: -4, y: 5 }, { x: 0, y: -4 }, { x: 4, y: 5 }]
		: direction === 'bottom'
			? [{ x: -4, y: -5 }, { x: 0, y: 4 }, { x: 4, y: -5 }]
			: direction === 'left'
				? [{ x: 5, y: -4 }, { x: -4, y: 0 }, { x: 5, y: 4 }]
				: [{ x: -5, y: -4 }, { x: 4, y: 0 }, { x: -5, y: 4 }];
	if (!rotation) return `M${point.x + base[0].x} ${point.y + base[0].y} L${point.x + base[1].x} ${point.y + base[1].y} L${point.x + base[2].x} ${point.y + base[2].y} Z`;
	const radians = (rotation * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	const rotated = base.map((offset) => ({
		x: point.x + offset.x * cos - offset.y * sin,
		y: point.y + offset.x * sin + offset.y * cos
	}));
	return `M${rotated[0].x} ${rotated[0].y} L${rotated[1].x} ${rotated[1].y} L${rotated[2].x} ${rotated[2].y} Z`;
}

function NodeItem({ node, isSelected, containerChildCount = 0 }) {
	const canvas = useStore(canvasStore);
	const collab = useStore(collaborationStore);
	const selection = useStore(mySelectionStore);
	const preferences = useStore(preferencesStore);
	const snapEnabled = preferences.snapToGrid === true;
	const gridSize = Number(preferences.gridSize) > 0 ? Number(preferences.gridSize) : 20;

	const lockUserId = collab.locks[node.id];

	// B5: room_state now carries our real identity. Locks still use connection
	// ids, so match either value before treating a lock as somebody else's.
	// Older servers (without identity) keep the previous gesture heuristic.
	const identity = collab.identity || {};
	const hasIdentity = Boolean(identity.clientId || identity.userId);
	const isOwnLock = Boolean(lockUserId) && (lockUserId === identity.clientId || lockUserId === identity.userId);
	const [drag, setDrag] = useState(null);
	const [resize, setResize] = useState(null);
	const [rotate, setRotate] = useState(null);
	const [isEditing, setIsEditing] = useState(false);
	const arrowGesture = useRef(null);
	const nodeRef = useRef(node);
	const transientRef = useRef({ drag: null, resize: null, rotate: null });
	// F7: drag/resize/rotate moves are coalesced to one document update per
	// frame; the history batch still records a single gesture.
	const scheduler = useMemo(() => createFrameScheduler(), []);

	// A1: an unmount during a gesture must release its history batch and lock,
	// but the gesture state must be read from a ref so ordinary re-renders do
	// not run this cleanup.
	useEffect(() => {
		transientRef.current = { drag, resize, rotate };
	}, [drag, resize, rotate]);

	useEffect(() => () => {
		const active = transientRef.current;
		arrowGesture.current = null;
		scheduler.cancel();
		canvasStore.endConnection();
		if (active.drag || active.resize || active.rotate) {
			documentStore.cancelBatch();
			(active.drag?.ids ?? [nodeRef.current.id]).forEach((id) => wsClient.send({ type: 'unlock_node', node_id: id }));
		}
	}, [scheduler]);

	const isLocked = Boolean(lockUserId) && (hasIdentity ? !isOwnLock : !drag && !resize && !rotate && !isEditing);
	const lockerUser = isLocked && !isOwnLock ? collab.users.find(u => u.id === lockUserId) : null;

	const createAdjacent = useCallback((direction) => {
		const id = nodeRef.current.id;
		const source = documentStore.get().nodes.find((candidate) => candidate.id === id) ?? nodeRef.current;
		const newNode = visualBuildAdjacentNode(source, direction);
		// The U5 builder keeps its historical contract; W7 decides the routing
		// style only when a new edge is actually persisted.
		const edge = { ...visualBuildAdjacentEdge(source, newNode, direction), ...getNewEdgeFields() };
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
				const transform = resolveNodeTransform(nodeRef.current);
				const radians = (-transform.rotation * Math.PI) / 180;
				const cos = Math.cos(radians);
				const sin = Math.sin(radians);
				// Work in the shape's own frame so a rotated/flipped resize handle
				// still changes the width/height on the side the user dragged.
				let localDx = dx * cos - dy * sin;
				let localDy = dx * sin + dy * cos;
				if (transform.flipH) localDx = -localDx;
				if (transform.flipV) localDy = -localDy;
				let newX = resize.nodePos.x;
				let newY = resize.nodePos.y;
				let newWidth = resize.size.width;
				let newHeight = resize.size.height;
				if (resize.handle.includes('e')) newWidth = Math.max(50, resize.size.width + localDx);
				if (resize.handle.includes('w')) {
					newWidth = Math.max(50, resize.size.width - localDx);
					newX = resize.nodePos.x + (resize.size.width - newWidth);
				}
				if (resize.handle.includes('s')) newHeight = Math.max(30, resize.size.height + localDy);
				if (resize.handle.includes('n')) {
					newHeight = Math.max(30, resize.size.height - localDy);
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
			if (isSelected && nodeRef.current.locked !== true) setIsEditing(true);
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
		// P10: clicking a node gives the canvas keyboard focus so the next Tab
		// cycles objects instead of escaping to browser chrome.
		event.currentTarget.ownerSVGElement?.focus?.({ preventScroll: true });
		if (isLocked) return; // Prevent local interaction if locked by other
		const additive = event.shiftKey || event.ctrlKey || event.metaKey;
		const state = documentStore.get();
		const groupId = getNodeGroupId(node);
		const groupIds = groupId
			? state.nodes.filter((item) => getNodeGroupId(item) === groupId).map((item) => item.id)
			: [];
		if (groupIds.length > 1) {
			if (additive) groupIds.forEach((id) => mySelectionStore.selectNode(id, true));
			else mySelectionStore.selectMany(groupIds, []);
		} else if (additive) mySelectionStore.selectNode(node.id, true);
		else if (!isSelected) mySelectionStore.selectNode(node.id, false);

		if (event.button !== 0 || additive || node.locked) return;
		const ids = groupIds.length > 1 ? groupIds : (isSelected && selection.nodes.length > 0 ? selection.nodes : [node.id]);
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
		const local = visualArrowHandle(node, direction);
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
		// Shared geometry follows visual rotation/flip, so the connection starts
		// at the same point where edge rendering and hit-testing place the edge.
		const handlePoint = getHandlePoint(node, handle);
		canvasStore.startConnection(node.id, handle, handlePoint);
	}

	function toggleContainerCollapse(event) {
		event.stopPropagation();
		event.preventDefault();
		const collapsed = isContainerCollapsed(node);
		documentStore.updateNode(node.id, { data: { ...(node.data ?? {}), collapsed: !collapsed } });
	}

	// P10: controls that advertise role="button" must also be operable without
	// a pointer. Enter/Space activate; resize handles additionally accept the
	// arrow keys so a keyboard user can change both axes.
	function activateWithKeyboard(event, action) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		event.stopPropagation();
		action();
	}

	function rotateWithKeyboard() {
		if (isLocked || node.locked) return;
		const current = resolveNodeTransform(node).rotation || 0;
		documentStore.updateNode(node.id, {
			data: {
				...(node.data ?? {}),
				visual: { ...(node.data?.visual ?? {}), rotation: (current + 15) % 360 }
			}
		});
	}

	function resizeWithKeyboard(event, handle) {
		if (isLocked || node.locked) return;
		const step = event.shiftKey ? 20 : 10;
		const widthDelta = handle.includes('e') ? step : handle.includes('w') ? -step : 0;
		const heightDelta = handle.includes('s') ? step : handle.includes('n') ? -step : 0;
		const width = Math.max(40, (node.width || 120) + widthDelta);
		const height = Math.max(30, (node.height || 60) + heightDelta);
		documentStore.updateNode(node.id, {
			position: {
				x: node.position.x - (handle.includes('w') ? width - (node.width || 120) : 0),
				y: node.position.y - (handle.includes('n') ? height - (node.height || 60) : 0)
			},
			width,
			height
		});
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
	const isContainer = isContainerNode(node);
	const containerCollapsed = isContainerCollapsed(node);
	const shapeTransform = getNodeTransform(node, node.width || 120, node.height || 60);
	const localHandle = (handle) => {
		const point = getHandlePoint(node, handle);
		return { x: point.x - node.position.x, y: point.y - node.position.y };
	};
	// A1: this group already carries translate(node.position), so the knob must
	// stay in group-local coordinates and keep a fixed on-screen stem length.
	const rotationHandle = rotationHandleGeometry(node, canvas.k);
	const rotationKnob = rotationHandle.knob;
	const rotationStemStart = rotationHandle.stemStart;
	const handleDots = [
		...['top', 'right', 'bottom', 'left'].map((handle) => ({ handle, point: localHandle(handle) })),
		...getCustomHandles(node).map((point) => ({
			handle: `custom:${point.id}`,
			point: localHandle(`custom:${point.id}`)
		}))
	];

	return (
		<g
			transform={`translate(${node.position.x} ${node.position.y})`}
			data-gradiol-node-id={node.id}
			onMouseDown={handleMouseDown}
			onDoubleClick={(e) => { e.stopPropagation(); if (!isLocked && node.locked !== true) setIsEditing(true); }}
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
							// W7: new connections follow the shared orthogonal-rounded default.
							...getNewEdgeFields()
						});
					}
					canvasStore.endConnection();
				}
			}}
			className={`group outline-none ${isLocked ? 'cursor-not-allowed' : 'cursor-move'}`}
			role="group"
			aria-label={`Node: ${node.label || node.id}`}
		>
			{isLocked && lockerUser ? (
				<g className="pointer-events-none" data-gradiol-ui="true" transform={shapeTransform}>
					<rect x={-4} y={-4} width={(node.width || 120) + 8} height={(node.height || 60) + 8} rx="8" className="fill-transparent stroke-2" style={{ stroke: lockerUser.color }} />
					<rect x={-4} y={-24} width={(lockerUser.name || lockerUser.id).length * 6 + 16} height="20" rx="4" fill={lockerUser.color} />
					<text x={2} y={-10} fontSize="10" fill="white" fontWeight="bold">{(lockerUser.name || lockerUser.id)}</text>
				</g>
			) : selectedOrTarget ? (
				<g transform={shapeTransform}>
					<rect x={-4} y={-4} width={(node.width || 120) + 8} height={(node.height || 60) + 8} rx="8" className="editor-node-selection fill-transparent stroke-[var(--accent)] transition-all duration-150" data-gradiol-ui="true" />
					{isSelected ? ['nw', 'ne', 'sw', 'se'].map((handle) => {
						const x = handle.includes('w') ? -8 : node.width || 120;
						const y = handle.includes('n') ? -8 : node.height || 60;
						return <rect key={handle} x={x} y={y} width={7} height={7} className={`editor-node-handle pointer-events-auto cursor-${handle}-resize fill-[var(--canvas)] stroke-[var(--accent)]`} data-gradiol-ui="true" role="button" tabIndex={0} aria-label={`Ubah ukuran node (${handle})`} onKeyDown={(event) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); event.stopPropagation(); resizeWithKeyboard(event, handle); } else activateWithKeyboard(event, () => resizeWithKeyboard(event, handle)); }} onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); documentStore.beginBatch(); setResize({ handle, start: { x: e.clientX, y: e.clientY }, nodePos: { ...node.position }, size: { width: node.width || 120, height: node.height || 60 }, moved: false }); wsClient.send({ type: 'lock_node', node_id: node.id }); }} />;
					}) : null}
				</g>
			) : null}
			{isContainer && !isLocked && node.locked !== true ? (
				<g
					className="editor-collapse-toggle pointer-events-auto cursor-pointer"
					data-gradiol-ui="true"
					data-testid={`editor-container-toggle-${node.id}`}
					role="button"
					tabIndex={0}
					aria-label={containerCollapsed ? 'Buka isi kontainer' : 'Lipat isi kontainer'}
					onMouseDown={toggleContainerCollapse}
					onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') toggleContainerCollapse(event); }}
				>
					<rect x={(node.width || 120) - 14} y={-14} width={24} height={22} rx={5} className="fill-[var(--surface-elevated)] stroke-[var(--border-strong)]" />
					<text x={(node.width || 120) - 2} y={-3} fontSize="11" textAnchor="middle" dominantBaseline="middle" className="fill-[var(--text)] tabular-nums">
						{containerCollapsed ? `+${containerChildCount}` : '−'}
					</text>
				</g>
			) : null}
			{!isLocked && node.locked !== true ? (
				<g className="editor-quick-arrows" data-gradiol-ui="true">
					{ARROW_DIRECTIONS.map((direction) => {
						const point = visualArrowHandle(node, direction);
						const arrowPath = arrowTipPath(direction, point, resolveNodeTransform(node).rotation);
						return (
							<g
								key={direction}
								className="editor-quick-arrow"
								onMouseDown={(event) => handleArrowMouseDown(event, direction)}
								onKeyDown={(event) => activateWithKeyboard(event, () => createAdjacent(direction))}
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
					onKeyDown={(event) => activateWithKeyboard(event, rotateWithKeyboard)}
					role="button"
					tabIndex={0}
					aria-label="Putar bentuk 15 derajat"
				>
					<line x1={rotationStemStart.x} y1={rotationStemStart.y} x2={rotationKnob.x} y2={rotationKnob.y} className="editor-rotate-stem" />
					<circle cx={rotationKnob.x} cy={rotationKnob.y} r={7} className="editor-rotate-knob" />
					<circle cx={rotationKnob.x} cy={rotationKnob.y} r={2.5} className="editor-rotate-mark" />
				</g>
			) : null}
			{shapeTransform ? <g transform={shapeTransform}><ShapeNode node={node} /></g> : <ShapeNode node={node} />}
			{isEditing ? (
				<g transform={shapeTransform}>
					<foreignObject x={0} y={0} width={node.width || 120} height={node.height || 60} data-gradiol-ui="true">
						<textarea autoFocus value={node.label || ''} onChange={(e) => {
							const data = { label: e.target.value };
							documentStore.updateNode(node.id, data);
						}} onBlur={() => setIsEditing(false)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); setIsEditing(false); } }} className="h-full w-full resize-none rounded border border-[var(--accent)] bg-[var(--surface-elevated)] p-2 text-center text-sm text-[var(--text)] focus:outline-none" />
					</foreignObject>
				</g>
			) : null}
			{!isLocked && (
				<foreignObject x={-6} y={-6} width={(node.width || 120) + 12} height={(node.height || 60) + 12} className="pointer-events-none overflow-visible" data-gradiol-ui="true">
					<div className={`relative h-full w-full opacity-0 transition-opacity group-hover:opacity-100 ${isSelected ? 'opacity-100' : ''}`}>
						{handleDots.map(({ handle, point }) => (
							<div key={handle} className="editor-connection-dot pointer-events-auto absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 cursor-crosshair rounded-full border border-[var(--accent)] bg-[var(--canvas)] transition-transform hover:scale-125" style={{ left: point.x + 6, top: point.y + 6 }} onMouseDown={(e) => handleConnectorMouseDown(e, handle)} onKeyDown={(event) => activateWithKeyboard(event, () => canvasStore.startConnection(node.id, handle, getHandlePoint(node, handle)))} role="button" tabIndex={0} aria-label={`Mulai sambungan dari sisi ${handle}`} />
						))}
					</div>
				</foreignObject>
			)}
		</g>
	);
}

// P10: a canvas transform or an unrelated node update must not re-render every
// other node. Store subscriptions still deliver identity-stable snapshots, so
// memo() keeps 300-node canvases cheap during drag and zoom.
export default memo(NodeItem);
