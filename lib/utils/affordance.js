// Pure helpers for U5 canvas affordances. Nothing here writes into the
// document; builders only describe nodes/edges for existing store mutators.

export const ARROW_DIRECTIONS = ['top', 'right', 'bottom', 'left'];

const newId = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const OPPOSITE = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };
const GAPS = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

function nodeBox(node) {
	return {
		x: node?.position?.x ?? 0,
		y: node?.position?.y ?? 0,
		width: Number(node?.width) > 0 ? Number(node.width) : 120,
		height: Number(node?.height) > 0 ? Number(node.height) : 60
	};
}

export function arrowHandle(node, direction) {
	const box = nodeBox(node);
	const handle = ARROW_DIRECTIONS.includes(direction) ? direction : 'right';
	if (handle === 'top') return { x: box.width / 2, y: -14, handle, opposite: OPPOSITE[handle] };
	if (handle === 'bottom') return { x: box.width / 2, y: box.height + 14, handle, opposite: OPPOSITE[handle] };
	if (handle === 'left') return { x: -14, y: box.height / 2, handle, opposite: OPPOSITE[handle] };
	return { x: box.width + 14, y: box.height / 2, handle, opposite: OPPOSITE[handle] };
}

/** Build a same-type node one gap away from the source in the chosen direction. */
export function buildAdjacentNode(node, direction, gap = 100, idFactory = newId) {
	const box = nodeBox(node);
	const step = GAPS[direction] ?? GAPS.right;
	return {
		...JSON.parse(JSON.stringify(node)),
		id: idFactory(),
		label: '',
		position: {
			x: box.x + step.x * (box.width + gap),
			y: box.y + step.y * (box.height + gap)
		}
	};
}

export function buildAdjacentEdge(sourceNode, newNode, direction, idFactory = newId) {
	const handle = ARROW_DIRECTIONS.includes(direction) ? direction : 'right';
	return {
		id: idFactory(),
		source: sourceNode.id,
		target: newNode.id,
		sourceHandle: handle,
		targetHandle: OPPOSITE[handle],
		type: 'default',
		markerEnd: 'arrow'
	};
}

export function normalizeAngle(value) {
	const numeric = Number(value);
	if (!Number.isFinite(numeric)) return 0;
	return ((Math.round(numeric) % 360) + 360) % 360;
}

export function pointerAngle(center, pointer) {
	return normalizeAngle(Math.atan2((pointer?.y ?? 0) - (center?.y ?? 0), (pointer?.x ?? 0) - (center?.x ?? 0)) * 180 / Math.PI);
}

export function rotationFromDrag(center, pointer, startAngle, startRotation) {
	return normalizeAngle(pointerAngle(center, pointer) - startAngle + startRotation);
}

export function rotationHandlePoint(node) {
	const box = nodeBox(node);
	return { x: box.width / 2 + box.x, y: box.y - 28 };
}

export function formatCursor(point) {
	return `x: ${Math.round(point?.x ?? 0)}  y: ${Math.round(point?.y ?? 0)}`;
}
