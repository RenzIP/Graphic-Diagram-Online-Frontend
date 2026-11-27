// Pure hit-testing and guide helpers for F1. Guide lines are visual-only:
// they are never written to nodes, edges, or the DSL document.

export function getNodeBounds(node) {
	const x = node?.position?.x ?? 0;
	const y = node?.position?.y ?? 0;
	const width = Number(node?.width) > 0 ? Number(node.width) : 120;
	const height = Number(node?.height) > 0 ? Number(node.height) : 60;
	return { x, y, width, height, right: x + width, bottom: y + height, cx: x + width / 2, cy: y + height / 2 };
}

export function rectIntersects(a, b) {
	return a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
}

export function nodesInRectangle(nodes, rect) {
	if (!rect) return [];
	const box = {
		x: Math.min(rect.x ?? 0, rect.right ?? rect.x ?? 0),
		y: Math.min(rect.y ?? 0, rect.bottom ?? rect.y ?? 0),
		right: Math.max(rect.right ?? rect.x ?? 0, rect.x ?? 0),
		bottom: Math.max(rect.bottom ?? rect.y ?? 0, rect.y ?? 0)
	};
	return (nodes ?? []).filter((node) => rectIntersects(getNodeBounds(node), box)).map((node) => node.id);
}

export function edgesInRectangle(edges, nodes, rect) {
	const ids = nodesInRectangle(nodes, rect);
	const selected = new Set(ids);
	return (edges ?? []).filter((edge) => selected.has(edge.source) && selected.has(edge.target)).map((edge) => edge.id);
}

function bestAxisDelta(movingAnchors, otherAnchors, threshold) {
	let best = null;
	movingAnchors.forEach((moving) => {
		otherAnchors.forEach((other) => {
			const delta = other.value - moving.value;
			const distance = Math.abs(delta);
			if (distance <= threshold && (!best || distance < best.distance)) best = { delta, distance, at: other.value, moving: moving.value };
		});
	});
	return best;
}

/**
 * Find the closest alignment guide for a moving rectangle. Returns an offset
 * to apply and line descriptors for the visual overlay.
 */
export function computeSnapGuides(moving, others, threshold = 6) {
	const box = moving ?? { x: 0, y: 0, right: 0, bottom: 0, cx: 0, cy: 0 };
	const xAnchors = (list) => [
		{ value: list.x, edge: 'start' },
		{ value: list.cx, edge: 'center' },
		{ value: list.right, edge: 'end' }
	];
	const yAnchors = (list) => [
		{ value: list.y, edge: 'start' },
		{ value: list.cy, edge: 'center' },
		{ value: list.bottom, edge: 'end' }
	];
	let x = null;
	let y = null;
	(others ?? []).forEach((other) => {
		const nextX = bestAxisDelta(xAnchors(box), xAnchors(other), threshold);
		const nextY = bestAxisDelta(yAnchors(box), yAnchors(other), threshold);
		if (nextX && (!x || nextX.distance < x.distance)) x = { ...nextX, other };
		if (nextY && (!y || nextY.distance < y.distance)) y = { ...nextY, other };
	});
	const lines = [];
	if (x) lines.push({ axis: 'x', at: x.at, from: Math.min(box.y, x.other.y) - 8, to: Math.max(box.bottom, x.other.bottom) + 8 });
	if (y) lines.push({ axis: 'y', at: y.at, from: Math.min(box.x, y.other.x) - 8, to: Math.max(box.right, y.other.right) + 8 });
	return { dx: x?.delta ?? 0, dy: y?.delta ?? 0, lines };
}

export function cycleTarget(list, currentId, direction = 1) {
	const ids = (list ?? []).map((item) => item.id ?? item);
	if (ids.length === 0) return null;
	const index = ids.indexOf(currentId);
	const next = index === -1 ? (direction > 0 ? 0 : ids.length - 1) : (index + direction + ids.length) % ids.length;
	return ids[next];
}
