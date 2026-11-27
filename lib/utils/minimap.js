// Pure geometry for the interactive minimap. No document writes, no DOM.
// `bounds` uses the same viewBox fields as Minimap.js.

/** Convert a client pointer position into document coordinates. */
export function svgPointFromClient(bounds, rect, clientX, clientY) {
	const scale = Math.min(
		rect.width / Math.max(1, bounds.width),
		rect.height / Math.max(1, bounds.height)
	);
	const drawnWidth = bounds.width * scale;
	const drawnHeight = bounds.height * scale;
	const offsetX = (rect.width - drawnWidth) / 2;
	const offsetY = (rect.height - drawnHeight) / 2;
	return {
		x: bounds.minX + (clientX - rect.left - offsetX) / scale,
		y: bounds.minY + (clientY - rect.top - offsetY) / scale
	};
}

/** Pan translation that centres a document point in the live canvas viewport. */
export function translateToCenter(docPoint, viewportSize, zoom) {
	const k = Number(zoom) > 0 ? Number(zoom) : 1;
	return {
		x: viewportSize.width / 2 - docPoint.x * k,
		y: viewportSize.height / 2 - docPoint.y * k
	};
}

/** Current visible document rectangle, derived only from existing pan/zoom. */
export function visibleDocumentRect(bounds, viewportSize, canvas) {
	const k = Number(canvas?.k) > 0 ? Number(canvas.k) : 1;
	return {
		x: -(canvas?.x ?? 0) / k,
		y: -(canvas?.y ?? 0) / k,
		width: viewportSize.width / k,
		height: viewportSize.height / k
	};
}
