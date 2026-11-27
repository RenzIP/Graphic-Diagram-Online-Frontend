// Pure grid helpers for F1 interactions. Preferences stay browser-local;
// nothing here writes into the diagram document.

export function snapValue(value, gridSize, enabled = true) {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) return 0;
	const size = Number(gridSize) > 0 ? Number(gridSize) : 20;
	if (!enabled) return numeric;
	return Math.round(numeric / size) * size;
}

export function snapPoint(point, gridSize, enabled = true) {
	return {
		x: snapValue(point?.x ?? 0, gridSize, enabled),
		y: snapValue(point?.y ?? 0, gridSize, enabled)
	};
}

/** Snap a dragged origin and return the delta that was actually applied. */
export function snapDrag(origin, dx, dy, gridSize, enabled = true) {
	const start = { x: origin?.x ?? 0, y: origin?.y ?? 0 };
	const next = snapPoint({ x: start.x + dx, y: start.y + dy }, gridSize, enabled);
	return { x: next.x, y: next.y, dx: next.x - start.x, dy: next.y - start.y };
}

/** Snap a resized rectangle while respecting the existing minimum size. */
export function snapSize(width, height, gridSize, enabled = true, minWidth = 50, minHeight = 30) {
	return {
		width: Math.max(minWidth, snapValue(width, gridSize, enabled)),
		height: Math.max(minHeight, snapValue(height, gridSize, enabled))
	};
}
