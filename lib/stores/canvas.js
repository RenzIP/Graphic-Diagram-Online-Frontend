import { createStore } from './base.js';
import { MAX_ZOOM, MIN_ZOOM } from '../utils/constants.js';

const state = createStore({ x: 0, y: 0, k: 1 });

// The pointer anchor is intentionally outside store state: zoom buttons read it
// on click, but moving the mouse must not re-render the toolbar on every frame.
let lastPointer = null;
export function setLastPointer(point) {
	lastPointer = point && Number.isFinite(point.x) && Number.isFinite(point.y) ? { x: point.x, y: point.y } : null;
}
export function getLastPointer() {
	return lastPointer;
}
export function clearLastPointer() {
	lastPointer = null;
}

export const canvasStore = {
	...state,
	pan(dx, dy) {
		state.update((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
	},
	zoom(delta, center) {
		state.update((t) => {
			const zoomFactor = delta > 0 ? 1.1 : 0.9;
			const newK = Math.min(Math.max(t.k * zoomFactor, MIN_ZOOM), MAX_ZOOM);
			const dx = (center.x - t.x) * (1 - zoomFactor);
			const dy = (center.y - t.y) * (1 - zoomFactor);
			return { ...t, x: t.x + dx, y: t.y + dy, k: newK };
		});
	},
	startConnection(nodeId, handle, mousePos, modifyingEdgeId, isReversed = false) {
		state.update((s) => ({
			...s,
			connecting: { sourceNodeId: nodeId, sourceHandle: handle, mousePos, modifyingEdgeId, isReversed }
		}));
	},
	updateConnection(mousePos, candidateNodeId) {
		state.update((s) => (s.connecting ? { ...s, connecting: { ...s.connecting, mousePos, candidateNodeId } } : s));
	},
	endConnection() {
		state.update((s) => {
			const { connecting, ...rest } = s;
			return rest;
		});
	},
	setZoom(newK) {
		state.update((t) => ({ ...t, k: Math.min(Math.max(newK, MIN_ZOOM), MAX_ZOOM) }));
	},
	/** Zoom to an absolute scale while keeping the given SVG-local point fixed. */
	zoomTo(newK, anchor) {
		state.update((t) => {
			const k = Math.min(Math.max(Number(newK) || t.k, MIN_ZOOM), MAX_ZOOM);
			if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return { ...t, k };
			const factor = k / t.k;
			return {
				k,
				x: anchor.x - (anchor.x - t.x) * factor,
				y: anchor.y - (anchor.y - t.y) * factor
			};
		});
	},
	reset() {
		state.set({ x: 0, y: 0, k: 1 });
	}
};
