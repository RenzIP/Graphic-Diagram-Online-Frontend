// Pure helpers for U5 canvas affordances. Nothing here writes into the
// document; builders only describe nodes/edges for existing store mutators.
// The original U5 helpers stay axis-aligned so their established contract is
// unchanged; the visual* variants are the rotation/flip-aware P4 additions.
// Callers decide the persisted routing style of a freshly created edge.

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

// --- Existing U5 contract (kept byte-for-byte in behaviour) ---

export function arrowHandle(node, direction) {
	const box = nodeBox(node);
	const handle = ARROW_DIRECTIONS.includes(direction) ? direction : 'right';
	if (handle === 'top') return { x: box.width / 2, y: -14, handle, opposite: OPPOSITE[handle] };
	if (handle === 'bottom') return { x: box.width / 2, y: box.height + 14, handle, opposite: OPPOSITE[handle] };
	if (handle === 'left') return { x: -14, y: box.height / 2, handle, opposite: OPPOSITE[handle] };
	return { x: box.width + 14, y: box.height / 2, handle, opposite: OPPOSITE[handle] };
}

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

export function rotationHandlePoint(node) {
	const box = nodeBox(node);
	return { x: box.width / 2 + box.x, y: box.y - 28 };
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

export function formatCursor(point) {
	return `x: ${Math.round(point?.x ?? 0)}  y: ${Math.round(point?.y ?? 0)}`;
}

// --- P4 rotation/flip-aware additions ---

function visualTransformOf(node) {
	const visual = node?.data?.visual ?? {};
	const rotation = Number(visual.rotation);
	return {
		rotation: Number.isFinite(rotation) ? rotation : 0,
		flipH: visual.flipH === true,
		flipV: visual.flipV === true
	};
}

/** Visual side -> stored shape-frame handle (flips mirror the silhouette). */
export function visualHandle(node, direction) {
	const handle = ARROW_DIRECTIONS.includes(direction) ? direction : 'right';
	const { flipH, flipV } = visualTransformOf(node);
	let result = handle;
	if (flipH && (result === 'left' || result === 'right')) result = OPPOSITE[result];
	if (flipV && (result === 'top' || result === 'bottom')) result = OPPOSITE[result];
	return result;
}

/** Rotate a node-local point around the shape's centre. Zero rotation is exact. */
function rotateLocalPoint(node, point, transform = visualTransformOf(node)) {
	if (!transform.rotation) return point;
	const box = nodeBox(node);
	const cx = box.width / 2;
	const cy = box.height / 2;
	const radians = (transform.rotation * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	const dx = point.x - cx;
	const dy = point.y - cy;
	return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

function visualPoint(node, direction, distance) {
	const box = nodeBox(node);
	const handle = visualHandle(node, direction);
	let local;
	if (handle === 'top') local = { x: box.width / 2, y: -distance };
	else if (handle === 'bottom') local = { x: box.width / 2, y: box.height + distance };
	else if (handle === 'left') local = { x: -distance, y: box.height / 2 };
	else local = { x: box.width + distance, y: box.height / 2 };
	return { ...rotateLocalPoint(node, local), handle, opposite: OPPOSITE[handle] };
}

export function visualArrowHandle(node, direction) {
	return visualPoint(node, direction, 14);
}

export function visualBuildAdjacentNode(node, direction, gap = 100, idFactory = newId) {
	const box = nodeBox(node);
	const step = GAPS[direction] ?? GAPS.right;
	const offset = rotateLocalPoint(node, {
		x: box.width / 2 + step.x * (box.width + gap),
		y: box.height / 2 + step.y * (box.height + gap)
	});
	return {
		...JSON.parse(JSON.stringify(node)),
		id: idFactory(),
		label: '',
		position: {
			x: box.x + offset.x - box.width / 2,
			y: box.y + offset.y - box.height / 2
		}
	};
}

export function visualBuildAdjacentEdge(sourceNode, newNode, direction, idFactory = newId) {
	const handle = visualHandle(sourceNode, direction);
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

export function visualRotationHandlePoint(node) {
	const point = visualPoint(node, 'top', 28);
	const box = nodeBox(node);
	return { x: point.x + box.x, y: point.y + box.y };
}

/**
 * Rotation affordance in the node-group coordinate system. The old
 * `visualRotationHandlePoint` keeps its historical document-space contract for
 * callers that still need it; rendering inside `<g transform="translate(x y)">`
 * must use this helper instead. The stem is a fixed number of *screen* pixels,
 * so its document-space length is divided by the canvas zoom.
 */
export function rotationHandleGeometry(node, zoom = 1, screenDistance = 24) {
	const box = nodeBox(node);
	const scale = Number.isFinite(Number(zoom)) && Number(zoom) > 0 ? Number(zoom) : 1;
	const distance = (Number.isFinite(Number(screenDistance)) && Number(screenDistance) > 0 ? Number(screenDistance) : 24) / scale;
	// A vertical flip moves the visual affordance to the lower edge, matching
	// the existing visual* helpers; rotation then turns both points together.
	const atBottom = visualHandle(node, 'top') === 'bottom';
	const base = atBottom ? { x: box.width / 2, y: box.height } : { x: box.width / 2, y: 0 };
	const extended = atBottom ? { x: box.width / 2, y: box.height + distance } : { x: box.width / 2, y: -distance };
	const stemStart = rotateLocalPoint(node, base);
	const knob = rotateLocalPoint(node, extended);
	return { stemStart, knob, distance, zoom: scale, screenDistance: distance * scale };
}
