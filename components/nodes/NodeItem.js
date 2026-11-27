'use client';

import { useEffect, useState } from 'react';
import { useStore } from '../../hooks/useStore.js';
import { canvasStore } from '../../lib/stores/canvas.js';
import { documentStore } from '../../lib/stores/document.js';
import { preferencesStore } from '../../lib/stores/preferences.js';
import { collaborationStore } from '../../lib/stores/collaboration.js';
import { wsClient } from '../../lib/ws/client.js';
import { selectionStore as mySelectionStore } from '../../lib/stores/selection.js';
import { getNearestHandle } from '../../lib/utils/geometry.js';
import { getNodeTransform } from '../../lib/utils/nodeStyle.js';
import { getNodeBounds, computeSnapGuides } from '../../lib/utils/bounds.js';
import { snapDrag, snapSize } from '../../lib/utils/snap.js';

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
	const [isEditing, setIsEditing] = useState(false);

	const isLocked = lockUserId && !drag && !resize && !isEditing;
	const lockerUser = isLocked ? collab.users.find(u => u.id === lockUserId) : null;

	useEffect(() => {
		function publishGuides(lines = []) {
			window.dispatchEvent(new CustomEvent('gradiol:guides', { detail: { lines } }));
		}
		function onMove(event) {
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
				documentStore.updateNode(node.id, { position: { x: newX, y: newY }, width: newWidth, height: newHeight });
				return;
			}
			if (!drag) return;
			const dx = (event.clientX - drag.start.x) / canvas.k;
			const dy = (event.clientY - drag.start.y) / canvas.k;
			const primary = snapDrag(drag.nodePos, dx, dy, gridSize, snapEnabled);
			let applyDx = primary.dx;
			let applyDy = primary.dy;
			const moving = getNodeBounds({ position: { x: primary.x, y: primary.y }, width: node.width, height: node.height });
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
		function onUp() {
			if (drag || resize) {
				if ((drag && drag.moved) || (resize && resize.moved)) documentStore.endBatch();
				else documentStore.cancelBatch();
				(drag?.ids ?? [node.id]).forEach((id) => wsClient.send({ type: 'unlock_node', node_id: id }));
				publishGuides([]);
			}
			setDrag(null);
			setResize(null);
		}
		function onCancel() {
			if (drag || resize) {
				if (drag?.moved) {
					documentStore.updateNodes(drag.origins.map((origin) => ({ id: origin.id, data: { position: origin.position } })));
				}
				if (resize?.moved) {
					documentStore.updateNode(node.id, { position: resize.nodePos, width: resize.size.width, height: resize.size.height });
				}
				documentStore.cancelBatch();
				(drag?.ids ?? [node.id]).forEach((id) => wsClient.send({ type: 'unlock_node', node_id: id }));
			}
			setIsEditing(false);
			setDrag(null);
			setResize(null);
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
		};
	}, [canvas.k, drag, resize, node.id, node.width, node.height, isSelected, snapEnabled, gridSize]);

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
